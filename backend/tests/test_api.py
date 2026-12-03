import os
import tempfile
from pathlib import Path

import pytest

DB_PATH = Path(tempfile.gettempdir()) / "brainloop_test.db"
if DB_PATH.exists():
    DB_PATH.unlink()

os.environ["DATABASE_URL"] = f"sqlite:///{DB_PATH.as_posix()}"
os.environ["LLM_API_KEY"] = ""

from fastapi.testclient import TestClient  # noqa: E402

from app.main import app  # noqa: E402


@pytest.fixture(scope="session")
def client():
    with TestClient(app) as test_client:
        yield test_client


def test_health_and_config(client: TestClient) -> None:
    health = client.get("/api/v1/health")
    assert health.status_code == 200
    assert health.json()["status"] == "ok"

    config = client.get("/api/v1/config")
    assert config.status_code == 200
    assert config.json()["llm_configured"] is False


def test_demo_data_seeded(client: TestClient) -> None:
    decks = client.get("/api/v1/decks").json()
    assert len(decks) == 19
    names = {deck["name"] for deck in decks}
    assert "AI 应用开发" in names
    assert "系统设计面试" in names
    assert "行为面试与项目表达" in names
    assert "算法面试高频" in names
    assert sum(deck["card_count"] for deck in decks) >= 190

    stats = client.get("/api/v1/stats/overview").json()
    assert stats["cards_total"] >= 190
    assert stats["streak_days"] >= 7
    assert stats["reviews_total"] > 0


def test_queue_and_review(client: TestClient) -> None:
    queue = client.get("/api/v1/review/queue?limit=5").json()
    assert queue
    item = queue[0]
    assert set(item["intervals"].keys()) == {"1", "2", "3", "4"}

    card = item["card"]
    response = client.post(
        f"/api/v1/review/{card['id']}", json={"rating": 3}
    )
    assert response.status_code == 200
    body = response.json()
    assert body["xp_gain"] == 10
    assert body["total_xp"] > 0
    assert body["card"]["reps"] == card["reps"] + 1
    assert body["card"]["last_review"] is not None


def test_card_crud_and_bulk(client: TestClient) -> None:
    deck = client.post(
        "/api/v1/decks", json={"name": "测试卡片集", "description": "临时"}
    )
    assert deck.status_code == 201
    deck_id = deck.json()["id"]

    created = client.post(
        "/api/v1/cards",
        json={"deck_id": deck_id, "front": "问题", "back": "答案"},
    )
    assert created.status_code == 201
    card_id = created.json()["id"]

    updated = client.patch(
        f"/api/v1/cards/{card_id}", json={"note": "补充说明"}
    )
    assert updated.status_code == 200
    assert updated.json()["note"] == "补充说明"

    bulk = client.post(
        "/api/v1/cards/bulk",
        json={
            "deck_id": deck_id,
            "cards": [
                {"front": "Q1", "back": "A1"},
                {"front": "Q2", "back": "A2"},
            ],
        },
    )
    assert bulk.status_code == 201
    assert len(bulk.json()) == 2

    assert client.delete(f"/api/v1/cards/{card_id}").status_code == 204
    assert client.delete(f"/api/v1/decks/{deck_id}").status_code == 204


def test_rule_generate(client: TestClient) -> None:
    text = "过拟合是指模型记住训练数据噪声，泛化变差。\n正则化：在损失函数中加入参数惩罚。"
    response = client.post(
        "/api/v1/ai/generate", json={"text": text, "max_cards": 5}
    )
    assert response.status_code == 200
    body = response.json()
    assert body["engine"] == "rule"
    assert len(body["items"]) >= 1
    assert body["items"][0]["front"]
    assert body["items"][0]["back"]


def test_achievements_unlocked(client: TestClient) -> None:
    response = client.get("/api/v1/stats/achievements")
    assert response.status_code == 200
    items = response.json()
    assert any(item["code"] == "first_review" and item["unlocked"] for item in items)
    assert any(item["code"] == "streak_7" and item["unlocked"] for item in items)


def test_mistake_book_flow(client: TestClient) -> None:
    cards = client.get("/api/v1/cards?page_size=200").json()["items"]
    card = next(item for item in cards if not item["in_mistake_book"])

    wrong = client.post(f"/api/v1/review/{card['id']}", json={"rating": 1})
    assert wrong.status_code == 200
    assert wrong.json()["card"]["in_mistake_book"] is True

    mistakes = client.get("/api/v1/mistakes").json()
    assert mistakes["total"] >= 1
    assert any(item["card"]["id"] == card["id"] for item in mistakes["items"])

    session = client.get("/api/v1/review/queue?mistakes_only=true&limit=100").json()
    assert any(item["card"]["id"] == card["id"] for item in session)

    first_good = client.post(f"/api/v1/review/{card['id']}", json={"rating": 3})
    assert first_good.json()["card"]["in_mistake_book"] is True
    assert first_good.json()["card"]["recovery_streak"] == 1

    second_good = client.post(f"/api/v1/review/{card['id']}", json={"rating": 3})
    assert second_good.json()["left_mistakes"] is True
    assert second_good.json()["card"]["in_mistake_book"] is False

    remaining = client.get("/api/v1/mistakes").json()
    assert not any(item["card"]["id"] == card["id"] for item in remaining["items"])


def test_csv_export_import(client: TestClient) -> None:
    deck = client.post("/api/v1/decks", json={"name": "CSV 测试集"}).json()
    deck_id = deck["id"]
    client.post(
        "/api/v1/cards/bulk",
        json={
            "deck_id": deck_id,
            "cards": [{"front": "Q1", "back": "A1", "tags": ["x"]}],
        },
    )

    exported = client.get(f"/api/v1/cards/export?deck_id={deck_id}")
    assert exported.status_code == 200
    assert "front,back,note,tags" in exported.text
    assert "Q1,A1" in exported.text

    content = (
        "front,back,note,tags\n"
        "Q2,A2,note2,tag1;tag2\n"
        "Q3,A3,,\n"
        ",\n"
    )
    imported = client.post(
        "/api/v1/cards/import",
        json={"deck_id": deck_id, "content": content},
    )
    assert imported.status_code == 201
    assert imported.json() == {"imported": 2, "skipped": 1}

    cards = client.get(f"/api/v1/cards?deck_id={deck_id}").json()
    assert cards["total"] == 3
    assert any(card["tags"] == ["tag1", "tag2"] for card in cards["items"])


