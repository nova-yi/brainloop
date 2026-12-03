from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field


class HealthOut(BaseModel):
    status: str = "ok"
    app: str


class ConfigOut(BaseModel):
    llm_configured: bool
    llm_model: str
    daily_goal: int


class DeckCreate(BaseModel):
    name: str = Field(min_length=1, max_length=120)
    description: str = ""
    color: str = "violet"


class DeckUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=120)
    description: str | None = None
    color: str | None = None


class DeckOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    description: str
    color: str
    created_at: datetime
    card_count: int = 0
    due_count: int = 0
    mastered_count: int = 0


class CardCreate(BaseModel):
    deck_id: int
    front: str = Field(min_length=1)
    back: str = Field(min_length=1)
    note: str = ""
    tags: list[str] = []


class CardUpdate(BaseModel):
    front: str | None = Field(default=None, min_length=1)
    back: str | None = Field(default=None, min_length=1)
    note: str | None = None
    tags: list[str] | None = None


class CardOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    deck_id: int
    front: str
    back: str
    note: str = ""
    tags: list[str] = []
    state: str
    due: datetime
    stability: float
    difficulty: float
    reps: int
    lapses: int
    wrong_count: int = 0
    recovery_streak: int = 0
    in_mistake_book: bool = False
    last_review: datetime | None = None
    created_at: datetime


class CardBulkItem(BaseModel):
    front: str = Field(min_length=1)
    back: str = Field(min_length=1)
    note: str = ""
    tags: list[str] = []


class CardListOut(BaseModel):
    items: list[CardOut]
    total: int
    page: int
    page_size: int


class CardBulkCreate(BaseModel):
    deck_id: int
    cards: list[CardBulkItem] = Field(min_length=1)


class CardImportRequest(BaseModel):
    deck_id: int
    content: str = Field(min_length=1)


class CardImportResult(BaseModel):
    imported: int
    skipped: int


class QueueItem(BaseModel):
    card: CardOut
    deck_name: str
    intervals: dict[str, float]


class ReviewRequest(BaseModel):
    rating: int = Field(ge=1, le=4)


class MistakeItem(BaseModel):
    card: CardOut
    deck_name: str
    wrong_count: int
    recovery_streak: int
    last_wrong_at: datetime | None = None


class MistakesOut(BaseModel):
    total: int
    due_now: int
    items: list[MistakeItem]


class AchievementOut(BaseModel):
    code: str
    title: str
    description: str
    icon: str
    unlocked: bool
    unlocked_at: datetime | None = None


class ReviewResult(BaseModel):
    card: CardOut
    xp_gain: int
    total_xp: int
    level: int
    level_progress: int
    level_target: int
    streak_days: int
    unlocked: list[AchievementOut] = []
    left_mistakes: bool = False


class DailyPoint(BaseModel):
    date: str
    count: int


class MasteryOut(BaseModel):
    new: int
    learning: int
    young: int
    mature: int


class StatsOut(BaseModel):
    cards_total: int
    due_now: int
    reviews_total: int
    accuracy: float
    streak_days: int
    longest_streak: int
    xp: int
    level: int
    level_progress: int
    level_target: int
    daily_goal: int
    today_reviews: int
    mistakes_count: int = 0
    daily: list[DailyPoint]
    heatmap: list[DailyPoint]
    mastery: MasteryOut


class GenerateRequest(BaseModel):
    text: str = Field(min_length=1)
    max_cards: int = Field(default=10, ge=1, le=50)


class GeneratedCard(BaseModel):
    front: str
    back: str
    tags: list[str] = []


class GenerateResult(BaseModel):
    engine: str
    items: list[GeneratedCard]


class ExplainRequest(BaseModel):
    card_id: int


class ExplainResult(BaseModel):
    text: str
    engine: str
