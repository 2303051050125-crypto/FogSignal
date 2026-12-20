"""Geospatial calculation utilities (Haversine, corridor distance, location keys)."""

import math
from typing import Tuple


EARTH_RADIUS_KM = 6371.0088


def haversine_km(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    """Compute great-circle distance in kilometers between two WGS84 coordinates."""
    phi1 = math.radians(lat1)
    phi2 = math.radians(lat2)
    d_phi = math.radians(lat2 - lat1)
    d_lambda = math.radians(lon2 - lon1)

    a = (
        math.sin(d_phi / 2.0) ** 2
        + math.cos(phi1) * math.cos(phi2) * math.sin(d_lambda / 2.0) ** 2
    )
    c = 2.0 * math.atan2(math.sqrt(a), math.sqrt(max(0.0, 1.0 - a)))
    return EARTH_RADIUS_KM * c


def point_to_segment_distance_km(
    px: float, py: float, ax: float, ay: float, bx: float, by: float
) -> float:
    """Approximate minimum distance in km from point (px, py) to segment A(ax, ay)-B(bx, by).

    Uses equirectangular projection around segment midpoint, accurate for regional road corridors.
    """
    if ax == bx and ay == by:
        return haversine_km(px, py, ax, ay)

    mean_lat_rad = math.radians((ax + bx + px) / 3.0)
    km_per_deg_lat = 111.132
    km_per_deg_lon = max(1e-6, 111.320 * math.cos(mean_lat_rad))

    # Shift origin to A
    abx = (bx - ax) * km_per_deg_lat
    aby = (by - ay) * km_per_deg_lon
    apx = (px - ax) * km_per_deg_lat
    apy = (py - ay) * km_per_deg_lon

    ab_len_sq = abx * abx + aby * aby
    if ab_len_sq <= 1e-9:
        return math.hypot(apx, apy)

    t = max(0.0, min(1.0, (apx * abx + apy * aby) / ab_len_sq))
    closest_x = t * abx
    closest_y = t * aby
    return math.hypot(apx - closest_x, apy - closest_y)


def location_grid_key(latitude: float, longitude: float, precision: int = 2) -> str:
    """Generate a coarse spatial grid key (~1.1 km at precision=2) for DynamoDB grouping."""
    return f"{round(latitude, precision):.2f}:{round(longitude, precision):.2f}"


def validate_coordinates(latitude: float, longitude: float) -> Tuple[float, float]:
    """Validate latitude/longitude ranges and reject NaN/Inf."""
    if not (math.isfinite(latitude) and math.isfinite(longitude)):
        raise ValueError("Coordinates must be finite numbers.")
    if latitude < -90.0 or latitude > 90.0:
        raise ValueError("Latitude must be between -90 and 90 degrees.")
    if longitude < -180.0 or longitude > 180.0:
        raise ValueError("Longitude must be between -180 and 180 degrees.")
    return float(latitude), float(longitude)
