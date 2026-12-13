import React from 'react';

interface MascotProps {
  skin?: string;
  mood?: 'happy' | 'focused' | 'sleepy';
  size?: number;
  animate?: boolean;
}

export const Mascot: React.FC<MascotProps> = ({
  skin = 'none',
  mood = 'happy',
  size = 84,
  animate = false,
}) => {
  return (
    <svg
      viewBox="0 0 100 100"
      width={size}
      height={size}
      aria-label="Mascotte LUNOO"
      className={`select-none shrink-0 ${animate ? 'animate-bounce-slow' : ''}`}
    >
      {/* Body */}
      <circle cx="50" cy="54" r="38" fill="#3B6CFF" stroke="#2A46E6" strokeWidth="3" />
      {/* Ears */}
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

      {/* ===== Skins ===== */}

      {/* Glasses */}
      {skin === 'glasses' && (
        <g stroke="#1D2445" strokeWidth="2.5" fill="none">
          <circle cx="36" cy="48" r="13" />
          <circle cx="64" cy="48" r="13" />
          <line x1="49" y1="48" x2="51" y2="48" />
        </g>
      )}

      {/* Crown */}
      {skin === 'crown' && (
        <path
          d="M32 22 L38 10 L50 18 L62 10 L68 22 Z"
          fill="#FFC629"
          stroke="#d6a336"
          strokeWidth="2"
        />
      )}

      {/* Wizard hat */}
      {skin === 'wizard' && (
        <g>
          <path d="M25 26 L50 2 L75 26 Z" fill="#2A46E6" stroke="#1D2445" strokeWidth="2" />
          <ellipse cx="50" cy="26" rx="28" ry="5" fill="#2A46E6" />
          <circle cx="50" cy="14" r="3" fill="#FFC629" />
        </g>
      )}

      {/* Scarf */}
      {skin === 'scarf' && (
        <g>
          <path d="M22 72 Q50 82 78 72 Q78 78 50 86 Q22 78 22 72 Z" fill="#FF6B6B" />
          <path d="M22 72 Q50 82 78 72" stroke="#E05050" strokeWidth="1.5" fill="none" />
          <rect x="60" y="78" width="8" height="16" rx="3" fill="#FF6B6B" stroke="#E05050" strokeWidth="1" />
          <rect x="52" y="80" width="8" height="14" rx="3" fill="#E05050" stroke="#C74040" strokeWidth="1" />
        </g>
      )}

      {/* Cape */}
      {skin === 'cape' && (
        <g>
          <path d="M20 55 Q15 75 25 95 L50 90 L75 95 Q85 75 80 55" fill="#9333EA" fillOpacity="0.8" stroke="#7E22CE" strokeWidth="1.5" />
          <circle cx="37" cy="58" r="3" fill="#FFC629" />
          <circle cx="63" cy="58" r="3" fill="#FFC629" />
          <line x1="37" y1="58" x2="63" y2="58" stroke="#FFC629" strokeWidth="1.5" />
        </g>
      )}

      {/* Bow tie */}
      {skin === 'bow_tie' && (
        <g>
          <path d="M40 68 L30 62 L30 74 Z" fill="#FF6B6B" />
          <path d="M60 68 L70 62 L70 74 Z" fill="#FF6B6B" />
          <circle cx="50" cy="68" r="3.5" fill="#E05050" />
        </g>
      )}

      {/* Pirate hat */}
      {skin === 'pirate' && (
        <g>
          <ellipse cx="50" cy="28" rx="32" ry="8" fill="#1D2445" />
          <path d="M18 28 Q22 8 50 6 Q78 8 82 28 Z" fill="#1D2445" />
          <path d="M38 18 L50 10 L62 18 Z" fill="#FFFFFF" />
          <circle cx="50" cy="15" r="2.5" fill="#1D2445" />
        </g>
      )}

      {/* Astronaut helmet */}
      {skin === 'astronaut' && (
        <g>
          <ellipse cx="50" cy="46" rx="34" ry="30" fill="none" stroke="#C0C8D8" strokeWidth="4" />
          <ellipse cx="50" cy="46" rx="30" ry="26" fill="#E0E8F5" fillOpacity="0.3" />
          <rect x="44" y="72" width="12" height="6" rx="2" fill="#C0C8D8" />
          <circle cx="22" cy="40" r="5" fill="#C0C8D8" stroke="#A0A8B8" strokeWidth="1.5" />
        </g>
      )}

      {/* Star accessory */}
      {skin === 'star' && (
        <g>
          <polygon
            points="50,4 54,16 67,16 57,24 61,36 50,28 39,36 43,24 33,16 46,16"
            fill="#FFC629"
            stroke="#d6a336"
            strokeWidth="1.5"
          />
          <circle cx="50" cy="20" r="3" fill="#FFE082" />
        </g>
      )}
    </svg>
  );
};
