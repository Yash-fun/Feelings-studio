import type { FavouriteLabelId, SoundPadId, VoiceEffectId } from '../types/musicRoom';

/**
 * Big unmistakable Home button illustration: a music note standing on a cheerful stage.
 */
export function MusicStageNoteSvg({ className = 'w-20 h-20' }: { className?: string }) {
  return (
    <svg viewBox="0 0 120 120" className={className} aria-hidden="true">
      {/* Stage floor & spotlight glow */}
      <ellipse cx="60" cy="98" rx="46" ry="13" fill="#FDE68A" />
      <ellipse cx="60" cy="96" rx="40" ry="9" fill="#F59E0B" />
      <path d="M22 95 L98 95 L104 106 Q60 114 16 106 Z" fill="#D97706" />
      {/* Soft spotlight rays */}
      <polygon points="44,10 76,10 92,92 28,92" fill="#FEF08A" opacity="0.45" />
      {/* Double beamed music note */}
      <path
        d="M46 78 L46 32 L82 24 L82 68"
        fill="none"
        stroke="#1D4ED8"
        strokeWidth="9"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path d="M46 42 L82 34" stroke="#1D4ED8" strokeWidth="7" strokeLinecap="round" />
      <ellipse cx="38" cy="79" rx="13" ry="10" transform="rotate(-18 38 79)" fill="#E11D48" />
      <ellipse cx="74" cy="71" rx="13" ry="10" transform="rotate(-18 74 71)" fill="#2563EB" />
      {/* Tiny joyful sparkle stars */}
      <circle cx="24" cy="34" r="4" fill="#F59E0B" />
      <circle cx="98" cy="40" r="3.5" fill="#10B981" />
    </svg>
  );
}

/**
 * Small music-note badge for Gallery cards alongside the Gold Star.
 */
export function MusicNoteBadgeSvg({ className = 'w-10 h-10' }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
      <circle cx="32" cy="32" r="28" fill="#EFF6FF" stroke="#2563EB" strokeWidth="4" />
      <path
        d="M27 42 L27 20 L43 16 L43 37"
        fill="none"
        stroke="#1D4ED8"
        strokeWidth="5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <ellipse cx="22" cy="43" rx="6.5" ry="5" transform="rotate(-16 22 43)" fill="#E11D48" />
      <ellipse cx="38" cy="38" rx="6.5" ry="5" transform="rotate(-16 38 38)" fill="#1D4ED8" />
    </svg>
  );
}

/**
 * Music Room Hub Card 1: Sing my song (cheerful red stage microphone).
 */
export function SingMicCardSvg({ className = 'w-32 h-32' }: { className?: string }) {
  return (
    <svg viewBox="0 0 120 120" className={className} aria-hidden="true">
      <circle cx="60" cy="60" r="52" fill="#FFE4E6" />
      {/* Sound waves */}
      <path d="M22 48 Q16 58 22 68" fill="none" stroke="#F43F5E" strokeWidth="4.5" strokeLinecap="round" />
      <path d="M98 48 Q104 58 98 68" fill="none" stroke="#F43F5E" strokeWidth="4.5" strokeLinecap="round" />
      {/* Mic body */}
      <rect x="44" y="24" width="32" height="44" rx="16" fill="#E11D48" />
      <line x1="50" y1="36" x2="70" y2="36" stroke="#FFE4E6" strokeWidth="3.5" strokeLinecap="round" />
      <line x1="50" y1="45" x2="70" y2="45" stroke="#FFE4E6" strokeWidth="3.5" strokeLinecap="round" />
      <line x1="50" y1="54" x2="70" y2="54" stroke="#FFE4E6" strokeWidth="3.5" strokeLinecap="round" />
      {/* Stand cradle */}
      <path
        d="M36 56 C36 74 46 82 60 82 C74 82 84 74 84 56"
        fill="none"
        stroke="#18181B"
        strokeWidth="6"
        strokeLinecap="round"
      />
      <line x1="60" y1="82" x2="60" y2="98" stroke="#18181B" strokeWidth="6" strokeLinecap="round" />
      <line x1="44" y1="98" x2="76" y2="98" stroke="#18181B" strokeWidth="6" strokeLinecap="round" />
    </svg>
  );
}

/**
 * Music Room Hub Card 2: Play and make (drum + drumsticks + note).
 */
