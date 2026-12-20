import React, { useEffect, useState } from 'react'
import { Bell, CheckCheck, MailCheck } from 'lucide-react'
import { DemoDataTag, RiskBadge } from '../components/common/RiskBadge'
import { useAuth } from '../context/AuthContext'
import { fogApi } from '../services/api'
import { formatRelativeTime, formatTimestamp } from '../utils/formatters'

export default function NotificationsPage() {
  const { user, updateProfile } = useAuth()
  const [items, setItems] = useState([])
  const [snsConfigured, setSnsConfigured] = useState(false)
  const [filter, setFilter] = useState('all')
  const [prefs, setPrefs] = useState({
    inAppEnabled: true,
    snsEmailEnabled: false,
    snsEmail: '',
    minRiskLevel: 'HIGH',
    radiusKm: 25,
  })
  const [savedMsg, setSavedMsg] = useState('')
  const [errorMsg, setErrorMsg] = useState('')

  const load = async () => {
    try {
      const res = await fogApi.listNotifications()
      setItems(res.items || [])
      setSnsConfigured(Boolean(res.snsConfigured))
    } catch {
      setErrorMsg('Failed to load notifications.')
    }
  }

  useEffect(() => {
    load()
    if (user?.notificationPreferences) {
      setPrefs({
        ...user.notificationPreferences,
        snsEmail: user.notificationPreferences.snsEmail || user.email || '',
      })
    }
  }, [user])

  const handleMarkRead = async (id) => {
    try {
      setErrorMsg('')
      await fogApi.markNotificationRead(id)
      setItems((prev) =>
        prev.map((n) => (n.notificationId === id ? { ...n, isRead: true } : n))
      )
    } catch {
      setErrorMsg('Could not mark notification as read.')
    }
  }

  const handleMarkAll = async () => {
    try {
      setErrorMsg('')
      await fogApi.markAllNotificationsRead()
      setItems((prev) => prev.map((n) => ({ ...n, isRead: true })))
    } catch {
      setErrorMsg('Could not mark all notifications as read.')
    }
  }

  const handleSavePrefs = async (e) => {
    e.preventDefault()
    setSavedMsg('')
    setErrorMsg('')
    try {
      await updateProfile({ notificationPreferences: prefs })
      setSavedMsg('Notification preferences updated.')
    } catch (err) {
      setErrorMsg(err.response?.data?.detail || 'Failed to save preferences.')
    }
  }

  const visible =
    filter === 'unread' ? items.filter((n) => !n.isRead) : items

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-[#F8FAFC] flex items-center gap-2">
            <Bell className="h-5 w-5 text-[#F59E0B]" /> Smart Alert Center
          </h1>
          <p className="text-xs sm:text-sm text-[#94A3B8]">
            Deduplicated hazard alerts with Amazon SNS dispatch integration.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setFilter(filter === 'all' ? 'unread' : 'all')}
            className="px-3 py-1.5 rounded-lg border border-[#1B314E] bg-[#101F33] text-xs text-[#F8FAFC]"
          >
            {filter === 'all' ? 'Show Unread Only' : 'Show All'}
          </button>
          <button
            type="button"
            onClick={handleMarkAll}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#3B82F6] hover:bg-blue-500 text-xs font-semibold text-white"
          >
            <CheckCheck className="h-3.5 w-3.5" /> Mark All Read
          </button>
        </div>
      </div>

      <div className="grid lg:grid-cols-12 gap-6">
        {/* Feed */}
        <div className="lg:col-span-7 space-y-3">
          {visible.length === 0 ? (
            <div className="fs-card p-8 text-center text-xs text-[#94A3B8]">
              No alerts in this view.
            </div>
          ) : (
            visible.map((n) => (
              <div
                key={n.notificationId}
                className={`fs-card p-4 space-y-2 ${
                  n.isRead ? 'opacity-75' : 'border-[#3B82F6]/45'
                }`}
              >
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="flex items-center gap-2">
                    <RiskBadge level={n.riskLevel} />
                    <span className="text-[11px] uppercase tracking-wider text-[#94A3B8]">
                      {n.type.replace(/_/g, ' ')}
                    </span>
                    <DemoDataTag isDemo={n.isDemoData} />
                  </div>
                  <span className="text-[11px] text-[#94A3B8]">
                    {formatRelativeTime(n.createdAt)} · {formatTimestamp(n.createdAt)}
                  </span>
                </div>
                <div className="text-sm font-semibold text-[#F8FAFC]">{n.title}</div>
                <p className="text-xs text-[#94A3B8] leading-relaxed">{n.message}</p>
                <div className="flex items-center justify-between pt-1 text-[11px] text-[#94A3B8]">
                  <span>
                    {n.locationName || 'Regional'} · SNS:{' '}
                    {n.snsDispatched ? 'Dispatched' : 'In-App'}
                  </span>
                  {!n.isRead && (
                    <button
                      type="button"
                      onClick={() => handleMarkRead(n.notificationId)}
                      className="text-[#22D3EE] hover:underline font-medium"
                    >
                      Mark as read
                    </button>
                  )}
                </div>
              </div>
            ))
          )}
        </div>

        {/* Preferences */}
        <form
          onSubmit={handleSavePrefs}
          className="lg:col-span-5 fs-card p-5 space-y-4 h-fit"
        >
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-[#F8FAFC] flex items-center gap-2">
              <MailCheck className="h-4 w-4 text-[#22D3EE]" /> Alert Preferences
            </h2>
            <span className="text-[10px] rounded px-2 py-0.5 border border-[#1B314E] text-[#94A3B8]">
              SNS: {snsConfigured ? 'Connected' : 'Local Mode'}
            </span>
          </div>

          <label className="flex items-center justify-between text-xs text-[#F8FAFC]">
            <span>Enable In-App Hazard Alerts</span>
            <input
              type="checkbox"
              checked={prefs.inAppEnabled}
              onChange={(e) =>
                setPrefs({ ...prefs, inAppEnabled: e.target.checked })
              }
              className="accent-[#22D3EE]"
            />
          </label>

          <label className="flex items-center justify-between text-xs text-[#F8FAFC]">
            <span>Opt-in Amazon SNS Email Alerts</span>
            <input
              type="checkbox"
              checked={prefs.snsEmailEnabled}
              onChange={(e) =>
                setPrefs({ ...prefs, snsEmailEnabled: e.target.checked })
              }
              className="accent-[#22D3EE]"
            />
          </label>

          <div>
            <label className="block text-xs text-[#94A3B8] mb-1">
              Minimum Alert Risk Threshold
            </label>
            <select
              value={prefs.minRiskLevel}
              onChange={(e) => setPrefs({ ...prefs, minRiskLevel: e.target.value })}
              className="w-full rounded-lg bg-[#07111F] border border-[#1B314E] px-3 py-2 text-xs text-[#F8FAFC]"
            >
              <option value="MODERATE">MODERATE and above</option>
              <option value="HIGH">HIGH and CRITICAL</option>
              <option value="CRITICAL">CRITICAL only</option>
            </select>
          </div>

          <div>
            <label className="block text-xs text-[#94A3B8] mb-1">
              Alert Radius: {prefs.radiusKm} km
            </label>
            <input
              type="range"
              min={5}
              max={150}
              value={prefs.radiusKm}
              onChange={(e) =>
                setPrefs({ ...prefs, radiusKm: Number(e.target.value) })
              }
              className="w-full accent-[#22D3EE]"
            />
          </div>

          {savedMsg && (
            <div className="text-xs text-emerald-300 bg-emerald-500/10 border border-emerald-500/30 rounded-lg px-3 py-2">
              {savedMsg}
            </div>
          )}
          {errorMsg && (
            <div className="text-xs text-red-300 bg-red-500/10 border border-red-500/30 rounded-lg px-3 py-2">
              {errorMsg}
            </div>
          )}

          <button
            type="submit"
            className="w-full rounded-xl bg-[#3B82F6] hover:bg-blue-500 py-2.5 text-xs font-semibold text-white transition"
          >
            Save Alert Preferences
          </button>
        </form>
      </div>
    </div>
  )
}
