import React from 'react'
import { RISK_COLORS } from '../../constants/fogOptions'

export function RiskBadge({ level, score, size = 'sm' }) {
  const palette = RISK_COLORS[level] || RISK_COLORS.LOW
  const sizeCls =
    size === 'lg'
      ? 'px-3 py-1 text-xs font-semibold gap-2'
      : 'px-2 py-0.5 text-[11px] font-semibold gap-1.5'

  return (
    <span
      className={`inline-flex items-center rounded-full border ${palette.bg} ${palette.border} ${palette.text} ${sizeCls}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${palette.dot}`} />
      <span>{level}</span>
      {typeof score === 'number' && (
        <span className="font-mono opacity-90">{score}/100</span>
      )}
    </span>
  )
}

export function ConfidenceBadge({ confidence, score }) {
  const styles = {
    High: 'bg-emerald-500/10 text-emerald-300 border-emerald-500/30',
    Medium: 'bg-blue-500/10 text-blue-300 border-blue-500/30',
    Low: 'bg-slate-500/15 text-slate-300 border-slate-500/30',
  }
  const cls = styles[confidence] || styles.Medium
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-medium ${cls}`}
    >
      Confidence: {confidence}
      {typeof score === 'number' ? ` (${Math.round(score * 100)}%)` : ''}
    </span>
  )
}

export function DemoDataTag({ isDemo }) {
  if (!isDemo) return null
  return (
    <span className="inline-flex items-center rounded border border-[#22D3EE]/35 bg-[#22D3EE]/10 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-[#A5F3FC]">
      Demo Seed
    </span>
  )
}
