import json
import logging
import random
from datetime import datetime, timedelta
from pathlib import Path

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from ..config import settings
from ..models import Card, Deck, ReviewLog, UserStats
from .gamification import evaluate_achievements

logger = logging.getLogger(__name__)

DATA_FILE = Path(__file__).resolve().parents[2] / "data" / "demo_decks.json"
RATINGS = [1, 2, 3, 3, 3, 3, 4, 4, 4, 2]
XP_BY_RATING = {1: 2, 2: 6, 3: 10, 4: 12}


def seed_if_empty(db: Session) -> int:
    existing = db.scalar(select(func.count(Deck.id))) or 0
    if existing > 0:
        return 0
    if not DATA_FILE.exists():
        logger.warning("demo data not found: %s", DATA_FILE)
        return 0

    payload = json.loads(DATA_FILE.read_text(encoding="utf-8"))
    now = datetime.now().replace(microsecond=0)
    cards: list[Card] = []

    for deck_payload in payload["decks"]:
        deck = Deck(
            name=deck_payload["name"],
            description=deck_payload.get("description", ""),
            color=deck_payload.get("color", "violet"),
            created_at=now - timedelta(days=90),
        )
        db.add(deck)
        db.flush()
        for card_payload in deck_payload["cards"]:
            card = Card(
                deck_id=deck.id,
                front=card_payload["front"],
                back=card_payload["back"],
                note=card_payload.get("note", ""),
                tags=card_payload.get("tags", []),
                state="new",
                due=now,
            )
            db.add(card)
            cards.append(card)
    db.commit()

    rng = random.Random(20261202)
    total_xp = 0
    total_reviews = 0

    for day_offset in range(60, 0, -1):
        active = day_offset <= 12 or rng.random() < 0.5
        if not active:
            continue
        count = rng.randint(6, 14) if day_offset <= 12 else rng.randint(4, 9)
        for _ in range(count):
            card = rng.choice(cards)
            rating = rng.choice(RATINGS)
            xp = XP_BY_RATING[rating]
            reviewed_at = (now - timedelta(days=day_offset)).replace(
                hour=rng.randint(8, 22),
                minute=rng.randint(0, 59),
                second=0,
            )
            db.add(
                ReviewLog(
                    card_id=card.id,
                    rating=rating,
                    reviewed_at=reviewed_at,
                    elapsed_days=rng.randint(1, 10),
                    interval_days=float(rng.randint(1, 30)),
                    stability=round(rng.uniform(1, 40), 2),
                    difficulty=round(rng.uniform(3, 8), 2),
                    xp=xp,
                )
            )
            total_xp += xp
            total_reviews += 1

    for index, card in enumerate(cards):
        if index % 8 == 0:
            card.state = "new"
            card.due = now
            card.stability = 0.0
            card.difficulty = 0.0
            card.reps = 0
            card.lapses = 0
            card.wrong_count = 0
            card.recovery_streak = 0
            card.in_mistake_book = False
            card.last_review = None
            continue
        card.state = "review"
        card.stability = round(rng.uniform(1.0, 45.0), 2)
        card.difficulty = round(rng.uniform(3.0, 8.0), 2)
        card.reps = rng.randint(1, 15)
        card.lapses = rng.randint(0, 2)
        if rng.random() < 0.10:
            card.in_mistake_book = True
            card.wrong_count = rng.randint(1, 4)
            card.recovery_streak = rng.choice([0, 1])
        else:
            card.in_mistake_book = False
            card.wrong_count = 0
            card.recovery_streak = 0
        card.last_review = now - timedelta(days=rng.randint(1, 20))
        if rng.random() < 0.28:
            card.due = now - timedelta(hours=rng.randint(1, 40))
        else:
            card.due = now + timedelta(days=rng.randint(1, 20))

    stats = UserStats(
        id=1,
        xp=total_xp,
        streak_days=12,
        longest_streak=21,
        last_study_date=(now - timedelta(days=1)).date(),
        total_reviews=total_reviews,
        daily_goal=settings.daily_goal,
    )
    db.add(stats)
    db.commit()

    evaluate_achievements(db, stats, len(cards), 0)
    db.commit()
    logger.info("seeded %s demo cards with %s reviews", len(cards), total_reviews)
    return len(cards)
