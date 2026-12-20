import React, { useState } from 'react'
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Eye,
  MapPin,
  ShieldCheck,
  Trash2,
  Users,
  X,
} from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import { fogApi } from '../../services/api'
import {
  formatDataSource,
  formatIntensity,
  formatRelativeTime,
  formatRoadCondition,
  formatTimestamp,
  formatVisibility,
} from '../../utils/formatters'
import { ConfidenceBadge, DemoDataTag, RiskBadge } from '../common/RiskBadge'

export default function ReportDetailPanel({ report, onClose, onUpdated, onDeleted }) {
  const { user, isAdmin } = useAuth()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  if (!report) return null

  const canManage = user && (user.userId === report.userId || isAdmin)

  const handleResolve = async () => {
    setBusy(true)
    setError('')
    try {
      const updated = await fogApi.updateReport(report.reportId, {
        status: 'resolved',
      })
      if (onUpdated) onUpdated(updated)
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to mark report resolved.')
    } finally {
      setBusy(false)
    }
  }

  const handleDelete = async () => {
    setBusy(true)
    setError('')
    try {
      await fogApi.deleteReport(report.reportId)
      if (onDeleted) onDeleted(report.reportId)
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to delete report.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="fs-card p-5 space-y-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 flex-wrap mb-1">
            <RiskBadge level={report.riskLevel} score={report.riskScore} size="lg" />
            <ConfidenceBadge
              confidence={report.confidence}
              score={report.confidenceScore}
            />
            <DemoDataTag isDemo={report.isDemoData} />
          </div>
          <h3 className="text-base font-semibold text-[#F8FAFC] flex items-center gap-1.5 mt-2">
            <MapPin className="h-4 w-4 text-[#22D3EE] shrink-0" />
            {report.locationName}
          </h3>
          <p className="text-xs text-[#94A3B8] font-mono mt-0.5">
            {report.latitude.toFixed(4)}, {report.longitude.toFixed(4)}
          </p>
        </div>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label="Close report details"
            className="p-1.5 rounded-lg text-[#94A3B8] hover:text-[#F8FAFC] hover:bg-slate-800/70 transition"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
        <div className="rounded-lg bg-[#07111F]/70 border border-[#1B314E] p-2.5">
          <div className="text-[11px] text-[#94A3B8] flex items-center gap-1">
            <Eye className="h-3 w-3 text-[#22D3EE]" /> Visibility
          </div>
          <div className="text-xs font-semibold text-[#F8FAFC] mt-1">
            {formatVisibility(report.visibilityRange)}
          </div>
        </div>
        <div className="rounded-lg bg-[#07111F]/70 border border-[#1B314E] p-2.5">
          <div className="text-[11px] text-[#94A3B8]">Fog Intensity</div>
          <div className="text-xs font-semibold text-[#F8FAFC] mt-1">
            {formatIntensity(report.fogIntensity)}
          </div>
        </div>
        <div className="rounded-lg bg-[#07111F]/70 border border-[#1B314E] p-2.5">
          <div className="text-[11px] text-[#94A3B8]">Road Surface</div>
          <div className="text-xs font-semibold text-[#F8FAFC] mt-1">
            {formatRoadCondition(report.roadCondition)}
          </div>
        </div>
        <div className="rounded-lg bg-[#07111F]/70 border border-[#1B314E] p-2.5">
          <div className="text-[11px] text-[#94A3B8] flex items-center gap-1">
            <Users className="h-3 w-3 text-[#3B82F6]" /> Corroboration
          </div>
          <div className="text-xs font-semibold text-[#F8FAFC] mt-1">
            {report.supportingReportsCount || 1} report(s) ·{' '}
            {Math.round((report.reliabilityScore || 0.7) * 100)}% rel.
          </div>
        </div>
      </div>

      {report.description && (
        <div className="rounded-lg bg-[#07111F]/60 border border-[#1B314E] p-3 text-xs text-[#F8FAFC]/90 leading-relaxed">
          {report.description}
        </div>
      )}

      {report.imageUrl && (
        <div className="rounded-lg overflow-hidden border border-[#1B314E]">
          <img
            src={report.imageUrl}
            alt={`Visibility attachment for ${report.locationName}`}
            className="w-full max-h-52 object-cover"
          />
        </div>
      )}

      {report.reasons?.length > 0 && (
        <div>
          <h4 className="text-xs font-semibold uppercase tracking-wider text-[#94A3B8] mb-1.5">
            AI Risk Factors
          </h4>
          <ul className="space-y-1">
            {report.reasons.map((r, idx) => (
              <li
                key={idx}
                className="text-xs text-[#F8FAFC]/90 flex items-start gap-2"
              >
                <AlertTriangle className="h-3.5 w-3.5 text-[#F59E0B] shrink-0 mt-0.5" />
                <span>{r}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {report.recommendations?.length > 0 && (
        <div>
          <h4 className="text-xs font-semibold uppercase tracking-wider text-[#94A3B8] mb-1.5">
            Safety Precautions
          </h4>
          <ul className="space-y-1">
            {report.recommendations.map((rec, idx) => (
              <li
                key={idx}
                className="text-xs text-[#A5F3FC]/90 flex items-start gap-2"
              >
                <ShieldCheck className="h-3.5 w-3.5 text-[#22D3EE] shrink-0 mt-0.5" />
                <span>{rec}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-[#1B314E] text-[11px] text-[#94A3B8]">
        <div className="flex items-center gap-3">
          <span className="inline-flex items-center gap-1">
            <Clock className="h-3 w-3" /> {formatRelativeTime(report.createdAt)} (
            {formatTimestamp(report.createdAt)})
          </span>
          <span>Source: {formatDataSource(report.dataSource)}</span>
          <span className="capitalize">Status: {report.status}</span>
        </div>
        {canManage && (
          <div className="flex items-center gap-2">
            {report.status !== 'resolved' && (
              <button
                type="button"
                disabled={busy}
                onClick={handleResolve}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-emerald-500/40 bg-emerald-500/10 text-emerald-300 hover:bg-emerald-500/20 text-xs font-medium transition disabled:opacity-50"
              >
                <CheckCircle2 className="h-3.5 w-3.5" /> Mark Cleared
              </button>
            )}
            <button
              type="button"
              disabled={busy}
              onClick={handleDelete}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-red-500/40 bg-red-500/10 text-red-300 hover:bg-red-500/20 text-xs font-medium transition disabled:opacity-50"
            >
              <Trash2 className="h-3.5 w-3.5" /> Delete
            </button>
          </div>
        )}
      </div>

      {error && (
        <div className="text-xs text-red-400 bg-red-500/10 border border-red-500/30 rounded-lg px-3 py-2">
          {error}
        </div>
      )}
    </div>
  )
}
