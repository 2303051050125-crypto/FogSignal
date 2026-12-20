import React, { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  AlertTriangle,
  CheckCircle2,
  Crosshair,
  Image as ImageIcon,
  MapPin,
  Send,
  ShieldCheck,
} from 'lucide-react'
import { ConfidenceBadge, RiskBadge } from '../components/common/RiskBadge'
import FogMap from '../components/map/FogMap'
import {
  FOG_INTENSITY_OPTIONS,
  ROAD_CONDITION_OPTIONS,
  VISIBILITY_OPTIONS,
} from '../constants/fogOptions'
import { fogApi } from '../services/api'

const QUICK_LOCATIONS = [
  { name: 'I-5 Yolo Causeway, Sacramento', lat: 38.5612, lon: -121.6295 },
  { name: 'CA-99 Northbound, Stockton', lat: 37.9882, lon: -121.2691 },
  { name: 'I-580 Altamont Pass, Tracy', lat: 37.7475, lon: -121.6512 },
  { name: 'I-80 Bay Bridge, Oakland', lat: 37.8245, lon: -122.3125 },
]

export default function ReportFogPage() {
  const [existingReports, setExistingReports] = useState([])
  const [locationName, setLocationName] = useState('')
  const [latitude, setLatitude] = useState('38.5612')
  const [longitude, setLongitude] = useState('-121.6295')
  const [visibilityRange, setVisibilityRange] = useState('50_100m')
  const [fogIntensity, setFogIntensity] = useState('dense')
  const [roadCondition, setRoadCondition] = useState('normal')
  const [description, setDescription] = useState('')
  const [selectedFile, setSelectedFile] = useState(null)
  const [filePreview, setFilePreview] = useState('')

  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [duplicateWarning, setDuplicateWarning] = useState(null)
  const [submittedResult, setSubmittedResult] = useState(null)

  useEffect(() => {
    fogApi
      .mapReports()
      .then((res) => setExistingReports(res.items || []))
      .catch(() => {})
  }, [])

  const handleFileChange = (e) => {
    const file = e.target.files?.[0]
    if (!file) {
      setSelectedFile(null)
      setFilePreview('')
      return
    }
    const allowed = ['image/jpeg', 'image/png', 'image/webp']
    if (!allowed.includes(file.type)) {
      setError('Only JPEG, PNG, or WebP images are permitted.')
      return
    }
    if (file.size > 5 * 1024 * 1024) {
      setError('Image attachment must be 5 MB or smaller.')
      return
    }
    setError('')
    setSelectedFile(file)
    setFilePreview(URL.createObjectURL(file))
  }

  const handleUseMyLocation = () => {
    if (!navigator.geolocation) {
      setError('Geolocation is unavailable in this browser.')
      return
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLatitude(pos.coords.latitude.toFixed(5))
        setLongitude(pos.coords.longitude.toFixed(5))
        if (!locationName) setLocationName('Current GPS Location')
      },
      () => setError('Unable to read browser location. Pick a point on the map instead.')
    )
  }

  const submitPayload = async (forceSubmit = false) => {
    setError('')
    setDuplicateWarning(null)

    const latNum = Number(latitude)
    const lonNum = Number(longitude)
    if (locationName.trim().length < 2) {
      setError('Please enter a road, landmark, or corridor name.')
      return
    }
    if (
      Number.isNaN(latNum) ||
      Number.isNaN(lonNum) ||
      latNum < -90 ||
      latNum > 90 ||
      lonNum < -180 ||
      lonNum > 180
    ) {
      setError('Coordinates must be valid latitude (-90..90) and longitude (-180..180).')
      return
    }

    setSubmitting(true)
    try {
      let uploadedImageUrl = null
      if (selectedFile) {
        const uploadTarget = await fogApi.requestUploadUrl({
          fileName: selectedFile.name,
          contentType: selectedFile.type,
          fileSizeBytes: selectedFile.size,
        })
        uploadedImageUrl = await fogApi.uploadFileToTarget(uploadTarget, selectedFile)
      }

      const res = await fogApi.createReport({
        locationName: locationName.trim(),
        latitude: latNum,
        longitude: lonNum,
        visibilityRange,
        fogIntensity,
        roadCondition,
        description: description.trim(),
        imageUrl: uploadedImageUrl,
        forceSubmit,
      })

      setSubmittedResult(res)
      setExistingReports((prev) => [res.report, ...prev])
      setSelectedFile(null)
      setFilePreview('')
    } catch (err) {
      if (err.response?.status === 409) {
        setDuplicateWarning(
          err.response.data?.detail || {
            message: 'A similar report was recently submitted nearby.',
          }
        )
      } else {
        const detail = err.response?.data?.detail
        setError(
          typeof detail === 'string'
            ? detail
            : detail?.message || 'Failed to submit fog report.'
        )
      }
    } finally {
      setSubmitting(false)
    }
  }

  const handleSubmit = (e) => {
    e.preventDefault()
    submitPayload(false)
  }

  const parsedLat = Number(latitude)
  const parsedLon = Number(longitude)
  const validCoords =
    !Number.isNaN(parsedLat) &&
    !Number.isNaN(parsedLon) &&
    parsedLat >= -90 &&
    parsedLat <= 90 &&
    parsedLon >= -180 &&
    parsedLon <= 180

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl sm:text-2xl font-bold text-[#F8FAFC]">
          Report Road Fog &amp; Visibility
        </h1>
        <p className="text-xs sm:text-sm text-[#94A3B8] mt-0.5">
          Pin your corridor on the map and log observed visibility. The AI Risk Engine
          immediately calculates an explainable hazard score.
        </p>
      </div>

      {submittedResult && (
        <div className="fs-card p-5 border-[#22C55E]/40 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <CheckCircle2 className="h-5 w-5 text-[#22C55E]" />
              <div>
                <h2 className="text-sm font-semibold text-[#F8FAFC]">
                  Fog Report Saved &amp; Analyzed
                </h2>
                <p className="text-xs text-[#94A3B8]">
                  Report ID: <span className="font-mono">{submittedResult.report.reportId}</span> ·{' '}
                  {submittedResult.report.locationName}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              <RiskBadge
                level={submittedResult.assessment.riskLevel}
                score={submittedResult.assessment.riskScore}
                size="lg"
              />
              <ConfidenceBadge
                confidence={submittedResult.assessment.confidence}
                score={submittedResult.assessment.confidenceScore}
              />
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-4 text-xs">
            <div className="rounded-xl bg-[#07111F]/70 border border-[#1B314E] p-3.5 space-y-1.5">
              <div className="font-semibold text-[#F8FAFC]">Key Risk Reasons</div>
              {submittedResult.assessment.reasons.map((r, i) => (
                <div key={i} className="text-[#94A3B8]">
                  • {r}
                </div>
              ))}
            </div>
            <div className="rounded-xl bg-[#07111F]/70 border border-[#1B314E] p-3.5 space-y-1.5">
              <div className="font-semibold text-[#A5F3FC] flex items-center gap-1.5">
                <ShieldCheck className="h-4 w-4 text-[#22D3EE]" /> Driver Precautions
              </div>
              {submittedResult.assessment.recommendations.map((rec, i) => (
                <div key={i} className="text-[#94A3B8]">
                  • {rec}
                </div>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-between pt-2">
            <span className="text-[11px] text-[#94A3B8]">
              {submittedResult.assessment.disclaimer}
            </span>
            <Link
              to="/dashboard/map"
              className="shrink-0 px-3.5 py-2 rounded-lg bg-[#3B82F6] hover:bg-blue-500 text-xs font-semibold text-white"
            >
              View on Live Map
            </Link>
          </div>
        </div>
      )}

      <div className="grid lg:grid-cols-12 gap-6">
        {/* Form */}
        <form onSubmit={handleSubmit} className="lg:col-span-6 fs-card p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-[#F8FAFC]">
              Visibility &amp; Hazard Details
            </h2>
            <button
              type="button"
              onClick={handleUseMyLocation}
              className="inline-flex items-center gap-1 text-xs text-[#22D3EE] hover:underline"
            >
              <Crosshair className="h-3.5 w-3.5" /> Use GPS
            </button>
          </div>

          {/* Quick presets */}
          <div className="flex flex-wrap gap-1.5">
            {QUICK_LOCATIONS.map((preset) => (
              <button
                key={preset.name}
                type="button"
                onClick={() => {
                  setLocationName(preset.name)
                  setLatitude(String(preset.lat))
                  setLongitude(String(preset.lon))
                }}
                className="text-[11px] px-2.5 py-1 rounded-md border border-[#1B314E] bg-[#07111F] hover:border-[#22D3EE]/50 text-[#94A3B8] hover:text-[#F8FAFC] transition"
              >
                {preset.name.split(',')[0]}
              </button>
            ))}
          </div>

          <div>
            <label
              htmlFor="locationName"
              className="block text-xs font-medium text-[#94A3B8] mb-1.5"
            >
              Location / Highway Corridor *
            </label>
            <input
              id="locationName"
              type="text"
              required
              value={locationName}
              onChange={(e) => setLocationName(e.target.value)}
              placeholder="e.g. I-5 Northbound near Elk Grove"
              className="w-full rounded-lg bg-[#07111F] border border-[#1B314E] px-3.5 py-2 text-sm text-[#F8FAFC] focus:outline-none focus:border-[#22D3EE]"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="latitude"
                className="block text-xs font-medium text-[#94A3B8] mb-1.5"
              >
                Latitude *
              </label>
              <input
                id="latitude"
                type="number"
                step="any"
                required
                value={latitude}
                onChange={(e) => setLatitude(e.target.value)}
                className="w-full rounded-lg bg-[#07111F] border border-[#1B314E] px-3 py-2 text-sm font-mono text-[#F8FAFC] focus:outline-none focus:border-[#22D3EE]"
              />
            </div>
            <div>
              <label
                htmlFor="longitude"
                className="block text-xs font-medium text-[#94A3B8] mb-1.5"
              >
                Longitude *
              </label>
              <input
                id="longitude"
                type="number"
                step="any"
                required
                value={longitude}
                onChange={(e) => setLongitude(e.target.value)}
                className="w-full rounded-lg bg-[#07111F] border border-[#1B314E] px-3 py-2 text-sm font-mono text-[#F8FAFC] focus:outline-none focus:border-[#22D3EE]"
              />
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="visibilityRange"
                className="block text-xs font-medium text-[#94A3B8] mb-1.5"
              >
                Estimated Visibility *
              </label>
              <select
                id="visibilityRange"
                value={visibilityRange}
                onChange={(e) => setVisibilityRange(e.target.value)}
                className="w-full rounded-lg bg-[#07111F] border border-[#1B314E] px-3 py-2 text-sm text-[#F8FAFC] focus:outline-none focus:border-[#22D3EE]"
              >
                {VISIBILITY_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label
                htmlFor="fogIntensity"
                className="block text-xs font-medium text-[#94A3B8] mb-1.5"
              >
                Fog Intensity *
              </label>
              <select
                id="fogIntensity"
                value={fogIntensity}
                onChange={(e) => setFogIntensity(e.target.value)}
                className="w-full rounded-lg bg-[#07111F] border border-[#1B314E] px-3 py-2 text-sm text-[#F8FAFC] focus:outline-none focus:border-[#22D3EE]"
              >
                {FOG_INTENSITY_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label
              htmlFor="roadCondition"
              className="block text-xs font-medium text-[#94A3B8] mb-1.5"
            >
              Road Condition
            </label>
            <select
              id="roadCondition"
              value={roadCondition}
              onChange={(e) => setRoadCondition(e.target.value)}
              className="w-full rounded-lg bg-[#07111F] border border-[#1B314E] px-3 py-2 text-sm text-[#F8FAFC] focus:outline-none focus:border-[#22D3EE]"
            >
              {ROAD_CONDITION_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="description"
              className="block text-xs font-medium text-[#94A3B8] mb-1.5"
            >
              Optional Observation Notes
            </label>
            <textarea
              id="description"
              rows={3}
              maxLength={600}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe landmarks, lane visibility, or sudden fog banks..."
              className="w-full rounded-lg bg-[#07111F] border border-[#1B314E] px-3.5 py-2 text-sm text-[#F8FAFC] focus:outline-none focus:border-[#22D3EE]"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">
              Optional Road Photo (JPEG / PNG / WebP, max 5 MB)
            </label>
            <label className="flex items-center justify-center gap-2 rounded-lg border border-dashed border-[#1B314E] bg-[#07111F]/60 hover:border-[#22D3EE]/50 px-4 py-3 text-xs text-[#94A3B8] cursor-pointer transition">
              <ImageIcon className="h-4 w-4 text-[#22D3EE]" />
              <span>{selectedFile ? selectedFile.name : 'Choose an image file'}</span>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={handleFileChange}
                className="hidden"
              />
            </label>
            {filePreview && (
              <img
                src={filePreview}
                alt="Attachment preview"
                className="mt-2 h-28 w-full object-cover rounded-lg border border-[#1B314E]"
              />
            )}
          </div>

          {error && (
            <div className="rounded-lg border border-red-500/40 bg-red-500/10 px-3 py-2 text-xs text-red-300">
              {error}
            </div>
          )}

          {duplicateWarning && (
            <div className="rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 text-xs text-amber-200 space-y-2">
              <div className="flex items-start gap-2">
                <AlertTriangle className="h-4 w-4 text-amber-400 shrink-0 mt-0.5" />
                <span>{duplicateWarning.message}</span>
              </div>
              <button
                type="button"
                disabled={submitting}
                onClick={() => submitPayload(true)}
                className="px-3 py-1.5 rounded-md bg-amber-500/20 border border-amber-400/50 text-amber-200 font-semibold hover:bg-amber-500/30"
              >
                Submit Update Anyway
              </button>
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full flex items-center justify-center gap-2 rounded-xl bg-[#3B82F6] hover:bg-blue-500 py-3 text-sm font-semibold text-white transition disabled:opacity-50"
          >
            <Send className="h-4 w-4" />
            {submitting ? 'Analyzing & Saving Report...' : 'Submit Fog Report'}
          </button>
        </form>

        {/* Interactive Location Picker Map */}
        <div className="lg:col-span-6 fs-card p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-[#F8FAFC] flex items-center gap-1.5">
              <MapPin className="h-4 w-4 text-[#22D3EE]" /> Pin Report Location on Map
            </h2>
            {validCoords && (
              <span className="text-xs font-mono text-[#A5F3FC]">
                {parsedLat.toFixed(4)}, {parsedLon.toFixed(4)}
              </span>
            )}
          </div>
          <FogMap
            reports={existingReports}
            pickMode
            pickedCoords={
              validCoords ? { latitude: parsedLat, longitude: parsedLon } : null
            }
            onPickLocation={(coords) => {
              setLatitude(String(coords.latitude))
              setLongitude(String(coords.longitude))
            }}
            center={validCoords ? [parsedLat, parsedLon] : [38.1, -121.5]}
            zoom={9}
            heightClass="h-[520px]"
          />
          <p className="text-xs text-[#94A3B8]">
            Tip: Click anywhere on the map to update coordinates automatically, or select a
            corridor preset on the left.
          </p>
        </div>
      </div>
    </div>
  )
}
