import React, { useEffect, useState } from 'react'
import { AlertTriangle, Compass, Navigation } from 'lucide-react'
import { ConfidenceBadge, DemoDataTag, RiskBadge } from '../components/common/RiskBadge'
import FogMap from '../components/map/FogMap'
import { CORRIDOR_PRESETS } from '../constants/fogOptions'
import { fogApi } from '../services/api'
import { formatRelativeTime, formatVisibilityShort } from '../utils/formatters'

export default function RouteAwarenessPage() {
  const [selectedPreset, setSelectedPreset] = useState(CORRIDOR_PRESETS[0].id)
  const [form, setForm] = useState({
    originName: CORRIDOR_PRESETS[0].originName,
    originLat: CORRIDOR_PRESETS[0].originLat,
    originLon: CORRIDOR_PRESETS[0].originLon,
    destinationName: CORRIDOR_PRESETS[0].destinationName,
    destinationLat: CORRIDOR_PRESETS[0].destinationLat,
    destinationLon: CORRIDOR_PRESETS[0].destinationLon,
    corridorRadiusKm: 18,
  })
  const [result, setResult] = useState(null)
  const [allReports, setAllReports] = useState([])
  const [loading, setLoading] = useState(false)

  const inspectCorridor = async (payload = form) => {
    setLoading(true)
    try {
      const res = await fogApi.routeAwareness({
        ...payload,
        originLat: Number(payload.originLat),
        originLon: Number(payload.originLon),
        destinationLat: Number(payload.destinationLat),
        destinationLon: Number(payload.destinationLon),
        corridorRadiusKm: Number(payload.corridorRadiusKm),
      })
      setResult(res)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fogApi.mapReports().then((r) => setAllReports(r.items || [])).catch(() => {})
    inspectCorridor(form)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const handlePresetChange = (id) => {
    setSelectedPreset(id)
    const preset = CORRIDOR_PRESETS.find((p) => p.id === id)
    if (preset) {
      const next = {
        ...form,
        originName: preset.originName,
        originLat: preset.originLat,
        originLon: preset.originLon,
        destinationName: preset.destinationName,
        destinationLat: preset.destinationLat,
        destinationLon: preset.destinationLon,
      }
      setForm(next)
      inspectCorridor(next)
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <div className="flex items-center gap-2 flex-wrap">
          <h1 className="text-xl sm:text-2xl font-bold text-[#F8FAFC]">
            Route Corridor Awareness
          </h1>
          <span className="rounded-full border border-amber-500/40 bg-amber-500/10 px-2.5 py-0.5 text-[11px] font-semibold text-amber-300">
            Prototype Scanner
          </span>
        </div>
        <p className="text-xs sm:text-sm text-[#94A3B8] mt-0.5">
          Inspect community-reported fog hazards along a travel corridor before departing.
        </p>
      </div>

      {/* Honest Prototype Disclaimer */}
      <div className="rounded-xl border border-amber-500/35 bg-amber-500/10 px-4 py-3 text-xs text-amber-200 flex items-start gap-2.5">
        <AlertTriangle className="h-4 w-4 text-amber-400 shrink-0 mt-0.5" />
        <div>
          <span className="font-semibold">Honest Routing Notice:</span> This module
          inspects community fog reports near the straight-line corridor between your
          selected origin and destination. No external turn-by-turn routing provider is
          active, and FogSignal never guarantees that any route is safe.
        </div>
      </div>

      <div className="grid lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 fs-card p-5 space-y-4">
          <div>
            <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">
              Common Winter Fog Corridors
            </label>
            <select
              value={selectedPreset}
              onChange={(e) => handlePresetChange(e.target.value)}
              className="w-full rounded-lg bg-[#07111F] border border-[#1B314E] px-3 py-2 text-xs text-[#F8FAFC]"
            >
              {CORRIDOR_PRESETS.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.label}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-3 text-xs">
            <div>
              <label className="block text-[#94A3B8] mb-1">Origin</label>
              <input
                type="text"
                value={form.originName}
                onChange={(e) => setForm({ ...form, originName: e.target.value })}
                className="w-full rounded-lg bg-[#07111F] border border-[#1B314E] px-3 py-2 text-[#F8FAFC]"
              />
            </div>
            <div>
              <label className="block text-[#94A3B8] mb-1">Destination</label>
              <input
                type="text"
                value={form.destinationName}
                onChange={(e) => setForm({ ...form, destinationName: e.target.value })}
                className="w-full rounded-lg bg-[#07111F] border border-[#1B314E] px-3 py-2 text-[#F8FAFC]"
              />
            </div>
            <div>
              <label className="block text-[#94A3B8] mb-1">
                Corridor Scan Buffer: {form.corridorRadiusKm} km
              </label>
              <input
                type="range"
                min={5}
                max={60}
                value={form.corridorRadiusKm}
                onChange={(e) =>
                  setForm({ ...form, corridorRadiusKm: Number(e.target.value) })
                }
                className="w-full accent-[#22D3EE]"
              />
            </div>
          </div>

          <button
            type="button"
            disabled={loading}
            onClick={() => inspectCorridor(form)}
            className="w-full flex items-center justify-center gap-2 rounded-xl bg-[#3B82F6] hover:bg-blue-500 py-2.5 text-sm font-semibold text-white transition"
          >
            <Navigation className="h-4 w-4" />
            {loading ? 'Scanning Corridor...' : 'Scan Corridor Hazards'}
          </button>

          {result && (
            <div className="rounded-xl bg-[#07111F]/80 border border-[#1B314E] p-4 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[#F8FAFC] flex items-center gap-1.5">
                  <Compass className="h-4 w-4 text-[#22D3EE]" /> Corridor Summary
                </span>
                <RiskBadge
                  level={result.overallRiskLevel}
                  score={result.maxRiskScore}
                />
              </div>
              <p className="text-xs text-[#94A3B8] leading-relaxed">{result.summary}</p>
              <div className="text-[11px] text-[#A5F3FC] font-mono">
                Span: {result.directDistanceKm} km · Buffer: {result.corridorRadiusKm} km ·{' '}
                {result.hazardCount} hazard(s)
              </div>
            </div>
          )}
        </div>

        <div className="lg:col-span-7 space-y-4">
          <FogMap
            reports={allReports}
            routeLine={result}
            center={
              result
                ? [
                    (result.origin.latitude + result.destination.latitude) / 2,
                    (result.origin.longitude + result.destination.longitude) / 2,
                  ]
                : [38.1, -121.5]
            }
            zoom={8}
            heightClass="h-[380px]"
          />

          <div className="fs-card p-4 space-y-3">
            <h2 className="text-sm font-semibold text-[#F8FAFC]">
              Reported Hazards Near Corridor ({result?.hazardCount ?? 0})
            </h2>
            {!result || result.hazards.length === 0 ? (
              <p className="text-xs text-[#94A3B8]">
                No active fog reports detected within {form.corridorRadiusKm} km of this
                corridor.
              </p>
            ) : (
              <div className="space-y-2.5">
                {result.hazards.map((h) => (
                  <div
                    key={h.reportId}
                    className="rounded-xl border border-[#1B314E] bg-[#07111F]/70 p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <RiskBadge level={h.riskLevel} score={h.riskScore} />
                        <ConfidenceBadge confidence={h.confidence} />
                        <DemoDataTag isDemo={h.isDemoData} />
                      </div>
                      <div className="text-xs font-semibold text-[#F8FAFC]">
                        {h.locationName}
                      </div>
                      <div className="text-[11px] text-[#94A3B8]">
                        {h.distanceToCorridorKm} km from corridor · Vis:{' '}
                        {formatVisibilityShort(h.visibilityRange)} ·{' '}
                        {formatRelativeTime(h.createdAt)}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
