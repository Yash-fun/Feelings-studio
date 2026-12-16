import React from 'react';
import type { FilmModeId, PuppetMoveId, StickerId } from '../types/filmRoom';

const STROKE = '#1E293B';

/**
 * Big iconic Movie Clapper Board for Home & Film Room entry.
 */
export const ClapperBoardSvg: React.FC<{ className?: string }> = ({ className = 'w-20 h-20' }) => (
  <svg viewBox="0 0 120 120" className={className} aria-hidden="true">
    {/* Soft stage glow */}
    <circle cx="60" cy="64" r="46" fill="#FEF3C7" />
    {/* Tilted top clapper arm */}
    <g transform="rotate(-14 22 48)">
      <rect x="20" y="28" width="80" height="18" rx="6" fill="#1E293B" stroke={STROKE} strokeWidth="4" />
      <path d="M30 28 L42 28 L34 46 L22 46 Z" fill="#F8FAFC" />
      <path d="M54 28 L66 28 L58 46 L46 46 Z" fill="#F8FAFC" />
      <path d="M78 28 L90 28 L82 46 L70 46 Z" fill="#F8FAFC" />
    </g>
    {/* Bottom clapper body */}
    <rect x="20" y="48" width="80" height="54" rx="10" fill="#334155" stroke={STROKE} strokeWidth="4.5" />
    {/* Top striped band on body */}
    <rect x="20" y="48" width="80" height="14" rx="4" fill="#1E293B" stroke={STROKE} strokeWidth="3.5" />
    <path d="M32 48 L44 48 L38 62 L26 62 Z" fill="#FDE047" />
    <path d="M56 48 L68 48 L62 62 L50 62 Z" fill="#FDE047" />
    <path d="M80 48 L92 48 L86 62 L74 62 Z" fill="#FDE047" />
    {/* Play star emblem inside slate */}
    <circle cx="60" cy="82" r="14" fill="#F97316" stroke={STROKE} strokeWidth="3.5" />
    <polygon points="56,75 68,82 56,89" fill="#FFFFFF" />
    {/* Hinge pin */}
    <circle cx="27" cy="54" r="3.5" fill="#FACC15" stroke={STROKE} strokeWidth="2" />
    {/* Cheerful sparkles */}
    <path d="M98 20 L101 26 L107 29 L101 32 L98 38 L95 32 L89 29 L95 26 Z" fill="#F59E0B" />
  </svg>
);

/**
 * Film-reel badge shown on Kids Gallery cards for movies.
 */
export const FilmReelBadgeSvg: React.FC<{ className?: string }> = ({ className = 'w-10 h-10' }) => (
  <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
    <circle cx="32" cy="32" r="26" fill="#0F172A" stroke="#F8FAFC" strokeWidth="4" />
    <circle cx="32" cy="32" r="8" fill="#FACC15" />
    <circle cx="32" cy="14" r="5" fill="#F8FAFC" />
    <circle cx="32" cy="50" r="5" fill="#F8FAFC" />
    <circle cx="14" cy="32" r="5" fill="#F8FAFC" />
    <circle cx="50" cy="32" r="5" fill="#F8FAFC" />
  </svg>
);

/**
 * 4 Big Picture Cards for Screen A ("Pick a way to film").
 */
