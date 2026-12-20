import {
  FOG_INTENSITY_OPTIONS,
  ROAD_CONDITION_OPTIONS,
  VISIBILITY_OPTIONS,
} from '../constants/fogOptions'

export function formatVisibility(value) {
  const found = VISIBILITY_OPTIONS.find((v) => v.value === value)
  return found ? found.label : value
}

export function formatVisibilityShort(value) {
  const found = VISIBILITY_OPTIONS.find((v) => v.value === value)
  return found ? found.short : value
}

export function formatIntensity(value) {
  const found = FOG_INTENSITY_OPTIONS.find((v) => v.value === value)
  return found ? found.label : value
}

export function formatRoadCondition(value) {
  const found = ROAD_CONDITION_OPTIONS.find((v) => v.value === value)
  return found ? found.label : value
}

export function formatRelativeTime(isoString) {
  if (!isoString) return 'Unknown'
  const date = new Date(isoString)
  const diffSec = Math.max(0, Math.floor((Date.now() - date.getTime()) / 1000))
  if (diffSec < 60) return 'Just now'
  const mins = Math.floor(diffSec / 60)
  if (mins < 60) return `${mins}m ago`
  const hrs = Math.floor(mins / 60)
  if (hrs < 24) return `${hrs}h ago`
  const days = Math.floor(hrs / 24)
  return `${days}d ago`
}

export function formatTimestamp(isoString) {
  if (!isoString) return '—'
  return new Date(isoString).toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

export function formatDataSource(source) {
  const map = {
    community_report: 'Community Report',
    demo_seed: 'Seeded Demo Data',
    verified_moderator: 'Moderator Verified',
    ai_risk_engine: 'AI Risk Engine',
    external_weather: 'External Weather',
  }
  return map[source] || source || 'Community Report'
}
