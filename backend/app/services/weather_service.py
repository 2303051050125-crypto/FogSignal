"""Optional external weather context fetcher (strictly labelled as external_weather)."""

from typing import Any, Dict, Optional
import httpx

from app.config.settings import Settings
from app.utils.logging_config import get_logger

logger = get_logger("fogsignal.services.weather")


def fetch_external_weather_context(
    latitude: float, longitude: float, settings: Settings
) -> Optional[Dict[str, Any]]:
    """Fetch basic meteorological context (humidity, temp) from Open-Meteo if enabled."""
    if not settings.enable_external_weather:
        return None
    try:
        url = (
            "https://api.open-meteo.com/v1/forecast"
            f"?latitude={latitude}&longitude={longitude}"
            "&current=temperature_2m,relative_humidity_2m,visibility"
        )
        resp = httpx.get(url, timeout=3.0)
        resp.raise_for_status()
        current = resp.json().get("current", {})
        return {
            "source": "external_weather",
            "provider": "open-meteo",
            "temperatureC": current.get("temperature_2m"),
            "humidityPct": current.get("relative_humidity_2m"),
            "providerVisibilityM": current.get("visibility"),
        }
    except Exception as exc:
        logger.info("External weather lookup skipped", extra={"extra_data": {"reason": str(exc)}})
        return None