export function PlayMakeCardSvg({ className = 'w-32 h-32' }: { className?: string }) {
  return (
    <svg viewBox="0 0 120 120" className={className} aria-hidden="true">
      <circle cx="60" cy="60" r="52" fill="#FEF9C3" />
      {/* Drumsticks */}
      <line x1="24" y1="32" x2="54" y2="52" stroke="#92400E" strokeWidth="5.5" strokeLinecap="round" />
      <circle cx="55" cy="53" r="5.5" fill="#F59E0B" />
      <line x1="96" y1="32" x2="66" y2="52" stroke="#92400E" strokeWidth="5.5" strokeLinecap="round" />
      <circle cx="65" cy="53" r="5.5" fill="#F59E0B" />
      {/* Drum body */}
      <rect x="26" y="54" width="68" height="38" rx="10" fill="#EF4444" />
      <path d="M26 66 L42 86 L60 66 L78 86 L94 66" fill="none" stroke="#FDE047" strokeWidth="4.5" strokeLinejoin="round" />
      <ellipse cx="60" cy="54" rx="34" ry="11" fill="#FFFBEB" stroke="#D97706" strokeWidth="3.5" />
    </svg>
  );
}

/**
 * Music Room Hub Card 3: My favourite song (big star with headphones / music note).
 */
export function FavouriteStarCardSvg({ className = 'w-32 h-32' }: { className?: string }) {
  return (
    <svg viewBox="0 0 120 120" className={className} aria-hidden="true">
      <circle cx="60" cy="60" r="52" fill="#DBEAFE" />
      <polygon
        points="60,18 71,43 98,46 77,64 83,92 60,78 37,92 43,64 22,46 49,43"
        fill="#FACC15"
        stroke="#D97706"
        strokeWidth="4"
        strokeLinejoin="round"
      />
      {/* Smiling star face */}
      <circle cx="52" cy="56" r="3.5" fill="#713F12" />
      <circle cx="68" cy="56" r="3.5" fill="#713F12" />
      <path d="M53 65 Q60 72 67 65" fill="none" stroke="#713F12" strokeWidth="3.5" strokeLinecap="round" />
      {/* Floating music note */}
      <path d="M90 22 L90 38" stroke="#1D4ED8" strokeWidth="4.5" strokeLinecap="round" />
      <path d="M90 22 L100 19" stroke="#1D4ED8" strokeWidth="4.5" strokeLinecap="round" />
      <ellipse cx="86" cy="39" rx="5.5" ry="4" transform="rotate(-15 86 39)" fill="#1D4ED8" />
    </svg>
  );
}

export function GiantMicSvg({ className = 'w-20 h-20' }: { className?: string }) {
  return (
    <svg viewBox="0 0 96 96" className={className} aria-hidden="true">
      <rect x="33" y="14" width="30" height="42" rx="15" fill="#FFFFFF" />
      <line x1="39" y1="26" x2="57" y2="26" stroke="#E11D48" strokeWidth="3.5" strokeLinecap="round" />
      <line x1="39" y1="35" x2="57" y2="35" stroke="#E11D48" strokeWidth="3.5" strokeLinecap="round" />
      <line x1="39" y1="44" x2="57" y2="44" stroke="#E11D48" strokeWidth="3.5" strokeLinecap="round" />
      <path
        d="M24 44 C24 62 34 70 48 70 C62 70 72 62 72 44"
        fill="none"
        stroke="#FFFFFF"
        strokeWidth="6"
        strokeLinecap="round"
      />
      <line x1="48" y1="70" x2="48" y2="83" stroke="#FFFFFF" strokeWidth="6" strokeLinecap="round" />
      <line x1="34" y1="83" x2="62" y2="83" stroke="#FFFFFF" strokeWidth="6" strokeLinecap="round" />
    </svg>
  );
}

export function TryAgainArrowsSvg({ className = 'w-14 h-14' }: { className?: string }) {
  return (
    <svg viewBox="0 0 80 80" className={className} aria-hidden="true">
      <path
        d="M58 28 A22 22 0 1 0 60 50"
        fill="none"
        stroke="#1D4ED8"
        strokeWidth="7.5"
        strokeLinecap="round"
      />
      <polygon points="62,14 66,34 46,31" fill="#1D4ED8" />
    </svg>
  );
}

/**
 * Picture-only illustrations for the Voice Changer (Normal, Mouse, Giant, Robot).
 */
