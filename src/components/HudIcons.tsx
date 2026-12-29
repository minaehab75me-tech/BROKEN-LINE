import React from 'react';

export function RifleIcon({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
      <circle cx="12" cy="6.2" r="2.7" fill="#5daeff" stroke="#0d1210" strokeWidth="1.4" />
      <path d="M6.8 18.5c0-3.4 2.2-6.2 5.2-6.2s5.2 2.8 5.2 6.2H6.8z" fill="#3a6b99" stroke="#0d1210" strokeWidth="1.4" />
      <path d="M10 14.5h9.5" stroke="#e6e4dc" strokeWidth="2.1" strokeLinecap="round" />
      <path d="M16 14.5v2.3" stroke="#e6e4dc" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

export function MgIcon({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
      <rect x="4" y="10" width="13.5" height="3.8" rx="1" fill="#5daeff" stroke="#0d1210" strokeWidth="1.3" />
      <path d="M17.5 11.9H21" stroke="#e6e4dc" strokeWidth="2" strokeLinecap="round" />
      <path d="M14.5 13.8l2.5 5.2M12.5 13.8l-2 5.2" stroke="#e6e4dc" strokeWidth="1.7" strokeLinecap="round" />
      <rect x="7" y="13.8" width="3.5" height="3.6" fill="#d9a84a" stroke="#0d1210" strokeWidth="1" />
    </svg>
  );
}

export function TankIcon({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
      <rect x="3" y="13" width="17" height="5.2" rx="2.4" fill="#36423d" stroke="#0d1210" strokeWidth="1.4" />
      <path d="M6.5 13l1.6-4h6.8l1.6 4H6.5z" fill="#5daeff" stroke="#0d1210" strokeWidth="1.3" />
      <path d="M15.2 10.6h6.4" stroke="#e6e4dc" strokeWidth="2.1" strokeLinecap="round" />
      <circle cx="6.8" cy="15.6" r="1.2" fill="#e6e4dc" />
      <circle cx="11.5" cy="15.6" r="1.2" fill="#e6e4dc" />
      <circle cx="16.2" cy="15.6" r="1.2" fill="#e6e4dc" />
    </svg>
  );
}

export function TruckIcon({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
      <rect x="2.8" y="8" width="11.2" height="7.5" rx="0.8" fill="#c9b485" stroke="#0d1210" strokeWidth="1.3" />
      <path d="M14 10.5h4.2l2.3 2.7v2.3H14v-5z" fill="#5daeff" stroke="#0d1210" strokeWidth="1.3" />
      <circle cx="7.2" cy="16.6" r="2.2" fill="#2c3330" stroke="#e6e4dc" strokeWidth="1.2" />
      <circle cx="17.2" cy="16.6" r="2.2" fill="#2c3330" stroke="#e6e4dc" strokeWidth="1.2" />
      <path d="M6.5 11.7h4M8.5 9.8v3.8" stroke="#18201c" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}

export function SandbagIcon({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
      <rect x="3" y="13.5" width="8.5" height="4.2" rx="1.4" fill="#c9b180" stroke="#0d1210" strokeWidth="1.2" />
      <rect x="12.5" y="13.5" width="8.5" height="4.2" rx="1.4" fill="#b49c6e" stroke="#0d1210" strokeWidth="1.2" />
      <rect x="6.8" y="8.8" width="10.4" height="4.2" rx="1.4" fill="#d8c394" stroke="#0d1210" strokeWidth="1.2" />
      <path d="M3 18.8h18" stroke="#e6e4dc" strokeWidth="1.4" strokeLinecap="round" />
    </svg>
  );
}

export function ShieldIcon({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
      <path
        d="M12 3l7.5 3v6.2c0 4.6-3.2 8.2-7.5 9.3-4.3-1.1-7.5-4.7-7.5-9.3V6L12 3z"
        fill="#58b4ff"
        fillOpacity="0.28"
        stroke="#72c7ff"
        strokeWidth="1.8"
      />
    </svg>
  );
}

export function DefiladeEmblem({ className = 'w-14 h-14' }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={className} fill="none" aria-hidden="true">
      <path d="M32 6L56 18V38L32 58L8 38V18L32 6Z" fill="rgba(18,24,21,0.85)" stroke="#d9a441" strokeWidth="2.4" />
      <path d="M16 39H48" stroke="#d9a441" strokeWidth="3.2" strokeLinecap="round" />
      <path d="M22 33L32 18L42 33H22Z" fill="#4f9de0" fillOpacity="0.9" stroke="#e6e4dc" strokeWidth="1.8" />
      <path d="M32 23V45" stroke="#e6e4dc" strokeWidth="1.8" strokeLinecap="round" />
      <circle cx="32" cy="18" r="2.2" fill="#f3c669" />
    </svg>
  );
}

export function MedicIcon({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
      <rect x="4" y="6" width="16" height="13" rx="2" fill="#eceae2" stroke="#0d1210" strokeWidth="1.4" />
      <path d="M12 9v7M8.5 12.5h7" stroke="#d93832" strokeWidth="2.6" strokeLinecap="round" />
    </svg>
  );
}

export function DroneIcon({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
      <path d="M6.5 6.5l11 11M17.5 6.5l-11 11" stroke="#b9c9cf" strokeWidth="1.7" strokeLinecap="round" />
      <circle cx="6" cy="6" r="2.5" stroke="#58d5ff" strokeWidth="1.6" />
      <circle cx="18" cy="6" r="2.5" stroke="#58d5ff" strokeWidth="1.6" />
      <circle cx="6" cy="18" r="2.5" stroke="#58d5ff" strokeWidth="1.6" />
      <circle cx="18" cy="18" r="2.5" stroke="#58d5ff" strokeWidth="1.6" />
      <rect x="9.3" y="9.3" width="5.4" height="5.4" rx="1" fill="#2e3e46" stroke="#58d5ff" strokeWidth="1.3" />
    </svg>
  );
}

export function MortarIcon({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
      <circle cx="12" cy="12" r="7.5" stroke="#ff7a4a" strokeWidth="1.7" strokeDasharray="3 2" />
      <circle cx="12" cy="12" r="2.3" fill="#ffc46b" />
      <path d="M12 2.5v3.5M12 18v3.5M2.5 12H6M18 12h3.5" stroke="#ff7a4a" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

export function BuildingIcon({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
      <rect x="5" y="3.5" width="14" height="17" rx="1" fill="#3a4c57" stroke="#72c7ff" strokeWidth="1.6" />
      <path d="M9 8h2M13 8h2M9 12h2M13 12h2M10.5 20.5v-4h3v4" stroke="#e6e4dc" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

export function EngineerIcon({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
      <path d="M6.5 11.2a5.5 5.5 0 0 1 11 0v1.3h-11v-1.3z" fill="#f0b93c" stroke="#0d1210" strokeWidth="1.35" />
      <path d="M5 12.5h14" stroke="#f0b93c" strokeWidth="2" strokeLinecap="round" />
      <path d="M12 6.2v3.6" stroke="#fff0c2" strokeWidth="1.4" strokeLinecap="round" />
      <path d="M8.3 15.2l7.4 4.2M15.7 15.2l-7.4 4.2" stroke="#c8d4d8" strokeWidth="1.8" strokeLinecap="round" />
      <circle cx="12" cy="17.3" r="1.5" fill="#4f9de0" stroke="#0d1210" strokeWidth="1" />
    </svg>
  );
}

export function TrenchIcon({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
      <path d="M2.5 10h4.2l1.8 7h7l1.8-7h4.2" stroke="#c9b180" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M8.5 17h7" stroke="#6ee0c8" strokeWidth="2" strokeLinecap="round" />
      <rect x="2.5" y="6.2" width="4.4" height="2.6" rx="0.9" fill="#c9b180" stroke="#0d1210" strokeWidth="1" />
      <rect x="17.1" y="6.2" width="4.4" height="2.6" rx="0.9" fill="#c9b180" stroke="#0d1210" strokeWidth="1" />
    </svg>
  );
}

export function SmokeIcon({ className = 'w-3.5 h-3.5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
      <circle cx="9.5" cy="11.5" r="4.2" fill="#d8e0dc" fillOpacity="0.88" />
      <circle cx="14.5" cy="10.2" r="4.6" fill="#eef2ee" fillOpacity="0.9" />
      <circle cx="12" cy="7.5" r="3.4" fill="#c4ccc8" fillOpacity="0.8" />
      <rect x="9.5" y="15.5" width="5" height="5.5" rx="1" fill="#5e6862" stroke="#0d1210" strokeWidth="1.2" />
    </svg>
  );
}

export function ReconIcon({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
      <circle cx="12" cy="12" r="7.5" stroke="#ff8a5b" strokeWidth="1.6" />
      <circle cx="12" cy="12" r="2.2" fill="#ff5a4a" />
      <path d="M12 2.5v4M12 17.5v4M2.5 12h4M17.5 12h4" stroke="#f0d6b8" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

export function SamIcon({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
      <rect x="3" y="14" width="17" height="4.5" rx="1.6" fill="#466885" stroke="#0d1210" strokeWidth="1.3" />
      <path d="M6.5 14l5-6.5 2.4 1.8-4 4.7H6.5z" fill="#e6e4dc" stroke="#0d1210" strokeWidth="1.2" />
      <path d="M15 9.5a4 4 0 0 1 3.5 3.5" stroke="#6ee0c8" strokeWidth="1.7" strokeLinecap="round" />
      <path d="M15.8 6.8a6.2 6.2 0 0 1 5.4 5.4" stroke="#6ee0c8" strokeWidth="1.4" strokeLinecap="round" />
      <circle cx="7" cy="19.2" r="1.4" fill="#d9d5c8" />
      <circle cx="12" cy="19.2" r="1.4" fill="#d9d5c8" />
      <circle cx="17" cy="19.2" r="1.4" fill="#d9d5c8" />
    </svg>
  );
}

export function HeliIcon({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
      <path d="M3 6.5h18" stroke="#6ee0c8" strokeWidth="1.9" strokeLinecap="round" />
      <path d="M12 6.5v3" stroke="#e6e4dc" strokeWidth="1.8" />
      <path d="M5 11.5h10.5l3.2 2.4v2.1H7.5L5 11.5z" fill="#5daeff" stroke="#0d1210" strokeWidth="1.3" />
      <path d="M5 13H2.5v-2" stroke="#e6e4dc" strokeWidth="1.5" strokeLinecap="round" />
      <path d="M7.5 18.2h10.5" stroke="#d9d5c8" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}

export function JetIcon({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
      <path
        d="M12 2.5L15 10l6.5 4.2v2.2L15 14.5l-.6 4.4 2.6 1.8V22l-5-1.2L7 22v-1.3l2.6-1.8-.6-4.4-6.5 1.9v-2.2L9 10l3-7.5z"
        fill="#ff9b54"
        stroke="#0d1210"
        strokeWidth="1.2"
      />
    </svg>
  );
}

export function AirdropIcon({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
      <path d="M4.5 10.5a7.5 7.5 0 0 1 15 0H4.5z" fill="#6ee0c8" stroke="#0d1210" strokeWidth="1.3" />
      <path d="M6 10.5l4.2 5.2M18 10.5l-4.2 5.2M12 10.5v5.2" stroke="#d9d5c8" strokeWidth="1.2" />
      <rect x="8.5" y="15.5" width="7" height="5.2" rx="0.8" fill="#d9a84a" stroke="#0d1210" strokeWidth="1.2" />
    </svg>
  );
}

export function RetreatFlagIcon({ className = 'w-3.5 h-3.5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
      <path d="M6 3v18" stroke="#e6e4dc" strokeWidth="2" strokeLinecap="round" />
      <path d="M6 4.5h12l-2.4 4L18 12.5H6v-8z" fill="#f4f1e8" stroke="#0d1210" strokeWidth="1.2" />
    </svg>
  );
}

export function LaserIcon({ className = 'w-3.5 h-3.5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
      <path d="M12 3l6.5 9L12 21 5.5 12 12 3z" stroke="#ff6354" strokeWidth="1.8" fill="#ff3b30" fillOpacity="0.22" />
      <circle cx="12" cy="12" r="2.2" fill="#ffd5cc" />
    </svg>
  );
}


