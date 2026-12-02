from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from ..database import get_db
from ..models import Card
from ..schemas import (
    ExplainRequest,
    ExplainResult,
    GenerateRequest,
    GenerateResult,
    GeneratedCard,
)
from ..services.card_generator import explain_card, generate_cards

router = APIRouter(prefix="/ai", tags=["ai"])


@router.post("/generate", response_model=GenerateResult)
def generate(payload: GenerateRequest) -> GenerateResult:
    engine, items = generate_cards(payload.text, payload.max_cards)
    return GenerateResult(
        engine=engine,
        items=[GeneratedCard(**item) for item in items],
    )


@router.post("/explain", response_model=ExplainResult)
def explain(payload: ExplainRequest, db: Session = Depends(get_db)) -> ExplainResult:
    card = db.get(Card, payload.card_id)
    if card is None:
        raise HTTPException(status_code=404, detail="卡片不存在")
    text, engine = explain_card(card.front, card.back, card.note)
    return ExplainResult(text=text, engine=engine)
