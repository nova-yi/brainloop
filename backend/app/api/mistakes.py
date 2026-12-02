from datetime import datetime

from fastapi import APIRouter, Depends
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from ..database import get_db
from ..models import Card, Deck, ReviewLog
from ..schemas import CardOut, MistakeItem, MistakesOut

router = APIRouter(prefix="/mistakes", tags=["mistakes"])


@router.get("", response_model=MistakesOut)
def list_mistakes(db: Session = Depends(get_db)) -> MistakesOut:
    now = datetime.now()
    cards = list(
        db.scalars(
            select(Card)
            .where(Card.in_mistake_book.is_(True))
            .order_by(Card.wrong_count.desc(), Card.due, Card.id)
        ).all()
    )
    deck_names = dict(db.execute(select(Deck.id, Deck.name)).all())

    last_wrong: dict[int, datetime] = {}
    if cards:
        rows = db.execute(
            select(ReviewLog.card_id, func.max(ReviewLog.reviewed_at))
            .where(
                ReviewLog.rating == 1,
                ReviewLog.card_id.in_([card.id for card in cards]),
            )
            .group_by(ReviewLog.card_id)
        ).all()
        last_wrong = {row[0]: row[1] for row in rows}

    items = [
        MistakeItem(
            card=CardOut.model_validate(card),
            deck_name=deck_names.get(card.deck_id, ""),
            wrong_count=card.wrong_count,
            recovery_streak=card.recovery_streak,
            last_wrong_at=last_wrong.get(card.id),
        )
        for card in cards
    ]
    return MistakesOut(
        total=len(cards),
        due_now=sum(1 for card in cards if card.due <= now),
        items=items,
    )
