import React, { useEffect, useState } from 'react'
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { BarChart3 } from 'lucide-react'
import { DemoDataTag } from '../components/common/RiskBadge'
import { useAuth } from '../context/AuthContext'
import { fogApi } from '../services/api'

const PIE_COLORS = ['#EF4444', '#F59E0B', '#22D3EE', '#22C55E', '#3B82F6']

export default function AnalyticsPage() {
  const { isDemoMode } = useAuth()
  const [days, setDays] = useState(7)
  const [overview, setOverview] = useState(null)
  const [trends, setTrends] = useState(null)

  useEffect(() => {
    Promise.all([fogApi.analyticsOverview(days), fogApi.analyticsTrends(days)])
      .then(([ov, tr]) => {
        setOverview(ov)
        setTrends(tr)
      })
      .catch(() => {})
  }, [days])

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl sm:text-2xl font-bold text-[#F8FAFC] flex items-center gap-2">
              <BarChart3 className="h-5 w-5 text-[#22D3EE]" /> Visibility &amp; Risk
              Analytics
            </h1>
            {isDemoMode && <DemoDataTag isDemo />}
          </div>
          <p className="text-xs sm:text-sm text-[#94A3B8] mt-0.5">
            Temporal patterns, intensity distributions, and geographic concentration across{' '}
            {overview?.liveCommunityReports ?? 0} live and{' '}
            {overview?.demoSeedReports ?? 0} demo-seeded reports.
          </p>
        </div>

        <select
          aria-label="Date range"
          value={days}
          onChange={(e) => setDays(Number(e.target.value))}
          className="shrink-0 w-auto whitespace-nowrap rounded-lg bg-[#101F33] border border-[#1B314E] px-3 py-2 text-xs text-[#F8FAFC]"
        >
          <option value={1}>Last 24 Hours</option>
          <option value={7}>Last 7 Days</option>
          <option value={30}>Last 30 Days</option>
          <option value={90}>Last 90 Days</option>
        </select>
      </div>

      {/* Charts Grid */}
      <div className="grid lg:grid-cols-2 gap-5">
        {/* Reports Over Time */}
        <div className="fs-card p-5 space-y-3">
          <h2 className="text-sm font-semibold text-[#F8FAFC]">
            Reports &amp; Average Risk Over Time
          </h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={trends?.reportsOverTime || []}>
                <defs>
                  <linearGradient id="colorReports" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#22D3EE" stopOpacity={0.4} />
                    <stop offset="95%" stopColor="#22D3EE" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#1B314E" />
                <XAxis dataKey="date" stroke="#94A3B8" fontSize={11} />
                <YAxis stroke="#94A3B8" fontSize={11} allowDecimals={false} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#101F33',
                    borderColor: '#1B314E',
                    fontSize: '12px',
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="reports"
                  stroke="#22D3EE"
                  fillOpacity={1}
                  fill="url(#colorReports)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Risk Category Distribution */}
        <div className="fs-card p-5 space-y-3">
          <h2 className="text-sm font-semibold text-[#F8FAFC]">
            Risk Category Distribution
          </h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={overview?.riskCategoryDistribution || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1B314E" />
                <XAxis dataKey="name" stroke="#94A3B8" fontSize={11} />
                <YAxis stroke="#94A3B8" fontSize={11} allowDecimals={false} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#101F33',
                    borderColor: '#1B314E',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="value" radius={[6, 6, 0, 0]}>
                  {(overview?.riskCategoryDistribution || []).map((entry, idx) => (
                    <Cell
                      key={entry.name}
                      fill={PIE_COLORS[idx % PIE_COLORS.length]}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Fog Intensity Distribution */}
        <div className="fs-card p-5 space-y-3">
          <h2 className="text-sm font-semibold text-[#F8FAFC]">
            Fog Intensity Breakdown
          </h2>
          <div className="h-64 flex items-center">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={overview?.fogIntensityDistribution || []}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius={52}
                  outerRadius={86}
                  paddingAngle={4}
                  label
                >
                  {(overview?.fogIntensityDistribution || []).map((entry, idx) => (
                    <Cell
                      key={entry.name}
                      fill={PIE_COLORS[idx % PIE_COLORS.length]}
                    />
                  ))}
                </Pie>
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#101F33',
                    borderColor: '#1B314E',
                    fontSize: '12px',
                  }}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Reports by Time of Day */}
        <div className="fs-card p-5 space-y-3">
          <h2 className="text-sm font-semibold text-[#F8FAFC]">
            Reports by Time of Day (UTC Windows)
          </h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={trends?.reportsByTimeOfDay || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1B314E" />
                <XAxis dataKey="timeWindow" stroke="#94A3B8" fontSize={10} />
                <YAxis stroke="#94A3B8" fontSize={11} allowDecimals={false} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#101F33',
                    borderColor: '#1B314E',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="reports" fill="#3B82F6" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Most Reported Locations & Geographic Concentration */}
      <div className="grid lg:grid-cols-2 gap-5">
        <div className="fs-card p-5 space-y-3">
          <h2 className="text-sm font-semibold text-[#F8FAFC]">
            Most Reported Locations
          </h2>
          <div className="space-y-2">
            {(overview?.mostReportedLocations || []).map((item) => (
              <div
                key={item.location}
                className="flex items-center justify-between rounded-lg bg-[#07111F]/70 border border-[#1B314E] px-3 py-2 text-xs"
              >
                <span className="text-[#F8FAFC] truncate pr-3">{item.location}</span>
                <span className="font-mono text-[#22D3EE] shrink-0">
                  {item.reports} report(s)
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="fs-card p-5 space-y-3">
          <h2 className="text-sm font-semibold text-[#F8FAFC]">
            Geographic Risk Concentration
          </h2>
          <div className="space-y-2">
            {(overview?.geographicConcentration || []).map((hs) => (
              <div
                key={hs.hotspotId}
                className="flex items-center justify-between rounded-lg bg-[#07111F]/70 border border-[#1B314E] px-3 py-2 text-xs"
              >
                <span className="text-[#F8FAFC] truncate pr-3">{hs.locationName}</span>
                <span className="font-mono text-[#F59E0B] shrink-0">
                  Max {hs.maxRiskScore}/100 ({hs.reportCount} reports)
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}
