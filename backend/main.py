from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI
from fastapi.staticfiles import StaticFiles

from . import auth, bookings, events
from .db import database_path, initialize


def create_app(path=None, *, starter_events=True):
    @asynccontextmanager
    async def lifespan(app):
        initialize(app.state.db_path, starter_events=starter_events)
        yield

    app = FastAPI(title="House List", lifespan=lifespan)
    app.state.db_path = Path(path) if path is not None else database_path()
    app.include_router(auth.router)
    app.include_router(events.router)
    app.include_router(bookings.router)
    frontend = Path(__file__).resolve().parents[1] / "frontend/dist"
    if (frontend / "index.html").is_file():
        app.mount("/", StaticFiles(directory=frontend, html=True), name="frontend")
    return app


app = create_app()
