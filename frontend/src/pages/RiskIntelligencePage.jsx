import React, { useEffect, useState } from 'react'
import { Activity, Cpu, MapPin, ShieldCheck, Sliders } from 'lucide-react'
import { ConfidenceBadge, DemoDataTag, RiskBadge } from '../components/common/RiskBadge'
import {
  FOG_INTENSITY_OPTIONS,
  ROAD_CONDITION_OPTIONS,
  VISIBILITY_OPTIONS,
} from '../constants/fogOptions'
import { fogApi } from '../services/api'
import { formatRelativeTime } from '../utils/formatters'

export default function RiskIntelligencePage() {
  const [form, setForm] = useState({
    visibilityRange: '50_100m',
    fogIntensity: 'dense',
    roadCondition: 'slippery',
    recentReportsCount: 3,
    reportAgeMinutes: 15,
    humidityPct: '',
    temperatureC: '',
  })
  const [assessment, setAssessment] = useState(null)
  const [hotspots, setHotspots] = useState([])
  const [methodology, setMethodology] = useState(null)
  const [loading, setLoading] = useState(false)

  const runAnalysis = async (payloadForm = form) => {
    setLoading(true)
    try {
      const weatherContext =
        payloadForm.humidityPct !== '' || payloadForm.temperatureC !== ''
          ? {
              humidityPct:
                payloadForm.humidityPct !== ''
                  ? Number(payloadForm.humidityPct)
                  : undefined,
              temperatureC:
                payloadForm.temperatureC !== ''
                  ? Number(payloadForm.temperatureC)
                  : undefined,
            }
          : null

      const res = await fogApi.analyzeRisk({
        visibilityRange: payloadForm.visibilityRange,
        fogIntensity: payloadForm.fogIntensity,
        roadCondition: payloadForm.roadCondition,
        recentReportsCount: Number(payloadForm.recentReportsCount),
        reportAgeMinutes: Number(payloadForm.reportAgeMinutes),
        weatherContext,
      })
      setAssessment(res)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    runAnalysis(form)
    fogApi.mapHotspots().then((res) => setHotspots(res.items || [])).catch(() => {})
    fogApi.riskMethodology().then(setMethodology).catch(() => {})
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const handleSubmit = (e) => {
    e.preventDefault()
    runAnalysis(form)
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl sm:text-2xl font-bold text-[#F8FAFC]">
          AI Fog Risk Intelligence
        </h1>
        <p className="text-xs sm:text-sm text-[#94A3B8] mt-0.5">
          Interactive explainable risk simulator, regional fog hotspots, and scoring model
          assumptions.
        </p>
      </div>

      <div className="grid lg:grid-cols-12 gap-6">
        {/* Simulator Form */}
        <form onSubmit={handleSubmit} className="lg:col-span-5 fs-card p-5 space-y-4">
          <div className="flex items-center gap-2 text-sm font-semibold text-[#F8FAFC]">
            <Sliders className="h-4 w-4 text-[#22D3EE]" /> Risk Scoring Simulator
          </div>

          <div>
            <label className="block text-xs text-[#94A3B8] mb-1">Visibility Range</label>
            <select
              value={form.visibilityRange}
              onChange={(e) => setForm({ ...form, visibilityRange: e.target.value })}
              className="w-full rounded-lg bg-[#07111F] border border-[#1B314E] px-3 py-2 text-sm text-[#F8FAFC]"
            >
              {VISIBILITY_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-[#94A3B8] mb-1">Fog Intensity</label>
              <select
                value={form.fogIntensity}
                onChange={(e) => setForm({ ...form, fogIntensity: e.target.value })}
                className="w-full rounded-lg bg-[#07111F] border border-[#1B314E] px-3 py-2 text-sm text-[#F8FAFC]"
              >
                {FOG_INTENSITY_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs text-[#94A3B8] mb-1">Road Condition</label>
              <select
                value={form.roadCondition}
                onChange={(e) => setForm({ ...form, roadCondition: e.target.value })}
                className="w-full rounded-lg bg-[#07111F] border border-[#1B314E] px-3 py-2 text-sm text-[#F8FAFC]"
              >
                {ROAD_CONDITION_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-[#94A3B8] mb-1">
                Corroborating Reports
              </label>
              <input
                type="number"
                min={1}
                max={50}
                value={form.recentReportsCount}
                onChange={(e) =>
                  setForm({ ...form, recentReportsCount: e.target.value })
                }
                className="w-full rounded-lg bg-[#07111F] border border-[#1B314E] px-3 py-2 text-sm font-mono text-[#F8FAFC]"
              />
            </div>
            <div>
              <label className="block text-xs text-[#94A3B8] mb-1">
                Report Age (minutes)
              </label>
              <input
                type="number"
                min={0}
                max={1440}
                value={form.reportAgeMinutes}
                onChange={(e) => setForm({ ...form, reportAgeMinutes: e.target.value })}
                className="w-full rounded-lg bg-[#07111F] border border-[#1B314E] px-3 py-2 text-sm font-mono text-[#F8FAFC]"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-[#94A3B8] mb-1">
                Optional Humidity (%)
              </label>
              <input
                type="number"
                min={0}
                max={100}
                placeholder="e.g. 95"
                value={form.humidityPct}
                onChange={(e) => setForm({ ...form, humidityPct: e.target.value })}
                className="w-full rounded-lg bg-[#07111F] border border-[#1B314E] px-3 py-2 text-sm font-mono text-[#F8FAFC]"
              />
            </div>
            <div>
              <label className="block text-xs text-[#94A3B8] mb-1">
                Optional Temp (°C)
              </label>
              <input
                type="number"
                min={-40}
                max={50}
                placeholder="e.g. 2"
                value={form.temperatureC}
                onChange={(e) => setForm({ ...form, temperatureC: e.target.value })}
                className="w-full rounded-lg bg-[#07111F] border border-[#1B314E] px-3 py-2 text-sm font-mono text-[#F8FAFC]"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-xl bg-[#3B82F6] hover:bg-blue-500 py-2.5 text-sm font-semibold text-white transition"
          >
            {loading ? 'Scoring...' : 'Run AI Risk Analysis'}
          </button>
        </form>

        {/* Result Output */}
        <div className="lg:col-span-7 fs-card p-5 space-y-5">
          {assessment ? (
            <>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <span className="text-[11px] uppercase tracking-wider text-[#94A3B8] font-semibold">
                    Explainable Assessment Output
                  </span>
                  <div className="flex items-center gap-2.5 mt-1.5 flex-wrap">
                    <RiskBadge
                      level={assessment.riskLevel}
                      score={assessment.riskScore}
                      size="lg"
                    />
                    <ConfidenceBadge
                      confidence={assessment.confidence}
                      score={assessment.confidenceScore}
                    />
                  </div>
                </div>
                <div className="text-right text-xs text-[#94A3B8]">
                  <div>Provider: {assessment.aiProvider}</div>
                  <div>
                    Reliability: {Math.round(assessment.reliabilityScore * 100)}%
                  </div>
                </div>
              </div>

              {/* Weight breakdown */}
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 text-xs">
                {[
                  ['Visibility', assessment.contributingFactors.visibilityPoints, 45],
                  ['Intensity', assessment.contributingFactors.intensityPoints, 25],
                  ['Road Cond.', assessment.contributingFactors.roadConditionPoints, 20],
                  ['Corroboration', assessment.contributingFactors.corroborationPoints, 10],
                  ['Freshness', `${assessment.contributingFactors.freshnessMultiplier}x`, ''],
                ].map(([lbl, val, max]) => (
                  <div
                    key={lbl}
                    className="rounded-lg bg-[#07111F] border border-[#1B314E] p-2.5"
                  >
                    <div className="text-[11px] text-[#94A3B8]">{lbl}</div>
                    <div className="font-mono font-semibold text-[#F8FAFC] mt-0.5">
                      {val}
                      {max ? ` / ${max}` : ''}
                    </div>
                  </div>
                ))}
              </div>

              <div className="grid sm:grid-cols-2 gap-4 text-xs">
                <div className="space-y-2">
                  <h3 className="font-semibold text-[#F8FAFC] flex items-center gap-1.5">
                    <Activity className="h-4 w-4 text-[#F59E0B]" /> Reasons
                  </h3>
                  <ul className="space-y-1.5 text-[#94A3B8]">
                    {assessment.reasons.map((r, idx) => (
                      <li key={idx}>• {r}</li>
                    ))}
                  </ul>
                </div>
                <div className="space-y-2">
                  <h3 className="font-semibold text-[#A5F3FC] flex items-center gap-1.5">
                    <ShieldCheck className="h-4 w-4 text-[#22D3EE]" /> Recommendations
                  </h3>
                  <ul className="space-y-1.5 text-[#94A3B8]">
                    {assessment.recommendations.map((rec, idx) => (
                      <li key={idx}>• {rec}</li>
                    ))}
                  </ul>
                </div>
              </div>

              <div className="rounded-lg bg-[#07111F]/70 border border-[#1B314E] p-3 text-[11px] text-[#94A3B8]">
                {assessment.disclaimer}
              </div>
            </>
          ) : (
            <div className="text-sm text-[#94A3B8] py-12 text-center">
              Running baseline assessment...
            </div>
          )}
        </div>
      </div>

      {/* Hotspots & Methodology */}
      <div className="grid lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 fs-card p-5 space-y-3">
          <h2 className="text-sm font-semibold text-[#F8FAFC] flex items-center gap-2">
            <MapPin className="h-4 w-4 text-[#22D3EE]" /> Detected Fog Hotspots
          </h2>
          <div className="space-y-2.5">
            {hotspots.map((hs) => (
              <div
                key={hs.hotspotId}
                className="rounded-xl border border-[#1B314E] bg-[#07111F]/60 p-3 flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-semibold text-[#F8FAFC] truncate">
                      {hs.locationName}
                    </span>
                    <DemoDataTag isDemo={hs.hasDemoData} />
                  </div>
                  <div className="text-[11px] text-[#94A3B8] mt-0.5">
                    {hs.reportCount} report(s) · Avg Score {hs.averageRiskScore} · Updated{' '}
                    {formatRelativeTime(hs.latestReportAt)}
                  </div>
                </div>
                <RiskBadge level={hs.riskLevel} score={hs.maxRiskScore} />
              </div>
            ))}
          </div>
        </div>

        <div className="lg:col-span-5 fs-card p-5 space-y-3">
          <h2 className="text-sm font-semibold text-[#F8FAFC] flex items-center gap-2">
            <Cpu className="h-4 w-4 text-[#3B82F6]" /> Model Architecture &amp; Assumptions
          </h2>
          {methodology ? (
            <div className="space-y-3 text-xs text-[#94A3B8]">
              <div className="rounded-lg bg-[#07111F] border border-[#1B314E] p-3 font-mono text-[11px] text-[#A5F3FC]">
                {methodology.assumptions?.formula}
              </div>
              <div>
                <span className="font-semibold text-[#F8FAFC]">Active Provider:</span>{' '}
                {methodology.activeProvider} · SageMaker:{' '}
                {methodology.sagemakerConfigured ? 'Configured' : 'Fallback Ready'} ·
                Bedrock:{' '}
                {methodology.bedrockConfigured ? 'Configured' : 'Fallback Ready'}
              </div>
              <ul className="space-y-1">
                {(methodology.assumptions?.limitations || []).map((l, idx) => (
                  <li key={idx}>• {l}</li>
                ))}
              </ul>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  )
}
