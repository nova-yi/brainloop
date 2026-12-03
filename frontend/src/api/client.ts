const BASE = "/api/v1";

export interface Deck {
  id: number;
  name: string;
  description: string;
  color: string;
  created_at: string;
  card_count: number;
  due_count: number;
  mastered_count: number;
}

export interface Card {
  id: number;
  deck_id: number;
  front: string;
  back: string;
  note: string;
  tags: string[];
  state: string;
  due: string;
  stability: number;
  difficulty: number;
  reps: number;
  lapses: number;
  wrong_count: number;
  recovery_streak: number;
  in_mistake_book: boolean;
  last_review: string | null;
  created_at: string;
}

export interface CardList {
  items: Card[];
  total: number;
  page: number;
  page_size: number;
}

export interface QueueItem {
  card: Card;
  deck_name: string;
  intervals: Record<string, number>;
}

export interface Achievement {
  code: string;
  title: string;
  description: string;
  icon: string;
  unlocked: boolean;
  unlocked_at: string | null;
}

export interface ReviewResult {
  card: Card;
  xp_gain: number;
  total_xp: number;
  level: number;
  level_progress: number;
  level_target: number;
  streak_days: number;
  unlocked: Achievement[];
  left_mistakes: boolean;
}

export interface MistakeItem {
  card: Card;
  deck_name: string;
  wrong_count: number;
  recovery_streak: number;
  last_wrong_at: string | null;
}

export interface MistakesResult {
  total: number;
  due_now: number;
  items: MistakeItem[];
}

export interface DailyPoint {
  date: string;
  count: number;
}

export interface Mastery {
  new: number;
  learning: number;
  young: number;
  mature: number;
}

export interface Stats {
  cards_total: number;
  due_now: number;
  reviews_total: number;
  accuracy: number;
  streak_days: number;
  longest_streak: number;
  xp: number;
  level: number;
  level_progress: number;
  level_target: number;
  daily_goal: number;
  today_reviews: number;
  mistakes_count: number;
  daily: DailyPoint[];
  heatmap: DailyPoint[];
  mastery: Mastery;
}

export interface AppConfig {
  llm_configured: boolean;
  llm_model: string;
  daily_goal: number;
}

export interface GenerateResult {
  engine: string;
  items: { front: string; back: string; tags: string[] }[];
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${BASE}${path}`, {
    headers: { "Content-Type": "application/json" },
    ...init,
  });
  if (!response.ok) {
    let detail = response.statusText;
    try {
      const data = await response.json();
      detail = typeof data.detail === "string" ? data.detail : detail;
    } catch {
      // ignore
    }
    throw new Error(detail);
  }
  if (response.status === 204) {
    return undefined as T;
  }
  return (await response.json()) as T;
}

function qs(params: Record<string, string | number | undefined>): string {
  const search = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== "") {
      search.set(key, String(value));
    }
  });
  const text = search.toString();
  return text ? `?${text}` : "";
}

export const api = {
  config: () => request<AppConfig>("/config"),

  decks: () => request<Deck[]>("/decks"),

  deck: (id: number) => request<Deck>(`/decks/${id}`),

  createDeck: (payload: { name: string; description?: string; color?: string }) =>
    request<Deck>("/decks", { method: "POST", body: JSON.stringify(payload) }),

  deleteDeck: (id: number) => request<void>(`/decks/${id}`, { method: "DELETE" }),

  cards: (params: { deck_id?: number; q?: string; page?: number; page_size?: number }) =>
    request<CardList>(`/cards${qs(params)}`),

  createCard: (payload: {
    deck_id: number;
    front: string;
    back: string;
    note?: string;
    tags?: string[];
  }) => request<Card>("/cards", { method: "POST", body: JSON.stringify(payload) }),

  deleteCard: (id: number) => request<void>(`/cards/${id}`, { method: "DELETE" }),

  bulkCards: (
    payload: {
      front: string;
      back: string;
      note?: string;
      tags?: string[];
    }[],
    deckId: number,
  ) =>
    request<Card[]>("/cards/bulk", {
      method: "POST",
      body: JSON.stringify({ deck_id: deckId, cards: payload }),
    }),

  exportUrl: (deckId?: number) =>
    `${BASE}/cards/export${deckId ? `?deck_id=${deckId}` : ""}`,

  importCards: (deckId: number, content: string) =>
    request<{ imported: number; skipped: number }>("/cards/import", {
      method: "POST",
      body: JSON.stringify({ deck_id: deckId, content }),
    }),

  queue: (deckId?: number, limit = 50, mistakesOnly = false) =>
    request<QueueItem[]>(
      `/review/queue${qs({
        deck_id: deckId,
        limit,
        mistakes_only: mistakesOnly ? "true" : undefined,
      })}`,
    ),

  mistakes: () => request<MistakesResult>("/mistakes"),

  review: (cardId: number, rating: number) =>
    request<ReviewResult>(`/review/${cardId}`, {
      method: "POST",
      body: JSON.stringify({ rating }),
    }),

  stats: () => request<Stats>("/stats/overview"),

  achievements: () => request<Achievement[]>("/stats/achievements"),

  generate: (text: string, maxCards: number) =>
    request<GenerateResult>("/ai/generate", {
      method: "POST",
      body: JSON.stringify({ text, max_cards: maxCards }),
    }),

  explain: (cardId: number) =>
    request<{ text: string; engine: string }>("/ai/explain", {
      method: "POST",
      body: JSON.stringify({ card_id: cardId }),
    }),
};
