import React from 'react';

interface MascotProps {
  skin?: string;
  mood?: 'happy' | 'focused' | 'sleepy';
  size?: number;
}

export const Mascot: React.FC<MascotProps> = ({ skin = 'none', mood = 'happy', size = 84 }) => {
  return (
    <svg
      viewBox="0 0 100 100"
      width={size}
      height={size}
      aria-label="Mascotte LUNOO"
      className="select-none shrink-0"
    >
      <circle cx="50" cy="54" r="38" fill="#3B6CFF" stroke="#2A46E6" strokeWidth="3" />
      <path d="M18 28 L33 40 L15 44 Z" fill="#2A46E6" />
      <path d="M82 28 L67 40 L85 44 Z" fill="#2A46E6" />

      {/* Belly */}
      <ellipse cx="50" cy="68" rx="22" ry="18" fill="#FFF8E9" />

      {/* Eyes */}
      <circle cx="36" cy="48" r="11" fill="#FFFFFF" />
      <circle cx="64" cy="48" r="11" fill="#FFFFFF" />
      {mood === 'sleepy' ? (
        <>
          <path d="M29 48 Q36 53 43 48" stroke="#1D2445" strokeWidth="2.5" fill="none" />
          <path d="M57 48 Q64 53 71 48" stroke="#1D2445" strokeWidth="2.5" fill="none" />
        </>
      ) : (
        <>
          <circle cx="36" cy="48" r="4.5" fill="#1D2445" />
          <circle cx="64" cy="48" r="4.5" fill="#1D2445" />
          <circle cx="37.5" cy="46.5" r="1.5" fill="#FFFFFF" />
          <circle cx="65.5" cy="46.5" r="1.5" fill="#FFFFFF" />
        </>
      )}

      {/* Beak */}
      <path d="M45 56 L55 56 L50 64 Z" fill="#FFC629" />

      {/* Skins */}
      {skin === 'glasses' && (
        <g stroke="#1D2445" strokeWidth="2.5" fill="none">
          <circle cx="36" cy="48" r="13" />
          <circle cx="64" cy="48" r="13" />
          <line x1="49" y1="48" x2="51" y2="48" />
        </g>
      )}
      {skin === 'crown' && (
        <path
          d="M32 22 L38 10 L50 18 L62 10 L68 22 Z"
          fill="#FFC629"
          stroke="#d6a336"
          strokeWidth="2"
        />
      )}
      {skin === 'wizard' && (
        <g>
          <path d="M25 26 L50 2 L75 26 Z" fill="#2A46E6" stroke="#1D2445" strokeWidth="2" />
          <ellipse cx="50" cy="26" rx="28" ry="5" fill="#2A46E6" />
          <circle cx="50" cy="14" r="3" fill="#FFC629" />
        </g>
      )}
    </svg>
  );
};
