import csv
import io
import re
from datetime import datetime

from fastapi import APIRouter, Depends, HTTPException, Query
from fastapi.responses import PlainTextResponse
from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session

from ..database import get_db
from ..models import Card, Deck
from ..schemas import (
    CardBulkCreate,
    CardCreate,
    CardImportRequest,
    CardImportResult,
    CardListOut,
    CardOut,
    CardUpdate,
)

router = APIRouter(prefix="/cards", tags=["cards"])


def _require_deck(db: Session, deck_id: int) -> Deck:
    deck = db.get(Deck, deck_id)
    if deck is None:
        raise HTTPException(status_code=404, detail="卡片集不存在")
    return deck


@router.get("/export", response_class=PlainTextResponse)
def export_cards(
    deck_id: int | None = None, db: Session = Depends(get_db)
) -> PlainTextResponse:
    stmt = select(Card)
    if deck_id is not None:
        _require_deck(db, deck_id)
        stmt = stmt.where(Card.deck_id == deck_id)
    cards = db.scalars(stmt.order_by(Card.id)).all()

    buffer = io.StringIO()
    writer = csv.writer(buffer)
    writer.writerow(["front", "back", "note", "tags"])
    for card in cards:
        writer.writerow(
            [card.front, card.back, card.note, ";".join(card.tags or [])]
        )

    filename = (
        f"brainloop-deck-{deck_id}.csv" if deck_id is not None else "brainloop-cards.csv"
    )
    return PlainTextResponse(
        buffer.getvalue(),
        media_type="text/csv; charset=utf-8",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )


@router.post("/import", response_model=CardImportResult, status_code=201)
def import_cards(
    payload: CardImportRequest, db: Session = Depends(get_db)
) -> CardImportResult:
    _require_deck(db, payload.deck_id)
    rows = list(csv.reader(io.StringIO(payload.content.lstrip("\ufeff"))))
    if not rows:
        return CardImportResult(imported=0, skipped=0)

    header = [cell.strip().lower() for cell in rows[0]]
    has_header = "front" in header and "back" in header
    if has_header:
        index = {name: position for position, name in enumerate(header)}
        data_rows = rows[1:]
    else:
        index = {"front": 0, "back": 1, "note": 2, "tags": 3}
        data_rows = rows

    def value(row: list[str], key: str) -> str:
        position = index.get(key)
        if position is None or position >= len(row):
            return ""
        return row[position].strip()

    now = datetime.now()
    cards: list[Card] = []
    skipped = 0
    for row in data_rows:
        front = value(row, "front")
        back = value(row, "back")
        if not front or not back:
            skipped += 1
            continue
        tags = [
            tag.strip()
            for tag in re.split(r"[;|]", value(row, "tags"))
            if tag.strip()
        ]
        cards.append(
            Card(
                deck_id=payload.deck_id,
                front=front,
                back=back,
                note=value(row, "note"),
                tags=tags,
                state="new",
                due=now,
            )
        )
        if len(cards) >= 1000:
            break

    if cards:
        db.add_all(cards)
        db.commit()
    return CardImportResult(imported=len(cards), skipped=skipped)


@router.get("", response_model=CardListOut)
def list_cards(
    deck_id: int | None = None,
    q: str | None = None,
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=200),
    db: Session = Depends(get_db),
) -> CardListOut:
    stmt = select(Card)
    if deck_id is not None:
        stmt = stmt.where(Card.deck_id == deck_id)
    if q:
        like = f"%{q}%"
        stmt = stmt.where(or_(Card.front.ilike(like), Card.back.ilike(like)))

    total = db.scalar(select(func.count()).select_from(stmt.subquery())) or 0
    items = list(
        db.scalars(
            stmt.order_by(Card.created_at.desc(), Card.id.desc())
            .offset((page - 1) * page_size)
            .limit(page_size)
        ).all()
    )
    return CardListOut(
        items=[CardOut.model_validate(card) for card in items],
        total=total,
        page=page,
        page_size=page_size,
    )


@router.post("", response_model=CardOut, status_code=201)
def create_card(payload: CardCreate, db: Session = Depends(get_db)) -> CardOut:
    _require_deck(db, payload.deck_id)
    card = Card(
        deck_id=payload.deck_id,
        front=payload.front.strip(),
        back=payload.back.strip(),
        note=payload.note.strip(),
        tags=payload.tags,
        state="new",
        due=datetime.now(),
    )
    db.add(card)
    db.commit()
    db.refresh(card)
    return CardOut.model_validate(card)


@router.patch("/{card_id}", response_model=CardOut)
def update_card(
    card_id: int, payload: CardUpdate, db: Session = Depends(get_db)
) -> CardOut:
    card = db.get(Card, card_id)
    if card is None:
        raise HTTPException(status_code=404, detail="卡片不存在")
    for field, value in payload.model_dump(exclude_none=True).items():
        setattr(card, field, value)
    db.commit()
    db.refresh(card)
    return CardOut.model_validate(card)


@router.delete("/{card_id}", status_code=204)
def delete_card(card_id: int, db: Session = Depends(get_db)) -> None:
    card = db.get(Card, card_id)
    if card is None:
        raise HTTPException(status_code=404, detail="卡片不存在")
    db.delete(card)
    db.commit()
    return None


@router.post("/bulk", response_model=list[CardOut], status_code=201)
def bulk_create(
    payload: CardBulkCreate, db: Session = Depends(get_db)
) -> list[CardOut]:
    _require_deck(db, payload.deck_id)
    now = datetime.now()
    cards = [
        Card(
            deck_id=payload.deck_id,
            front=item.front.strip(),
            back=item.back.strip(),
            note=item.note.strip(),
            tags=item.tags,
            state="new",
            due=now,
        )
        for item in payload.cards
    ]
    db.add_all(cards)
    db.commit()
    for card in cards:
        db.refresh(card)
    return [CardOut.model_validate(card) for card in cards]