export const FilmModeCardSvg: React.FC<{ mode: FilmModeId; className?: string }> = ({
  mode,
  className = 'w-28 h-28',
}) => {
  if (mode === 'toys') {
    return (
      <svg viewBox="0 0 120 120" className={className} aria-hidden="true">
        {/* Tabletop mat */}
        <rect x="12" y="74" width="96" height="30" rx="12" fill="#93C5FD" stroke={STROKE} strokeWidth="4" />
        {/* Colorful blocks */}
        <rect x="20" y="54" width="28" height="24" rx="5" fill="#EF4444" stroke={STROKE} strokeWidth="4" />
        <rect x="25" y="48" width="8" height="6" rx="2" fill="#EF4444" stroke={STROKE} strokeWidth="3" />
        <rect x="36" y="48" width="8" height="6" rx="2" fill="#EF4444" stroke={STROKE} strokeWidth="3" />
        <rect x="30" y="34" width="26" height="22" rx="5" fill="#22C55E" stroke={STROKE} strokeWidth="4" />
        {/* Cute teddy / clay toy */}
        <circle cx="78" cy="54" r="18" fill="#F59E0B" stroke={STROKE} strokeWidth="4" />
        <circle cx="66" cy="40" r="7" fill="#F59E0B" stroke={STROKE} strokeWidth="4" />
        <circle cx="90" cy="40" r="7" fill="#F59E0B" stroke={STROKE} strokeWidth="4" />
        <ellipse cx="78" cy="78" rx="16" ry="13" fill="#F59E0B" stroke={STROKE} strokeWidth="4" />
        <circle cx="72" cy="52" r="3" fill={STROKE} />
        <circle cx="84" cy="52" r="3" fill={STROKE} />
        <path d="M74 60 Q78 64 82 60" fill="none" stroke={STROKE} strokeWidth="3" strokeLinecap="round" />
        {/* Viewfinder corners */}
        <path d="M16 28 L16 18 L26 18" fill="none" stroke="#EA580C" strokeWidth="4.5" strokeLinecap="round" />
        <path d="M104 28 L104 18 L94 18" fill="none" stroke="#EA580C" strokeWidth="4.5" strokeLinecap="round" />
        <circle cx="92" cy="24" r="5" fill="#EF4444" />
      </svg>
    );
  }

  if (mode === 'stop-motion') {
    return (
      <svg viewBox="0 0 120 120" className={className} aria-hidden="true">
        {/* Ground strip */}
        <rect x="12" y="84" width="96" height="16" rx="8" fill="#A7F3D0" stroke={STROKE} strokeWidth="3.5" />
        {/* Onion-skin faint previous turtle positions */}
        <g opacity="0.28">
          <path d="M18 82 A18 16 0 0 1 54 82 Z" fill="#10B981" />
          <circle cx="56" cy="74" r="7" fill="#6EE7B7" />
        </g>
        <g opacity="0.52">
          <path d="M38 82 A18 16 0 0 1 74 82 Z" fill="#10B981" />
          <circle cx="76" cy="74" r="7" fill="#6EE7B7" />
        </g>
        {/* Main bright friendly turtle */}
        <rect x="64" y="80" width="8" height="10" rx="3" fill="#34D399" stroke={STROKE} strokeWidth="3.5" />
        <rect x="86" y="80" width="8" height="10" rx="3" fill="#34D399" stroke={STROKE} strokeWidth="3.5" />
        <path d="M56 82 A22 20 0 0 1 100 82 Z" fill="#10B981" stroke={STROKE} strokeWidth="4" />
        <path d="M68 65 L78 82 M88 65 L78 82" stroke="#065F46" strokeWidth="3" strokeLinecap="round" />
        <circle cx="102" cy="72" r="10" fill="#6EE7B7" stroke={STROKE} strokeWidth="4" />
        <circle cx="105" cy="70" r="2.6" fill={STROKE} />
        <path d="M102 76 Q106 78 109 75" fill="none" stroke={STROKE} strokeWidth="2.5" strokeLinecap="round" />
        {/* Hop motion arc */}
        <path d="M26 42 Q58 20 88 42" fill="none" stroke="#059669" strokeWidth="4" strokeDasharray="6 6" strokeLinecap="round" />
        <polygon points="86,34 96,44 83,46" fill="#059669" />
      </svg>
    );
  }

  if (mode === 'puppet') {
    return (
      <svg viewBox="0 0 120 120" className={className} aria-hidden="true">
        {/* Mini theater frame */}
        <rect x="14" y="18" width="92" height="84" rx="14" fill="#EDE9FE" stroke={STROKE} strokeWidth="4" />
        {/* Red curtains */}
        <path d="M14 18 H38 Q30 56 26 98 H14 Z" fill="#E11D48" stroke={STROKE} strokeWidth="3.5" />
        <path d="M106 18 H82 Q90 56 94 98 H106 Z" fill="#E11D48" stroke={STROKE} strokeWidth="3.5" />
        {/* Friendly puppet character in middle */}
        <circle cx="60" cy="66" r="22" fill="#FACC15" stroke={STROKE} strokeWidth="4" />
        <circle cx="52" cy="62" r="3.5" fill={STROKE} />
        <circle cx="68" cy="62" r="3.5" fill={STROKE} />
        <path d="M51 72 Q60 81 69 72" fill="none" stroke={STROKE} strokeWidth="3.8" strokeLinecap="round" />
        {/* Crown */}
        <polygon points="48,46 52,32 60,41 68,32 72,46" fill="#A855F7" stroke={STROKE} strokeWidth="3.5" strokeLinejoin="round" />
        {/* Waving hand */}
        <path d="M80 68 Q92 56 88 46" fill="none" stroke="#FACC15" strokeWidth="9" strokeLinecap="round" />
        <path d="M80 68 Q92 56 88 46" fill="none" stroke={STROKE} strokeWidth="3.5" strokeLinecap="round" />
      </svg>
    );
  }

  // 'drawing'
  return (
    <svg viewBox="0 0 120 120" className={className} aria-hidden="true">
      {/* Drawing paper */}
      <rect x="16" y="20" width="88" height="80" rx="14" fill="#FFFFFF" stroke={STROKE} strokeWidth="4" />
      {/* Bright rainbow stroke */}
      <path d="M28 78 Q56 32 86 72" fill="none" stroke="#EF4444" strokeWidth="8" strokeLinecap="round" />
      <path d="M32 82 Q56 44 82 76" fill="none" stroke="#FACC15" strokeWidth="7" strokeLinecap="round" />
      <path d="M38 86 Q56 56 76 80" fill="none" stroke="#3B82F6" strokeWidth="6" strokeLinecap="round" />
      {/* Chunky crayon */}
      <g transform="rotate(-35 84 44)">
        <rect x="74" y="20" width="18" height="46" rx="4" fill="#F97316" stroke={STROKE} strokeWidth="3.8" />
        <polygon points="74,66 92,66 83,80" fill="#FB923C" stroke={STROKE} strokeWidth="3.5" strokeLinejoin="round" />
        <line x1="74" y1="34" x2="92" y2="34" stroke={STROKE} strokeWidth="4" />
        <line x1="74" y1="54" x2="92" y2="54" stroke={STROKE} strokeWidth="4" />
      </g>
      {/* Recording dot */}
      <circle cx="32" cy="34" r="6" fill="#EF4444" />
    </svg>
  );
};

