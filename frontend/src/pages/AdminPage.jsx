import React, { useEffect, useState } from 'react'
import {
  CheckCircle,
  Flag,
  Megaphone,
  ShieldAlert,
  Trash2,
  Users,
} from 'lucide-react'
import { DemoDataTag, RiskBadge } from '../components/common/RiskBadge'
import { fogApi } from '../services/api'
import { formatRelativeTime } from '../utils/formatters'

export default function AdminPage() {
  const [overview, setOverview] = useState(null)
  const [reports, setReports] = useState([])
  const [users, setUsers] = useState([])
  const [announcement, setAnnouncement] = useState({
    title: '',
    message: '',
    riskLevel: 'HIGH',
    locationName: '',
  })
  const [announceStatus, setAnnounceStatus] = useState('')
  const [actionError, setActionError] = useState('')

  const loadAll = async () => {
    try {
      setActionError('')
      const [ov, rep, usr] = await Promise.all([
        fogApi.adminOverview(),
        fogApi.adminReports(),
        fogApi.adminUsers(),
      ])
      setOverview(ov)
      setReports(rep.items || [])
      setUsers(usr.items || [])
    } catch (err) {
      setActionError(err.response?.data?.detail || 'Failed to load admin console data.')
    }
  }

  useEffect(() => {
    loadAll()
  }, [])

  const handleVerify = async (id) => {
    try {
      setActionError('')
      await fogApi.adminVerifyReport(id)
      loadAll()
    } catch (err) {
      setActionError(err.response?.data?.detail || 'Failed to verify report.')
    }
  }

  const handleFlag = async (id) => {
    try {
      setActionError('')
      await fogApi.adminFlagReport(id)
      loadAll()
    } catch (err) {
      setActionError(err.response?.data?.detail || 'Failed to flag report.')
    }
  }

  const handleDelete = async (id) => {
    try {
      setActionError('')
      await fogApi.adminDeleteReport(id)
      loadAll()
    } catch (err) {
      setActionError(err.response?.data?.detail || 'Failed to delete report.')
    }
  }

  const handleAnnouncement = async (e) => {
    e.preventDefault()
    setAnnounceStatus('')
    setActionError('')
    try {
      await fogApi.adminAnnouncement(announcement)
      setAnnouncement({ title: '', message: '', riskLevel: 'HIGH', locationName: '' })
      setAnnounceStatus('Safety announcement published to notification center.')
    } catch (err) {
      setActionError(err.response?.data?.detail || 'Failed to publish announcement.')
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl sm:text-2xl font-bold text-[#F8FAFC] flex items-center gap-2">
          <ShieldAlert className="h-5 w-5 text-[#F59E0B]" /> Safety Administrator
          Console
        </h1>
        <p className="text-xs sm:text-sm text-[#94A3B8]">
          Server-side RBAC protected moderation, report verification, and safety broadcasts.
        </p>
      </div>

      {/* Admin KPIs */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
        {[
          ['Registered Users', overview?.totalUsers ?? 0],
          ['Total Reports', overview?.totalReports ?? 0],
          ['High/Critical Reports', overview?.highRiskReports ?? 0],
          ['Suspicious / Flagged', overview?.suspiciousReports ?? 0],
        ].map(([label, val]) => (
          <div key={label} className="fs-card p-4">
            <div className="text-xs text-[#94A3B8]">{label}</div>
            <div className="text-2xl font-bold font-mono text-[#F8FAFC] mt-1">
              {val}
            </div>
          </div>
        ))}
      </div>

      {actionError && (
        <div className="rounded-lg border border-red-500/40 bg-red-500/10 px-3 py-2 text-xs text-red-300">
          {actionError}
        </div>
      )}

      {/* Reports Moderation Table */}
      <div className="fs-card p-5 space-y-3">
        <h2 className="text-sm font-semibold text-[#F8FAFC]">
          Report Verification &amp; Moderation
        </h2>
        <div className="overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="text-[#94A3B8] border-b border-[#1B314E]">
            <tr>
              <th className="py-2 pr-3">Location</th>
              <th className="py-2 pr-3 whitespace-nowrap">Risk</th>
              <th className="py-2 pr-3 whitespace-nowrap">Reliability</th>
              <th className="py-2 pr-3 whitespace-nowrap">Status</th>
              <th className="py-2 pr-3 whitespace-nowrap">Age</th>
              <th className="py-2 text-right whitespace-nowrap">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#1B314E]/60">
            {reports.map((r) => (
              <tr key={r.reportId} className="hover:bg-[#07111F]/40">
                <td className="py-2.5 pr-3 max-w-[220px]">
                  <div className="font-medium text-[#F8FAFC] flex items-center gap-1.5 flex-wrap">
                    <span className="truncate max-w-[165px]">{r.locationName}</span>
                    <DemoDataTag isDemo={r.isDemoData} />
                  </div>
                  <div className="text-[11px] text-[#94A3B8] truncate">
                    by {r.reporterName}
                  </div>
                </td>
                <td className="py-2.5 pr-3 whitespace-nowrap">
                  <RiskBadge level={r.riskLevel} score={r.riskScore} />
                </td>
                <td className="py-2.5 pr-3 font-mono whitespace-nowrap">
                  {Math.round((r.reliabilityScore || 0.7) * 100)}%
                </td>
                <td className="py-2.5 pr-3 capitalize whitespace-nowrap">{r.status}</td>
                <td className="py-2.5 pr-3 text-[#94A3B8] whitespace-nowrap">
                  {formatRelativeTime(r.createdAt)}
                </td>
                <td className="py-2.5 text-right whitespace-nowrap">
                  <div className="inline-flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleVerify(r.reportId)}
                      className="inline-flex items-center gap-1 px-2 py-1 rounded bg-emerald-500/15 border border-emerald-500/40 text-emerald-300 hover:bg-emerald-500/25"
                    >
                      <CheckCircle className="h-3 w-3" /> Verify
                    </button>
                    <button
                      type="button"
                      onClick={() => handleFlag(r.reportId)}
                      className="inline-flex items-center gap-1 px-2 py-1 rounded bg-amber-500/15 border border-amber-500/40 text-amber-300 hover:bg-amber-500/25"
                    >
                      <Flag className="h-3 w-3" /> Flag
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(r.reportId)}
                      className="inline-flex items-center gap-1 px-2 py-1 rounded bg-red-500/15 border border-red-500/40 text-red-300 hover:bg-red-500/25"
                    >
                      <Trash2 className="h-3 w-3" /> Delete
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        </div>
      </div>

      {/* Users & Broadcast */}
      <div className="grid lg:grid-cols-2 gap-6">
        <div className="fs-card p-5 space-y-3">
          <h2 className="text-sm font-semibold text-[#F8FAFC] flex items-center gap-2">
            <Users className="h-4 w-4 text-[#22D3EE]" /> User Accounts ({users.length})
          </h2>
          <div className="space-y-2 max-h-72 overflow-y-auto">
            {users.map((u) => (
              <div
                key={u.userId}
                className="flex items-center justify-between rounded-lg bg-[#07111F]/70 border border-[#1B314E] px-3 py-2 text-xs"
              >
                <div>
                  <div className="font-medium text-[#F8FAFC]">{u.name}</div>
                  <div className="text-[11px] text-[#94A3B8]">{u.email}</div>
                </div>
                <select
                  aria-label={`Role for ${u.email}`}
                  value={u.role}
                  onChange={async (e) => {
                    await fogApi.adminUpdateUserRole(u.userId, e.target.value)
                    loadAll()
                  }}
                  className="rounded bg-[#101F33] border border-[#1B314E] px-2 py-1 text-xs text-[#F8FAFC]"
                >
                  <option value="user">user</option>
                  <option value="admin">admin</option>
                  <option value="guest">guest</option>
                </select>
              </div>
            ))}
          </div>
        </div>

        <form onSubmit={handleAnnouncement} className="fs-card p-5 space-y-3">
          <h2 className="text-sm font-semibold text-[#F8FAFC] flex items-center gap-2">
            <Megaphone className="h-4 w-4 text-[#F59E0B]" /> Broadcast Safety
            Announcement
          </h2>
          <input
            type="text"
            required
            placeholder="Announcement title"
            value={announcement.title}
            onChange={(e) =>
              setAnnouncement({ ...announcement, title: e.target.value })
            }
            className="w-full rounded-lg bg-[#07111F] border border-[#1B314E] px-3 py-2 text-xs text-[#F8FAFC]"
          />
          <textarea
            rows={3}
            required
            placeholder="Important road safety message..."
            value={announcement.message}
            onChange={(e) =>
              setAnnouncement({ ...announcement, message: e.target.value })
            }
            className="w-full rounded-lg bg-[#07111F] border border-[#1B314E] px-3 py-2 text-xs text-[#F8FAFC]"
          />
          <div className="grid grid-cols-2 gap-3">
            <select
              value={announcement.riskLevel}
              onChange={(e) =>
                setAnnouncement({ ...announcement, riskLevel: e.target.value })
              }
              className="rounded-lg bg-[#07111F] border border-[#1B314E] px-3 py-2 text-xs text-[#F8FAFC]"
            >
              <option value="MODERATE">MODERATE</option>
              <option value="HIGH">HIGH</option>
              <option value="CRITICAL">CRITICAL</option>
            </select>
            <input
              type="text"
              placeholder="Affected region (optional)"
              value={announcement.locationName}
              onChange={(e) =>
                setAnnouncement({ ...announcement, locationName: e.target.value })
              }
              className="rounded-lg bg-[#07111F] border border-[#1B314E] px-3 py-2 text-xs text-[#F8FAFC]"
            />
          </div>
          {announceStatus && (
            <div className="text-xs text-emerald-300">{announceStatus}</div>
          )}
          <button
            type="submit"
            className="w-full rounded-xl bg-[#3B82F6] hover:bg-blue-500 py-2.5 text-xs font-semibold text-white"
          >
            Publish Safety Alert
          </button>
        </form>
      </div>
    </div>
  )
}
