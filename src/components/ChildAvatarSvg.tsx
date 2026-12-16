import { getAvatarOption, type ChildAvatarId } from '../lib/adultAccessTypes';

interface ChildAvatarSvgProps {
  avatar: ChildAvatarId;
  className?: string;
}

export function ChildAvatarSvg({ avatar, className = 'w-16 h-16' }: ChildAvatarSvgProps) {
  const meta = getAvatarOption(avatar);

  return (
    <svg
      viewBox="0 0 80 80"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <rect width="80" height="80" rx="22" fill={meta.bgHex} />

      {avatar === 'owl' && (
        <g>
          <ellipse cx="40" cy="46" rx="22" ry="20" fill="#D97706" />
          <path d="M22 30L28 20L35 28Z" fill="#B45309" />
          <path d="M58 30L52 20L45 28Z" fill="#B45309" />
          <ellipse cx="40" cy="52" rx="13" ry="11" fill="#FEF3C7" />
          <circle cx="31" cy="39" r="7.5" fill="#FFFFFF" />
          <circle cx="49" cy="39" r="7.5" fill="#FFFFFF" />
          <circle cx="31" cy="39" r="3.5" fill="#1F2937" />
          <circle cx="49" cy="39" r="3.5" fill="#1F2937" />
          <path d="M36 44L44 44L40 50Z" fill="#F59E0B" />
        </g>
      )}

      {avatar === 'fox' && (
        <g>
          <path d="M18 24L32 32L22 44Z" fill="#EA580C" />
          <path d="M62 24L48 32L58 44Z" fill="#EA580C" />
          <ellipse cx="40" cy="46" rx="22" ry="18" fill="#F97316" />
          <path d="M22 48C26 57 34 62 40 62C46 62 54 57 58 48L40 52Z" fill="#FFF7ED" />
          <circle cx="31" cy="42" r="3.5" fill="#1F2937" />
          <circle cx="49" cy="42" r="3.5" fill="#1F2937" />
          <ellipse cx="40" cy="50" rx="4" ry="3" fill="#1F2937" />
        </g>
      )}

      {avatar === 'turtle' && (
        <g>
          <circle cx="24" cy="56" r="6" fill="#22C55E" />
          <circle cx="56" cy="56" r="6" fill="#22C55E" />
          <path d="M18 49C18 35 28 26 40 26C52 26 62 35 62 49Z" fill="#15803D" />
          <path d="M27 48C27 38 33 32 40 32C47 32 53 38 53 48Z" fill="#16A34A" />
          <circle cx="40" cy="52" r="10" fill="#4ADE80" />
          <circle cx="36" cy="50" r="2.5" fill="#14532D" />
          <circle cx="44" cy="50" r="2.5" fill="#14532D" />
          <path d="M36 56C38 58 42 58 44 56" stroke="#14532D" strokeWidth="2.2" strokeLinecap="round" />
        </g>
      )}

      {avatar === 'bear' && (
        <g>
          <circle cx="24" cy="28" r="8" fill="#7C3AED" />
          <circle cx="56" cy="28" r="8" fill="#7C3AED" />
          <circle cx="24" cy="28" r="4" fill="#DDD6FE" />
          <circle cx="56" cy="28" r="4" fill="#DDD6FE" />
          <circle cx="40" cy="44" r="21" fill="#8B5CF6" />
          <ellipse cx="40" cy="51" rx="11" ry="9" fill="#EDE9FE" />
          <circle cx="32" cy="40" r="3.2" fill="#1F2937" />
          <circle cx="48" cy="40" r="3.2" fill="#1F2937" />
          <ellipse cx="40" cy="48" rx="4" ry="2.8" fill="#4C1D95" />
          <path d="M36 54C38 56 42 56 44 54" stroke="#4C1D95" strokeWidth="2" strokeLinecap="round" />
        </g>
      )}

      {avatar === 'star' && (
        <g>
          <path
            d="M40 16L46.8 31.2L63.4 33L50.8 44.2L54.4 60.4L40 52L25.6 60.4L29.2 44.2L16.6 33L33.2 31.2L40 16Z"
            fill="#2563EB"
          />
          <circle cx="34" cy="40" r="2.8" fill="#FFFFFF" />
          <circle cx="46" cy="40" r="2.8" fill="#FFFFFF" />
          <path d="M35 46C37.5 49 42.5 49 45 46" stroke="#FFFFFF" strokeWidth="2.4" strokeLinecap="round" />
        </g>
      )}

      {avatar === 'cloud' && (
        <g>
          <circle cx="30" cy="44" r="13" fill="#EC4899" />
          <circle cx="44" cy="39" r="16" fill="#EC4899" />
          <circle cx="55" cy="46" r="11" fill="#EC4899" />
          <rect x="26" y="42" width="32" height="15" rx="7.5" fill="#EC4899" />
          <circle cx="35" cy="44" r="2.8" fill="#FFFFFF" />
          <circle cx="47" cy="44" r="2.8" fill="#FFFFFF" />
          <path d="M37 50C39.5 52.5 42.5 52.5 45 50" stroke="#FFFFFF" strokeWidth="2.3" strokeLinecap="round" />
        </g>
      )}
    </svg>
  );
}
