export const VISIBILITY_OPTIONS = [
  { value: 'lt_50m', label: 'Less than 50 metres', short: '< 50m' },
  { value: '50_100m', label: '50–100 metres', short: '50–100m' },
  { value: '100_200m', label: '100–200 metres', short: '100–200m' },
  { value: '200_500m', label: '200–500 metres', short: '200–500m' },
  { value: 'gt_500m', label: 'Greater than 500 metres', short: '> 500m' },
]

export const FOG_INTENSITY_OPTIONS = [
  { value: 'light', label: 'Light' },
  { value: 'moderate', label: 'Moderate' },
  { value: 'dense', label: 'Dense' },
  { value: 'very_dense', label: 'Very dense' },
]

export const ROAD_CONDITION_OPTIONS = [
  { value: 'normal', label: 'Normal' },
  { value: 'slippery', label: 'Slippery' },
  { value: 'waterlogged', label: 'Waterlogged' },
  { value: 'accident_reported', label: 'Accident reported' },
  { value: 'obstruction_reported', label: 'Obstruction reported' },
]

export const RISK_COLORS = {
  CRITICAL: {
    hex: '#EF4444',
    bg: 'bg-red-500/15',
    border: 'border-red-500/40',
    text: 'text-red-400',
    dot: 'bg-red-500',
  },
  HIGH: {
    hex: '#F59E0B',
    bg: 'bg-amber-500/15',
    border: 'border-amber-500/40',
    text: 'text-amber-300',
    dot: 'bg-amber-500',
  },
  MODERATE: {
    hex: '#22D3EE',
    bg: 'bg-cyan-500/15',
    border: 'border-cyan-500/40',
    text: 'text-cyan-300',
    dot: 'bg-cyan-400',
  },
  LOW: {
    hex: '#22C55E',
    bg: 'bg-emerald-500/15',
    border: 'border-emerald-500/40',
    text: 'text-emerald-300',
    dot: 'bg-emerald-500',
  },
}

export const CORRIDOR_PRESETS = [
  {
    id: 'sacramento_stockton',
    label: 'Sacramento (I-5) → Stockton (CA-99)',
    originName: 'Sacramento, I-5 Yolo Causeway',
    originLat: 38.5816,
    originLon: -121.4944,
    destinationName: 'Stockton, CA-99 Corridor',
    destinationLat: 37.9577,
    destinationLon: -121.2908,
  },
  {
    id: 'sf_sacramento',
    label: 'San Francisco (Bay Bridge) → Sacramento',
    originName: 'San Francisco Bay Bridge (I-80)',
    originLat: 37.7983,
    originLon: -122.3778,
    destinationName: 'Sacramento Downtown',
    destinationLat: 38.5816,
    destinationLon: -121.4944,
  },
  {
    id: 'sanjose_tracy',
    label: 'San Jose (US-101) → Modesto via Altamont',
    originName: 'San Jose, US-101',
    originLat: 37.3382,
    originLon: -121.8863,
    destinationName: 'Modesto, CA-99',
    destinationLat: 37.6391,
    destinationLon: -120.9969,
  },
  {
    id: 'sacramento_donner',
    label: 'Sacramento → Donner Summit (I-80)',
    originName: 'Sacramento, I-80',
    originLat: 38.5816,
    originLon: -121.4944,
    destinationName: 'Donner Summit, I-80',
    destinationLat: 39.3185,
    destinationLon: -120.3292,
  },
]

export const QUICK_REGIONS = [
  { name: 'All Monitored Corridors', lat: 38.1, lon: -121.5, zoom: 8 },
  { name: 'Sacramento & Delta', lat: 38.45, lon: -121.62, zoom: 10 },
  { name: 'Stockton & Modesto', lat: 37.82, lon: -121.15, zoom: 10 },
  { name: 'SF Bay & Altamont', lat: 37.75, lon: -122.0, zoom: 10 },
  { name: 'Sierra / Donner Pass', lat: 39.31, lon: -120.33, zoom: 11 },
]
