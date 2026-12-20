import React from 'react'

export default function BrandLogo({ compact = false }) {
  return (
    <div className="inline-flex items-center gap-2.5 select-none">
      <div className="relative flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-[#3B82F6]/25 to-[#22D3EE]/20 border border-[#22D3EE]/35 shadow-sm">
        <svg
          width="22"
          height="22"
          viewBox="0 0 24 24"
          fill="none"
          aria-hidden="true"
          className="text-[#22D3EE]"
        >
          <path
            d="M4 15.5C6.5 13.5 9 13.5 12 15.5C15 17.5 17.5 17.5 20 15.5"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
          />
          <path
            d="M5 19C7.2 17.4 9.5 17.4 12 19C14.5 20.6 16.8 20.6 19 19"
            stroke="#A5F3FC"
            strokeOpacity="0.7"
            strokeWidth="1.5"
            strokeLinecap="round"
          />
          <circle cx="12" cy="8.5" r="2.2" fill="#22D3EE" />
          <path
            d="M8.1 5.6C9.2 4.6 10.5 4 12 4C13.5 4 14.8 4.6 15.9 5.6"
            stroke="#3B82F6"
            strokeWidth="1.7"
            strokeLinecap="round"
          />
          <path
            d="M5.6 3.5C7.3 1.9 9.5 1 12 1C14.5 1 16.7 1.9 18.4 3.5"
            stroke="#22D3EE"
            strokeOpacity="0.55"
            strokeWidth="1.5"
            strokeLinecap="round"
          />
        </svg>
      </div>
      {!compact && (
        <div className="flex flex-col leading-none">
          <span className="text-base font-bold tracking-tight text-[#F8FAFC]">
            Fog<span className="text-[#22D3EE]">Signal</span>
          </span>
          <span className="text-[10px] font-medium uppercase tracking-wider text-[#94A3B8]">
            Winter Road Intelligence
          </span>
        </div>
      )}
    </div>
  )
}
