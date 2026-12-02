import re

from ..config import settings
from .llm import LLMError, chat_json

SYSTEM_PROMPT = """你是一名学习卡片设计专家。请把用户提供的笔记拆成原子化问答卡片。
严格输出 JSON，不要输出多余文字：
{"cards": [{"front": "问题", "back": "答案", "tags": ["标签1", "标签2"]}]}
要求：
1. 每张卡片只考查一个知识点，问题清晰、答案简洁。
2. 使用中文提问，保留必要的英文术语。
3. 不要编造笔记中没有的信息。
4. 标签 1-3 个，短小。"""

USER_TEMPLATE = """请从下面的笔记中提取最多 {max_cards} 张卡片：

{text}"""

LINE_PREFIX = re.compile(r"^\s*(?:[-*•]|\d+[.、)])\s*")
COLON_SPLIT = re.compile(r"^(.{2,60}?)\s*[：:]\s*(.+)$")
DEFINITION = re.compile(r"^(.{2,40}?)(?:是|指|表示|意味着|定义为)(.+)$")
QA_QUESTION = re.compile(r"^Q\s*[：:]\s*(.+)$", re.IGNORECASE)
QA_ANSWER = re.compile(r"^A\s*[：:]\s*(.+)$", re.IGNORECASE)


def _clean(line: str) -> str:
    return LINE_PREFIX.sub("", line).strip()


def _short(text: str, limit: int = 18) -> str:
    return text if len(text) <= limit else f"{text[:limit]}…"


def _tags_for(term: str) -> list[str]:
    if re.fullmatch(r"[A-Za-z0-9\- ]{2,24}", term):
        return [term.lower()]
    return []


def _normalize_items(raw: object) -> list[dict]:
    items: list[dict] = []
    if not isinstance(raw, list):
        return items
    for entry in raw:
        if not isinstance(entry, dict):
            continue
        front = str(entry.get("front", "")).strip()
        back = str(entry.get("back", "")).strip()
        if not front or not back:
            continue
        tags = entry.get("tags") or []
        tags = [str(tag).strip() for tag in tags if str(tag).strip()][:3]
        items.append({"front": front, "back": back, "tags": tags})
    return items


def rule_generate(text: str, max_cards: int) -> list[dict]:
    cards: list[dict] = []
    seen: set[str] = set()

    def add(front: str, back: str, tags: list[str]) -> None:
        key = front.lower()
        if key in seen or not front or not back:
            return
        seen.add(key)
        cards.append({"front": front, "back": back, "tags": tags})

    blocks = [block for block in re.split(r"\n\s*\n", text.strip()) if block.strip()]
    for block in blocks:
        lines = [line.strip() for line in block.splitlines() if line.strip()]
        index = 0
        while index + 1 < len(lines):
            question = QA_QUESTION.match(lines[index])
            answer = QA_ANSWER.match(lines[index + 1])
            if question and answer:
                add(question.group(1).strip(), answer.group(1).strip(), [])
                index += 2
            else:
                break
        if index > 0:
            continue

        for raw_line in lines:
            line = _clean(raw_line)
            if len(line) < 4:
                continue
            colon = COLON_SPLIT.match(line)
            if colon:
                term, definition = colon.group(1).strip(), colon.group(2).strip()
                if len(definition) >= 4:
                    add(f"{term} 是什么？", definition, _tags_for(term))
                    continue
            definition = DEFINITION.match(line)
            if definition and len(definition.group(2).strip()) >= 4:
                term = definition.group(1).strip()
                add(f"{term} 是什么？", line, _tags_for(term))
                continue
            if len(line) >= 8:
                add(f"请回忆：{_short(line)}", line, _tags_for(line[:16]))

    if not cards:
        for sentence in re.split(r"(?<=[。！？!?])\s*", text.strip()):
            sentence = sentence.strip()
            if len(sentence) >= 8:
                add(f"请回忆：{_short(sentence)}", sentence, [])

    return cards[:max_cards]


def generate_cards(text: str, max_cards: int) -> tuple[str, list[dict]]:
    if settings.llm_configured:
        try:
            data = chat_json(
                SYSTEM_PROMPT,
                USER_TEMPLATE.format(max_cards=max_cards, text=text[:6000]),
            )
            items = _normalize_items(data.get("cards"))
            if items:
                return "llm", items[:max_cards]
        except LLMError:
            pass
    return "rule", rule_generate(text, max_cards)


def explain_card(front: str, back: str, note: str = "") -> tuple[str, str]:
    if settings.llm_configured:
        try:
            data = chat_json(
                "你是一名耐心的学习教练。请用中文解释这张卡片，输出 JSON："
                '{"explanation": "200 字以内的讲解，包含直觉、例子和记忆钩子"}',
                f"问题：{front}\n答案：{back}\n补充笔记：{note or '无'}",
            )
            text = str(data.get("explanation", "")).strip()
            if text:
                return text, "llm"
        except LLMError:
            pass

    parts = [f"答案：{back}"]
    if note:
        parts.append(f"补充：{note}")
    parts.append(
        "记忆建议：先用自己的话复述一遍，再对照答案；如果卡住了，把知识点拆成更小的问答重新建卡。"
    )
    return "\n\n".join(parts), "rule"
