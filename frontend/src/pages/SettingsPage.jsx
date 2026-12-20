import React, { useEffect, useState } from 'react'
import { Cloud, Settings, User } from 'lucide-react'
import { useAuth } from '../context/AuthContext'

export default function SettingsPage() {
  const { user, systemHealth, updateProfile } = useAuth()
  const [name, setName] = useState(user?.name || '')
  const [saved, setSaved] = useState('')
  const [error, setError] = useState('')

  useEffect(() => {
    if (user?.name) setName(user.name)
  }, [user?.name])

  const handleSave = async (e) => {
    e.preventDefault()
    setSaved('')
    setError('')
    try {
      await updateProfile({ name })
      setSaved('Profile updated successfully.')
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to update profile.')
    }
  }

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h1 className="text-xl sm:text-2xl font-bold text-[#F8FAFC] flex items-center gap-2">
          <Settings className="h-5 w-5 text-[#22D3EE]" /> Account &amp; Cloud
          Settings
        </h1>
        <p className="text-xs sm:text-sm text-[#94A3B8]">
          Manage your driver profile and inspect active AWS / local runtime adapters.
        </p>
      </div>

      <div className="grid md:grid-cols-2 gap-6">
        <form onSubmit={handleSave} className="fs-card p-5 space-y-4">
          <h2 className="text-sm font-semibold text-[#F8FAFC] flex items-center gap-2">
            <User className="h-4 w-4 text-[#3B82F6]" /> Profile Details
          </h2>
          <div>
            <label className="block text-xs text-[#94A3B8] mb-1">Display Name</label>
            <input
              type="text"
              required
              minLength={2}
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full rounded-lg bg-[#07111F] border border-[#1B314E] px-3 py-2 text-sm text-[#F8FAFC]"
            />
          </div>
          <div>
            <label className="block text-xs text-[#94A3B8] mb-1">Email</label>
            <input
              type="text"
              disabled
              value={user?.email || ''}
              className="w-full rounded-lg bg-[#07111F]/50 border border-[#1B314E] px-3 py-2 text-sm text-[#94A3B8]"
            />
          </div>
          <div>
            <label className="block text-xs text-[#94A3B8] mb-1">Assigned Role</label>
            <div className="text-xs font-mono text-[#A5F3FC] uppercase">
              {user?.role}
            </div>
          </div>
          {saved && <div className="text-xs text-emerald-300">{saved}</div>}
          {error && <div className="text-xs text-red-300">{error}</div>}
          <button
            type="submit"
            className="rounded-xl bg-[#3B82F6] hover:bg-blue-500 px-4 py-2 text-xs font-semibold text-white"
          >
            Save Profile
          </button>
        </form>

        <div className="fs-card p-5 space-y-3">
          <h2 className="text-sm font-semibold text-[#F8FAFC] flex items-center gap-2">
            <Cloud className="h-4 w-4 text-[#22D3EE]" /> Runtime &amp; AWS Adapter Status
          </h2>
          <div className="space-y-2 text-xs">
            {[
              ['Environment', systemHealth?.environment || 'development'],
              ['Demo Mode', systemHealth?.demoMode ? 'Active (Seeded Demo Data)' : 'Disabled'],
              ['DynamoDB / AWS Mode', systemHealth?.aws?.useAws ? 'AWS Enabled' : 'Local In-Memory Adapter'],
              ['Auth Provider', systemHealth?.aws?.authProvider || 'local'],
              ['AI Risk Provider', systemHealth?.aws?.aiProvider || 'deterministic'],
              ['S3 Presigned Uploads', systemHealth?.aws?.s3Configured ? 'Configured' : 'Local Upload Fallback'],
              ['Amazon SNS Alerts', systemHealth?.aws?.snsConfigured ? 'Configured' : 'In-App Only'],
              ['Amazon SageMaker', systemHealth?.aws?.sagemakerConfigured ? 'Configured' : 'Deterministic Baseline'],
            ].map(([k, v]) => (
              <div
                key={k}
                className="flex items-center justify-between rounded-lg bg-[#07111F]/70 border border-[#1B314E] px-3 py-2"
              >
                <span className="text-[#94A3B8]">{k}</span>
                <span className="font-mono text-[#F8FAFC]">{v}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}
