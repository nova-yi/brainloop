from datetime import datetime

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from ..config import settings
from ..database import get_db
from ..models import Card, Deck, ReviewLog, UserStats
from ..schemas import AchievementOut, CardOut, QueueItem, ReviewRequest, ReviewResult
from ..services import fsrs
from ..services.gamification import (
    achievement_payload,
    cards_total,
    evaluate_achievements,
    level_info,
    update_streak,
    xp_for_rating,
)

router = APIRouter(prefix="/review", tags=["review"])


def get_stats(db: Session) -> UserStats:
    stats = db.get(UserStats, 1)
    if stats is None:
        stats = UserStats(id=1, daily_goal=settings.daily_goal)
        db.add(stats)
        db.commit()
        db.refresh(stats)
    return stats


@router.get("/queue", response_model=list[QueueItem])
def get_queue(
    limit: int = Query(default=20, ge=1, le=100),
    deck_id: int | None = None,
    mistakes_only: bool = False,
    db: Session = Depends(get_db),
) -> list[QueueItem]:
    now = datetime.now()
    stmt = select(Card)
    if mistakes_only:
        stmt = stmt.where(Card.in_mistake_book.is_(True))
        stmt = stmt.order_by(Card.wrong_count.desc(), Card.due, Card.id)
    else:
        stmt = stmt.where(Card.due <= now)
        stmt = stmt.order_by(Card.due, Card.id)
    if deck_id is not None:
        stmt = stmt.where(Card.deck_id == deck_id)
    cards = db.scalars(stmt.limit(limit)).all()
    deck_names = dict(db.execute(select(Deck.id, Deck.name)).all())

    return [
        QueueItem(
            card=CardOut.model_validate(card),
            deck_name=deck_names.get(card.deck_id, ""),
            intervals=fsrs.preview_intervals(
                stability=card.stability,
                difficulty=card.difficulty,
                state=card.state,
                reps=card.reps,
                last_review=card.last_review,
                now=now,
            ),
        )
        for card in cards
    ]


@router.post("/{card_id}", response_model=ReviewResult)
def submit_review(
    card_id: int,
    payload: ReviewRequest,
    db: Session = Depends(get_db),
) -> ReviewResult:
    card = db.get(Card, card_id)
    if card is None:
        raise HTTPException(status_code=404, detail="卡片不存在")

    now = datetime.now()
    info = fsrs.schedule(
        stability=card.stability,
        difficulty=card.difficulty,
        state=card.state,
        reps=card.reps,
        lapses=card.lapses,
        last_review=card.last_review,
        rating=payload.rating,
        now=now,
    )

    card.stability = info.stability
    card.difficulty = info.difficulty
    card.state = info.state
    card.due = info.due
    card.reps += 1
    card.lapses = info.lapses
    card.last_review = now

    was_in_mistakes = card.in_mistake_book
    if payload.rating == 1:
        card.wrong_count += 1
        card.recovery_streak = 0
        card.in_mistake_book = True
    elif payload.rating == 2:
        card.recovery_streak = 0
    elif card.in_mistake_book:
        card.recovery_streak += 1
        if card.recovery_streak >= 2:
            card.in_mistake_book = False
            card.recovery_streak = 0
    left_mistakes = was_in_mistakes and not card.in_mistake_book

    xp_gain = xp_for_rating(payload.rating)
    db.add(
        ReviewLog(
            card_id=card.id,
            rating=payload.rating,
            reviewed_at=now,
            elapsed_days=info.elapsed_days,
            interval_days=info.interval_days,
            stability=info.stability,
            difficulty=info.difficulty,
            xp=xp_gain,
        )
    )

    stats = get_stats(db)
    stats.total_reviews += 1
    stats.xp += xp_gain
    update_streak(stats, now.date())

    db.flush()
    today_start = datetime.combine(now.date(), datetime.min.time())
    today_reviews = (
        db.scalar(
            select(func.count(ReviewLog.id)).where(
                ReviewLog.reviewed_at >= today_start
            )
        )
        or 0
    )
    newly_unlocked = evaluate_achievements(
        db, stats, cards_total(db), today_reviews
    )
    db.commit()
    db.refresh(card)
    db.refresh(stats)

    level, progress, target = level_info(stats.xp)
    unlocked = [
        AchievementOut(**item)
        for item in achievement_payload(db)
        if item["code"] in set(newly_unlocked)
    ]

    return ReviewResult(
        card=CardOut.model_validate(card),
        xp_gain=xp_gain,
        total_xp=stats.xp,
        level=level,
        level_progress=progress,
        level_target=target,
        streak_days=stats.streak_days,
        unlocked=unlocked,
        left_mistakes=left_mistakes,
    )
