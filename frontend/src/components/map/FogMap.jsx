import React, { useEffect, useRef } from 'react'
import {
  Circle,
  CircleMarker,
  MapContainer,
  Polyline,
  Popup,
  TileLayer,
  useMap,
  useMapEvents,
} from 'react-leaflet'
import { RISK_COLORS } from '../../constants/fogOptions'
import {
  formatDataSource,
  formatIntensity,
  formatRelativeTime,
  formatRoadCondition,
  formatVisibilityShort,
} from '../../utils/formatters'
import { DemoDataTag, RiskBadge } from '../common/RiskBadge'

function MapViewportController({ center, zoom }) {
  const map = useMap()
  const lat = Array.isArray(center) ? center[0] : undefined
  const lon = Array.isArray(center) ? center[1] : undefined
  const prevRef = useRef({ lat: null, lon: null, zoom: null })

  useEffect(() => {
    if (typeof lat !== 'number' || typeof lon !== 'number') return
    const prev = prevRef.current
    if (prev.lat === lat && prev.lon === lon && prev.zoom === zoom) return
    prevRef.current = { lat, lon, zoom }
    map.setView([lat, lon], zoom ?? map.getZoom(), { animate: true })
  }, [lat, lon, zoom, map])
  return null
}

function MapClickPicker({ onPickLocation }) {
  useMapEvents({
    click(e) {
      if (onPickLocation) {
        onPickLocation({
          latitude: Number(e.latlng.lat.toFixed(5)),
          longitude: Number(e.latlng.lng.toFixed(5)),
        })
      }
    },
  })
  return null
}

