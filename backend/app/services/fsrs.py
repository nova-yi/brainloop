"""FSRS-4.5 间隔重复调度算法的纯函数实现。

参考：https://github.com/open-spaced-repetition/free-spaced-repetition-scheduler
参数使用 FSRS-4.5 的默认 19 个权重。
"""

from dataclasses import dataclass
from datetime import datetime, timedelta
from math import exp

DEFAULT_PARAMS: tuple[float, ...] = (
    0.40255,
    1.18385,
    3.173,
    15.69105,
    7.1949,
    0.5345,
    1.4604,
    0.0046,
    1.54575,
    0.1192,
    1.01925,
    1.9395,
    0.11,
    0.29605,
    2.2698,
    0.2315,
    2.9898,
    0.51655,
    0.6621,
)

DECAY = -0.5
FACTOR = 19 / 81
MIN_STABILITY = 0.1
MAX_STABILITY = 36500.0
MIN_DIFFICULTY = 1.0
MAX_DIFFICULTY = 10.0
AGAIN_MINUTES = 10


@dataclass(frozen=True)
class Scheduling:
    stability: float
    difficulty: float
    state: str
    due: datetime
    interval_days: float
    elapsed_days: int
    lapses: int


def _clamp(value: float, low: float, high: float) -> float:
    return max(low, min(high, value))


def retrievability(elapsed_days: float, stability: float) -> float:
    """经过 elapsed_days 天后仍能回忆起来的概率。"""
    if stability <= 0:
        return 0.0
    elapsed = max(0.0, float(elapsed_days))
    return (1 + FACTOR * elapsed / stability) ** DECAY


def initial_stability(rating: int, params: tuple[float, ...] = DEFAULT_PARAMS) -> float:
    return _clamp(params[rating - 1], MIN_STABILITY, MAX_STABILITY)


def initial_difficulty(rating: int, params: tuple[float, ...] = DEFAULT_PARAMS) -> float:
    value = params[4] - (rating - 3) * params[5]
    return _clamp(value, MIN_DIFFICULTY, MAX_DIFFICULTY)


def next_difficulty(
    difficulty: float,
    rating: int,
    params: tuple[float, ...] = DEFAULT_PARAMS,
) -> float:
    delta = -params[6] * (rating - 3)
    value = params[7] * initial_difficulty(4, params) + (1 - params[7]) * (
        difficulty + delta
    )
    return _clamp(value, MIN_DIFFICULTY, MAX_DIFFICULTY)


def next_recall_stability(
    difficulty: float,
    stability: float,
    retrievability_value: float,
    rating: int,
    params: tuple[float, ...] = DEFAULT_PARAMS,
) -> float:
    hard_penalty = params[15] if rating == 2 else 1.0
    easy_bonus = params[16] if rating == 4 else 1.0
    value = stability * (
        1
        + exp(params[8])
        * (11 - difficulty)
        * stability ** (-params[9])
        * (exp(params[10] * (1 - retrievability_value)) - 1)
        * hard_penalty
        * easy_bonus
    )
    return _clamp(value, MIN_STABILITY, MAX_STABILITY)


def next_forget_stability(
    difficulty: float,
    stability: float,
    retrievability_value: float,
    params: tuple[float, ...] = DEFAULT_PARAMS,
) -> float:
    value = (
        params[11]
        * difficulty ** (-params[12])
        * ((stability + 1) ** params[13] - 1)
        * exp(params[14] * (1 - retrievability_value))
    )
    return _clamp(value, MIN_STABILITY, MAX_STABILITY)


def schedule(
    *,
    stability: float,
    difficulty: float,
    state: str,
    reps: int,
    lapses: int,
    last_review: datetime | None,
    rating: int,
    now: datetime,
    params: tuple[float, ...] = DEFAULT_PARAMS,
) -> Scheduling:
    """根据本次评分计算下一次复习时间。

    rating: 1=忘记, 2=困难, 3=良好, 4=简单
    """
    if rating not in (1, 2, 3, 4):
        raise ValueError("rating 必须是 1-4")

    is_new = state == "new" or reps == 0 or stability <= 0
    if is_new:
        new_stability = initial_stability(rating, params)
        new_difficulty = initial_difficulty(rating, params)
        if rating == 1:
            return Scheduling(
                stability=new_stability,
                difficulty=new_difficulty,
                state="learning",
                due=now + timedelta(minutes=AGAIN_MINUTES),
                interval_days=AGAIN_MINUTES / 1440,
                elapsed_days=0,
                lapses=lapses,
            )
        return Scheduling(
            stability=new_stability,
            difficulty=new_difficulty,
            state="review",
            due=now + timedelta(days=new_stability),
            interval_days=new_stability,
            elapsed_days=0,
            lapses=lapses,
        )

    elapsed_days = 1
    if last_review is not None:
        elapsed_days = max(1, (now - last_review).days)

    retrievability_value = retrievability(elapsed_days, stability)
    new_difficulty = next_difficulty(difficulty, rating, params)

    if rating == 1:
        new_stability = min(
            next_forget_stability(
                difficulty, stability, retrievability_value, params
            ),
            stability,
        )
        return Scheduling(
            stability=new_stability,
            difficulty=new_difficulty,
            state="relearning",
            due=now + timedelta(minutes=AGAIN_MINUTES),
            interval_days=AGAIN_MINUTES / 1440,
            elapsed_days=elapsed_days,
            lapses=lapses + 1,
        )

    new_stability = next_recall_stability(
        difficulty, stability, retrievability_value, rating, params
    )
    return Scheduling(
        stability=new_stability,
        difficulty=new_difficulty,
        state="review",
        due=now + timedelta(days=new_stability),
        interval_days=new_stability,
        elapsed_days=elapsed_days,
        lapses=lapses,
    )


def preview_intervals(
    *,
    stability: float,
    difficulty: float,
    state: str,
    reps: int,
    last_review: datetime | None,
    now: datetime,
    params: tuple[float, ...] = DEFAULT_PARAMS,
) -> dict[str, float]:
    """返回四个评分对应的下次间隔（天），用于前端按钮提示。"""
    result: dict[str, float] = {}
    for rating in (1, 2, 3, 4):
        info = schedule(
            stability=stability,
            difficulty=difficulty,
            state=state,
            reps=reps,
            lapses=0,
            last_review=last_review,
            rating=rating,
            now=now,
            params=params,
        )
        result[str(rating)] = round(info.interval_days, 4)
    return result
