from __future__ import annotations

import asyncio
from abc import ABC, abstractmethod

from google.cloud import firestore

from app.config import Settings
from app.demo_data import initial_state
from app.domain import ScenarioState


class ScenarioStore(ABC):
    @abstractmethod
    async def get(self) -> ScenarioState: ...

    @abstractmethod
    async def save(self, state: ScenarioState) -> ScenarioState: ...

    @abstractmethod
    async def reset(self) -> ScenarioState: ...


class MemoryScenarioStore(ScenarioStore):
    def __init__(self) -> None:
        self._state = initial_state()
        self._lock = asyncio.Lock()

    async def get(self) -> ScenarioState:
        async with self._lock:
            return self._state.model_copy(deep=True)

    async def save(self, state: ScenarioState) -> ScenarioState:
        async with self._lock:
            self._state = state.model_copy(deep=True)
            return self._state.model_copy(deep=True)

    async def reset(self) -> ScenarioState:
        async with self._lock:
            self._state = initial_state()
            return self._state.model_copy(deep=True)


class FirestoreScenarioStore(ScenarioStore):
    def __init__(self, project: str) -> None:
        self.client = firestore.AsyncClient(project=project)
        self.ref = self.client.collection("demo_scenarios").document("priya-us-grad-2026")

    async def get(self) -> ScenarioState:
        snapshot = await self.ref.get()
        if not snapshot.exists:
            return await self.reset()
        return ScenarioState.model_validate(snapshot.to_dict())

    async def save(self, state: ScenarioState) -> ScenarioState:
        await self.ref.set(state.model_dump(mode="json"))
        return state

    async def reset(self) -> ScenarioState:
        state = initial_state()
        state.integrations["storage"] = {"backend": "firestore"}
        await self.save(state)
        return state


def build_store(settings: Settings) -> ScenarioStore:
    if settings.state_backend.lower() == "firestore":
        return FirestoreScenarioStore(settings.google_cloud_project)
    return MemoryScenarioStore()

