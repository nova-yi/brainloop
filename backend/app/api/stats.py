from datetime import date, datetime, time, timedelta

from fastapi import APIRouter, Depends
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from ..database import get_db
from ..models import Card, ReviewLog
from ..schemas import AchievementOut, DailyPoint, MasteryOut, StatsOut
from ..services.gamification import (
    achievement_payload,
    cards_total,
    evaluate_achievements,
    level_info,
)
from .review import get_stats

router = APIRouter(prefix="/stats", tags=["stats"])


def _daily_counts(db: Session, start_day: date, end_day: date) -> dict[str, int]:
    start = datetime.combine(start_day, time.min)
    rows = db.execute(
        select(func.date(ReviewLog.reviewed_at), func.count(ReviewLog.id))
        .where(ReviewLog.reviewed_at >= start)
        .group_by(func.date(ReviewLog.reviewed_at))
    ).all()
    return {str(row[0])[:10]: row[1] for row in rows}


@router.get("/overview", response_model=StatsOut)
def overview(db: Session = Depends(get_db)) -> StatsOut:
    now = datetime.now()
    today = now.date()
    today_start = datetime.combine(today, time.min)

    cards = list(db.scalars(select(Card)).all())
    total = len(cards)
    due_now = sum(1 for card in cards if card.due <= now)

    total_reviews = db.scalar(select(func.count(ReviewLog.id))) or 0
    good_reviews = (
        db.scalar(
            select(func.count(ReviewLog.id)).where(ReviewLog.rating >= 3)
        )
        or 0
    )
    accuracy = round(good_reviews / total_reviews, 4) if total_reviews else 0.0
    today_reviews = (
        db.scalar(
            select(func.count(ReviewLog.id)).where(
                ReviewLog.reviewed_at >= today_start
            )
        )
        or 0
    )

    mistakes_count = (
        db.scalar(
            select(func.count(Card.id)).where(Card.in_mistake_book.is_(True))
        )
        or 0
    )

    stats = get_stats(db)
    level, progress, target = level_info(stats.xp)

    counts = _daily_counts(db, today - timedelta(days=29), today)
    daily = [
        DailyPoint(
            date=(today - timedelta(days=29 - offset)).isoformat(),
            count=counts.get((today - timedelta(days=29 - offset)).isoformat(), 0),
        )
        for offset in range(30)
    ]

    heatmap_counts = _daily_counts(db, today - timedelta(days=111), today)
    heatmap = [
        DailyPoint(
            date=(today - timedelta(days=111 - offset)).isoformat(),
            count=heatmap_counts.get(
                (today - timedelta(days=111 - offset)).isoformat(), 0
            ),
        )
        for offset in range(112)
    ]

    mastery = MasteryOut(new=0, learning=0, young=0, mature=0)
    for card in cards:
        if card.state == "new" or card.reps == 0:
            mastery.new += 1
        elif card.state in ("learning", "relearning") or card.stability < 1:
            mastery.learning += 1
        elif card.stability < 21:
            mastery.young += 1
        else:
            mastery.mature += 1

    return StatsOut(
        cards_total=total,
        due_now=due_now,
        reviews_total=total_reviews,
        accuracy=accuracy,
        streak_days=stats.streak_days,
        longest_streak=stats.longest_streak,
        xp=stats.xp,
        level=level,
        level_progress=progress,
        level_target=target,
        daily_goal=stats.daily_goal,
        today_reviews=today_reviews,
        mistakes_count=mistakes_count,
        daily=daily,
        heatmap=heatmap,
        mastery=mastery,
    )


@router.get("/achievements", response_model=list[AchievementOut])
def achievements(db: Session = Depends(get_db)) -> list[AchievementOut]:
    stats = get_stats(db)
    now = datetime.now()
    today_start = datetime.combine(now.date(), time.min)
    today_reviews = (
        db.scalar(
            select(func.count(ReviewLog.id)).where(
                ReviewLog.reviewed_at >= today_start
            )
        )
        or 0
    )
    evaluate_achievements(db, stats, cards_total(db), today_reviews)
    db.commit()
    return [AchievementOut(**item) for item in achievement_payload(db)]
