import React from 'react'
import { describe, expect, it, vi, beforeEach } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { RiskBadge } from '../components/common/RiskBadge'
import LandingPage from '../pages/LandingPage'
import ReportFogPage from '../pages/ReportFogPage'
import { LoginPage } from '../pages/AuthPages'
import { AppRoutes } from '../App'
import { fogApi } from '../services/api'

// Mock Leaflet map in jsdom where canvas/SVG layout APIs are minimal
vi.mock('../components/map/FogMap', () => ({
  default: ({ reports = [], pickMode }) => (
    <div data-testid="mock-fog-map">
      MockFogMap ({reports.length} reports){pickMode ? ' [pick]' : ''}
    </div>
  ),
}))

const mockLoginAsGuest = vi.fn()
let mockAuthState = {
  user: null,
  loading: false,
  isAuthenticated: false,
  isAdmin: false,
  isDemoMode: true,
  systemHealth: { demoMode: true },
  login: vi.fn(),
  register: vi.fn(),
  loginAsGuest: mockLoginAsGuest,
  updateProfile: vi.fn(),
  logout: vi.fn(),
}

vi.mock('../context/AuthContext', () => ({
  AuthProvider: ({ children }) => <>{children}</>,
  useAuth: () => mockAuthState,
}))

describe('FogSignal Frontend Tests', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
    mockLoginAsGuest.mockReset()
    mockAuthState = {
      ...mockAuthState,
      user: null,
      isAuthenticated: false,
      isAdmin: false,
    }
  })

  it('renders RiskBadge with level and score', () => {
    render(<RiskBadge level="CRITICAL" score={88} />)
    expect(screen.getByText('CRITICAL')).toBeInTheDocument()
    expect(screen.getByText('88/100')).toBeInTheDocument()
  })

  it('renders LandingPage headline, CTAs, and live map preview', async () => {
    vi.spyOn(fogApi, 'mapReports').mockResolvedValue({ items: [] })
    vi.spyOn(fogApi, 'riskOverview').mockResolvedValue({
      totalActiveReports: 10,
      elevatedRiskLocations: 4,
    })

    render(
      <MemoryRouter>
        <LandingPage />
      </MemoryRouter>
    )

    await waitFor(() => {
      expect(fogApi.mapReports).toHaveBeenCalled()
    })
    expect(screen.getByText(/See Through the Fog\./i)).toBeInTheDocument()
    expect(screen.getAllByText(/Explore Live Map/i).length).toBeGreaterThan(0)
    expect(screen.getByText(/Report Fog/i)).toBeInTheDocument()
    expect(screen.getByTestId('mock-fog-map')).toBeInTheDocument()
  })

  it('redirects unauthenticated users from protected dashboard routes to /login', () => {
    render(
      <MemoryRouter initialEntries={['/dashboard']}>
        <AppRoutes />
      </MemoryRouter>
    )
    expect(screen.getByText(/Sign in to FogSignal/i)).toBeInTheDocument()
  })

  it('supports one-click guest demo login on LoginPage', async () => {
    mockLoginAsGuest.mockResolvedValue({ userId: 'usr_demo_guest', role: 'guest' })
    render(
      <MemoryRouter>
        <LoginPage />
      </MemoryRouter>
    )
    fireEvent.click(screen.getByRole('button', { name: /Continue as Guest Demo Driver/i }))
    await waitFor(() => {
      expect(mockLoginAsGuest).toHaveBeenCalledTimes(1)
    })
  })

  it('rejects invalid latitude in ReportFogPage form validation', async () => {
    mockAuthState.isAuthenticated = true
    mockAuthState.user = { userId: 'usr_1', name: 'Tester', role: 'user' }
    vi.spyOn(fogApi, 'mapReports').mockResolvedValue({ items: [] })
    const createSpy = vi.spyOn(fogApi, 'createReport')

    render(
      <MemoryRouter>
        <ReportFogPage />
      </MemoryRouter>
    )

    fireEvent.change(screen.getByLabelText(/Location \/ Highway Corridor/i), {
      target: { value: 'Invalid Coord Test' },
    })
    fireEvent.change(screen.getByLabelText(/Latitude/i), {
      target: { value: '150' },
    })
    fireEvent.click(screen.getByRole('button', { name: /Submit Fog Report/i }))

    expect(
      await screen.findByText(/Coordinates must be valid latitude/i)
    ).toBeInTheDocument()
    expect(createSpy).not.toHaveBeenCalled()
  })

  it('validates and submits a fog report on ReportFogPage and displays AI risk assessment', async () => {
    mockAuthState.isAuthenticated = true
    mockAuthState.user = { userId: 'usr_1', name: 'Tester', role: 'user' }

    vi.spyOn(fogApi, 'mapReports').mockResolvedValue({ items: [] })
    const createSpy = vi.spyOn(fogApi, 'createReport').mockResolvedValue({
      report: {
        reportId: 'rep_test_123',
        locationName: 'I-5 Test Corridor',
        latitude: 38.56,
        longitude: -121.62,
        riskLevel: 'CRITICAL',
        riskScore: 86,
      },
      assessment: {
        riskLevel: 'CRITICAL',
        riskScore: 86,
        confidence: 'Medium',
        confidenceScore: 0.62,
        reasons: ['Extremely low reported visibility (< 50m)'],
        recommendations: ['Reduce driving speed.'],
        disclaimer: 'Advisory estimate only.',
      },
    })

    render(
      <MemoryRouter>
        <ReportFogPage />
      </MemoryRouter>
    )

    fireEvent.change(screen.getByLabelText(/Location \/ Highway Corridor/i), {
      target: { value: 'I-5 Test Corridor' },
    })
    fireEvent.change(screen.getByLabelText(/Estimated Visibility/i), {
      target: { value: 'lt_50m' },
    })
    fireEvent.change(screen.getByLabelText(/Fog Intensity/i), {
      target: { value: 'very_dense' },
    })
    fireEvent.click(screen.getByRole('button', { name: /Submit Fog Report/i }))

    await waitFor(() => {
      expect(createSpy).toHaveBeenCalledTimes(1)
    })
    expect(await screen.findByText(/Fog Report Saved & Analyzed/i)).toBeInTheDocument()
    expect(screen.getByText(/86\/100/i)).toBeInTheDocument()
  })
})
