import type {
  CharacterParts,
  KidFeelingId,
  KidStoryId,
  PartCategory,
} from '../types/pictureStudio';
import { getPartOption } from '../lib/pictureStudioLogic';

export function FeelingFaceSvg({
  feeling,
  className = 'w-28 h-28',
}: {
  feeling: KidFeelingId;
  className?: string;
}) {
  const palette: Record<KidFeelingId, { face: string; cheek: string; ring: string }> = {
    happy: { face: '#FDE047', cheek: '#FB7185', ring: '#F59E0B' },
    sad: { face: '#BFDBFE', cheek: '#93C5FD', ring: '#3B82F6' },
    angry: { face: '#FDA4AF', cheek: '#F43F5E', ring: '#E11D48' },
    scared: { face: '#DDD6FE', cheek: '#C4B5FD', ring: '#7C3AED' },
  };
  const p = palette[feeling];

  return (
    <svg viewBox="0 0 120 120" className={className} aria-hidden="true">
      <circle cx="60" cy="60" r="52" fill={p.face} stroke={p.ring} strokeWidth="5" />
      <ellipse cx="44" cy="30" rx="18" ry="8" fill="#FFFFFF" opacity="0.45" transform="rotate(-15 44 30)" />

      {feeling === 'happy' && (
        <>
          <circle cx="34" cy="66" r="8" fill={p.cheek} opacity="0.38" />
          <circle cx="86" cy="66" r="8" fill={p.cheek} opacity="0.38" />
          <path d="M36 52 Q43 43 50 52" fill="none" stroke="#18181B" strokeWidth="5" strokeLinecap="round" />
          <path d="M70 52 Q77 43 84 52" fill="none" stroke="#18181B" strokeWidth="5" strokeLinecap="round" />
          <path d="M38 68 Q60 92 82 68" fill="none" stroke="#18181B" strokeWidth="5.5" strokeLinecap="round" />
        </>
      )}

      {feeling === 'sad' && (
        <>
          <path d="M34 40 L48 36" stroke="#18181B" strokeWidth="4" strokeLinecap="round" />
          <path d="M86 40 L72 36" stroke="#18181B" strokeWidth="4" strokeLinecap="round" />
          <circle cx="43" cy="54" r="6" fill="#18181B" />
          <circle cx="77" cy="54" r="6" fill="#18181B" />
          <circle cx="41" cy="52" r="2" fill="#FFFFFF" />
          <circle cx="75" cy="52" r="2" fill="#FFFFFF" />
          <path d="M84 62 Q88 70 84 74 Q80 70 84 62 Z" fill="#2563EB" opacity="0.7" />
          <path d="M42 82 Q60 66 78 82" fill="none" stroke="#18181B" strokeWidth="5" strokeLinecap="round" />
        </>
      )}

      {feeling === 'angry' && (
        <>
          <path d="M32 39 L51 47" stroke="#18181B" strokeWidth="5.5" strokeLinecap="round" />
          <path d="M88 39 L69 47" stroke="#18181B" strokeWidth="5.5" strokeLinecap="round" />
          <circle cx="43" cy="55" r="6" fill="#18181B" />
          <circle cx="77" cy="55" r="6" fill="#18181B" />
          <path d="M40 80 L50 74 L60 80 L70 74 L80 80" fill="none" stroke="#18181B" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
        </>
      )}

      {feeling === 'scared' && (
        <>
          <path d="M33 38 Q43 31 51 37" fill="none" stroke="#18181B" strokeWidth="4" strokeLinecap="round" />
          <path d="M87 38 Q77 31 69 37" fill="none" stroke="#18181B" strokeWidth="4" strokeLinecap="round" />
          <circle cx="43" cy="53" r="8.5" fill="#FFFFFF" stroke="#18181B" strokeWidth="3.5" />
          <circle cx="77" cy="53" r="8.5" fill="#FFFFFF" stroke="#18181B" strokeWidth="3.5" />
          <circle cx="43" cy="53" r="4" fill="#18181B" />
          <circle cx="77" cy="53" r="4" fill="#18181B" />
          <ellipse cx="60" cy="78" rx="10" ry="12" fill="#FFFFFF" stroke="#18181B" strokeWidth="4.5" />
        </>
      )}
    </svg>
  );
}

