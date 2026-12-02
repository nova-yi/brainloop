import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from .api import ai, cards, decks, mistakes, review, stats, system
from .config import settings
from .database import Base, SessionLocal, apply_migrations, engine
from .services.seed import seed_if_empty

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s %(levelname)s %(name)s: %(message)s",
)


@asynccontextmanager
async def lifespan(app: FastAPI):
    Base.metadata.create_all(engine)
    apply_migrations()
    db = SessionLocal()
    try:
        seed_if_empty(db)
    finally:
        db.close()
    yield


app = FastAPI(
    title="BrainLoop API",
    description="AI 学习教练：间隔重复 + 游戏化",
    version="0.1.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

for router in (
    system.router,
    decks.router,
    cards.router,
    review.router,
    mistakes.router,
    stats.router,
    ai.router,
):
    app.include_router(router, prefix="/api/v1")
