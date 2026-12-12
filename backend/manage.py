import argparse
from contextlib import closing

from .db import connect, database_path, initialize


def promote(path, email):
    with closing(connect(path)) as db:
        changed = db.execute("UPDATE users SET role = 'admin' WHERE email = ?", (email.strip(),))
        if changed.rowcount != 1:
            raise ValueError("Register the account first, then use its registered email.")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Grant an existing House List account admin access.")
    parser.add_argument("email")
    args = parser.parse_args()
    path = database_path()
    initialize(path)
    try:
        promote(path, args.email)
    except ValueError as error:
        parser.exit(1, str(error) + "\n")
    print("Admin access granted. Sign in again to refresh the frontend.")