export function CharacterSvg({
  parts,
  className = 'w-56 h-56',
}: {
  parts: CharacterParts;
  className?: string;
}) {
  const bodyColor = getPartOption('body', parts.body).color;

  return (
    <svg viewBox="0 0 220 220" className={className} aria-hidden="true">
      <ellipse cx="110" cy="196" rx="54" ry="12" fill="#111318" opacity="0.12" />

      {parts.arms === 'arms-wave' && (
        <g stroke={bodyColor} strokeWidth="18" strokeLinecap="round">
          <path d="M58 124 Q28 106 28 76" fill="none" />
          <path d="M162 124 Q192 106 192 76" fill="none" />
        </g>
      )}
      {parts.arms === 'arms-hug' && (
        <g stroke={bodyColor} strokeWidth="18" strokeLinecap="round">
          <path d="M56 126 Q24 128 32 102" fill="none" />
          <path d="M164 126 Q196 128 188 102" fill="none" />
        </g>
      )}
      {parts.arms === 'arms-hips' && (
        <g stroke={bodyColor} strokeWidth="18" strokeLinecap="round" strokeLinejoin="round">
          <path d="M58 120 L30 136 L58 152" fill="none" />
          <path d="M162 120 L190 136 L162 152" fill="none" />
        </g>
      )}
      {parts.arms === 'arms-down' && (
        <g stroke={bodyColor} strokeWidth="18" strokeLinecap="round">
          <path d="M58 122 Q40 144 44 166" fill="none" />
          <path d="M162 122 Q180 144 176 166" fill="none" />
        </g>
      )}

      <ellipse cx="84" cy="184" rx="18" ry="12" fill={bodyColor} />
      <ellipse cx="136" cy="184" rx="18" ry="12" fill={bodyColor} />

      {parts.body === 'body-sunny' && (
        <path
          d="M54 148 C48 86 68 54 110 54 C152 54 172 86 166 148 C162 178 140 184 110 184 C80 184 58 178 54 148 Z"
          fill={bodyColor}
          stroke="#111318"
          strokeOpacity="0.14"
          strokeWidth="3"
        />
      )}
      {parts.body === 'body-sky' && (
        <rect
          x="54"
          y="54"
          width="112"
          height="130"
          rx="52"
          fill={bodyColor}
          stroke="#111318"
          strokeOpacity="0.14"
          strokeWidth="3"
        />
      )}
      {parts.body === 'body-mint' && (
        <ellipse
          cx="110"
          cy="122"
          rx="62"
          ry="62"
          fill={bodyColor}
          stroke="#111318"
          strokeOpacity="0.14"
          strokeWidth="3"
        />
      )}
      {parts.body === 'body-coral' && (
        <g>
          <circle cx="72" cy="64" r="18" fill={bodyColor} />
          <circle cx="148" cy="64" r="18" fill={bodyColor} />
          <rect
            x="52"
            y="56"
            width="116"
            height="128"
            rx="46"
            fill={bodyColor}
            stroke="#111318"
            strokeOpacity="0.14"
            strokeWidth="3"
          />
        </g>
      )}

      <ellipse cx="110" cy="148" rx="30" ry="20" fill="#FFFFFF" opacity="0.22" />

      {parts.eyes === 'eyes-round' && (
        <g>
          <circle cx="88" cy="102" r="9.5" fill="#18181B" />
          <circle cx="132" cy="102" r="9.5" fill="#18181B" />
          <circle cx="85" cy="99" r="3" fill="#FFFFFF" />
          <circle cx="129" cy="99" r="3" fill="#FFFFFF" />
        </g>
      )}
      {parts.eyes === 'eyes-happy' && (
        <g stroke="#18181B" strokeWidth="6" strokeLinecap="round" fill="none">
          <path d="M77 104 Q88 90 99 104" />
          <path d="M121 104 Q132 90 143 104" />
        </g>
      )}
      {parts.eyes === 'eyes-wide' && (
        <g>
          <circle cx="88" cy="102" r="13" fill="#FFFFFF" stroke="#18181B" strokeWidth="4" />
          <circle cx="132" cy="102" r="13" fill="#FFFFFF" stroke="#18181B" strokeWidth="4" />
          <circle cx="88" cy="102" r="5.5" fill="#18181B" />
          <circle cx="132" cy="102" r="5.5" fill="#18181B" />
        </g>
      )}
      {parts.eyes === 'eyes-sleepy' && (
        <g>
          <path d="M76 96 L98 92" stroke="#18181B" strokeWidth="4" strokeLinecap="round" />
          <path d="M144 96 L122 92" stroke="#18181B" strokeWidth="4" strokeLinecap="round" />
          <circle cx="88" cy="106" r="7.5" fill="#18181B" />
          <circle cx="132" cy="106" r="7.5" fill="#18181B" />
          <circle cx="86" cy="104" r="2.2" fill="#FFFFFF" />
          <circle cx="130" cy="104" r="2.2" fill="#FFFFFF" />
        </g>
      )}

      {parts.mouth === 'mouth-smile' && (
        <path
          d="M88 126 Q110 148 132 126"
          fill="none"
          stroke="#18181B"
          strokeWidth="6"
          strokeLinecap="round"
        />
      )}
      {parts.mouth === 'mouth-frown' && (
        <path
          d="M92 140 Q110 124 128 140"
          fill="none"
          stroke="#18181B"
          strokeWidth="6"
          strokeLinecap="round"
        />
      )}
      {parts.mouth === 'mouth-grump' && (
        <path
          d="M88 134 L99 128 L110 134 L121 128 L132 134"
          fill="none"
          stroke="#18181B"
          strokeWidth="5.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      )}
      {parts.mouth === 'mouth-ooh' && (
        <ellipse
          cx="110"
          cy="134"
          rx="10"
          ry="12"
          fill="#FFFFFF"
          stroke="#18181B"
          strokeWidth="5"
        />
      )}

      {parts.hat === 'hat-crown' && (
        <path
          d="M76 62 L84 30 L102 48 L110 24 L118 48 L136 30 L144 62 Z"
          fill="#FACC15"
          stroke="#B45309"
          strokeWidth="3.5"
          strokeLinejoin="round"
        />
      )}
      {parts.hat === 'hat-cap' && (
        <g>
          <path
            d="M72 60 C72 34 148 34 148 60 Z"
            fill="#2563EB"
            stroke="#1E3A8A"
            strokeWidth="3"
          />
          <path d="M68 60 L166 60 Q168 68 146 68 L72 64 Z" fill="#1D4ED8" />
        </g>
      )}
      {parts.hat === 'hat-leaf' && (
        <g>
          <path d="M110 56 Q110 38 118 28" fill="none" stroke="#15803D" strokeWidth="5" strokeLinecap="round" />
          <path d="M112 42 C90 36 86 18 108 24 C118 28 116 38 112 42 Z" fill="#22C55E" />
          <path d="M114 38 C134 28 144 38 128 48 C118 52 114 44 114 38 Z" fill="#16A34A" />
        </g>
      )}
    </svg>
  );
}

export function PartPreviewSvg({
  category,
  partId,
  className = 'w-20 h-20',
}: {
  category: PartCategory;
  partId: string;
  className?: string;
}) {
  const opt = getPartOption(category, partId);

  if (category === 'body') {
    return (
      <svg viewBox="0 0 100 100" className={className} aria-hidden="true">
        {partId === 'body-sunny' && (
          <path d="M22 68 C18 32 30 16 50 16 C70 16 82 32 78 68 C75 84 62 86 50 86 C38 86 25 84 22 68 Z" fill={opt.color} />
        )}
        {partId === 'body-sky' && <rect x="22" y="16" width="56" height="70" rx="26" fill={opt.color} />}
        {partId === 'body-mint' && <circle cx="50" cy="52" r="34" fill={opt.color} />}
        {partId === 'body-coral' && (
          <g>
            <circle cx="30" cy="24" r="11" fill={opt.color} />
            <circle cx="70" cy="24" r="11" fill={opt.color} />
            <rect x="20" y="20" width="60" height="66" rx="24" fill={opt.color} />
          </g>
        )}
      </svg>
    );
  }

  if (category === 'eyes') {
    return (
      <svg viewBox="0 0 100 100" className={className} aria-hidden="true">
        {partId === 'eyes-round' && (
          <g>
            <circle cx="32" cy="52" r="10" fill="#18181B" />
            <circle cx="68" cy="52" r="10" fill="#18181B" />
            <circle cx="29" cy="49" r="3" fill="#FFFFFF" />
            <circle cx="65" cy="49" r="3" fill="#FFFFFF" />
          </g>
        )}
        {partId === 'eyes-happy' && (
          <g stroke="#18181B" strokeWidth="6" strokeLinecap="round" fill="none">
            <path d="M20 56 Q32 38 44 56" />
            <path d="M56 56 Q68 38 80 56" />
          </g>
        )}
        {partId === 'eyes-wide' && (
          <g>
            <circle cx="32" cy="52" r="14" fill="#FFFFFF" stroke="#18181B" strokeWidth="4" />
            <circle cx="68" cy="52" r="14" fill="#FFFFFF" stroke="#18181B" strokeWidth="4" />
            <circle cx="32" cy="52" r="6" fill="#18181B" />
            <circle cx="68" cy="52" r="6" fill="#18181B" />
          </g>
        )}
        {partId === 'eyes-sleepy' && (
          <g>
            <path d="M20 42 L42 38" stroke="#18181B" strokeWidth="4" strokeLinecap="round" />
            <path d="M80 42 L58 38" stroke="#18181B" strokeWidth="4" strokeLinecap="round" />
            <circle cx="32" cy="56" r="8" fill="#18181B" />
            <circle cx="68" cy="56" r="8" fill="#18181B" />
          </g>
        )}
      </svg>
    );
  }

  if (category === 'mouth') {
    return (
      <svg viewBox="0 0 100 100" className={className} aria-hidden="true">
        {partId === 'mouth-smile' && (
          <path d="M22 44 Q50 76 78 44" fill="none" stroke="#18181B" strokeWidth="7" strokeLinecap="round" />
        )}
        {partId === 'mouth-frown' && (
          <path d="M24 64 Q50 38 76 64" fill="none" stroke="#18181B" strokeWidth="7" strokeLinecap="round" />
        )}
        {partId === 'mouth-grump' && (
          <path
            d="M22 54 L36 44 L50 54 L64 44 L78 54"
            fill="none"
            stroke="#18181B"
            strokeWidth="6.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        )}
        {partId === 'mouth-ooh' && (
          <ellipse cx="50" cy="52" rx="14" ry="17" fill="#FFFFFF" stroke="#18181B" strokeWidth="6" />
        )}
      </svg>
    );
  }

  if (category === 'arms') {
    return (
      <svg viewBox="0 0 100 100" className={className} aria-hidden="true">
        <circle cx="50" cy="54" r="18" fill="#E5E7EB" />
        {partId === 'arms-wave' && (
          <g stroke="#2563EB" strokeWidth="10" strokeLinecap="round" fill="none">
            <path d="M32 54 Q14 42 16 24" />
            <path d="M68 54 Q86 42 84 24" />
          </g>
        )}
        {partId === 'arms-hug' && (
          <g stroke="#10B981" strokeWidth="10" strokeLinecap="round" fill="none">
            <path d="M32 56 Q12 58 18 40" />
            <path d="M68 56 Q88 58 82 40" />
          </g>
        )}
        {partId === 'arms-hips' && (
          <g stroke="#F43F5E" strokeWidth="10" strokeLinecap="round" strokeLinejoin="round" fill="none">
            <path d="M32 48 L14 58 L32 68" />
            <path d="M68 48 L86 58 L68 68" />
          </g>
        )}
        {partId === 'arms-down' && (
          <g stroke="#64748B" strokeWidth="10" strokeLinecap="round" fill="none">
            <path d="M32 52 Q20 68 24 82" />
            <path d="M68 52 Q80 68 76 82" />
          </g>
        )}
      </svg>
    );
  }

  return (
    <svg viewBox="0 0 100 100" className={className} aria-hidden="true">
      {partId === 'hat-none' && (
        <circle cx="50" cy="52" r="24" fill="none" stroke="#9CA3AF" strokeWidth="5" strokeDasharray="7 6" />
      )}
      {partId === 'hat-crown' && (
        <path
          d="M18 72 L26 32 L42 52 L50 24 L58 52 L74 32 L82 72 Z"
          fill="#FACC15"
          stroke="#B45309"
          strokeWidth="4"
          strokeLinejoin="round"
        />
      )}
      {partId === 'hat-cap' && (
        <g>
          <path d="M18 62 C18 32 76 32 76 62 Z" fill="#2563EB" />
          <path d="M16 62 L90 62 Q90 70 74 70 L18 66 Z" fill="#1D4ED8" />
        </g>
      )}
      {partId === 'hat-leaf' && (
        <g>
          <path d="M50 76 Q50 52 58 34" fill="none" stroke="#15803D" strokeWidth="6" strokeLinecap="round" />
          <path d="M52 52 C26 44 22 22 48 30 C58 34 56 46 52 52 Z" fill="#22C55E" />
          <path d="M54 48 C76 36 86 48 68 60 C58 64 54 54 54 48 Z" fill="#16A34A" />
        </g>
      )}
    </svg>
  );
}

export function CategoryIconSvg({
  category,
  className = 'w-10 h-10',
}: {
  category: PartCategory;
  className?: string;
}) {
  const map: Record<PartCategory, string> = {
    body: 'body-sunny',
    eyes: 'eyes-round',
    mouth: 'mouth-smile',
    arms: 'arms-wave',
    hat: 'hat-crown',
  };
  return <PartPreviewSvg category={category} partId={map[category]} className={className} />;
}

export function StoryCardSvg({
  story,
  className = 'w-32 h-32',
}: {
  story: KidStoryId;
  className?: string;
}) {
  if (story === 'lost-toy') {
    return (
      <svg viewBox="0 0 140 120" className={className} aria-hidden="true">
        <rect x="8" y="8" width="124" height="104" rx="22" fill="#EFF6FF" />
        <path d="M26 78 Q56 64 82 76" fill="none" stroke="#93C5FD" strokeWidth="4" strokeDasharray="6 6" strokeLinecap="round" />
        <g transform="translate(88 64) rotate(18)">
          <rect x="-20" y="-12" width="40" height="24" rx="5" fill="#EF4444" />
          <rect x="-14" y="-19" width="10" height="7" rx="2" fill="#EF4444" />
          <rect x="4" y="-19" width="10" height="7" rx="2" fill="#EF4444" />
        </g>
        <circle cx="42" cy="40" r="14" fill="#FFFFFF" stroke="#60A5FA" strokeWidth="3" />
        <text x="42" y="46" textAnchor="middle" fontSize="18" fontWeight="700" fill="#2563EB">?</text>
      </svg>
    );
  }

  if (story === 'gets-hug') {
    return (
      <svg viewBox="0 0 140 120" className={className} aria-hidden="true">
        <rect x="8" y="8" width="124" height="104" rx="22" fill="#FEF3C7" />
        <path
          d="M70 48 C70 36 52 34 52 46 C52 57 70 68 70 68 C70 68 88 57 88 46 C88 34 70 36 70 48 Z"
          fill="#F43F5E"
        />
        <circle cx="46" cy="84" r="20" fill="#F59E0B" />
        <circle cx="94" cy="84" r="20" fill="#3B82F6" />
        <path d="M58 84 Q70 76 82 84" fill="none" stroke="#F59E0B" strokeWidth="10" strokeLinecap="round" />
      </svg>
    );
  }

  return (
    <svg viewBox="0 0 140 120" className={className} aria-hidden="true">
      <rect x="8" y="8" width="124" height="104" rx="22" fill="#EDE9FE" />
      <rect x="34" y="54" width="52" height="36" rx="10" fill="#7C3AED" />
      <ellipse cx="60" cy="54" rx="26" ry="9" fill="#DDD6FE" stroke="#6D28D9" strokeWidth="3" />
      <path d="M96 48 Q106 58 96 68" fill="none" stroke="#7C3AED" strokeWidth="4.5" strokeLinecap="round" />
      <path d="M107 40 Q122 58 107 76" fill="none" stroke="#A78BFA" strokeWidth="4.5" strokeLinecap="round" />
      <path d="M40 30 L64 50" stroke="#92400E" strokeWidth="5" strokeLinecap="round" />
      <circle cx="65" cy="51" r="6" fill="#F59E0B" />
    </svg>
  );
}

export function HelperBuddySvg({
  waving = false,
  className = 'w-14 h-14',
}: {
  waving?: boolean;
  className?: string;
}) {
  return (
    <svg viewBox="0 0 80 80" className={className} aria-hidden="true">
      <path
        d={waving ? 'M60 44 Q74 28 70 16' : 'M60 46 Q70 44 70 36'}
        fill="none"
        stroke="#2563EB"
        strokeWidth="9"
        strokeLinecap="round"
      />
      <rect x="18" y="18" width="44" height="48" rx="22" fill="#3B82F6" />
      <circle cx="32" cy="38" r="4" fill="#FFFFFF" />
      <circle cx="48" cy="38" r="4" fill="#FFFFFF" />
      <circle cx="32" cy="38" r="2" fill="#111318" />
      <circle cx="48" cy="38" r="2" fill="#111318" />
      <path d="M32 48 Q40 56 48 48" fill="none" stroke="#FFFFFF" strokeWidth="3.5" strokeLinecap="round" />
    </svg>
  );
}

export function HomeHouseSvg({ className = 'w-8 h-8' }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
      <path d="M8 22 L24 8 L40 22" fill="none" stroke="#1D4ED8" strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M13 20 V38 H35 V20" fill="#DBEAFE" stroke="#1D4ED8" strokeWidth="4" strokeLinejoin="round" />
      <rect x="20" y="27" width="8" height="11" rx="2" fill="#1D4ED8" />
    </svg>
  );
}

export function BackArrowSvg({ className = 'w-8 h-8' }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
      <path d="M36 24 H13" stroke="#111318" strokeWidth="5" strokeLinecap="round" />
      <path d="M22 13 L11 24 L22 35" fill="none" stroke="#111318" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function NextArrowSvg({ className = 'w-9 h-9' }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
      <path d="M12 24 H35" stroke="currentColor" strokeWidth="5.5" strokeLinecap="round" />
      <path d="M26 13 L37 24 L26 35" fill="none" stroke="currentColor" strokeWidth="5.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function DiceSvg({ className = 'w-10 h-10' }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
      <rect x="6" y="6" width="36" height="36" rx="9" fill="#FEF3C7" stroke="#D97706" strokeWidth="3.5" />
      <circle cx="16" cy="16" r="3.2" fill="#B45309" />
      <circle cx="32" cy="16" r="3.2" fill="#B45309" />
      <circle cx="24" cy="24" r="3.2" fill="#B45309" />
      <circle cx="16" cy="32" r="3.2" fill="#B45309" />
      <circle cx="32" cy="32" r="3.2" fill="#B45309" />
    </svg>
  );
}

export function GoldStarSvg({ className = 'w-9 h-9' }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
      <path
        d="M24 5 L29.8 16.8 L42.8 18.7 L33.4 27.9 L35.6 40.9 L24 34.8 L12.4 40.9 L14.6 27.9 L5.2 18.7 L18.2 16.8 Z"
        fill="#FACC15"
        stroke="#CA8A04"
        strokeWidth="3"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function TrashCanSvg({ className = 'w-8 h-8' }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
      <path d="M10 14 H38" stroke="#475569" strokeWidth="4" strokeLinecap="round" />
      <path d="M18 14 V10 H30 V14" fill="none" stroke="#475569" strokeWidth="3.5" strokeLinejoin="round" />
      <path d="M14 14 L16 38 H32 L34 14" fill="#F1F5F9" stroke="#475569" strokeWidth="3.5" strokeLinejoin="round" />
      <path d="M21 21 V32 M27 21 V32" stroke="#64748B" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}

export function UndoArrowSvg({ className = 'w-8 h-8' }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
      <path
        d="M17 18 H30 C36 18 39 22 39 27 C39 32 35 36 29 36 H20"
        fill="none"
        stroke="#1E293B"
        strokeWidth="4.5"
        strokeLinecap="round"
      />
      <path
        d="M21 10 L12 18 L21 26"
        fill="none"
        stroke="#1E293B"
        strokeWidth="4.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function StartOverSvg({ className = 'w-20 h-20' }: { className?: string }) {
  return (
    <svg viewBox="0 0 96 96" className={className} aria-hidden="true">
      <circle cx="48" cy="48" r="36" fill="#FEF3C7" />
      <path
        d="M66 34 A24 24 0 1 0 70 56"
        fill="none"
        stroke="#D97706"
        strokeWidth="6.5"
        strokeLinecap="round"
      />
      <path
        d="M55 24 L68 35 L54 43"
        fill="none"
        stroke="#D97706"
        strokeWidth="6.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="40" cy="46" r="3.5" fill="#92400E" />
      <circle cx="54" cy="46" r="3.5" fill="#92400E" />
      <path
        d="M39 56 Q47 64 55 56"
        fill="none"
        stroke="#92400E"
        strokeWidth="4"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function FrontPageSvg({ className = 'w-20 h-20' }: { className?: string }) {
  return (
    <svg viewBox="0 0 96 96" className={className} aria-hidden="true">
      <rect x="12" y="18" width="72" height="60" rx="14" fill="#EFF6FF" stroke="#1D4ED8" strokeWidth="4.5" />
      <path d="M12 34 H84" stroke="#93C5FD" strokeWidth="3.5" />
      <circle cx="24" cy="26" r="3" fill="#1D4ED8" />
      <circle cx="34" cy="26" r="3" fill="#60A5FA" />
      <path
        d="M32 54 L48 40 L64 54"
        fill="none"
        stroke="#1D4ED8"
        strokeWidth="5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M37 52 V68 H59 V52"
        fill="#DBEAFE"
        stroke="#1D4ED8"
        strokeWidth="4.5"
        strokeLinejoin="round"
      />
      <rect x="44" y="58" width="8" height="10" rx="2" fill="#1D4ED8" />
    </svg>
  );
}