/**
 * 4 Big Movement Icons for Screen D (Puppet Show: Walk, Jump, Wave, Dance).
 */
export const PuppetMoveSvg: React.FC<{ move: PuppetMoveId; className?: string }> = ({
  move,
  className = 'w-16 h-16',
}) => {
  if (move === 'walk') {
    return (
      <svg viewBox="0 0 80 80" className={className} aria-hidden="true">
        <circle cx="40" cy="20" r="10" fill="#60A5FA" stroke={STROKE} strokeWidth="3.5" />
        <path d="M40 30 L40 48" stroke={STROKE} strokeWidth="5" strokeLinecap="round" />
        <path d="M40 36 L26 44 M40 36 L54 42" stroke={STROKE} strokeWidth="4.5" strokeLinecap="round" />
        <path d="M40 48 L26 66 M40 48 L56 64" stroke={STROKE} strokeWidth="5" strokeLinecap="round" />
        <path d="M14 68 H66" stroke="#93C5FD" strokeWidth="4" strokeLinecap="round" strokeDasharray="5 5" />
      </svg>
    );
  }
  if (move === 'jump') {
    return (
      <svg viewBox="0 0 80 80" className={className} aria-hidden="true">
        <circle cx="40" cy="20" r="10" fill="#FACC15" stroke={STROKE} strokeWidth="3.5" />
        <path d="M40 30 L40 46" stroke={STROKE} strokeWidth="5" strokeLinecap="round" />
        <path d="M40 34 L22 22 M40 34 L58 22" stroke={STROKE} strokeWidth="4.5" strokeLinecap="round" />
        <path d="M40 46 L28 58 M40 46 L52 58" stroke={STROKE} strokeWidth="5" strokeLinecap="round" />
        <path d="M40 72 L40 62 M34 66 L40 60 L46 66" fill="none" stroke="#EAB308" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    );
  }
  if (move === 'wave') {
    return (
      <svg viewBox="0 0 80 80" className={className} aria-hidden="true">
        <path
          d="M28 50 L28 24 C28 19 34 19 34 24 L34 38 L34 18 C34 13 41 13 41 18 L41 37 L41 20 C41 15 48 15 48 20 L48 39 L48 26 C48 21 55 21 55 26 L55 50 C55 62 46 68 38 68 C29 68 22 61 22 50 L22 40 C22 35 28 35 28 40 Z"
          fill="#34D399"
          stroke={STROKE}
          strokeWidth="3.5"
          strokeLinejoin="round"
        />
        <path d="M14 28 Q10 20 16 14" fill="none" stroke="#10B981" strokeWidth="3.5" strokeLinecap="round" />
        <path d="M64 26 Q69 18 63 12" fill="none" stroke="#10B981" strokeWidth="3.5" strokeLinecap="round" />
      </svg>
    );
  }
  // 'dance'
  return (
    <svg viewBox="0 0 80 80" className={className} aria-hidden="true">
      <circle cx="40" cy="22" r="10" fill="#FB7185" stroke={STROKE} strokeWidth="3.5" />
      <path d="M40 32 Q46 42 38 50" fill="none" stroke={STROKE} strokeWidth="5" strokeLinecap="round" />
      <path d="M41 36 L22 26 M41 36 L60 44" stroke={STROKE} strokeWidth="4.5" strokeLinecap="round" />
      <path d="M38 50 L26 66 M38 50 L54 64" stroke={STROKE} strokeWidth="5" strokeLinecap="round" />
      <path d="M62 16 L62 28 M62 16 L70 14 L70 24" fill="none" stroke="#F43F5E" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="59" cy="29" r="3.5" fill="#F43F5E" />
    </svg>
  );
};

