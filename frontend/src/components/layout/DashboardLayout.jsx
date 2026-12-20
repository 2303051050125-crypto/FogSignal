import React, { useEffect, useState } from 'react'
import { NavLink, Outlet, useNavigate } from 'react-router-dom'
import {
  Activity,
  AlertTriangle,
  BarChart3,
  Bell,
  Compass,
  LayoutDashboard,
  LogOut,
  Map as MapIcon,
  Menu,
  PlusCircle,
  Search,
  Settings,
  ShieldAlert,
  User as UserIcon,
  X,
} from 'lucide-react'
import { QUICK_REGIONS } from '../../constants/fogOptions'
import { useAuth } from '../../context/AuthContext'
import { fogApi } from '../../services/api'
import { formatRelativeTime } from '../../utils/formatters'
import BrandLogo from '../common/BrandLogo'
import { RiskBadge } from '../common/RiskBadge'

export default function DashboardLayout() {
  const { user, isAdmin, isDemoMode, logout } = useAuth()
  const navigate = useNavigate()
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [searchTerm, setSearchTerm] = useState('')
  const [selectedRegion, setSelectedRegion] = useState(QUICK_REGIONS[0].name)
  const [notifOpen, setNotifOpen] = useState(false)
  const [profileOpen, setProfileOpen] = useState(false)
  const [notifications, setNotifications] = useState([])
  const [unreadCount, setUnreadCount] = useState(0)

  const loadNotifications = async () => {
    try {
      const data = await fogApi.listNotifications()
      setNotifications(data.items || [])
      setUnreadCount(data.unreadCount || 0)
    } catch {
      // Ignore transient polling failures
    }
  }

  useEffect(() => {
    loadNotifications()
    const timer = setInterval(loadNotifications, 30000)
    return () => clearInterval(timer)
  }, [])

  const navItems = [
    { to: '/dashboard', label: 'Overview', icon: LayoutDashboard, end: true },
    { to: '/dashboard/map', label: 'Live Fog Map', icon: MapIcon },
    { to: '/dashboard/report', label: 'Report Fog', icon: PlusCircle },
    { to: '/dashboard/risk', label: 'Risk Intelligence', icon: Activity },
    { to: '/dashboard/routes', label: 'Route Awareness', icon: Compass },
    { to: '/dashboard/analytics', label: 'Analytics', icon: BarChart3 },
    { to: '/dashboard/notifications', label: 'Notifications', icon: Bell, badge: unreadCount },
    ...(isAdmin
      ? [{ to: '/dashboard/admin', label: 'Admin Console', icon: ShieldAlert }]
      : []),
    { to: '/dashboard/settings', label: 'Settings', icon: Settings },
  ]

  const handleSearchSubmit = (e) => {
    e.preventDefault()
    if (!searchTerm.trim()) return
    navigate(`/dashboard/map?search=${encodeURIComponent(searchTerm.trim())}`)
    setSidebarOpen(false)
  }

  const handleRegionChange = (e) => {
    const name = e.target.value
    setSelectedRegion(name)
    const region = QUICK_REGIONS.find((r) => r.name === name)
    if (region) {
      navigate(
        `/dashboard/map?lat=${region.lat}&lon=${region.lon}&zoom=${region.zoom}`
      )
    }
  }

  const handleLogout = () => {
    logout()
    navigate('/login')
  }

  return (
    <div className="min-h-screen bg-[#07111F] text-[#F8FAFC] flex">
      {/* Mobile backdrop */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/60 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 w-64 shrink-0 bg-[#0B1728] border-r border-[#1B314E] flex flex-col transition-transform duration-200 lg:static lg:translate-x-0 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="h-16 px-5 flex items-center justify-between border-b border-[#1B314E]">
          <NavLink to="/" className="focus:outline-none">
            <BrandLogo />
          </NavLink>
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            className="lg:hidden p-1 text-[#94A3B8] hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
          {navItems.map((item) => {
            const Icon = item.icon
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                onClick={() => setSidebarOpen(false)}
                className={({ isActive }) =>
                  `flex items-center justify-between px-3 py-2.5 rounded-xl text-sm font-medium transition ${
                    isActive
                      ? 'bg-gradient-to-r from-[#3B82F6]/20 to-[#22D3EE]/10 text-[#A5F3FC] border border-[#3B82F6]/30'
                      : 'text-[#94A3B8] hover:text-[#F8FAFC] hover:bg-[#101F33]'
                  }`
                }
              >
                <span className="flex items-center gap-3">
                  <Icon className="h-4 w-4 shrink-0" />
                  {item.label}
                </span>
                {item.badge > 0 && (
                  <span className="px-1.5 py-0.5 text-[10px] font-semibold rounded-full bg-[#EF4444]/20 text-red-300 border border-red-500/40">
                    {item.badge}
                  </span>
                )}
              </NavLink>
            )
          })}
        </nav>

        <div className="p-4 border-t border-[#1B314E] space-y-3">
          {isDemoMode && (
            <div className="rounded-xl border border-[#22D3EE]/30 bg-[#22D3EE]/10 p-3 text-xs">
              <div className="font-semibold text-[#A5F3FC] flex items-center gap-1.5">
                <AlertTriangle className="h-3.5 w-3.5 text-[#22D3EE]" />
                DEMO MODE ACTIVE
              </div>
              <p className="text-[11px] text-[#94A3B8] mt-1 leading-relaxed">
                Running with local fallback &amp; clearly labelled seeded demo reports.
              </p>
            </div>
          )}
          <div className="flex items-center justify-between text-xs text-[#94A3B8]">
            <span>Role: {user?.role || 'guest'}</span>
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1 text-red-300 hover:text-red-200 transition"
            >
              <LogOut className="h-3.5 w-3.5" /> Sign out
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Navigation */}
        <header className="h-16 bg-[#0B1728]/90 backdrop-blur-md border-b border-[#1B314E] px-4 sm:px-6 flex items-center justify-between gap-3 sticky top-0 z-30">
          <div className="flex items-center gap-2.5 flex-1 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open navigation"
              className="lg:hidden shrink-0 p-2 rounded-lg border border-[#1B314E] text-[#94A3B8] hover:text-white"
            >
              <Menu className="h-5 w-5" />
            </button>

            <form
              onSubmit={handleSearchSubmit}
              className="relative flex-1 min-w-[160px] max-w-xs hidden sm:block"
            >
              <Search className="h-4 w-4 text-[#94A3B8] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search corridor or city..."
                className="w-full pl-9 pr-3 py-1.5 rounded-lg bg-[#07111F] border border-[#1B314E] text-sm text-[#F8FAFC] placeholder-[#94A3B8] focus:outline-none focus:border-[#22D3EE]"
              />
            </form>

            <select
              aria-label="Jump to region"
              value={selectedRegion}
              onChange={handleRegionChange}
              className="hidden md:block shrink-0 w-auto whitespace-nowrap rounded-lg bg-[#07111F] border border-[#1B314E] px-2.5 py-1.5 text-xs text-[#F8FAFC] focus:outline-none focus:border-[#22D3EE]"
            >
              {QUICK_REGIONS.map((r) => (
                <option key={r.name} value={r.name}>
                  {r.name}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {isDemoMode && (
              <span className="hidden sm:inline-flex shrink-0 whitespace-nowrap items-center gap-1.5 rounded-full border border-[#22D3EE]/35 bg-[#22D3EE]/10 px-2.5 py-1 text-[11px] font-semibold text-[#A5F3FC]">
                <span className="h-1.5 w-1.5 rounded-full bg-[#22D3EE] animate-pulse" />
                DEMO MODE
              </span>
            )}

            <NavLink
              to="/dashboard/report"
              className="hidden sm:inline-flex shrink-0 whitespace-nowrap items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#3B82F6] hover:bg-blue-500 text-xs font-semibold text-white transition"
            >
              <PlusCircle className="h-3.5 w-3.5" /> Report Fog
            </NavLink>

            {/* Notifications popover */}
            <div className="relative">
              <button
                type="button"
                aria-label="Notifications"
                onClick={() => {
                  setNotifOpen((v) => !v)
                  setProfileOpen(false)
                }}
                className="relative p-2 rounded-lg border border-[#1B314E] bg-[#07111F] text-[#94A3B8] hover:text-[#F8FAFC] transition"
              >
                <Bell className="h-4 w-4" />
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 h-4 min-w-[16px] px-1 rounded-full bg-[#EF4444] text-[10px] font-bold text-white flex items-center justify-center">
                    {unreadCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 mt-2 w-80 rounded-xl fs-card p-3 z-50 space-y-2">
                  <div className="flex items-center justify-between px-1">
                    <span className="text-xs font-semibold text-[#F8FAFC]">
                      Recent Alerts ({unreadCount} unread)
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setNotifOpen(false)
                        navigate('/dashboard/notifications')
                      }}
                      className="text-[11px] text-[#22D3EE] hover:underline"
                    >
                      View all
                    </button>
                  </div>
                  <div className="max-h-64 overflow-y-auto space-y-1.5">
                    {notifications.slice(0, 4).map((n) => (
                      <div
                        key={n.notificationId}
                        className={`rounded-lg p-2.5 border text-xs ${
                          n.isRead
                            ? 'bg-[#07111F]/50 border-[#1B314E]/70 text-[#94A3B8]'
                            : 'bg-[#101F33] border-[#3B82F6]/40 text-[#F8FAFC]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 mb-1">
                          <RiskBadge level={n.riskLevel} />
                          <span className="text-[10px] text-[#94A3B8]">
                            {formatRelativeTime(n.createdAt)}
                          </span>
                        </div>
                        <div className="font-medium text-[#F8FAFC]">{n.title}</div>
                        <div className="text-[11px] text-[#94A3B8] line-clamp-2 mt-0.5">
                          {n.message}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Profile menu */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setProfileOpen((v) => !v)
                  setNotifOpen(false)
                }}
                className="flex items-center gap-2 rounded-lg border border-[#1B314E] bg-[#07111F] px-2.5 py-1.5 text-xs hover:border-[#3B82F6]/50 transition"
              >
                <div className="h-6 w-6 rounded-full bg-gradient-to-br from-[#3B82F6] to-[#22D3EE] flex items-center justify-center text-[11px] font-bold text-[#07111F]">
                  {(user?.name || 'G').charAt(0).toUpperCase()}
                </div>
                <span className="hidden md:inline font-medium max-w-[120px] truncate">
                  {user?.name || 'Guest'}
                </span>
              </button>

              {profileOpen && (
                <div className="absolute right-0 mt-2 w-56 rounded-xl fs-card p-2 z-50 space-y-1 text-xs">
                  <div className="px-2.5 py-2 border-b border-[#1B314E]">
                    <div className="font-semibold text-[#F8FAFC] truncate">
                      {user?.name}
                    </div>
                    <div className="text-[#94A3B8] truncate">{user?.email}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setProfileOpen(false)
                      navigate('/dashboard/settings')
                    }}
                    className="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg text-[#F8FAFC] hover:bg-slate-800/70 transition"
                  >
                    <UserIcon className="h-3.5 w-3.5 text-[#22D3EE]" /> Profile &amp; Preferences
                  </button>
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg text-red-300 hover:bg-red-500/10 transition"
                  >
                    <LogOut className="h-3.5 w-3.5" /> Sign Out
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Main View */}
        <main className="flex-1 p-4 sm:p-6 overflow-x-hidden">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
