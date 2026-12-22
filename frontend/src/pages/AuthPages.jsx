import React, { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { ArrowRight, KeyRound, Shield, UserCheck } from 'lucide-react'
import BrandLogo from '../components/common/BrandLogo'
import { useAuth } from '../context/AuthContext'
import { fogApi } from '../services/api'

export function LoginPage() {
  const { login, loginAsGuest, isDemoMode } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const destination = location.state?.from?.pathname || '/dashboard'
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    setLoading(true)
    try {
      await login(email, password)
      navigate(destination, { replace: true })
    } catch (err) {
      setError(err.response?.data?.detail || (!err.response ? err.message : '') || 'Invalid credentials.')
    } finally {
      setLoading(false)
    }
  }

  const handleGuest = async () => {
    setError('')
    setLoading(true)
    try {
      await loginAsGuest()
      navigate(destination, { replace: true })
    } catch (err) {
      setError(err.response?.data?.detail || (!err.response ? err.message : '') || 'Guest access failed.')
    } finally {
      setLoading(false)
    }
  }

  const fillDemo = (demoEmail, demoPass) => {
    setEmail(demoEmail)
    setPassword(demoPass)
  }

  return (
    <div className="min-h-screen bg-[#07111F] fs-grid-bg flex flex-col justify-center items-center px-4 py-10">
      <div className="w-full max-w-md space-y-6">
        <div className="text-center space-y-2">
          <Link to="/" className="inline-block">
            <BrandLogo />
          </Link>
          <h1 className="text-2xl font-bold text-[#F8FAFC] pt-2">
            Sign in to FogSignal
          </h1>
          <p className="text-sm text-[#94A3B8]">
            Access live corridor intelligence, fog reporting, and hazard alerts.
          </p>
        </div>

        <div className="fs-card p-6 space-y-5">
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">
                Email Address
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full rounded-lg bg-[#07111F] border border-[#1B314E] px-3.5 py-2.5 text-sm text-[#F8FAFC] focus:outline-none focus:border-[#22D3EE]"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="block text-xs font-medium text-[#94A3B8]">
                  Password
                </label>
                <Link
                  to="/forgot-password"
                  className="text-xs text-[#22D3EE] hover:underline"
                >
                  Forgot password?
                </Link>
              </div>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full rounded-lg bg-[#07111F] border border-[#1B314E] px-3.5 py-2.5 text-sm text-[#F8FAFC] focus:outline-none focus:border-[#22D3EE]"
              />
            </div>

            {error && (
              <div className="rounded-lg border border-red-500/40 bg-red-500/10 px-3 py-2 text-xs text-red-300">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full flex items-center justify-center gap-2 rounded-lg bg-[#3B82F6] hover:bg-blue-500 py-2.5 text-sm font-semibold text-white transition disabled:opacity-50"
            >
              {loading ? 'Signing in...' : 'Sign In'} <ArrowRight className="h-4 w-4" />
            </button>
          </form>

          {isDemoMode && (
            <div className="pt-4 border-t border-[#1B314E] space-y-3">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-[#A5F3FC]">
                Local Demo Access
              </div>
              <button
                type="button"
                disabled={loading}
                onClick={handleGuest}
                className="w-full flex items-center justify-center gap-2 rounded-lg border border-[#22D3EE]/40 bg-[#22D3EE]/10 hover:bg-[#22D3EE]/20 py-2 text-xs font-semibold text-[#A5F3FC] transition"
              >
                <UserCheck className="h-4 w-4" /> Continue as Guest Demo Driver
              </button>
              <div className="grid grid-cols-2 gap-2 text-[11px]">
                <button
                  type="button"
                  onClick={() => fillDemo('commuter@fogsignal.dev', 'FogSignal2026!')}
                  className="rounded-lg border border-[#1B314E] bg-[#07111F] hover:border-[#3B82F6]/50 px-2.5 py-2 text-left text-[#94A3B8] hover:text-[#F8FAFC] transition"
                >
                  <div className="font-semibold text-[#F8FAFC]">Demo Commuter</div>
                  <div className="truncate">commuter@fogsignal.dev</div>
                </button>
                <button
                  type="button"
                  onClick={() => fillDemo('admin@fogsignal.dev', 'AdminSignal2026!')}
                  className="rounded-lg border border-[#1B314E] bg-[#07111F] hover:border-[#3B82F6]/50 px-2.5 py-2 text-left text-[#94A3B8] hover:text-[#F8FAFC] transition"
                >
                  <div className="font-semibold text-[#F8FAFC] flex items-center gap-1">
                    <Shield className="h-3 w-3 text-[#F59E0B]" /> Demo Admin
                  </div>
                  <div className="truncate">admin@fogsignal.dev</div>
                </button>
              </div>
            </div>
          )}

          <p className="text-center text-xs text-[#94A3B8]">
            New to FogSignal?{' '}
            <Link to="/register" className="text-[#22D3EE] hover:underline font-medium">
              Create an account
            </Link>
          </p>
        </div>
      </div>
    </div>
  )
}

export function RegisterPage() {
  const { register } = useAuth()
  const navigate = useNavigate()
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    if (password.length < 8) {
      setError('Password must be at least 8 characters.')
      return
    }
    setLoading(true)
    try {
      await register(name, email, password)
      navigate('/dashboard')
    } catch (err) {
      setError(err.response?.data?.detail || 'Registration failed.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen bg-[#07111F] fs-grid-bg flex flex-col justify-center items-center px-4 py-10">
      <div className="w-full max-w-md space-y-6">
        <div className="text-center space-y-2">
          <Link to="/" className="inline-block">
            <BrandLogo />
          </Link>
          <h1 className="text-2xl font-bold text-[#F8FAFC] pt-2">
            Create your FogSignal account
          </h1>
          <p className="text-sm text-[#94A3B8]">
            Report road visibility hazards and configure smart alerts.
          </p>
        </div>

        <div className="fs-card p-6 space-y-4">
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">
                Full Name
              </label>
              <input
                type="text"
                required
                minLength={2}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Jordan Taylor"
                className="w-full rounded-lg bg-[#07111F] border border-[#1B314E] px-3.5 py-2.5 text-sm text-[#F8FAFC] focus:outline-none focus:border-[#22D3EE]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">
                Email Address
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full rounded-lg bg-[#07111F] border border-[#1B314E] px-3.5 py-2.5 text-sm text-[#F8FAFC] focus:outline-none focus:border-[#22D3EE]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">
                Password (min 8 characters)
              </label>
              <input
                type="password"
                required
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full rounded-lg bg-[#07111F] border border-[#1B314E] px-3.5 py-2.5 text-sm text-[#F8FAFC] focus:outline-none focus:border-[#22D3EE]"
              />
            </div>

            {error && (
              <div className="rounded-lg border border-red-500/40 bg-red-500/10 px-3 py-2 text-xs text-red-300">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-lg bg-[#3B82F6] hover:bg-blue-500 py-2.5 text-sm font-semibold text-white transition disabled:opacity-50"
            >
              {loading ? 'Creating account...' : 'Create Account'}
            </button>
          </form>

          <p className="text-center text-xs text-[#94A3B8]">
            Already have an account?{' '}
            <Link to="/login" className="text-[#22D3EE] hover:underline font-medium">
              Sign in
            </Link>
          </p>
        </div>
      </div>
    </div>
  )
}

export function ForgotPasswordPage() {
  const [email, setEmail] = useState('')
  const [submitted, setSubmitted] = useState(false)
  const [msg, setMsg] = useState('')

  const handleSubmit = async (e) => {
    e.preventDefault()
    try {
      const res = await fogApi.forgotPassword(email)
      setMsg(res.message)
      setSubmitted(true)
    } catch {
      setMsg('Unable to process request right now.')
    }
  }

  return (
    <div className="min-h-screen bg-[#07111F] fs-grid-bg flex flex-col justify-center items-center px-4 py-10">
      <div className="w-full max-w-md space-y-6">
        <div className="text-center space-y-2">
          <Link to="/" className="inline-block">
            <BrandLogo />
          </Link>
          <h1 className="text-2xl font-bold text-[#F8FAFC] pt-2">
            Reset Password
          </h1>
        </div>
        <div className="fs-card p-6 space-y-4">
          {submitted ? (
            <div className="space-y-4 text-center">
              <KeyRound className="h-8 w-8 text-[#22D3EE] mx-auto" />
              <p className="text-sm text-[#F8FAFC]">{msg}</p>
              <Link
                to="/login"
                className="inline-block px-4 py-2 rounded-lg bg-[#3B82F6] text-xs font-semibold text-white"
              >
                Return to Sign In
              </Link>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">
                  Account Email
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full rounded-lg bg-[#07111F] border border-[#1B314E] px-3.5 py-2.5 text-sm text-[#F8FAFC] focus:outline-none focus:border-[#22D3EE]"
                />
              </div>
              <button
                type="submit"
                className="w-full rounded-lg bg-[#3B82F6] hover:bg-blue-500 py-2.5 text-sm font-semibold text-white transition"
              >
                Send Recovery Instructions
              </button>
              <div className="text-center">
                <Link to="/login" className="text-xs text-[#22D3EE] hover:underline">
                  Back to Sign In
                </Link>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  )
}