export function VoiceEffectSvg({
  effect,
  className = 'w-16 h-16',
}: {
  effect: VoiceEffectId;
  className?: string;
}) {
  if (effect === 'mouse') {
    return (
      <svg viewBox="0 0 96 96" className={className} aria-hidden="true">
        <circle cx="24" cy="30" r="16" fill="#9CA3AF" />
        <circle cx="24" cy="30" r="9" fill="#FDA4AF" />
        <circle cx="72" cy="30" r="16" fill="#9CA3AF" />
        <circle cx="72" cy="30" r="9" fill="#FDA4AF" />
        <ellipse cx="48" cy="56" rx="28" ry="24" fill="#D1D5DB" stroke="#6B7280" strokeWidth="3" />
        <circle cx="38" cy="50" r="4" fill="#18181B" />
        <circle cx="58" cy="50" r="4" fill="#18181B" />
        <ellipse cx="48" cy="61" rx="6" ry="4.5" fill="#F43F5E" />
        <line x1="16" y1="58" x2="32" y2="60" stroke="#4B5563" strokeWidth="2.5" strokeLinecap="round" />
        <line x1="16" y1="65" x2="32" y2="64" stroke="#4B5563" strokeWidth="2.5" strokeLinecap="round" />
        <line x1="80" y1="58" x2="64" y2="60" stroke="#4B5563" strokeWidth="2.5" strokeLinecap="round" />
        <line x1="80" y1="65" x2="64" y2="64" stroke="#4B5563" strokeWidth="2.5" strokeLinecap="round" />
      </svg>
    );
  }

  if (effect === 'giant') {
    return (
      <svg viewBox="0 0 96 96" className={className} aria-hidden="true">
        {/* Cute friendly green giant with tiny yellow horns */}
        <polygon points="24,28 32,12 40,28" fill="#FACC15" stroke="#B45309" strokeWidth="2.5" />
        <polygon points="56,28 64,12 72,28" fill="#FACC15" stroke="#B45309" strokeWidth="2.5" />
        <rect x="18" y="24" width="60" height="58" rx="20" fill="#10B981" stroke="#047857" strokeWidth="3" />
        <circle cx="36" cy="48" r="5.5" fill="#18181B" />
        <circle cx="60" cy="48" r="5.5" fill="#18181B" />
        <path d="M32 64 Q48 76 64 64" fill="none" stroke="#18181B" strokeWidth="4.5" strokeLinecap="round" />
        <polygon points="38,67 42,60 46,68" fill="#FFFFFF" />
        <polygon points="50,68 54,60 58,67" fill="#FFFFFF" />
      </svg>
    );
  }

  if (effect === 'robot') {
    return (
      <svg viewBox="0 0 96 96" className={className} aria-hidden="true">
        <line x1="48" y1="12" x2="48" y2="26" stroke="#1D4ED8" strokeWidth="4.5" strokeLinecap="round" />
        <circle cx="48" cy="11" r="6" fill="#F59E0B" />
        <rect x="20" y="26" width="56" height="52" rx="14" fill="#60A5FA" stroke="#1D4ED8" strokeWidth="3.5" />
        <rect x="11" y="42" width="9" height="18" rx="4" fill="#1D4ED8" />
        <rect x="76" y="42" width="9" height="18" rx="4" fill="#1D4ED8" />
        <circle cx="36" cy="46" r="7" fill="#FEF08A" stroke="#18181B" strokeWidth="2.5" />
        <circle cx="60" cy="46" r="7" fill="#FEF08A" stroke="#18181B" strokeWidth="2.5" />
        <rect x="33" y="61" width="30" height="8" rx="4" fill="#FFFFFF" stroke="#18181B" strokeWidth="2.5" />
        <line x1="43" y1="61" x2="43" y2="69" stroke="#18181B" strokeWidth="2" />
        <line x1="53" y1="61" x2="53" y2="69" stroke="#18181B" strokeWidth="2" />
      </svg>
    );
  }

  // Normal voice: happy child singing note
  return (
    <svg viewBox="0 0 96 96" className={className} aria-hidden="true">
      <circle cx="48" cy="50" r="32" fill="#FDE68A" stroke="#D97706" strokeWidth="3" />
      <circle cx="37" cy="43" r="4.5" fill="#18181B" />
      <circle cx="59" cy="43" r="4.5" fill="#18181B" />
      <ellipse cx="48" cy="60" rx="8" ry="10" fill="#E11D48" />
      <path d="M74 22 L74 36" stroke="#1D4ED8" strokeWidth="4" strokeLinecap="round" />
      <path d="M74 22 L83 19" stroke="#1D4ED8" strokeWidth="4" strokeLinecap="round" />
      <circle cx="71" cy="37" r="4.5" fill="#1D4ED8" />
    </svg>
  );
}

