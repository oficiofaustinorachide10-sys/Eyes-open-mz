import React from 'react';
import { CountryFlagId } from '../types/game';

interface CountryFlagIconProps {
  country: CountryFlagId;
  className?: string;
}

export const CountryFlagIcon: React.FC<CountryFlagIconProps> = ({
  country,
  className = 'w-7 h-5 rounded-sm shrink-0 shadow-sm',
}) => {
  switch (country) {
    case 'MZ':
      // Bandeira de Moçambique (Prioridade #1)
      return (
        <svg viewBox="0 0 60 40" className={className} aria-hidden="true">
          <rect width="60" height="13.33" y="0" fill="#007168" />
          <rect width="60" height="1.5" y="12.5" fill="#ffffff" />
          <rect width="60" height="12" y="14" fill="#111111" />
          <rect width="60" height="1.5" y="26" fill="#ffffff" />
          <rect width="60" height="12.5" y="27.5" fill="#fce100" />
          <polygon points="0,0 26,20 0,40" fill="#d21034" />
          <polygon
            points="9,13.5 10.6,18 15.2,18 11.5,20.8 12.9,25.2 9,22.5 5.1,25.2 6.5,20.8 2.8,18 7.4,18"
            fill="#fce100"
          />
        </svg>
      );
    case 'BR':
      return (
        <svg viewBox="0 0 60 40" className={className} aria-hidden="true">
          <rect width="60" height="40" fill="#009739" />
          <polygon points="30,5 54,20 30,35 6,20" fill="#fedd00" />
          <circle cx="30" cy="20" r="7.5" fill="#002776" />
          <path d="M23 19.5 Q30 16.5 37 20.5" stroke="#ffffff" strokeWidth="1.4" fill="none" />
        </svg>
      );
    case 'AO':
      return (
        <svg viewBox="0 0 60 40" className={className} aria-hidden="true">
          <rect width="60" height="20" y="0" fill="#cc092f" />
          <rect width="60" height="20" y="20" fill="#111111" />
          <circle cx="30" cy="20" r="6.5" fill="none" stroke="#ffcb00" strokeWidth="2" strokeDasharray="3 1.5" />
          <polygon points="29,14.5 31,14.5 30.5,20 33,22 28,23" fill="#ffcb00" />
        </svg>
      );
    case 'CV':
      return (
        <svg viewBox="0 0 60 40" className={className} aria-hidden="true">
          <rect width="60" height="40" fill="#003893" />
          <rect width="60" height="3" y="21" fill="#ffffff" />
          <rect width="60" height="3" y="24" fill="#cf2027" />
          <rect width="60" height="3" y="27" fill="#ffffff" />
          <circle cx="22" cy="24" r="7" fill="none" stroke="#f7d116" strokeWidth="1.6" strokeDasharray="1.8 2.6" />
        </svg>
      );
    case 'PT':
      return (
        <svg viewBox="0 0 60 40" className={className} aria-hidden="true">
          <rect width="24" height="40" x="0" fill="#006600" />
          <rect width="36" height="40" x="24" fill="#ff0000" />
          <circle cx="24" cy="20" r="7" fill="#ffff00" />
          <rect x="21.5" y="17" width="5" height="6" rx="1" fill="#cc092f" />
        </svg>
      );
    case 'ZA':
      return (
        <svg viewBox="0 0 60 40" className={className} aria-hidden="true">
          <rect width="60" height="14" y="0" fill="#e03c31" />
          <rect width="60" height="14" y="26" fill="#001489" />
          <polygon points="0,4 22,20 0,36" fill="#111111" stroke="#ffb81c" strokeWidth="2.4" />
          <path d="M0,0 L24,16 L60,16 L60,24 L24,24 L0,40" fill="none" stroke="#007749" strokeWidth="6" />
        </svg>
      );
  }
};
