import hashlib
import secrets
import sqlite3
import time
from typing import Annotated

from argon2 import PasswordHasher
from argon2.exceptions import VerifyMismatchError
from fastapi import APIRouter, Depends, HTTPException
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from pydantic import BaseModel, ConfigDict, EmailStr, Field

from .db import connection, write

router = APIRouter(prefix="/api/auth")
hasher = PasswordHasher()
bearer = HTTPBearer(auto_error=False)
Database = Annotated[sqlite3.Connection, Depends(connection)]


class Credentials(BaseModel):
    model_config = ConfigDict(extra="forbid")
    email: EmailStr
    password: str = Field(min_length=1, max_length=256)


class Registration(Credentials):
    password: str = Field(min_length=8, max_length=256)


def digest(token):
    return hashlib.sha256(token.encode()).hexdigest()


@router.post("/register", status_code=201)
def register(data: Registration, db: Database):
    email = str(data.email).lower()
    try:
        result = db.execute("INSERT INTO users(email, password_hash) VALUES (?, ?)",
                            (email, hasher.hash(data.password)))
    except sqlite3.IntegrityError as error:
        raise HTTPException(409, "An account already exists for this email.") from error
    return {"id": result.lastrowid, "email": email, "role": "user"}


@router.post("/login")
def login(data: Credentials, db: Database):
    row = db.execute("SELECT * FROM users WHERE email = ?", (str(data.email).lower(),)).fetchone()
    if row is None:
        raise HTTPException(401, "Invalid email or password.")
    try:
        hasher.verify(row["password_hash"], data.password)
    except VerifyMismatchError as error:
        raise HTTPException(401, "Invalid email or password.") from error
    token = secrets.token_urlsafe(32)
    now = int(time.time())
    with write(db):
        db.execute("DELETE FROM sessions WHERE expires_at <= ?", (now,))
        db.execute("INSERT INTO sessions VALUES (?, ?, ?)", (digest(token), row["id"], now + 86400))
    return {"access_token": token, "token_type": "bearer",
            "user": {key: row[key] for key in ("id", "email", "role")}}


def current_user(db: Database, auth: Annotated[HTTPAuthorizationCredentials | None, Depends(bearer)]):
    if auth:
        user = db.execute("""
            SELECT users.id, users.role FROM sessions JOIN users ON users.id = sessions.user_id
            WHERE token_hash = ? AND expires_at > ?
        """, (digest(auth.credentials), int(time.time()))).fetchone()
        if user:
            return user
    raise HTTPException(401, "Sign in to continue.", headers={"WWW-Authenticate": "Bearer"})


User = Annotated[sqlite3.Row, Depends(current_user)]


def require_admin(user: User):
    if user["role"] != "admin":
        raise HTTPException(403, "Only an admin can manage events.")
    return user


Admin = Annotated[sqlite3.Row, Depends(require_admin)]