/**
 * 8 Cheerful Draggable Stickers for Screen F ("Decorate").
 */
export const StickerSvg: React.FC<{ stickerId: StickerId; className?: string }> = ({
  stickerId,
  className = 'w-14 h-14',
}) => {
  switch (stickerId) {
    case 'star':
      return (
        <svg viewBox="0 0 80 80" className={className} aria-hidden="true">
          <polygon
            points="40,8 49,28 71,30 54,44 59,66 40,54 21,66 26,44 9,30 31,28"
            fill="#FACC15"
            stroke={STROKE}
            strokeWidth="4"
            strokeLinejoin="round"
          />
          <circle cx="34" cy="37" r="2.6" fill={STROKE} />
          <circle cx="46" cy="37" r="2.6" fill={STROKE} />
          <path d="M35 44 Q40 48 45 44" fill="none" stroke={STROKE} strokeWidth="2.8" strokeLinecap="round" />
        </svg>
      );
    case 'heart':
      return (
        <svg viewBox="0 0 80 80" className={className} aria-hidden="true">
          <path
            d="M40 68 C22 54 12 42 12 29 C12 18 20 12 29 12 C34 12 38 15 40 19 C42 15 46 12 51 12 C60 12 68 18 68 29 C68 42 58 54 40 68 Z"
            fill="#FB7185"
            stroke={STROKE}
            strokeWidth="4"
            strokeLinejoin="round"
          />
          <ellipse cx="26" cy="24" rx="5" ry="3" transform="rotate(-30 26 24)" fill="#FFE4E6" />
        </svg>
      );
    case 'hat':
      return (
        <svg viewBox="0 0 80 80" className={className} aria-hidden="true">
          <polygon points="40,12 18,64 62,64" fill="#8B5CF6" stroke={STROKE} strokeWidth="4" strokeLinejoin="round" />
          <circle cx="40" cy="12" r="7" fill="#FACC15" stroke={STROKE} strokeWidth="3.5" />
          <circle cx="36" cy="38" r="4" fill="#FDE047" />
          <circle cx="48" cy="50" r="4.5" fill="#38BDF8" />
          <circle cx="29" cy="54" r="3.5" fill="#FB7185" />
        </svg>
      );
    case 'sun':
      return (
        <svg viewBox="0 0 80 80" className={className} aria-hidden="true">
          {[0, 45, 90, 135, 180, 225, 270, 315].map((deg) => (
            <line
              key={deg}
              x1="40"
              y1="8"
              x2="40"
              y2="16"
              stroke="#F59E0B"
              strokeWidth="5"
              strokeLinecap="round"
              transform={`rotate(${deg} 40 40)`}
            />
          ))}
          <circle cx="40" cy="40" r="19" fill="#FDE047" stroke={STROKE} strokeWidth="4" />
          <circle cx="34" cy="37" r="2.6" fill={STROKE} />
          <circle cx="46" cy="37" r="2.6" fill={STROKE} />
          <path d="M34 45 Q40 50 46 45" fill="none" stroke={STROKE} strokeWidth="2.8" strokeLinecap="round" />
        </svg>
      );
    case 'rainbow':
      return (
        <svg viewBox="0 0 80 80" className={className} aria-hidden="true">
          <path d="M12 58 A28 28 0 0 1 68 58" fill="none" stroke="#EF4444" strokeWidth="7" strokeLinecap="round" />
          <path d="M19 58 A21 21 0 0 1 61 58" fill="none" stroke="#FACC15" strokeWidth="7" strokeLinecap="round" />
          <path d="M26 58 A14 14 0 0 1 54 58" fill="none" stroke="#3B82F6" strokeWidth="7" strokeLinecap="round" />
          <circle cx="16" cy="60" r="8" fill="#FFFFFF" stroke={STROKE} strokeWidth="3" />
          <circle cx="64" cy="60" r="8" fill="#FFFFFF" stroke={STROKE} strokeWidth="3" />
        </svg>
      );
    case 'crown':
      return (
        <svg viewBox="0 0 80 80" className={className} aria-hidden="true">
          <polygon
            points="12,58 18,24 32,40 40,18 48,40 62,24 68,58"
            fill="#FACC15"
            stroke={STROKE}
            strokeWidth="4"
            strokeLinejoin="round"
          />
          <circle cx="40" cy="46" r="4.5" fill="#EF4444" />
          <circle cx="24" cy="48" r="3.5" fill="#3B82F6" />
          <circle cx="56" cy="48" r="3.5" fill="#10B981" />
        </svg>
      );
    case 'flower':
      return (
        <svg viewBox="0 0 80 80" className={className} aria-hidden="true">
          {[0, 60, 120, 180, 240, 300].map((deg) => (
            <circle
              key={deg}
              cx="40"
              cy="20"
              r="11"
              fill="#F472B6"
              stroke={STROKE}
              strokeWidth="3.5"
              transform={`rotate(${deg} 40 40)`}
            />
          ))}
          <circle cx="40" cy="40" r="12" fill="#FDE047" stroke={STROKE} strokeWidth="3.5" />
        </svg>
      );
    case 'butterfly':
      return (
        <svg viewBox="0 0 80 80" className={className} aria-hidden="true">
          <ellipse cx="24" cy="32" rx="14" ry="16" transform="rotate(-20 24 32)" fill="#38BDF8" stroke={STROKE} strokeWidth="3.5" />
          <ellipse cx="56" cy="32" rx="14" ry="16" transform="rotate(20 56 32)" fill="#38BDF8" stroke={STROKE} strokeWidth="3.5" />
          <ellipse cx="27" cy="52" rx="10" ry="11" fill="#A78BFA" stroke={STROKE} strokeWidth="3.5" />
          <ellipse cx="53" cy="52" rx="10" ry="11" fill="#A78BFA" stroke={STROKE} strokeWidth="3.5" />
          <rect x="36" y="24" width="8" height="36" rx="4" fill="#1E293B" />
          <path d="M38 24 Q32 14 28 16 M42 24 Q48 14 52 16" fill="none" stroke={STROKE} strokeWidth="3" strokeLinecap="round" />
        </svg>
      );
  }
};

