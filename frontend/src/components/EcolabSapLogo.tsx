import React from 'react';

export const EcolabSapLogo: React.FC<{ className?: string }> = ({ className = 'h-11 w-auto' }) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    viewBox="0 0 220 56"
    fill="none"
    className={className}
    aria-label="Ecolab Contabilidad SAT estilo SAP"
  >
    <defs>
      <linearGradient id="sapBlueUI" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stopColor="#0070F2" />
        <stop offset="100%" stopColor="#0038A8" />
      </linearGradient>
      <linearGradient id="sapGoldUI" x1="0%" y1="0%" x2="100%" y2="0%">
        <stop offset="0%" stopColor="#F0AB00" />
        <stop offset="100%" stopColor="#E9730C" />
      </linearGradient>
    </defs>
    <path d="M4 6H74L58 50H4V6Z" fill="url(#sapBlueUI)" />
    <path d="M58 50L74 6H80L64 50H58Z" fill="url(#sapGoldUI)" />
    <rect x="14" y="16" width="28" height="4" rx="1" fill="#FFFFFF" />
    <rect x="14" y="25" width="22" height="4" rx="1" fill="#BFDBFE" />
    <rect x="14" y="34" width="16" height="4" rx="1" fill="#F0AB00" />
    <text
      x="88"
      y="26"
      fontFamily="Inter, Segoe UI, Arial, sans-serif"
      fontWeight="800"
      fontSize="20"
      letterSpacing="0.5"
      fill="#FFFFFF"
    >
      ECOLAB
    </text>
    <text
      x="88"
      y="42"
      fontFamily="Inter, Segoe UI, Arial, sans-serif"
      fontWeight="700"
      fontSize="10"
      letterSpacing="1.4"
      fill="#93C5FD"
    >
      CONTABILIDAD · SAT
    </text>
  </svg>
);