/**
 * 6 Big Picture Sound Pads: Cat, Dog, Drum, Bell, Piano, Clap.
 */
export function SoundPadSvg({
  pad,
  className = 'w-24 h-24',
}: {
  pad: SoundPadId;
  className?: string;
}) {
  if (pad === 'cat') {
    return (
      <svg viewBox="0 0 100 100" className={className} aria-hidden="true">
        <polygon points="22,42 26,16 45,32" fill="#FB923C" stroke="#C2410C" strokeWidth="3" strokeLinejoin="round" />
        <polygon points="78,42 74,16 55,32" fill="#FB923C" stroke="#C2410C" strokeWidth="3" strokeLinejoin="round" />
        <ellipse cx="50" cy="58" rx="32" ry="27" fill="#FDBA74" stroke="#C2410C" strokeWidth="3" />
        <circle cx="38" cy="53" r="4.5" fill="#18181B" />
        <circle cx="62" cy="53" r="4.5" fill="#18181B" />
        <polygon points="45,60 55,60 50,66" fill="#F43F5E" />
        <path d="M42 68 Q50 74 58 68" fill="none" stroke="#18181B" strokeWidth="3" strokeLinecap="round" />
        <line x1="12" y1="58" x2="28" y2="60" stroke="#7C2D12" strokeWidth="2.5" strokeLinecap="round" />
        <line x1="12" y1="66" x2="28" y2="65" stroke="#7C2D12" strokeWidth="2.5" strokeLinecap="round" />
        <line x1="88" y1="58" x2="72" y2="60" stroke="#7C2D12" strokeWidth="2.5" strokeLinecap="round" />
        <line x1="88" y1="66" x2="72" y2="65" stroke="#7C2D12" strokeWidth="2.5" strokeLinecap="round" />
      </svg>
    );
  }

  if (pad === 'dog') {
    return (
      <svg viewBox="0 0 100 100" className={className} aria-hidden="true">
        <ellipse cx="20" cy="54" rx="12" ry="22" transform="rotate(14 20 54)" fill="#92400E" />
        <ellipse cx="80" cy="54" rx="12" ry="22" transform="rotate(-14 80 54)" fill="#92400E" />
        <ellipse cx="50" cy="54" rx="30" ry="28" fill="#FCD34D" stroke="#92400E" strokeWidth="3" />
        <ellipse cx="50" cy="64" rx="15" ry="11" fill="#FEF3C7" />
        <circle cx="38" cy="47" r="4.5" fill="#18181B" />
        <circle cx="62" cy="47" r="4.5" fill="#18181B" />
        <ellipse cx="50" cy="58" rx="7" ry="5" fill="#18181B" />
        <path d="M43 66 Q50 73 57 66" fill="none" stroke="#18181B" strokeWidth="3" strokeLinecap="round" />
        <ellipse cx="50" cy="73" rx="5" ry="6" fill="#FB7185" />
      </svg>
    );
  }

  if (pad === 'drum') {
    return (
      <svg viewBox="0 0 100 100" className={className} aria-hidden="true">
        <line x1="20" y1="22" x2="45" y2="42" stroke="#92400E" strokeWidth="5" strokeLinecap="round" />
        <circle cx="46" cy="42" r="5" fill="#F59E0B" />
        <line x1="80" y1="22" x2="55" y2="42" stroke="#92400E" strokeWidth="5" strokeLinecap="round" />
        <circle cx="54" cy="42" r="5" fill="#F59E0B" />
        <rect x="20" y="45" width="60" height="36" rx="9" fill="#E11D48" />
        <path d="M20 56 L35 74 L50 56 L65 74 L80 56" fill="none" stroke="#FDE047" strokeWidth="4" strokeLinejoin="round" />
        <ellipse cx="50" cy="45" rx="30" ry="10" fill="#FFFBEB" stroke="#B45309" strokeWidth="3" />
      </svg>
    );
  }

  if (pad === 'bell') {
    return (
      <svg viewBox="0 0 100 100" className={className} aria-hidden="true">
        <path d="M22 36 Q16 46 22 56" fill="none" stroke="#D97706" strokeWidth="4" strokeLinecap="round" />
        <path d="M78 36 Q84 46 78 56" fill="none" stroke="#D97706" strokeWidth="4" strokeLinecap="round" />
        <circle cx="50" cy="18" r="6" fill="#B45309" />
        <path
          d="M50 22 C33 22 26 36 26 55 L19 72 L81 72 L74 55 C74 36 67 22 50 22 Z"
          fill="#FACC15"
          stroke="#B45309"
          strokeWidth="3.5"
          strokeLinejoin="round"
        />
        <circle cx="50" cy="77" r="8" fill="#D97706" />
      </svg>
    );
  }

  if (pad === 'piano') {
    return (
      <svg viewBox="0 0 100 100" className={className} aria-hidden="true">
        <rect x="14" y="24" width="72" height="54" rx="10" fill="#FFFFFF" stroke="#1E3A8A" strokeWidth="4" />
        <line x1="38" y1="24" x2="38" y2="78" stroke="#93C5FD" strokeWidth="3" />
        <line x1="62" y1="24" x2="62" y2="78" stroke="#93C5FD" strokeWidth="3" />
        <rect x="30" y="24" width="14" height="32" rx="4" fill="#18181B" />
        <rect x="56" y="24" width="14" height="32" rx="4" fill="#18181B" />
      </svg>
    );
  }

  // Clap: two cheerful rounded hands clapping together with sparkle bursts
  return (
    <svg viewBox="0 0 100 100" className={className} aria-hidden="true">
      {/* Joyful clap burst lines */}
      <line x1="50" y1="10" x2="50" y2="21" stroke="#10B981" strokeWidth="4.5" strokeLinecap="round" />
      <line x1="30" y1="15" x2="37" y2="24" stroke="#F59E0B" strokeWidth="4.5" strokeLinecap="round" />
      <line x1="70" y1="15" x2="63" y2="24" stroke="#F59E0B" strokeWidth="4.5" strokeLinecap="round" />
      {/* Left hand (tilted inward) */}
      <g transform="rotate(-18 38 62)">
        <rect x="26" y="34" width="7" height="24" rx="3.5" fill="#FDBA74" stroke="#C2410C" strokeWidth="2.5" />
        <rect x="33" y="28" width="7" height="28" rx="3.5" fill="#FDBA74" stroke="#C2410C" strokeWidth="2.5" />
        <rect x="40" y="31" width="7" height="26" rx="3.5" fill="#FDBA74" stroke="#C2410C" strokeWidth="2.5" />
        <rect x="24" y="50" width="24" height="26" rx="11" fill="#FDBA74" stroke="#C2410C" strokeWidth="2.5" />
        <rect x="44" y="48" width="11" height="7" rx="3.5" transform="rotate(-24 44 48)" fill="#FDBA74" stroke="#C2410C" strokeWidth="2.5" />
      </g>
      {/* Right hand (tilted inward) */}
      <g transform="rotate(18 62 62)">
        <rect x="67" y="34" width="7" height="24" rx="3.5" fill="#FED7AA" stroke="#C2410C" strokeWidth="2.5" />
        <rect x="60" y="28" width="7" height="28" rx="3.5" fill="#FED7AA" stroke="#C2410C" strokeWidth="2.5" />
        <rect x="53" y="31" width="7" height="26" rx="3.5" fill="#FED7AA" stroke="#C2410C" strokeWidth="2.5" />
        <rect x="52" y="50" width="24" height="26" rx="11" fill="#FED7AA" stroke="#C2410C" strokeWidth="2.5" />
        <rect x="45" y="48" width="11" height="7" rx="3.5" transform="rotate(24 56 48)" fill="#FED7AA" stroke="#C2410C" strokeWidth="2.5" />
      </g>
    </svg>
  );
}

