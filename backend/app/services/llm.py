import json
import re

import httpx

from ..config import settings


class LLMError(RuntimeError):
    pass


def _extract_json(content: str) -> dict:
    text = content.strip()
    text = re.sub(r"^```(?:json)?\s*", "", text)
    text = re.sub(r"\s*```$", "", text)
    start = text.find("{")
    end = text.rfind("}")
    if start == -1 or end == -1:
        raise LLMError("模型返回内容不是合法 JSON")
    try:
        return json.loads(text[start : end + 1])
    except json.JSONDecodeError as exc:
        raise LLMError("模型返回 JSON 解析失败") from exc


def chat_json(system_prompt: str, user_prompt: str) -> dict:
    if not settings.llm_configured:
        raise LLMError("未配置 LLM_API_KEY")

    url = f"{settings.llm_base_url.rstrip('/')}/chat/completions"
    payload = {
        "model": settings.llm_model,
        "messages": [
            {"role": "system", "content": system_prompt},
            {"role": "user", "content": user_prompt},
        ],
        "temperature": 0.3,
        "stream": False,
    }
    headers = {
        "Authorization": f"Bearer {settings.llm_api_key}",
        "Content-Type": "application/json",
    }
    try:
        response = httpx.post(
            url, json=payload, headers=headers, timeout=settings.llm_timeout
        )
        response.raise_for_status()
    except httpx.HTTPError as exc:
        raise LLMError(f"LLM 请求失败: {exc}") from exc

    try:
        content = response.json()["choices"][0]["message"]["content"]
    except (KeyError, IndexError) as exc:
        raise LLMError("LLM 返回结构异常") from exc
    return _extract_json(content)
