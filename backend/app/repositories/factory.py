"""Repository factory selecting MemoryRepository or DynamoDBRepository."""

from functools import lru_cache

from app.config.settings import Settings, get_settings
from app.repositories.base import BaseRepository
from app.repositories.memory_repo import MemoryRepository


@lru_cache
def _get_memory_repo(seed_demo: bool) -> MemoryRepository:
    return MemoryRepository(seed_demo=seed_demo)


def get_repository(settings: Settings | None = None) -> BaseRepository:
    cfg = settings or get_settings()
    if cfg.use_aws:
        from app.repositories.dynamodb_repo import DynamoDBRepository

        return DynamoDBRepository(cfg)
    return _get_memory_repo(seed_demo=cfg.use_mock_data)


def reset_memory_repo_for_tests() -> None:
    _get_memory_repo.cache_clear()
