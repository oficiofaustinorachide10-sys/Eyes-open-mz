import React, { useId } from 'react';
import { CountryFlagId } from '../types/game';

interface CountryFlagIconProps {
  country: CountryFlagId;
  className?: string;
  waving?: boolean;
}

export const CountryFlagIcon: React.FC<CountryFlagIconProps> = ({
  country,
  className = 'w-8 h-5 rounded-sm shrink-0',
  waving = true,
}) => {
  const uid = useId().replace(/:/g, '');
  const clothGradId = `cloth-shade-${uid}`;
  const wrapperClass = waving ? `flag-cloth inline-block ${className}` : `inline-block overflow-hidden shadow-sm ${className}`;

  const renderSvgContent = () => {
    switch (country) {
      case 'MZ':
        return (
          <>
            <rect width="60" height="13" y="0" fill="#007168" />
            <rect width="60" height="2" y="13" fill="#ffffff" />
            <rect width="60" height="10" y="15" fill="#111111" />
            <rect width="60" height="2" y="25" fill="#ffffff" />
            <rect width="60" height="13" y="27" fill="#fce100" />
            <polygon points="0,0 26,20 0,40" fill="#d21034" />
            {/* Gold star */}
            <polygon
              points="9.2,13.2 10.7,17.6 15.3,17.6 11.6,20.3 13,24.7 9.2,22 5.4,24.7 6.8,20.3 3.1,17.6 7.7,17.6"
              fill="#fce100"
            />
            {/* Book emblem */}
            <polygon points="6.6,19.4 9.2,18.7 11.8,19.4 11.5,21.5 9.2,20.8 6.9,21.5" fill="#ffffff" />
            <line x1="6.4" y1="22.1" x2="12.1" y2="16.5" stroke="#18181b" strokeWidth="0.9" strokeLinecap="round" />
            <line x1="6.6" y1="16.6" x2="11.9" y2="22.1" stroke="#18181b" strokeWidth="0.9" strokeLinecap="round" />
          </>
        );
      case 'BR':
        return (
          <>
            <rect width="60" height="40" fill="#009739" />
            <polygon points="30,4.5 55,20 30,35.5 5,20" fill="#fedd00" />
            <circle cx="30" cy="20" r="7.8" fill="#002776" />
            <path d="M22.5 18.8 Q30 16 37.5 21.4" stroke="#ffffff" strokeWidth="1.5" fill="none" />
            <circle cx="27" cy="22.5" r="0.6" fill="#ffffff" />
            <circle cx="30.5" cy="23.5" r="0.6" fill="#ffffff" />
            <circle cx="33" cy="21.8" r="0.6" fill="#ffffff" />
            <circle cx="31" cy="17.5" r="0.6" fill="#ffffff" />
          </>
        );
      case 'AO':
        return (
          <>
            <rect width="60" height="20" y="0" fill="#cc092f" />
            <rect width="60" height="20" y="20" fill="#111111" />
            <path
              d="M27.2 13.8 A7 7 0 1 1 25.5 25.5"
              fill="none"
              stroke="#ffcb00"
              strokeWidth="2.3"
              strokeDasharray="2.4 1.2"
            />
            <polygon points="29.5,16.2 30.3,18.4 32.6,18.4 30.8,19.7 31.4,21.9 29.5,20.6 27.6,21.9 28.2,19.7 26.4,18.4 28.7,18.4" fill="#ffcb00" />
            <path d="M24 25 L35.5 16.5 L36.6 17.7 L25.2 26 Z" fill="#ffcb00" />
          </>
        );
      case 'CV':
        return (
          <>
            <rect width="60" height="40" fill="#003893" />
            <rect width="60" height="3" y="20.5" fill="#ffffff" />
            <rect width="60" height="3" y="23.5" fill="#cf2027" />
            <rect width="60" height="3" y="26.5" fill="#ffffff" />
            <circle cx="22.5" cy="25" r="7.2" fill="none" stroke="#f7d116" strokeWidth="1.7" strokeDasharray="1.5 2.7" />
          </>
        );
      case 'PT':
        return (
          <>
            <rect width="24" height="40" x="0" fill="#006600" />
            <rect width="36" height="40" x="24" fill="#ff0000" />
            <circle cx="24" cy="20" r="7.2" fill="#ffff00" stroke="#9b7322" strokeWidth="0.6" />
            <rect x="21.2" y="16.8" width="5.6" height="6.4" rx="1.4" fill="#cc092f" stroke="#ffffff" strokeWidth="0.7" />
          </>
        );
      case 'ZA':
        return (
          <>
            <rect width="60" height="13.5" y="0" fill="#e03c31" />
            <rect width="60" height="13.5" y="26.5" fill="#001489" />
            <path d="M0,0 L25,16.5 L60,16.5 L60,23.5 L25,23.5 L0,40" fill="none" stroke="#ffffff" strokeWidth="8.2" />
            <path d="M0,0 L25,16.5 L60,16.5 L60,23.5 L25,23.5 L0,40" fill="none" stroke="#007749" strokeWidth="5.4" />
            <polygon points="0,4.5 21,20 0,35.5" fill="#111111" stroke="#ffb81c" strokeWidth="2.1" />
          </>
        );
    }
  };

  return (
    <span className={wrapperClass}>
      <svg viewBox="0 0 60 40" className="w-full h-full block" aria-hidden="true">
        <defs>
          <linearGradient id={clothGradId} x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#000000" stopOpacity="0.22" />
            <stop offset="18%" stopColor="#ffffff" stopOpacity="0.16" />
            <stop offset="38%" stopColor="#000000" stopOpacity="0.14" />
            <stop offset="60%" stopColor="#ffffff" stopOpacity="0.18" />
            <stop offset="82%" stopColor="#000000" stopOpacity="0.16" />
            <stop offset="100%" stopColor="#ffffff" stopOpacity="0.08" />
          </linearGradient>
        </defs>
        {renderSvgContent()}
        {/* Realistic cloth ripple shade & highlight folds */}
        <rect width="60" height="40" fill={`url(#${clothGradId})`} />
      </svg>
    </span>
  );
};
