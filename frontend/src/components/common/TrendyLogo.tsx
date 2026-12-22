import { useId } from 'react';

interface TrendyLogoProps {
  showWordmark?: boolean;
  showTagline?: boolean;
  size?: 'sm' | 'md' | 'lg';
  inverted?: boolean;
}

export function TrendyLogo({
  showWordmark = true,
  showTagline = false,
  size = 'md',
  inverted = false,
}: TrendyLogoProps) {
  const gradId = useId();
  const iconDim = size === 'sm' ? 28 : size === 'lg' ? 42 : 34;

  return (
    <span className="inline-flex items-center gap-2.5 select-none">
      <svg
        width={iconDim}
        height={iconDim}
        viewBox="0 0 64 64"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id={gradId} x1="8" y1="8" x2="56" y2="58" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#D63B7A" />
            <stop offset="55%" stopColor="#B52E65" />
            <stop offset="100%" stopColor="#6E193E" />
          </linearGradient>
        </defs>
        <path
          d="M8 18C14 10 26 9 38 9H56C52 16 46 20 38 20H33V48C33 53 28 57 22 58V22C15 22 10 21 8 18Z"
          fill={`url(#${gradId})`}
        />
        <path
          d="M36 25H49C46 31 41 34 36 34V25Z"
          fill={`url(#${gradId})`}
          opacity="0.92"
        />
      </svg>

      {showWordmark && (
        <span className="flex flex-col leading-none">
          <span
            className={`font-semibold tracking-[0.18em] ${
              inverted ? 'text-white' : 'text-[var(--text-primary)]'
            } ${size === 'sm' ? 'text-base' : size === 'lg' ? 'text-2xl' : 'text-lg'}`}
          >
            TRENDY
          </span>
          {showTagline && (
            <span
              className={`mt-1 text-[11px] tracking-wide ${
                inverted ? 'text-white/70' : 'text-[var(--text-secondary)]'
              }`}
            >
              Feel Good. Have Fun.{' '}
              <span className="font-medium text-[var(--brand-magenta)]">Your Secret.</span>
            </span>
          )}
        </span>
      )}
    </span>
  );
}
