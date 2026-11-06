"""LLM provider abstraction used by replay and the llm_judge evaluator.

Providers:
  mock    deterministic, offline - demos and tests
  openai  any OpenAI-compatible /chat/completions endpoint (OpenAI, Azure, vLLM, Ollama, ...)
"""
import json
import time
from dataclasses import dataclass
from typing import Any, Protocol

import httpx
from fastapi import HTTPException

from ..config import get_settings


@dataclass
class Completion:
    text: str
    input_tokens: int
    output_tokens: int
    latency_ms: float


class Provider(Protocol):
    def complete(self, model: str, messages: list[dict], temperature: float | None) -> Completion: ...


def _tok(text: str) -> int:
    return max(1, len(text) // 4)


class MockProvider:
    def complete(self, model: str, messages: list[dict], temperature: float | None) -> Completion:
        t0 = time.perf_counter()
        system = next((m["content"] for m in messages if m.get("role") == "system"), "")
        user = next((m["content"] for m in reversed(messages) if m.get("role") == "user"), "")
        prompt = " ".join(str(m.get("content", "")) for m in messages)
        if "You are an evaluator" in system:  # llm_judge protocol
            text = json.dumps({"score": 1.0 if "output:" in user.lower() and user.strip() else 0.0,
                               "reason": "mock judge"})
        else:
            tag = f" ({system[:40]})" if system else ""
            text = f"[{model}]{tag} {str(user)[:200]}"
        return Completion(text, _tok(prompt), _tok(text), (time.perf_counter() - t0) * 1000)


class OpenAICompatProvider:
    def complete(self, model: str, messages: list[dict], temperature: float | None) -> Completion:
        s = get_settings()
        if not s.replay_api_key:
            raise HTTPException(503, "Replay provider not configured (AGENTSCOPE_REPLAY_API_KEY)")
        body: dict[str, Any] = {"model": model, "messages": messages}
        if temperature is not None:
            body["temperature"] = temperature
        t0 = time.perf_counter()
        try:
            r = httpx.post(
                f"{s.replay_base_url.rstrip('/')}/chat/completions",
                json=body,
                headers={"Authorization": f"Bearer {s.replay_api_key}"},
                timeout=s.replay_timeout_s,
            )
            r.raise_for_status()
            data = r.json()
        except (httpx.HTTPError, ValueError) as e:
            raise HTTPException(502, f"Provider error: {e}") from e
        usage = data.get("usage") or {}
        text = (data.get("choices") or [{}])[0].get("message", {}).get("content") or ""
        return Completion(
            text, usage.get("prompt_tokens", 0), usage.get("completion_tokens", 0),
            (time.perf_counter() - t0) * 1000,
        )


def get_provider() -> Provider:
    return OpenAICompatProvider() if get_settings().replay_provider == "openai" else MockProvider()


def extract_messages(value: Any) -> list[dict]:
    """Normalise a recorded LLM input into chat messages."""
    if isinstance(value, dict) and isinstance(value.get("messages"), list):
        return [m for m in value["messages"] if isinstance(m, dict)]
    if isinstance(value, list) and all(isinstance(m, dict) for m in value) and value:
        return value
    if isinstance(value, str):
        return [{"role": "user", "content": value}]
    raise HTTPException(422, "Span input is not replayable (expected messages or text)")


def output_text(value: Any) -> str:
    if isinstance(value, str):
        return value
    if isinstance(value, dict):
        for k in ("content", "text", "output"):
            if isinstance(value.get(k), str):
                return value[k]
    return json.dumps(value, default=str) if value is not None else ""


def apply_system_prompt(messages: list[dict], system_prompt: str | None) -> list[dict]:
    if system_prompt is None:
        return messages
    rest = [m for m in messages if m.get("role") != "system"]
    return [{"role": "system", "content": system_prompt}, *rest]
