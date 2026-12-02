from sqlalchemy import func, select
from sqlalchemy.orm import Session

from ..models import Achievement, UserStats

XP_BY_RATING = {1: 2, 2: 6, 3: 10, 4: 12}

ACHIEVEMENTS = [
    {
        "code": "first_review",
        "title": "初次复习",
        "description": "完成第一张卡片",
        "icon": "spark",
    },
    {
        "code": "reviews_100",
        "title": "百炼成钢",
        "description": "累计复习 100 次",
        "icon": "bolt",
    },
    {
        "code": "reviews_500",
        "title": "学习机器",
        "description": "累计复习 500 次",
        "icon": "gear",
    },
    {
        "code": "streak_3",
        "title": "三日不辍",
        "description": "连续学习 3 天",
        "icon": "flame",
    },
    {
        "code": "streak_7",
        "title": "一周火力",
        "description": "连续学习 7 天",
        "icon": "flame",
    },
    {
        "code": "streak_30",
        "title": "月度坚持",
        "description": "连续学习 30 天",
        "icon": "trophy",
    },
    {
        "code": "cards_50",
        "title": "卡片收藏家",
        "description": "创建 50 张卡片",
        "icon": "cards",
    },
    {
        "code": "cards_200",
        "title": "知识建筑师",
        "description": "创建 200 张卡片",
        "icon": "cards",
    },
    {
        "code": "level_5",
        "title": "稳步进阶",
        "description": "达到 5 级",
        "icon": "star",
    },
    {
        "code": "daily_20",
        "title": "专注时刻",
        "description": "一天完成 20 次复习",
        "icon": "spark",
    },
]


def xp_for_rating(rating: int) -> int:
    return XP_BY_RATING.get(rating, 2)


def level_info(xp: int) -> tuple[int, int, int]:
    """返回 (等级, 当前等级内经验, 升到下一级所需经验)。"""
    level = 1
    remaining = max(0, xp)
    need = 100
    while remaining >= need:
        remaining -= need
        level += 1
        need = 100 + (level - 1) * 50
    return level, remaining, need


def update_streak(stats: UserStats, today) -> None:
    if stats.last_study_date == today:
        return
    if stats.last_study_date is not None and (today - stats.last_study_date).days == 1:
        stats.streak_days += 1
    else:
        stats.streak_days = 1
    stats.last_study_date = today
    stats.longest_streak = max(stats.longest_streak, stats.streak_days)


def evaluate_achievements(
    db: Session,
    stats: UserStats,
    cards_total: int,
    today_reviews: int,
) -> list[str]:
    level, _, _ = level_info(stats.xp)
    conditions = {
        "first_review": stats.total_reviews >= 1,
        "reviews_100": stats.total_reviews >= 100,
        "reviews_500": stats.total_reviews >= 500,
        "streak_3": stats.streak_days >= 3,
        "streak_7": stats.streak_days >= 7,
        "streak_30": stats.streak_days >= 30,
        "cards_50": cards_total >= 50,
        "cards_200": cards_total >= 200,
        "level_5": level >= 5,
        "daily_20": today_reviews >= 20,
    }
    unlocked = set(db.scalars(select(Achievement.code)).all())
    newly: list[str] = []
    for item in ACHIEVEMENTS:
        code = item["code"]
        if code in unlocked or not conditions.get(code):
            continue
        db.add(Achievement(code=code))
        newly.append(code)
    return newly


def achievement_payload(db: Session) -> list[dict]:
    rows = {row.code: row for row in db.scalars(select(Achievement)).all()}
    payload = []
    for item in ACHIEVEMENTS:
        row = rows.get(item["code"])
        payload.append(
            {
                **item,
                "unlocked": row is not None,
                "unlocked_at": row.unlocked_at if row else None,
            }
        )
    return payload


def cards_total(db: Session) -> int:
    from ..models import Card

    return db.scalar(select(func.count(Card.id))) or 0
