from datetime import datetime

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from ..database import get_db
from ..models import Card, Deck
from ..schemas import DeckCreate, DeckOut, DeckUpdate

router = APIRouter(prefix="/decks", tags=["decks"])


def _counts(db: Session, now: datetime) -> tuple[dict, dict, dict]:
    total = dict(
        db.execute(select(Card.deck_id, func.count(Card.id)).group_by(Card.deck_id)).all()
    )
    due = dict(
        db.execute(
            select(Card.deck_id, func.count(Card.id))
            .where(Card.due <= now)
            .group_by(Card.deck_id)
        ).all()
    )
    mastered = dict(
        db.execute(
            select(Card.deck_id, func.count(Card.id))
            .where(Card.stability >= 21)
            .group_by(Card.deck_id)
        ).all()
    )
    return total, due, mastered


@router.get("", response_model=list[DeckOut])
def list_decks(db: Session = Depends(get_db)) -> list[DeckOut]:
    now = datetime.now()
    total, due, mastered = _counts(db, now)
    decks = db.scalars(select(Deck).order_by(Deck.created_at, Deck.id)).all()
    return [
        DeckOut(
            id=deck.id,
            name=deck.name,
            description=deck.description,
            color=deck.color,
            created_at=deck.created_at,
            card_count=total.get(deck.id, 0),
            due_count=due.get(deck.id, 0),
            mastered_count=mastered.get(deck.id, 0),
        )
        for deck in decks
    ]


@router.post("", response_model=DeckOut, status_code=201)
def create_deck(payload: DeckCreate, db: Session = Depends(get_db)) -> DeckOut:
    deck = Deck(**payload.model_dump())
    db.add(deck)
    db.commit()
    db.refresh(deck)
    return DeckOut.model_validate(deck)


@router.get("/{deck_id}", response_model=DeckOut)
def get_deck(deck_id: int, db: Session = Depends(get_db)) -> DeckOut:
    deck = db.get(Deck, deck_id)
    if deck is None:
        raise HTTPException(status_code=404, detail="卡片集不存在")
    now = datetime.now()
    total, due, mastered = _counts(db, now)
    return DeckOut(
        id=deck.id,
        name=deck.name,
        description=deck.description,
        color=deck.color,
        created_at=deck.created_at,
        card_count=total.get(deck.id, 0),
        due_count=due.get(deck.id, 0),
        mastered_count=mastered.get(deck.id, 0),
    )


@router.patch("/{deck_id}", response_model=DeckOut)
def update_deck(
    deck_id: int, payload: DeckUpdate, db: Session = Depends(get_db)
) -> DeckOut:
    deck = db.get(Deck, deck_id)
    if deck is None:
        raise HTTPException(status_code=404, detail="卡片集不存在")
    for field, value in payload.model_dump(exclude_none=True).items():
        setattr(deck, field, value)
    db.commit()
    db.refresh(deck)
    now = datetime.now()
    total, due, mastered = _counts(db, now)
    return DeckOut(
        id=deck.id,
        name=deck.name,
        description=deck.description,
        color=deck.color,
        created_at=deck.created_at,
        card_count=total.get(deck.id, 0),
        due_count=due.get(deck.id, 0),
        mastered_count=mastered.get(deck.id, 0),
    )


@router.delete("/{deck_id}", status_code=204)
def delete_deck(deck_id: int, db: Session = Depends(get_db)) -> None:
    deck = db.get(Deck, deck_id)
    if deck is None:
        raise HTTPException(status_code=404, detail="卡片集不存在")
    db.delete(deck)
    db.commit()
    return None