/**
 * Adult "Play Song" speaker/phone prompt picture for Screen D (My favourite song).
 */
export function AdultSpeakerSvg({ className = 'w-20 h-20' }: { className?: string }) {
  return (
    <svg viewBox="0 0 96 96" className={className} aria-hidden="true">
      <rect x="16" y="34" width="18" height="28" rx="5" fill="#1D4ED8" />
      <polygon points="34,34 56,18 56,78 34,62" fill="#2563EB" stroke="#1D4ED8" strokeWidth="3" strokeLinejoin="round" />
      <path d="M66 36 Q74 48 66 60" fill="none" stroke="#10B981" strokeWidth="5" strokeLinecap="round" />
      <path d="M76 26 Q88 48 76 70" fill="none" stroke="#3B82F6" strokeWidth="5" strokeLinecap="round" />
    </svg>
  );
}

/**
 * Picture badges chosen by the therapist to label a child's favourite song (zero copyrighted titles).
 */
export function FavouriteLabelSvg({
  label,
  className = 'w-14 h-14',
}: {
  label: FavouriteLabelId;
  className?: string;
}) {
  if (label === 'rocket') {
    return (
      <svg viewBox="0 0 80 80" className={className} aria-hidden="true">
        <path d="M40 12 C52 22 56 38 54 54 L26 54 C24 38 28 22 40 12 Z" fill="#EF4444" stroke="#991B1B" strokeWidth="3" />
        <circle cx="40" cy="35" r="8" fill="#BFDBFE" stroke="#1D4ED8" strokeWidth="3" />
        <polygon points="26,44 16,58 27,54" fill="#2563EB" />
        <polygon points="54,44 64,58 53,54" fill="#2563EB" />
        <polygon points="33,54 47,54 40,70" fill="#FACC15" />
      </svg>
    );
  }
  if (label === 'rainbow') {
    return (
      <svg viewBox="0 0 80 80" className={className} aria-hidden="true">
        <path d="M12 58 A28 28 0 0 1 68 58" fill="none" stroke="#EF4444" strokeWidth="7" strokeLinecap="round" />
        <path d="M19 58 A21 21 0 0 1 61 58" fill="none" stroke="#FACC15" strokeWidth="7" strokeLinecap="round" />
        <path d="M26 58 A14 14 0 0 1 54 58" fill="none" stroke="#3B82F6" strokeWidth="7" strokeLinecap="round" />
        <circle cx="16" cy="59" r="8" fill="#FFFFFF" stroke="#E5E7EB" strokeWidth="2" />
        <circle cx="64" cy="59" r="8" fill="#FFFFFF" stroke="#E5E7EB" strokeWidth="2" />
      </svg>
    );
  }
  if (label === 'teddy') {
    return (
      <svg viewBox="0 0 80 80" className={className} aria-hidden="true">
        <circle cx="22" cy="24" r="10" fill="#B45309" />
        <circle cx="58" cy="24" r="10" fill="#B45309" />
        <circle cx="40" cy="44" r="24" fill="#D97706" />
        <ellipse cx="40" cy="50" rx="11" ry="9" fill="#FEF3C7" />
        <circle cx="32" cy="39" r="3.5" fill="#18181B" />
        <circle cx="48" cy="39" r="3.5" fill="#18181B" />
        <ellipse cx="40" cy="47" rx="4.5" ry="3.5" fill="#18181B" />
      </svg>
    );
  }
  if (label === 'dino') {
    return (
      <svg viewBox="0 0 80 80" className={className} aria-hidden="true">
        <circle cx="24" cy="26" r="5" fill="#FACC15" />
        <circle cx="32" cy="18" r="5" fill="#FACC15" />
        <path
          d="M24 62 L24 34 C24 22 36 16 48 18 C58 20 62 28 60 36 L48 38 L48 62 Z"
          fill="#10B981"
          stroke="#047857"
          strokeWidth="3"
          strokeLinejoin="round"
        />
        <circle cx="46" cy="27" r="3.5" fill="#18181B" />
        <path d="M50 34 Q55 36 58 33" fill="none" stroke="#18181B" strokeWidth="2.5" strokeLinecap="round" />
      </svg>
    );
  }
  if (label === 'butterfly') {
    return (
      <svg viewBox="0 0 80 80" className={className} aria-hidden="true">
        <ellipse cx="26" cy="34" rx="16" ry="13" fill="#A78BFA" stroke="#6D28D9" strokeWidth="2.5" />
        <ellipse cx="54" cy="34" rx="16" ry="13" fill="#A78BFA" stroke="#6D28D9" strokeWidth="2.5" />
        <ellipse cx="29" cy="52" rx="12" ry="10" fill="#F472B6" stroke="#BE185D" strokeWidth="2.5" />
        <ellipse cx="51" cy="52" rx="12" ry="10" fill="#F472B6" stroke="#BE185D" strokeWidth="2.5" />
        <rect x="37" y="24" width="6" height="36" rx="3" fill="#18181B" />
      </svg>
    );
  }
  // Sun
  return (
    <svg viewBox="0 0 80 80" className={className} aria-hidden="true">
      <circle cx="40" cy="40" r="18" fill="#FACC15" stroke="#D97706" strokeWidth="3" />
      {[0, 45, 90, 135, 180, 225, 270, 315].map((deg) => (
        <line
          key={deg}
          x1="40"
          y1="10"
          x2="40"
          y2="17"
          stroke="#F59E0B"
          strokeWidth="4.5"
          strokeLinecap="round"
          transform={`rotate(${deg} 40 40)`}
        />
      ))}
    </svg>
  );
}
