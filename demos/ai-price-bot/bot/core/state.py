"""Состояние диалога пользователя в памяти (не зависит от мессенджера)."""

from __future__ import annotations

from dataclasses import dataclass, field
from typing import Any


@dataclass
class UserSession:
    """Контекст текущего шага пользователя (калькулятор, заявка, отзыв, последний расчёт)."""

    niche_id: str = "kitchen"
    mode: str = "idle"  # idle | calc_unit | calc_step1 | calc_step2 | calc_step3 | lead_name | lead_contact | review_comment | review_contact | escalation_contact
    calc_params: dict[str, Any] = field(default_factory=dict)
    last_estimate: Any = None
    last_question: str = ""
    draft_name: str = ""
    draft_contact: str = ""
    draft_rating: int = 0
    draft_comment: str = ""
    draft_source_type: str = "lead"


class SessionStore:
    """Хранилище сессий пользователей по ключу (channel, user_id)."""

    def __init__(self) -> None:
        self._sessions: dict[tuple[str, int], UserSession] = {}

    def get(self, channel: str, user_id: int, default_niche: str = "kitchen") -> UserSession:
        key = (channel, int(user_id))
        if key not in self._sessions:
            self._sessions[key] = UserSession(niche_id=default_niche)
        return self._sessions[key]

    def reset_flow(self, channel: str, user_id: int, default_niche: str = "kitchen") -> UserSession:
        session = self.get(channel, user_id, default_niche=default_niche)
        session.mode = "idle"
        session.calc_params = {}
        session.draft_name = ""
        session.draft_contact = ""
        session.draft_rating = 0
        session.draft_comment = ""
        session.draft_source_type = "lead"
        return session