export const CameraShutterSvg: React.FC<{ className?: string }> = ({ className = 'w-14 h-14' }) => (
  <svg viewBox="0 0 80 80" className={className} aria-hidden="true">
    <path d="M24 22 L30 14 H50 L56 22 Z" fill="#334155" stroke={STROKE} strokeWidth="4" strokeLinejoin="round" />
    <rect x="10" y="22" width="60" height="44" rx="12" fill="#38BDF8" stroke={STROKE} strokeWidth="4" />
    <circle cx="40" cy="44" r="14" fill="#F8FAFC" stroke={STROKE} strokeWidth="4" />
    <circle cx="40" cy="44" r="7" fill="#0EA5E9" />
    <circle cx="58" cy="31" r="4" fill="#FDE047" />
  </svg>
);

export const FlipCameraSvg: React.FC<{ className?: string }> = ({ className = 'w-7 h-7' }) => (
  <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
    <path d="M18 24 A16 16 0 0 1 48 22" fill="none" stroke={STROKE} strokeWidth="5" strokeLinecap="round" />
    <polygon points="48,12 54,25 40,24" fill={STROKE} />
    <path d="M46 40 A16 16 0 0 1 16 42" fill="none" stroke={STROKE} strokeWidth="5" strokeLinecap="round" />
    <polygon points="16,52 10,39 24,40" fill={STROKE} />
  </svg>
);

