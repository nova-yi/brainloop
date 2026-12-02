from datetime import datetime, timedelta

from app.services.fsrs import (
    initial_difficulty,
    initial_stability,
    retrievability,
    schedule,
)

NOW = datetime(2026, 12, 2, 9, 0, 0)


def test_new_card_intervals_increase_with_rating() -> None:
    intervals = [
        schedule(
            stability=0,
            difficulty=0,
            state="new",
            reps=0,
            lapses=0,
            last_review=None,
            rating=rating,
            now=NOW,
        ).interval_days
        for rating in (1, 2, 3, 4)
    ]
    assert intervals == sorted(intervals)
    assert intervals[0] < intervals[1] < intervals[2] < intervals[3]
    assert intervals[0] < 1 / 24


def test_retrievability_decreases_over_time() -> None:
    assert retrievability(0, 10) == 1.0
    assert retrievability(1, 10) > retrievability(10, 10)
    assert retrievability(10, 10) > retrievability(100, 10)


def test_again_reduces_stability_and_reschedules_soon() -> None:
    result = schedule(
        stability=10.0,
        difficulty=5.0,
        state="review",
        reps=3,
        lapses=0,
        last_review=NOW - timedelta(days=5),
        rating=1,
        now=NOW,
    )
    assert result.stability <= 10.0
    assert result.lapses == 1
    assert result.state == "relearning"
    assert result.due == NOW + timedelta(minutes=10)


def test_good_increases_stability() -> None:
    result = schedule(
        stability=10.0,
        difficulty=5.0,
        state="review",
        reps=3,
        lapses=0,
        last_review=NOW - timedelta(days=5),
        rating=3,
        now=NOW,
    )
    assert result.stability > 10.0
    assert result.state == "review"
    assert result.due > NOW


def test_difficulty_bounds() -> None:
    for rating in (1, 2, 3, 4):
        stability = initial_stability(rating)
        difficulty = initial_difficulty(rating)
        assert stability > 0
        assert 1.0 <= difficulty <= 10.0
