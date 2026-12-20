import React, { useCallback, useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import {
  Crosshair,
  Filter,
  Layers,
  PlusCircle,
  RefreshCw,
  Search,
} from 'lucide-react'
import { DemoDataTag, RiskBadge } from '../components/common/RiskBadge'
import FogMap from '../components/map/FogMap'
import ReportDetailPanel from '../components/reports/ReportDetailPanel'
import { fogApi } from '../services/api'
import { formatRelativeTime, formatVisibilityShort } from '../utils/formatters'

export default function LiveMapPage() {
  const [searchParams] = useSearchParams()
  const [reports, setReports] = useState([])
  const [hotspots, setHotspots] = useState([])
  const [riskFilter, setRiskFilter] = useState('')
  const [ageFilter, setAgeFilter] = useState('')
  const [search, setSearch] = useState(searchParams.get('search') || '')
  const [showHotspots, setShowHotspots] = useState(true)
  const [selectedReport, setSelectedReport] = useState(null)
  const [userLocation, setUserLocation] = useState(null)
  const [center, setCenter] = useState([38.1, -121.5])
  const [zoom, setZoom] = useState(8)
  const [loading, setLoading] = useState(true)
  const [geoStatus, setGeoStatus] = useState('')

  useEffect(() => {
    const latParam = parseFloat(searchParams.get('lat'))
    const lonParam = parseFloat(searchParams.get('lon'))
    const zoomParam = parseInt(searchParams.get('zoom'), 10)
    if (!Number.isNaN(latParam) && !Number.isNaN(lonParam)) {
      setCenter([latParam, lonParam])
      setZoom(Number.isNaN(zoomParam) ? 10 : zoomParam)
    }
    const q = searchParams.get('search')
    if (q !== null) setSearch(q)
  }, [searchParams])

  const loadMapData = useCallback(async () => {
    setLoading(true)
    try {
      const params = {}
      if (riskFilter) params.riskLevel = riskFilter
      if (ageFilter) params.maxAgeHours = Number(ageFilter)
      if (search.trim()) params.search = search.trim()

      const [repRes, hsRes] = await Promise.all([
        fogApi.mapReports(params),
        fogApi.mapHotspots(ageFilter ? { maxAgeHours: Number(ageFilter) } : {}),
      ])
      setReports(repRes.items || [])
      setHotspots(hsRes.items || [])
    } finally {
      setLoading(false)
    }
  }, [riskFilter, ageFilter, search])

  useEffect(() => {
    loadMapData()
  }, [loadMapData])

  const handleUseMyLocation = () => {
    if (!navigator.geolocation) {
      setGeoStatus('Geolocation is not supported in this browser.')
      return
    }
    setGeoStatus('Requesting approximate location...')
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const coords = {
          latitude: pos.coords.latitude,
          longitude: pos.coords.longitude,
        }
        setUserLocation(coords)
        setCenter([coords.latitude, coords.longitude])
        setZoom(11)
        setGeoStatus('')
      },
      () => {
        setGeoStatus('Location permission denied or unavailable.')
      },
      { timeout: 6000 }
    )
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-[#F8FAFC]">
            Interactive Live Fog Map
          </h1>
          <p className="text-xs text-[#94A3B8]">
            Explore community-reported fog visibility, risk hotspots, and confidence scores.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleUseMyLocation}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#1B314E] bg-[#101F33] hover:border-[#22D3EE]/50 text-xs font-medium text-[#A5F3FC] transition"
          >
            <Crosshair className="h-3.5 w-3.5" /> My Location
          </button>
          <Link
            to="/dashboard/report"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#3B82F6] hover:bg-blue-500 text-xs font-semibold text-white transition"
          >
            <PlusCircle className="h-3.5 w-3.5" /> Report Fog
          </Link>
        </div>
      </div>

      {geoStatus && (
        <div className="text-xs text-[#A5F3FC] bg-[#101F33] border border-[#22D3EE]/30 rounded-lg px-3 py-2">
          {geoStatus}
        </div>
      )}

      {/* Filter Bar */}
      <div className="fs-card p-3.5 flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[180px]">
          <Search className="h-4 w-4 text-[#94A3B8] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter by highway, bridge, or city..."
            className="w-full pl-9 pr-3 py-1.5 rounded-lg bg-[#07111F] border border-[#1B314E] text-xs text-[#F8FAFC] placeholder-[#94A3B8] focus:outline-none focus:border-[#22D3EE]"
          />
        </div>

        <div className="flex items-center gap-1.5">
          <Filter className="h-3.5 w-3.5 text-[#94A3B8]" />
          <select
            aria-label="Filter by risk level"
            value={riskFilter}
            onChange={(e) => setRiskFilter(e.target.value)}
            className="rounded-lg bg-[#07111F] border border-[#1B314E] px-2.5 py-1.5 text-xs text-[#F8FAFC]"
          >
            <option value="">All Risk Levels</option>
            <option value="CRITICAL">Critical (80–100)</option>
            <option value="HIGH">High (60–79)</option>
            <option value="MODERATE">Moderate (30–59)</option>
            <option value="LOW">Low (0–29)</option>
          </select>
        </div>

        <select
          aria-label="Filter by report age"
          value={ageFilter}
          onChange={(e) => setAgeFilter(e.target.value)}
          className="rounded-lg bg-[#07111F] border border-[#1B314E] px-2.5 py-1.5 text-xs text-[#F8FAFC]"
        >
          <option value="">Any Report Age</option>
          <option value="1">Last 1 Hour</option>
          <option value="3">Last 3 Hours</option>
          <option value="12">Last 12 Hours</option>
          <option value="24">Last 24 Hours</option>
        </select>

        <button
          type="button"
          onClick={() => setShowHotspots((v) => !v)}
          className={`inline-flex shrink-0 whitespace-nowrap items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-medium transition ${
            showHotspots
              ? 'border-[#22D3EE]/50 bg-[#22D3EE]/15 text-[#A5F3FC]'
              : 'border-[#1B314E] bg-[#07111F] text-[#94A3B8]'
          }`}
        >
          <Layers className="h-3.5 w-3.5" /> Hotspot Rings
        </button>

        <button
          type="button"
          onClick={loadMapData}
          className="inline-flex shrink-0 whitespace-nowrap items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#1B314E] bg-[#07111F] hover:border-[#3B82F6]/50 text-xs text-[#F8FAFC]"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </div>

      {/* Map + Side Report List */}
      <div className="grid lg:grid-cols-12 gap-5">
        <div className="lg:col-span-8 space-y-4">
          <FogMap
            reports={reports}
            hotspots={hotspots}
            showHotspots={showHotspots}
            selectedReportId={selectedReport?.reportId}
            onSelectReport={(rep) => setSelectedReport(rep)}
            center={center}
            zoom={zoom}
            userLocation={userLocation}
            heightClass="h-[520px]"
          />
          {selectedReport && (
            <ReportDetailPanel
              report={selectedReport}
              onClose={() => setSelectedReport(null)}
              onUpdated={() => {
                setSelectedReport(null)
                loadMapData()
              }}
              onDeleted={() => {
                setSelectedReport(null)
                loadMapData()
              }}
            />
          )}
        </div>

        <div className="lg:col-span-4 fs-card p-4 flex flex-col max-h-[680px]">
          <div className="flex items-center justify-between pb-3 border-b border-[#1B314E]">
            <h2 className="text-sm font-semibold text-[#F8FAFC]">
              Visible Reports ({reports.length})
            </h2>
            <span className="text-[11px] text-[#94A3B8]">Click to inspect</span>
          </div>
          <div className="flex-1 overflow-y-auto space-y-2.5 pt-3 pr-1">
            {reports.length === 0 ? (
              <div className="text-xs text-[#94A3B8] py-8 text-center">
                No fog reports match your current filters.
              </div>
            ) : (
              reports.map((rep) => (
                <button
                  key={rep.reportId}
                  type="button"
                  onClick={() => {
                    setSelectedReport(rep)
                    setCenter([rep.latitude, rep.longitude])
                    setZoom(11)
                  }}
                  className={`w-full text-left rounded-xl border p-3 transition space-y-1.5 ${
                    selectedReport?.reportId === rep.reportId
                      ? 'border-[#22D3EE] bg-[#162944]'
                      : 'border-[#1B314E] bg-[#07111F]/70 hover:border-[#3B82F6]/50'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <RiskBadge level={rep.riskLevel} score={rep.riskScore} />
                    <DemoDataTag isDemo={rep.isDemoData} />
                  </div>
                  <div className="text-xs font-semibold text-[#F8FAFC] truncate">
                    {rep.locationName}
                  </div>
                  <div className="flex items-center justify-between text-[11px] text-[#94A3B8]">
                    <span>Vis: {formatVisibilityShort(rep.visibilityRange)}</span>
                    <span>{formatRelativeTime(rep.createdAt)}</span>
                  </div>
                </button>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
