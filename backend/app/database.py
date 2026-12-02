from collections.abc import Generator

from sqlalchemy import create_engine, inspect, text
from sqlalchemy.orm import DeclarativeBase, Session, sessionmaker

from .config import settings

connect_args = {}
if settings.database_url.startswith("sqlite"):
    connect_args = {"check_same_thread": False}

engine = create_engine(settings.database_url, connect_args=connect_args)
SessionLocal = sessionmaker(bind=engine, autoflush=False, expire_on_commit=False)


class Base(DeclarativeBase):
    pass


def get_db() -> Generator[Session, None, None]:
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def apply_migrations() -> None:
    """为已经存在的数据库补齐新增字段（轻量、幂等）。"""
    inspector = inspect(engine)
    if "cards" not in inspector.get_table_names():
        return

    columns = {column["name"] for column in inspector.get_columns("cards")}
    statements: list[str] = []
    if "wrong_count" not in columns:
        statements.append(
            "ALTER TABLE cards ADD COLUMN wrong_count INTEGER NOT NULL DEFAULT 0"
        )
    if "recovery_streak" not in columns:
        statements.append(
            "ALTER TABLE cards ADD COLUMN recovery_streak INTEGER NOT NULL DEFAULT 0"
        )
    if "in_mistake_book" not in columns:
        default = "FALSE" if engine.dialect.name == "postgresql" else "0"
        statements.append(
            "ALTER TABLE cards ADD COLUMN in_mistake_book "
            f"BOOLEAN NOT NULL DEFAULT {default}"
        )

    if statements:
        with engine.begin() as connection:
            for statement in statements:
                connection.execute(text(statement))
