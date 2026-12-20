import React, { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import {
  Activity,
  ArrowRight,
  BellRing,
  CloudFog,
  Compass,
  Cpu,
  Database,
  Eye,
  MapPin,
  ShieldCheck,
  Users,
} from 'lucide-react'
import BrandLogo from '../components/common/BrandLogo'
import { DemoDataTag, RiskBadge } from '../components/common/RiskBadge'
import FogMap from '../components/map/FogMap'
import { useAuth } from '../context/AuthContext'
import { fogApi } from '../services/api'
import { formatRelativeTime, formatVisibilityShort } from '../utils/formatters'

export default function LandingPage() {
  const { isAuthenticated, isDemoMode } = useAuth()
  const [mapReports, setMapReports] = useState([])
  const [overview, setOverview] = useState(null)

  useEffect(() => {
    let mounted = true
    Promise.all([fogApi.mapReports(), fogApi.riskOverview()])
      .then(([mapRes, ovRes]) => {
        if (!mounted) return
        setMapReports(mapRes.items || [])
        setOverview(ovRes)
      })
      .catch(() => {})
    return () => {
      mounted = false
    }
  }, [])

  return (
    <div className="min-h-screen bg-[#07111F] text-[#F8FAFC] fs-grid-bg">
      {/* Top Navbar */}
      <header className="sticky top-0 z-30 border-b border-[#1B314E]/80 bg-[#07111F]/85 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <Link to="/">
            <BrandLogo />
          </Link>
          <nav className="hidden md:flex items-center gap-7 text-sm text-[#94A3B8]">
            <a href="#features" className="hover:text-[#F8FAFC] transition">
              Features
            </a>
            <a href="#how-it-works" className="hover:text-[#F8FAFC] transition">
              How It Works
            </a>
            <a href="#ai-intelligence" className="hover:text-[#F8FAFC] transition">
              AI Intelligence
            </a>
            <a href="#community" className="hover:text-[#F8FAFC] transition">
              Community Safety
            </a>
          </nav>
          <div className="flex items-center gap-2.5">
            {isAuthenticated ? (
              <Link
                to="/dashboard"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#3B82F6] hover:bg-blue-500 text-xs sm:text-sm font-semibold text-white transition"
              >
                Open Dashboard <ArrowRight className="h-4 w-4" />
              </Link>
            ) : (
              <>
                <Link
                  to="/login"
                  className="px-3.5 py-2 rounded-lg border border-[#1B314E] hover:border-[#3B82F6]/50 text-xs sm:text-sm font-medium text-[#F8FAFC] transition"
                >
                  Sign In
                </Link>
                <Link
                  to="/dashboard/map"
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#3B82F6] hover:bg-blue-500 text-xs sm:text-sm font-semibold text-white transition"
                >
                  Explore Live Map
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 pt-12 pb-16 lg:pt-16 lg:pb-20">
        <div className="grid lg:grid-cols-12 gap-10 items-center">
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45 }}
            className="lg:col-span-6 space-y-6"
          >
            <div className="inline-flex items-center gap-2 rounded-full border border-[#22D3EE]/35 bg-[#22D3EE]/10 px-3 py-1 text-xs font-medium text-[#A5F3FC]">
              <CloudFog className="h-3.5 w-3.5 text-[#22D3EE]" />
              AWS Winter Hacks 2026 · Community &amp; AI Road Visibility Platform
            </div>

            <h1 className="text-4xl sm:text-5xl lg:text-[54px] font-extrabold tracking-tight leading-[1.08]">
              See Through the Fog.{' '}
              <span className="bg-gradient-to-r from-[#22D3EE] via-[#3B82F6] to-[#A5F3FC] bg-clip-text text-transparent">
                Travel Smarter.
              </span>
            </h1>

            <p className="text-base sm:text-lg text-[#94A3B8] leading-relaxed max-w-xl">
              FogSignal turns community visibility reports into explainable AI fog-risk
              intelligence. Explore road-level hazards on an interactive map, inspect
              corridor confidence scores, and receive timely alerts before driving into
              low-visibility zones.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Link
                to="/dashboard/map"
                className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#3B82F6] hover:bg-blue-500 text-sm font-semibold text-white shadow-lg shadow-blue-500/20 transition"
              >
                <Compass className="h-4 w-4" /> Explore Live Map
              </Link>
              <Link
                to="/dashboard/report"
                className="inline-flex items-center gap-2 px-5 py-3 rounded-xl border border-[#22D3EE]/40 bg-[#101F33] hover:bg-[#162944] text-sm font-semibold text-[#A5F3FC] transition"
              >
                <MapPin className="h-4 w-4 text-[#22D3EE]" /> Report Fog
              </Link>
            </div>

            {/* Honest provenance bar */}
            <div className="grid grid-cols-3 gap-3 pt-4 border-t border-[#1B314E]/80 max-w-lg">
              <div>
                <div className="text-xl font-bold text-[#F8FAFC] font-mono">
                  {overview?.totalActiveReports ?? mapReports.length}
                </div>
                <div className="text-xs text-[#94A3B8]">Active Fog Reports</div>
              </div>
              <div>
                <div className="text-xl font-bold text-[#F59E0B] font-mono">
                  {overview?.elevatedRiskLocations ?? '—'}
                </div>
                <div className="text-xs text-[#94A3B8]">High/Critical Zones</div>
              </div>
              <div>
                <div className="text-xl font-bold text-[#22D3EE] font-mono">
                  0–100
                </div>
                <div className="text-xs text-[#94A3B8]">Explainable AI Score</div>
              </div>
            </div>
          </motion.div>

          {/* Live Map Preview */}
          <motion.div
            initial={{ opacity: 0, scale: 0.98 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.5, delay: 0.1 }}
            className="lg:col-span-6 space-y-3"
          >
            <div className="fs-card p-3 space-y-3">
              <div className="flex items-center justify-between px-1">
                <div className="flex items-center gap-2 text-xs font-semibold text-[#F8FAFC]">
                  <span className="h-2 w-2 rounded-full bg-[#22C55E] animate-pulse" />
                  Live Corridor Map Preview
                  {isDemoMode && <DemoDataTag isDemo />}
                </div>
                <Link
                  to="/dashboard/map"
                  className="text-xs text-[#22D3EE] hover:underline flex items-center gap-1"
                >
                  Full Map <ArrowRight className="h-3 w-3" />
                </Link>
              </div>
              <FogMap
                reports={mapReports}
                heightClass="h-[360px]"
                zoom={8}
                center={[38.15, -121.5]}
              />
              {mapReports[0] && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-[#07111F]/80 border border-[#1B314E] px-3 py-2 text-xs">
                  <div className="flex items-center gap-2">
                    <RiskBadge
                      level={mapReports[0].riskLevel}
                      score={mapReports[0].riskScore}
                    />
                    <span className="font-medium text-[#F8FAFC] truncate max-w-[220px]">
                      {mapReports[0].locationName}
                    </span>
                  </div>
                  <span className="text-[#94A3B8]">
                    Vis: {formatVisibilityShort(mapReports[0].visibilityRange)} ·{' '}
                    {formatRelativeTime(mapReports[0].createdAt)}
                  </span>
                </div>
              )}
            </div>
          </motion.div>
        </div>
      </section>

      {/* Feature Highlights */}
      <section id="features" className="max-w-7xl mx-auto px-4 sm:px-6 py-14 border-t border-[#1B314E]/60">
        <div className="max-w-2xl mb-10">
          <h2 className="text-2xl sm:text-3xl font-bold tracking-tight">
            Built for Real-World Winter Visibility Decisions
          </h2>
          <p className="text-sm sm:text-base text-[#94A3B8] mt-2">
            Every signal separates observed community data, AI risk estimation, and report
            confidence so drivers never mistake estimates for guaranteed road clearance.
          </p>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {[
            {
              icon: Eye,
              title: 'Road-Level Visibility Map',
              desc: 'Interactive OpenStreetMap layers displaying fog density, visibility bands (<50m to >500m), and hazard hotspots.',
            },
            {
              icon: Cpu,
              title: 'Explainable AI Risk Scoring',
              desc: 'Calculates 0–100 risk severity alongside independent freshness confidence and reliability indicators.',
            },
            {
              icon: BellRing,
              title: 'Smart Corridor Alerts',
              desc: 'Deduplicated in-app alerts and Amazon SNS hazard dispatches when critical fog clusters emerge.',
            },
            {
              icon: Database,
              title: 'AWS Serverless Backbone',
              desc: 'Powered by API Gateway, AWS Lambda, DynamoDB GSIs, S3 presigned uploads, Cognito, and optional SageMaker.',
            },
          ].map((feat) => {
            const Icon = feat.icon
            return (
              <div key={feat.title} className="fs-card p-5 space-y-3">
                <div className="h-10 w-10 rounded-xl bg-[#3B82F6]/15 border border-[#3B82F6]/30 flex items-center justify-center text-[#22D3EE]">
                  <Icon className="h-5 w-5" />
                </div>
                <h3 className="text-base font-semibold text-[#F8FAFC]">{feat.title}</h3>
                <p className="text-xs sm:text-sm text-[#94A3B8] leading-relaxed">
                  {feat.desc}
                </p>
              </div>
            )
          })}
        </div>
      </section>

      {/* How It Works */}
      <section id="how-it-works" className="max-w-7xl mx-auto px-4 sm:px-6 py-14 border-t border-[#1B314E]/60">
        <h2 className="text-2xl sm:text-3xl font-bold tracking-tight mb-8">
          How FogSignal Works
        </h2>
        <div className="grid md:grid-cols-4 gap-5">
          {[
            {
              step: '01',
              title: 'Driver Reports Visibility',
              body: 'Commuters pin coordinates on the map and log visibility range, fog intensity, and road surface condition.',
            },
            {
              step: '02',
              title: 'Validation & Corroboration',
              body: 'Backend validates coordinates, applies rate limiting, detects duplicates, and checks nearby recent reports.',
            },
            {
              step: '03',
              title: 'AI Risk Engine Scores',
              body: 'Deterministic / SageMaker-ready scoring computes Risk Level (LOW–CRITICAL), Confidence, and Safety Precautions.',
            },
            {
              step: '04',
              title: 'Map & Alerts Update',
              body: 'Live map markers, corridor awareness scanners, analytics, and SNS alerts immediately reflect new hazards.',
            },
          ].map((item) => (
            <div key={item.step} className="fs-card p-5 space-y-2.5">
              <span className="font-mono text-xs font-bold text-[#22D3EE]">
                STEP {item.step}
              </span>
              <h3 className="text-base font-semibold text-[#F8FAFC]">{item.title}</h3>
              <p className="text-xs sm:text-sm text-[#94A3B8] leading-relaxed">
                {item.body}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* AI Intelligence & Honest Uncertainty */}
      <section id="ai-intelligence" className="max-w-7xl mx-auto px-4 sm:px-6 py-14 border-t border-[#1B314E]/60">
        <div className="fs-card p-6 sm:p-8 grid lg:grid-cols-2 gap-8 items-center">
          <div className="space-y-4">
            <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#22D3EE]">
              <Activity className="h-4 w-4" /> Transparent AI Methodology
            </div>
            <h2 className="text-2xl sm:text-3xl font-bold">
              Honest Risk Intelligence, Not Black-Box Guesses
            </h2>
            <p className="text-sm text-[#94A3B8] leading-relaxed">
              FogSignal never pretends to read live roadside visibility cameras or predict
              traffic accidents. Instead, it separates Risk Severity from Data Confidence
              and displays the exact contributing factors behind every score.
            </p>
            <ul className="space-y-2 text-xs sm:text-sm text-[#F8FAFC]/90">
              <li className="flex items-start gap-2">
                <ShieldCheck className="h-4 w-4 text-[#22C55E] shrink-0 mt-0.5" />
                Clear attribution: Community Report vs. External Weather vs. AI Risk Engine vs. Moderator Verified
              </li>
              <li className="flex items-start gap-2">
                <ShieldCheck className="h-4 w-4 text-[#22C55E] shrink-0 mt-0.5" />
                Automatic temporal freshness decay lowers confidence as reports age
              </li>
              <li className="flex items-start gap-2">
                <ShieldCheck className="h-4 w-4 text-[#22C55E] shrink-0 mt-0.5" />
                Pluggable Amazon SageMaker &amp; Amazon Bedrock adapters with deterministic local baseline
              </li>
            </ul>
          </div>

          <div className="rounded-xl bg-[#07111F] border border-[#1B314E] p-5 space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-[#94A3B8]">
                SAMPLE EXPLAINABLE ASSESSMENT
              </span>
              <RiskBadge level="CRITICAL" score={84} size="lg" />
            </div>
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="rounded-lg bg-[#101F33] p-3 border border-[#1B314E]">
                <div className="text-[#94A3B8]">Data Confidence</div>
                <div className="text-sm font-semibold text-[#A5F3FC] mt-0.5">
                  Medium (68%)
                </div>
              </div>
              <div className="rounded-lg bg-[#101F33] p-3 border border-[#1B314E]">
                <div className="text-[#94A3B8]">Report Reliability</div>
                <div className="text-sm font-semibold text-[#F8FAFC] mt-0.5">
                  78% · Corroborated
                </div>
              </div>
            </div>
            <div className="space-y-1.5 text-xs text-[#94A3B8]">
              <div className="font-semibold text-[#F8FAFC]">Contributing Factors:</div>
              <div>• Extremely low reported visibility (&lt; 50m)</div>
              <div>• Very dense fog reported across 4 recent reports</div>
              <div>• Slippery road surface condition reported</div>
            </div>
          </div>
        </div>
      </section>

      {/* Community Safety & Footer */}
      <section id="community" className="max-w-7xl mx-auto px-4 sm:px-6 py-14 border-t border-[#1B314E]/60">
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-6 fs-card p-6 sm:p-8">
          <div className="space-y-2 max-w-xl">
            <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#22D3EE]">
              <Users className="h-4 w-4" /> Community-Powered Winter Safety
            </div>
            <h3 className="text-xl sm:text-2xl font-bold">
              Help Fellow Commuters Navigate Dense Winter Fog
            </h3>
            <p className="text-sm text-[#94A3B8]">
              Sign in or try Instant Guest Demo Mode to explore live corridor reports,
              test the AI Risk Analyzer, and submit a fog report in seconds.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link
              to="/login"
              className="px-5 py-2.5 rounded-xl bg-[#3B82F6] hover:bg-blue-500 text-sm font-semibold text-white transition"
            >
              Launch Platform
            </Link>
            <Link
              to="/dashboard/routes"
              className="px-5 py-2.5 rounded-xl border border-[#1B314E] hover:border-[#22D3EE]/50 text-sm font-semibold text-[#F8FAFC] transition"
            >
              Route Awareness
            </Link>
          </div>
        </div>
      </section>

      <footer className="border-t border-[#1B314E]/70 py-8 px-4 sm:px-6 text-xs text-[#94A3B8]">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4">
          <BrandLogo />
          <p className="text-center sm:text-right">
            FogSignal · AWS Winter Hacks 2026 · Advisory community road visibility intelligence (not live sensors).
          </p>
        </div>
      </footer>
    </div>
  )
}
