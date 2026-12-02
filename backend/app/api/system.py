from fastapi import APIRouter

from ..config import settings
from ..schemas import ConfigOut, HealthOut

router = APIRouter(tags=["system"])


@router.get("/health", response_model=HealthOut)
def health() -> HealthOut:
    return HealthOut(app=settings.app_name)


@router.get("/config", response_model=ConfigOut)
def config() -> ConfigOut:
    return ConfigOut(
        llm_configured=settings.llm_configured,
        llm_model=settings.llm_model,
        daily_goal=settings.daily_goal,
    )
