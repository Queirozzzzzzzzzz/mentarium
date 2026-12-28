import type { ReactNode } from 'react'

const icon = (content: ReactNode) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {content}
  </svg>
)

export const icons = {
  calendar: icon(<><rect x="4" y="5.5" width="16" height="14" rx="2.5" /><path d="M4 10h16M8.5 3.5v4M15.5 3.5v4" /></>),
  growth: icon(<><path d="M12 20v-9" /><path d="M12 13c-5 0-7-2.6-7-6.5 4.600 0 7 2 7 6.500Z" fill="currentColor" /><path d="M12 10.500c0-4 2.400-6 7-6 0 4-2 6-7 6Z" fill="currentColor" /></>),
  globe: icon(<><circle cx="12" cy="12" r="8.500" /><path d="M3.500 12h17M12 3.500c5 5 5 12 0 17M12 3.500c-5 5-5 12 0 17" /></>),
  fraction: icon(<><rect x="9" y="2.500" width="6" height="6" rx="1" /><path d="M5 12h14" /><rect x="9" y="15.500" width="6" height="6" rx="1" /></>),
  power: icon(<><rect x="3.500" y="9.500" width="10" height="10" rx="1.500" /><rect x="16.500" y="4" width="5" height="5" rx="1" /></>),
  sliders: icon(<><path d="M4 7h9M19 7h1M4 17h1M11 17h9" /><circle cx="16" cy="7" r="2.500" fill="currentColor" /><circle cx="8" cy="17" r="2.500" fill="currentColor" /></>),
}