export const UndoBinSvg: React.FC<{ className?: string }> = ({ className = 'w-10 h-10' }) => (
  <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
    <rect x="16" y="20" width="32" height="34" rx="6" fill="#FDE68A" stroke={STROKE} strokeWidth="4" />
    <line x1="12" y1="20" x2="52" y2="20" stroke={STROKE} strokeWidth="4.5" strokeLinecap="round" />
    <path d="M26 14 H38" stroke={STROKE} strokeWidth="4.5" strokeLinecap="round" />
    {/* Undo curved arrow inside bin */}
    <path d="M38 42 A8 8 0 1 0 26 36" fill="none" stroke="#B45309" strokeWidth="4" strokeLinecap="round" />
    <polygon points="21,31 24,42 32,35" fill="#B45309" />
  </svg>
);

/**
 * Friendly waving Helper Buddy + smiling adult tablet picture (no error cross!)
 * shown if the browser blocks or has no camera.
 */
export const HelperAdultCameraSvg: React.FC<{ className?: string }> = ({
  className = 'w-28 h-28',
}) => (
  <svg viewBox="0 0 120 120" className={className} aria-hidden="true">
    <circle cx="60" cy="60" r="52" fill="#FEF3C7" />
    {/* Friendly yellow helper waving */}
    <circle cx="44" cy="64" r="24" fill="#FACC15" stroke={STROKE} strokeWidth="4" />
    <circle cx="36" cy="59" r="3.5" fill={STROKE} />
    <circle cx="51" cy="59" r="3.5" fill={STROKE} />
    <path d="M36 70 Q44 77 52 70" fill="none" stroke={STROKE} strokeWidth="3.5" strokeLinecap="round" />
    <path d="M22 64 Q10 48 20 38" fill="none" stroke="#FACC15" strokeWidth="10" strokeLinecap="round" />
    <path d="M22 64 Q10 48 20 38" fill="none" stroke={STROKE} strokeWidth="3.5" strokeLinecap="round" />
    {/* Friendly camera badge */}
    <rect x="66" y="42" width="38" height="30" rx="8" fill="#38BDF8" stroke={STROKE} strokeWidth="3.8" />
    <circle cx="85" cy="57" r="9" fill="#FFFFFF" stroke={STROKE} strokeWidth="3.2" />
    <circle cx="85" cy="57" r="4" fill="#0EA5E9" />
  </svg>
);
