import React, { useState } from 'react';
import { getCountryFlag, getCountryCode } from '../utils/helpers';

export interface CountryFlagProps {
  nationality?: string;
  flag?: string;
  countryCode?: string;
  className?: string;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  showName?: boolean;
  nameClassName?: string;
}

const SIZE_MAP = {
  xs: {
    img: 'w-4.5 h-3',
    emoji: 'text-sm',
    container: 'h-4',
  },
  sm: {
    img: 'w-5.5 h-3.5',
    emoji: 'text-base',
    container: 'h-5',
  },
  md: {
    img: 'w-7 h-4.5',
    emoji: 'text-xl',
    container: 'h-6',
  },
  lg: {
    img: 'w-9 h-6',
    emoji: 'text-2xl',
    container: 'h-8',
  },
  xl: {
    img: 'w-12 h-8',
    emoji: 'text-3xl',
    container: 'h-10',
  },
};

export const CountryFlag: React.FC<CountryFlagProps> = ({
  nationality,
  flag: directFlag,
  countryCode: directCode,
  className = '',
  size = 'sm',
  showName = false,
  nameClassName = 'text-zinc-200 font-medium',
}) => {
  const [imgError, setImgError] = useState(false);

  const emoji = directFlag || getCountryFlag(nationality);
  const code = (directCode || getCountryCode(nationality)).toLowerCase();
  const sizeConfig = SIZE_MAP[size] || SIZE_MAP.sm;

  // Use FlagCDN for crisp visual flag representation across all operating systems (especially Windows)
  const flagUrl = code && !imgError ? `https://flagcdn.com/w40/${code}.png` : '';
  const flagUrl2x = code && !imgError ? `https://flagcdn.com/w80/${code}.png 2x` : '';

  return (
    <span
      className={`inline-flex items-center gap-1.5 align-middle select-none ${className}`}
      title={nationality || 'Nationality Flag'}
    >
      <span className={`inline-flex items-center justify-center flex-shrink-0 ${sizeConfig.container}`}>
        {flagUrl ? (
          <img
            src={flagUrl}
            srcSet={flagUrl2x}
            alt={nationality ? `${nationality} Flag` : 'Flag'}
            onError={() => setImgError(true)}
            className={`${sizeConfig.img} object-cover rounded-[3px] shadow-sm border border-black/20 ring-1 ring-white/10`}
            loading="lazy"
          />
        ) : (
          <span
            className={`${sizeConfig.emoji} leading-none font-['Twemoji_Country_Flags','Segoe_UI_Emoji','Apple_Color_Emoji',sans-serif]`}
            role="img"
            aria-label={nationality || 'Flag'}
          >
            {emoji || '🌐'}
          </span>
        )}
      </span>

      {showName && nationality && (
        <span className={nameClassName}>{nationality}</span>
      )}
    </span>
  );
};

export default CountryFlag;
