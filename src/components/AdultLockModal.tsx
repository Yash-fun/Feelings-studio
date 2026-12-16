import { useEffect, useRef, useState } from 'react';
import { Lock, ShieldCheck, X } from 'lucide-react';
import {
  ADULT_ACCESS_LIMITS,
  createAdultMathChallenge,
  verifyAdultMathAnswer,
  type AdultMathChallenge,
} from '../lib/adultAccessTypes';

interface AdultLockModalProps {
  childNickname?: string | null;
  destinationLabel: string;
  onUnlock: () => void;
  onCancel: () => void;
}

export function AdultLockModal({
  childNickname,
  destinationLabel,
  onUnlock,
  onCancel,
}: AdultLockModalProps) {
  const [challenge, setChallenge] = useState<AdultMathChallenge>(() => createAdultMathChallenge(0));
  const [wrongAttempt, setWrongAttempt] = useState(false);

  // 3-second hold state
  const [holdProgress, setHoldProgress] = useState(0); // 0..100
  const [isHolding, setIsHolding] = useState(false);
  const holdStartRef = useRef<number | null>(null);
  const rafRef = useRef<number | null>(null);
  const unlockedRef = useRef(false);

  const stopHold = () => {
    setIsHolding(false);
    holdStartRef.current = null;
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (!unlockedRef.current) {
      setHoldProgress(0);
    }
  };

  useEffect(() => {
    return () => {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
      }
    };
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onCancel();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onCancel]);

  const startHold = () => {
    if (unlockedRef.current) return;
    setIsHolding(true);
    holdStartRef.current = performance.now();

    const step = (now: number) => {
      if (holdStartRef.current === null || unlockedRef.current) return;
      const elapsed = now - holdStartRef.current;
      const pct = Math.min(100, (elapsed / ADULT_ACCESS_LIMITS.adultLockHoldMs) * 100);
      setHoldProgress(pct);
      if (pct >= 100) {
        unlockedRef.current = true;
        setIsHolding(false);
        onUnlock();
        return;
      }
      rafRef.current = requestAnimationFrame(step);
    };

    rafRef.current = requestAnimationFrame(step);
  };

  const handleChoiceClick = (value: number) => {
    if (verifyAdultMathAnswer(challenge, value)) {
      unlockedRef.current = true;
      onUnlock();
    } else {
      setWrongAttempt(true);
      setChallenge((prev) => createAdultMathChallenge(prev.a + prev.b + 1));
    }
  };

  const ringRadius = 38;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const strokeDashoffset = ringCircumference - (holdProgress / 100) * ringCircumference;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Adult Lock"
      data-testid="adult-lock-modal"
      className="fixed inset-0 z-[70] bg-[#111318]/65 backdrop-blur-xs flex items-center justify-center p-4"
    >
      <div className="w-full max-w-md bg-white rounded-3xl border border-[#E5E7EB] p-6 sm:p-7 space-y-6 shadow-2xl">
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-1">
            <p className="text-xs font-semibold text-[#1D4ED8] flex items-center gap-1.5">
              <Lock className="w-3.5 h-3.5" aria-hidden="true" />
              Adult Lock · Keeps Kids Space Safe
            </p>
            <h2 className="font-display text-xl font-bold text-[#111318]">
              Confirm you’re an adult to {destinationLabel}
            </h2>
            {childNickname && (
              <p className="text-xs text-[#525866]">
                Currently in Kids Space for <strong>{childNickname}</strong>.
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onCancel}
            aria-label="Stay in Kids Space"
            className="p-2 rounded-xl text-[#525866] hover:bg-[#F3F4F6] cursor-pointer"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        {/* Method 1: Hold Corner/Lock Button for 3 Seconds */}
        <div className="p-4 rounded-2xl bg-[#FAFAFB] border border-[#E5E7EB] flex items-center gap-4">
          <button
            type="button"
            data-testid="adult-lock-hold-btn"
            aria-label="Hold for 3 seconds to unlock"
            onPointerDown={startHold}
            onPointerUp={stopHold}
            onPointerLeave={stopHold}
            onPointerCancel={stopHold}
            onKeyDown={(e) => {
              if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) {
                e.preventDefault();
                startHold();
              }
            }}
            onKeyUp={(e) => {
              if (e.key === ' ' || e.key === 'Enter') {
                e.preventDefault();
                stopHold();
              }
            }}
            className="relative w-20 h-20 rounded-full bg-white border border-[#D1D5DB] flex items-center justify-center shrink-0 select-none touch-none cursor-pointer focus-visible:outline-2 focus-visible:outline-[#1D4ED8]"
          >
            <svg className="absolute inset-0 w-full h-full -rotate-90" viewBox="0 0 88 88">
              <circle cx="44" cy="44" r={ringRadius} stroke="#E5E7EB" strokeWidth="5" fill="none" />
              <circle
                cx="44"
                cy="44"
                r={ringRadius}
                stroke="#1D4ED8"
                strokeWidth="5"
                strokeLinecap="round"
                fill="none"
                strokeDasharray={ringCircumference}
                strokeDashoffset={strokeDashoffset}
              />
            </svg>
            <span className="relative text-xs font-bold text-[#111318] font-mono tabular-nums">
              {isHolding ? `${Math.ceil((3000 - (holdProgress / 100) * 3000) / 1000)}s` : 'Hold'}
            </span>
          </button>

          <div className="space-y-1">
            <p className="text-sm font-bold text-[#111318]">Option 1: Hold for 3 seconds</p>
            <p className="text-xs text-[#525866] leading-relaxed">
              Press and hold the circle until the blue ring fills all the way around.
            </p>
          </div>
        </div>

        {/* Method 2: Simple Adult Math Question */}
        <div className="p-4 rounded-2xl bg-[#EFF6FF] border border-[#BFDBFE] space-y-3">
          <div>
            <p className="text-xs font-semibold text-[#1D4ED8]">Option 2: Quick adult check</p>
            <p
              data-testid="adult-lock-question"
              className="mt-0.5 font-display text-base font-bold text-[#111318]"
            >
              {challenge.prompt}
            </p>
          </div>

          <div className="grid grid-cols-4 gap-2">
            {challenge.choices.map((choice) => (
              <button
                key={choice}
                type="button"
                data-testid={`adult-lock-choice-${choice}`}
                onClick={() => handleChoiceClick(choice)}
                className="py-3 rounded-xl bg-white border border-[#93C5FD] font-mono text-base font-bold text-[#111318] tabular-nums hover:bg-[#DBEAFE] active:scale-95 transition-transform cursor-pointer"
              >
                {choice}
              </button>
            ))}
          </div>

          {wrongAttempt && (
            <p role="alert" className="text-xs font-medium text-[#991B1B]">
              Not quite—try the new question above or hold the 3-second button.
            </p>
          )}
        </div>

        <button
          type="button"
          onClick={onCancel}
          className="w-full inline-flex items-center justify-center gap-2 py-3 rounded-xl bg-[#111318] text-white text-sm font-semibold hover:bg-[#272A34] cursor-pointer"
        >
          <ShieldCheck className="w-4 h-4" aria-hidden="true" />
          Stay in Kids Space
        </button>
      </div>
    </div>
  );
}