export default function FogMap({
  reports = [],
  hotspots = [],
  showHotspots = false,
  selectedReportId = null,
  onSelectReport = null,
  center = [38.1, -121.5],
  zoom = 8,
  heightClass = 'h-[460px]',
  userLocation = null,
  pickMode = false,
  pickedCoords = null,
  onPickLocation = null,
  routeLine = null,
}) {
  return (
    <div
      className={`fs-dark-map isolate relative z-0 w-full overflow-hidden rounded-xl border border-[#1B314E] ${heightClass}`}
    >
      <MapContainer
        center={center}
        zoom={zoom}
        scrollWheelZoom
        className="h-full w-full z-0"
      >
        <MapViewportController center={center} zoom={zoom} />
        {pickMode && <MapClickPicker onPickLocation={onPickLocation} />}

        {/* OpenStreetMap free basemap styled via dark geospatial CSS filter */}
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
          maxZoom={19}
        />

        {/* Optional hotspot rings */}
        {showHotspots &&
          hotspots.map((hs) => {
            const color = (RISK_COLORS[hs.riskLevel] || RISK_COLORS.LOW).hex
            return (
              <Circle
                key={hs.hotspotId}
                center={[hs.latitude, hs.longitude]}
                radius={6500 + hs.reportCount * 2000}
                pathOptions={{
                  color,
                  fillColor: color,
                  fillOpacity: 0.14,
                  weight: 1.5,
                  dashArray: '4 4',
                }}
              >
                <Popup>
                  <div className="space-y-1 min-w-[180px]">
                    <div className="text-xs font-semibold text-[#F8FAFC]">
                      Hotspot: {hs.locationName}
                    </div>
                    <div className="text-[11px] text-[#94A3B8]">
                      {hs.reportCount} report(s) · Max Risk {hs.maxRiskScore}/100
                    </div>
                  </div>
                </Popup>
              </Circle>
            )
          })}

        {/* Optional route corridor line */}
        {routeLine && (
          <>
            <Polyline
              positions={[
                [routeLine.origin.latitude, routeLine.origin.longitude],
                [routeLine.destination.latitude, routeLine.destination.longitude],
              ]}
              pathOptions={{
                color: '#22D3EE',
                weight: 3.5,
                dashArray: '8 6',
                opacity: 0.85,
              }}
            />
            <CircleMarker
              center={[routeLine.origin.latitude, routeLine.origin.longitude]}
              radius={8}
              pathOptions={{
                color: '#22C55E',
                fillColor: '#22C55E',
                fillOpacity: 0.9,
                weight: 2,
              }}
            >
              <Popup>Origin: {routeLine.origin.name}</Popup>
            </CircleMarker>
            <CircleMarker
              center={[
                routeLine.destination.latitude,
                routeLine.destination.longitude,
              ]}
              radius={8}
              pathOptions={{
                color: '#3B82F6',
                fillColor: '#3B82F6',
                fillOpacity: 0.9,
                weight: 2,
              }}
            >
              <Popup>Destination: {routeLine.destination.name}</Popup>
            </CircleMarker>
          </>
        )}

        {/* User approximate geolocation marker */}
        {userLocation && (
          <CircleMarker
            center={[userLocation.latitude, userLocation.longitude]}
            radius={8}
            pathOptions={{
              color: '#A5F3FC',
              fillColor: '#3B82F6',
              fillOpacity: 0.9,
              weight: 2.5,
            }}
          >
            <Popup>Your approximate location</Popup>
          </CircleMarker>
        )}

        {/* Click-picked marker during report submission */}
        {pickedCoords && (
          <CircleMarker
            center={[pickedCoords.latitude, pickedCoords.longitude]}
            radius={9}
            pathOptions={{
              color: '#22D3EE',
              fillColor: '#22D3EE',
              fillOpacity: 0.45,
              weight: 2.5,
            }}
          >
            <Popup>
              Selected report coordinates: {pickedCoords.latitude.toFixed(4)},{' '}
              {pickedCoords.longitude.toFixed(4)}
            </Popup>
          </CircleMarker>
        )}

        {/* Fog report markers */}
        {reports.map((report) => {
          const palette = RISK_COLORS[report.riskLevel] || RISK_COLORS.LOW
          const isSelected = report.reportId === selectedReportId
          const radius =
            report.riskLevel === 'CRITICAL'
              ? 10
              : report.riskLevel === 'HIGH'
              ? 8.5
              : 7

          return (
            <CircleMarker
              key={report.reportId}
              center={[report.latitude, report.longitude]}
              radius={isSelected ? radius + 3 : radius}
              pathOptions={{
                color: isSelected ? '#F8FAFC' : palette.hex,
                fillColor: palette.hex,
                fillOpacity: 0.85,
                weight: isSelected ? 3 : 2,
              }}
              eventHandlers={{
                click: () => {
                  if (onSelectReport) onSelectReport(report)
                },
              }}
            >
              <Popup>
                <div className="min-w-[220px] space-y-2 py-0.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="text-xs font-semibold text-[#F8FAFC] leading-snug">
                      {report.locationName}
                    </div>
                    <DemoDataTag isDemo={report.isDemoData} />
                  </div>
                  <div className="flex items-center gap-2">
                    <RiskBadge level={report.riskLevel} score={report.riskScore} />
                  </div>
                  <div className="grid grid-cols-2 gap-x-3 gap-y-1 text-[11px] text-[#94A3B8]">
                    <div>
                      Visibility:{' '}
                      <span className="text-[#F8FAFC] font-medium">
                        {formatVisibilityShort(report.visibilityRange)}
                      </span>
                    </div>
                    <div>
                      Fog:{' '}
                      <span className="text-[#F8FAFC] font-medium">
                        {formatIntensity(report.fogIntensity)}
                      </span>
                    </div>
                    <div>
                      Road:{' '}
                      <span className="text-[#F8FAFC] font-medium">
                        {formatRoadCondition(report.roadCondition)}
                      </span>
                    </div>
                    <div>
                      Confidence:{' '}
                      <span className="text-[#F8FAFC] font-medium">
                        {report.confidence}
                      </span>
                    </div>
                  </div>
                  <div className="flex items-center justify-between pt-1 border-t border-slate-700/60 text-[10px] text-[#94A3B8]">
                    <span>{formatRelativeTime(report.createdAt)}</span>
                    <span>
                      {report.supportingReportsCount || 1} supporting ·{' '}
                      {formatDataSource(report.dataSource)}
                    </span>
                  </div>
                </div>
              </Popup>
            </CircleMarker>
          )
        })}
      </MapContainer>

      {/* Map legend overlay */}
      <div className="pointer-events-none absolute bottom-3 left-3 z-[400] rounded-lg fs-glass px-3 py-2 text-[11px] text-[#F8FAFC] flex flex-wrap items-center gap-3">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-[#EF4444]" /> Critical (80–100)
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-[#F59E0B]" /> High (60–79)
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-[#22D3EE]" /> Moderate (30–59)
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-[#22C55E]" /> Low (0–29)
        </span>
      </div>

      {pickMode && (
        <div className="pointer-events-none absolute top-3 left-1/2 -translate-x-1/2 z-[400] rounded-full fs-glass px-3.5 py-1.5 text-xs font-medium text-[#A5F3FC]">
          Click anywhere on the map to pin report location
        </div>
      )}
    </div>
  )
}
