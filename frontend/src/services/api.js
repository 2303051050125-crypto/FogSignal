import axios from 'axios'

const configuredApiBaseUrl = (import.meta.env.VITE_API_BASE_URL || '')
  .trim()
  .replace(/\/+$/, '')

// Use localhost fallback only during local development; production builds require VITE_API_BASE_URL.
export const API_BASE_URL =
  configuredApiBaseUrl || (import.meta.env.DEV ? 'http://127.0.0.1:8000' : '')

const TOKEN_STORAGE_KEY = 'fogsignal_access_token'

export function getStoredToken() {
  return localStorage.getItem(TOKEN_STORAGE_KEY)
}

export function setStoredToken(token) {
  if (token) {
    localStorage.setItem(TOKEN_STORAGE_KEY, token)
  } else {
    localStorage.removeItem(TOKEN_STORAGE_KEY)
  }
}

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 30000,
  headers: {
    'Content-Type': 'application/json',
  },
})

apiClient.interceptors.request.use((config) => {
  if (!API_BASE_URL) {
    return Promise.reject(
      new Error(
        'Backend API URL is not configured. Set VITE_API_BASE_URL in your production environment.'
      )
    )
  }
  const token = getStoredToken()
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

export const fogApi = {
  health: () => apiClient.get('/health').then((r) => r.data),

  // Auth
  register: (data) => apiClient.post('/auth/register', data).then((r) => r.data),
  login: (data) => apiClient.post('/auth/login', data).then((r) => r.data),
  guestLogin: () => apiClient.post('/auth/guest').then((r) => r.data),
  forgotPassword: (email) =>
    apiClient.post('/auth/forgot-password', { email }).then((r) => r.data),
  me: () => apiClient.get('/auth/me').then((r) => r.data),
  updateMe: (data) => apiClient.put('/auth/me', data).then((r) => r.data),

  // Reports
  listReports: (params) => apiClient.get('/reports', { params }).then((r) => r.data),
  getReport: (id) => apiClient.get(`/reports/${id}`).then((r) => r.data),
  createReport: (data) => apiClient.post('/reports', data).then((r) => r.data),
  updateReport: (id, data) => apiClient.put(`/reports/${id}`, data).then((r) => r.data),
  deleteReport: (id) => apiClient.delete(`/reports/${id}`),
  requestUploadUrl: (data) =>
    apiClient.post('/reports/upload-url', data).then((r) => r.data),
  uploadFileToTarget: async (uploadInfo, file) => {
    if (uploadInfo.mode === 's3_presigned') {
      await axios.put(uploadInfo.uploadUrl, file, {
        headers: { 'Content-Type': file.type },
      })
      return uploadInfo.fileUrl.startsWith('http')
        ? uploadInfo.fileUrl
        : `${API_BASE_URL}${uploadInfo.fileUrl}`
    }
    const res = await apiClient.put(uploadInfo.uploadUrl, file, {
      headers: { 'Content-Type': file.type },
    })
    return `${API_BASE_URL}${res.data.fileUrl}`
  },

  // Map & Risk
  mapReports: (params) => apiClient.get('/map/reports', { params }).then((r) => r.data),
  mapHotspots: (params) => apiClient.get('/map/hotspots', { params }).then((r) => r.data),
  riskOverview: () => apiClient.get('/risk/overview').then((r) => r.data),
  riskNearby: (params) => apiClient.get('/risk/nearby', { params }).then((r) => r.data),
  analyzeRisk: (data) => apiClient.post('/risk/analyze', data).then((r) => r.data),
  routeAwareness: (data) =>
    apiClient.post('/risk/route-awareness', data).then((r) => r.data),
  riskMethodology: () => apiClient.get('/risk/methodology').then((r) => r.data),

  // Notifications
  listNotifications: () => apiClient.get('/notifications').then((r) => r.data),
  markNotificationRead: (id) =>
    apiClient.put(`/notifications/${id}/read`).then((r) => r.data),
  markAllNotificationsRead: () =>
    apiClient.put('/notifications/read-all').then((r) => r.data),

  // Analytics
  analyticsOverview: (days = 7) =>
    apiClient.get('/analytics/overview', { params: { days } }).then((r) => r.data),
  analyticsTrends: (days = 7) =>
    apiClient.get('/analytics/trends', { params: { days } }).then((r) => r.data),

  // Admin
  adminOverview: () => apiClient.get('/admin/overview').then((r) => r.data),
  adminReports: (params) =>
    apiClient.get('/admin/reports', { params }).then((r) => r.data),
  adminVerifyReport: (id) =>
    apiClient.put(`/admin/reports/${id}/verify`).then((r) => r.data),
  adminFlagReport: (id) =>
    apiClient.put(`/admin/reports/${id}/flag`).then((r) => r.data),
  adminDeleteReport: (id) => apiClient.delete(`/admin/reports/${id}`),
  adminUsers: () => apiClient.get('/admin/users').then((r) => r.data),
  adminUpdateUserRole: (userId, role) =>
    apiClient.put(`/admin/users/${userId}/role`, null, { params: { role } }).then((r) => r.data),
  adminAnnouncement: (data) =>
    apiClient.post('/admin/announcements', data).then((r) => r.data),
}
