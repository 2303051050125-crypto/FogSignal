import React, { createContext, useCallback, useContext, useEffect, useState } from 'react'
import { fogApi, getStoredToken, setStoredToken } from '../services/api'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)
  const [systemHealth, setSystemHealth] = useState(null)

  const refreshSystemHealth = useCallback(async () => {
    try {
      const health = await fogApi.health()
      setSystemHealth(health)
    } catch {
      setSystemHealth(null)
    }
  }, [])

  const bootstrap = useCallback(async () => {
    setLoading(true)
    await refreshSystemHealth()
    const token = getStoredToken()
    if (!token) {
      setUser(null)
      setLoading(false)
      return
    }
    try {
      const me = await fogApi.me()
      setUser(me)
    } catch {
      setStoredToken(null)
      setUser(null)
    } finally {
      setLoading(false)
    }
  }, [refreshSystemHealth])

  useEffect(() => {
    bootstrap()
  }, [bootstrap])

  const login = async (email, password) => {
    const res = await fogApi.login({ email, password })
    setStoredToken(res.accessToken)
    setUser(res.user)
    return res.user
  }

  const register = async (name, email, password) => {
    const res = await fogApi.register({ name, email, password })
    setStoredToken(res.accessToken)
    setUser(res.user)
    return res.user
  }

  const loginAsGuest = async () => {
    const res = await fogApi.guestLogin()
    setStoredToken(res.accessToken)
    setUser(res.user)
    return res.user
  }

  const updateProfile = async (payload) => {
    const updated = await fogApi.updateMe(payload)
    setUser(updated)
    return updated
  }

  const logout = () => {
    setStoredToken(null)
    setUser(null)
  }

  const isDemoMode =
    systemHealth?.demoMode ?? (import.meta.env.VITE_DEMO_MODE !== 'false')

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        isAuthenticated: Boolean(user),
        isAdmin: user?.role === 'admin',
        isDemoMode,
        systemHealth,
        login,
        register,
        loginAsGuest,
        updateProfile,
        logout,
        refreshUser: bootstrap,
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) {
    throw new Error('useAuth must be used within AuthProvider')
  }
  return ctx
}
