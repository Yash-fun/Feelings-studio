import { useState } from 'react';
import {
  ArrowRight,
  KeyRound,
  Lock,
  ShieldCheck,
  Stethoscope,
  Users,
} from 'lucide-react';
import type { AdultRole } from '../lib/adultAccessTypes';
import { useAdultAuth } from './AdultAuthContext';

interface AdultPrivacyGateProps {
  compact?: boolean;
  onOpenKidsStudio?: () => void;
}

type AuthScreenMode = 'login' | 'signup' | 'forgot';

export function AdultPrivacyGate({ compact = false, onOpenKidsStudio }: AdultPrivacyGateProps) {
  const {
    authReady,
    authBusy,
    authError,
    storageMode,
    demoEnabled,
    signUpWithEmail,
    signInWithEmail,
    signInDemo,
    signInWithGoogle,
    requestPasswordReset,
    confirmPasswordReset,
    clearAuthError,
  } = useAdultAuth();

  const [mode, setMode] = useState<AuthScreenMode>('login');
  const [role, setRole] = useState<AdultRole>('parent');
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  // Forgot password state
  const [resetEmail, setResetEmail] = useState('');
  const [resetCode, setResetCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [resetStep, setResetStep] = useState<'request' | 'confirm'>('request');
  const [resetNotice, setResetNotice] = useState<{
    type: 'success' | 'error';
    text: string;
    codePreview?: string;
  } | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    clearAuthError();
    if (mode === 'signup') {
      await signUpWithEmail({ email, password, role, displayName });
    } else if (mode === 'login') {
      await signInWithEmail({ email, password });
    }
  };

  const handleRequestReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setResetNotice(null);
    const res = await requestPasswordReset(resetEmail);
    if (!res.ok) {
      setResetNotice({ type: 'error', text: res.error });
      return;
    }
    setResetStep('confirm');
    setResetNotice({
      type: 'success',
      text: res.message,
      codePreview: res.prototypeResetCode,
    });
  };

  const handleConfirmReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setResetNotice(null);
    const res = await confirmPasswordReset({
      email: resetEmail,
      code: resetCode,
      newPassword,
    });
    if (!res.ok) {
      setResetNotice({ type: 'error', text: res.error });
      return;
    }
    setMode('login');
    setEmail(resetEmail);
    setPassword('');
    setResetStep('request');
    setResetCode('');
    setNewPassword('');
    setResetNotice({ type: 'success', text: res.message });
  };

  return (
    <div
      data-testid="adult-privacy-gate"
      className={compact ? 'space-y-6' : 'max-w-[1040px] mx-auto px-5 sm:px-8 py-10 sm:py-14 space-y-8'}
    >
      {/* Top Plain-Language Access Overview */}
      <div className="bg-white border border-[#E5E7EB] rounded-2xl p-6 sm:p-8 space-y-5">
        <p className="text-xs font-semibold text-[#1D4ED8] flex items-center gap-2">
          <Lock className="w-3.5 h-3.5" aria-hidden="true" />
          Adult Area Only · Parents, Guardians &amp; Assigned Therapists
        </p>

        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-5">
          <div className="space-y-2 max-w-2xl">
            <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#111318] text-balance">
              Adults log in here. Children never see a login screen.
            </h1>
            <p className="text-sm sm:text-base text-[#4B5563] leading-relaxed">
              Parents create a nickname-only profile for their child and invite their therapist by
              email. Server rules ensure each parent sees only their own child and each therapist
              sees only children assigned to them.
            </p>
          </div>

          {onOpenKidsStudio && (
            <button
              type="button"
              onClick={onOpenKidsStudio}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-[#D1D5DB] bg-white text-sm font-semibold text-[#111318] hover:bg-[#F3F4F6] whitespace-nowrap shrink-0 cursor-pointer self-start lg:self-auto"
            >
              Open Kids Space (No Login)
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>

      {/* Main 2-Column Split: Adult Auth Form + Prototype Quick-Demo & Privacy Notice */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left 7 Cols: Email / Password + Two Big Role Options + Forgot Password */}
        <div className="lg:col-span-7 bg-white border border-[#E5E7EB] rounded-2xl p-6 sm:p-8 space-y-6">
          {/* Segmented Mode Control */}
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <div
              role="tablist"
              aria-label="Adult authentication mode"
              className="inline-flex items-center gap-1 p-1 bg-[#F3F4F6] rounded-xl"
            >
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'login'}
                data-testid="tab-adult-login"
                onClick={() => {
                  setMode('login');
                  clearAuthError();
                  setResetNotice(null);
                }}
                className={`px-4 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                  mode === 'login'
                    ? 'bg-white text-[#111318] shadow-xs'
                    : 'text-[#525866] hover:text-[#111318]'
                }`}
              >
                Log In
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'signup'}
                data-testid="tab-adult-signup"
                onClick={() => {
                  setMode('signup');
                  clearAuthError();
                  setResetNotice(null);
                }}
                className={`px-4 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                  mode === 'signup'
                    ? 'bg-white text-[#111318] shadow-xs'
                    : 'text-[#525866] hover:text-[#111318]'
                }`}
              >
                Create Adult Account
              </button>
            </div>

            {mode !== 'forgot' && (
              <button
                type="button"
                data-testid="forgot-password-link"
                onClick={() => {
                  setMode('forgot');
                  setResetEmail(email);
                  clearAuthError();
                  setResetNotice(null);
                }}
                className="text-xs font-semibold text-[#1D4ED8] hover:underline cursor-pointer"
              >
                Forgot password?
              </button>
            )}
          </div>

          {authError && (
            <div
              role="alert"
              className="p-3.5 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-xs sm:text-sm text-[#991B1B] flex items-center justify-between gap-3"
            >
              <span>{authError}</span>
              <button
                type="button"
                onClick={clearAuthError}
                className="underline underline-offset-2 font-semibold shrink-0 cursor-pointer"
              >
                Dismiss
              </button>
            </div>
          )}

          {resetNotice && (
            <div
              role={resetNotice.type === 'error' ? 'alert' : 'status'}
              className={`p-3.5 rounded-xl border text-xs sm:text-sm space-y-1 ${
                resetNotice.type === 'error'
                  ? 'bg-[#FEF2F2] border-[#FECACA] text-[#991B1B]'
                  : 'bg-[#ECFDF5] border-[#A7F3D0] text-[#065F46]'
              }`}
            >
              <p>{resetNotice.text}</p>
              {resetNotice.codePreview && (
                <p className="font-mono font-bold text-[#111318]">
                  Prototype reset code: {resetNotice.codePreview}
                </p>
              )}
            </div>
          )}

          {mode === 'forgot' ? (
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-display text-lg font-bold text-[#111318] flex items-center gap-2">
                  <KeyRound className="w-4 h-4 text-[#1D4ED8]" aria-hidden="true" />
                  Reset your adult password
                </h2>
                <button
                  type="button"
                  onClick={() => {
                    setMode('login');
                    setResetStep('request');
                  }}
                  className="text-xs font-semibold text-[#525866] hover:text-[#111318] cursor-pointer"
                >
                  Back to Log In
                </button>
              </div>

              {resetStep === 'request' ? (
                <form onSubmit={handleRequestReset} className="space-y-4">
                  <div>
                    <label htmlFor="reset-email" className="block text-xs font-semibold text-[#374151]">
                      Adult email address
                    </label>
                    <input
                      id="reset-email"
                      type="email"
                      required
                      value={resetEmail}
                      onChange={(e) => setResetEmail(e.target.value)}
                      placeholder="name@example.com"
                      className="mt-1.5 w-full px-3.5 py-2.5 text-sm bg-white border border-[#D1D5DB] rounded-xl"
                    />
                  </div>
                  <button
                    type="submit"
                    className="w-full px-5 py-3 rounded-xl bg-[#1D4ED8] text-white text-sm font-semibold hover:bg-[#1E40AF] cursor-pointer"
                  >
                    Send 6-Digit Reset Code
                  </button>
                </form>
              ) : (
                <form onSubmit={handleConfirmReset} className="space-y-4">
                  <div>
                    <label htmlFor="reset-code" className="block text-xs font-semibold text-[#374151]">
                      6-digit reset code
                    </label>
                    <input
                      id="reset-code"
                      type="text"
                      required
                      maxLength={6}
                      value={resetCode}
                      onChange={(e) => setResetCode(e.target.value)}
                      placeholder="123456"
                      className="mt-1.5 w-full px-3.5 py-2.5 text-sm bg-white border border-[#D1D5DB] rounded-xl font-mono"
                    />
                  </div>
                  <div>
                    <label htmlFor="reset-new-pw" className="block text-xs font-semibold text-[#374151]">
                      New password (at least 8 characters)
                    </label>
                    <input
                      id="reset-new-pw"
                      type="password"
                      required
                      minLength={8}
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      className="mt-1.5 w-full px-3.5 py-2.5 text-sm bg-white border border-[#D1D5DB] rounded-xl"
                    />
                  </div>
                  <button
                    type="submit"
                    className="w-full px-5 py-3 rounded-xl bg-[#1D4ED8] text-white text-sm font-semibold hover:bg-[#1E40AF] cursor-pointer"
                  >
                    Save New Password
                  </button>
                </form>
              )}
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-5">
              {/* Two Big Role Choice Options on Sign Up */}
              {mode === 'signup' && (
                <fieldset className="space-y-2.5">
                  <legend className="text-xs font-semibold text-[#374151]">
                    Choose your adult role
                  </legend>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <button
                      type="button"
                      data-testid="role-choice-parent"
                      aria-pressed={role === 'parent'}
                      onClick={() => setRole('parent')}
                      className={`p-4 rounded-xl border text-left transition-all cursor-pointer space-y-1.5 ${
                        role === 'parent'
                          ? 'bg-[#EFF6FF] border-[#2563EB] ring-2 ring-[#BFDBFE]'
                          : 'bg-white border-[#E5E7EB] hover:bg-[#FAFAFB]'
                      }`}
                    >
                      <Users className="w-5 h-5 text-[#1D4ED8]" aria-hidden="true" />
                      <p className="font-display text-sm font-bold text-[#111318]">
                        I’m a parent or guardian
                      </p>
                      <p className="text-xs text-[#525866]">
                        Create your child’s nickname profile, record consent, and invite a therapist.
                      </p>
                    </button>

                    <button
                      type="button"
                      data-testid="role-choice-therapist"
                      aria-pressed={role === 'therapist'}
                      onClick={() => setRole('therapist')}
                      className={`p-4 rounded-xl border text-left transition-all cursor-pointer space-y-1.5 ${
                        role === 'therapist'
                          ? 'bg-[#EFF6FF] border-[#2563EB] ring-2 ring-[#BFDBFE]'
                          : 'bg-white border-[#E5E7EB] hover:bg-[#FAFAFB]'
                      }`}
                    >
                      <Stethoscope className="w-5 h-5 text-[#1D4ED8]" aria-hidden="true" />
                      <p className="font-display text-sm font-bold text-[#111318]">
                        I’m a therapist
                      </p>
                      <p className="text-xs text-[#525866]">
                        Accept parent invitations, view assigned child progress, and keep private notes.
                      </p>
                    </button>
                  </div>
                </fieldset>
              )}

              {mode === 'signup' && (
                <div>
                  <label htmlFor="adult-name-input" className="block text-xs font-semibold text-[#374151]">
                    Your name
                  </label>
                  <input
                    id="adult-name-input"
                    type="text"
                    required
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder={role === 'therapist' ? 'e.g., Dr. Kavya Nair' : 'e.g., Priya Sharma'}
                    className="mt-1.5 w-full px-3.5 py-2.5 text-sm bg-white border border-[#D1D5DB] rounded-xl"
                  />
                </div>
              )}

              <div>
                <label htmlFor="adult-email-input" className="block text-xs font-semibold text-[#374151]">
                  Email address
                </label>
                <input
                  id="adult-email-input"
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="adult@example.com"
                  className="mt-1.5 w-full px-3.5 py-2.5 text-sm bg-white border border-[#D1D5DB] rounded-xl"
                />
              </div>

              <div>
                <label htmlFor="adult-password-input" className="block text-xs font-semibold text-[#374151]">
                  Password
                </label>
                <input
                  id="adult-password-input"
                  type="password"
                  required
                  minLength={mode === 'signup' ? 8 : 1}
                  autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={mode === 'signup' ? 'At least 8 characters' : 'Enter your password'}
                  className="mt-1.5 w-full px-3.5 py-2.5 text-sm bg-white border border-[#D1D5DB] rounded-xl"
                />
              </div>

              <button
                type="submit"
                data-testid="adult-auth-submit"
                disabled={!authReady || authBusy}
                className="w-full px-5 py-3 rounded-xl bg-[#1D4ED8] text-white text-sm font-semibold hover:bg-[#1E40AF] disabled:opacity-60 cursor-pointer transition-colors"
              >
                {authBusy
                  ? 'Please wait...'
                  : mode === 'signup'
                    ? role === 'parent'
                      ? 'Sign Up as Parent / Guardian'
                      : 'Sign Up as Therapist'
                    : 'Log In to Adult Portal'}
              </button>

              <div className="pt-3 border-t border-[#E5E7EB] flex flex-wrap items-center justify-between gap-3">
                <span className="text-xs text-[#6B7280]">Or sign in with Google:</span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={!authReady || authBusy}
                    onClick={() => void signInWithGoogle('parent')}
                    className="px-3 py-1.5 rounded-lg border border-[#D1D5DB] text-xs font-semibold text-[#374151] hover:bg-[#F3F4F6] cursor-pointer"
                  >
                    Google (Parent)
                  </button>
                  <button
                    type="button"
                    disabled={!authReady || authBusy}
                    onClick={() => void signInWithGoogle('therapist')}
                    className="px-3 py-1.5 rounded-lg border border-[#D1D5DB] text-xs font-semibold text-[#374151] hover:bg-[#F3F4F6] cursor-pointer"
                  >
                    Google (Therapist)
                  </button>
                </div>
              </div>
            </form>
          )}
        </div>

        {/* Right 5 Cols: Instant Prototype Demo Accounts + Privacy & Consent Commitments */}
        <div className="lg:col-span-5 space-y-5">
          {demoEnabled && (
            <div className="bg-[#FAFAFB] border border-[#E5E7EB] rounded-2xl p-6 space-y-4">
              <div>
                <p className="text-xs font-semibold text-[#1D4ED8]">
                  Hackathon Pitch Prototype · Fictional Demo Data
                </p>
                <h2 className="mt-1 font-display text-lg font-bold text-[#111318]">
                  Try the full Parent &amp; Therapist flow
                </h2>
                <p className="mt-1 text-xs text-[#4B5563] leading-relaxed">
                  Explore pre-loaded fictional accounts to test child avatars, therapist invitation
                  acceptance, private therapist notes, and the Kids Space Adult Lock.
                </p>
              </div>

              <div className="space-y-2.5">
                <button
                  type="button"
                  data-testid="demo-login-parent"
                  disabled={!authReady || authBusy}
                  onClick={() => void signInDemo('parent')}
                  className="w-full flex items-center justify-between gap-2.5 px-4 py-3 rounded-xl bg-[#111318] text-white text-xs sm:text-sm font-semibold hover:bg-[#272A34] disabled:opacity-60 cursor-pointer"
                >
                  <span className="flex items-center gap-2 min-w-0">
                    <Users className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span className="truncate whitespace-nowrap">
                      Demo Parent · Priya (Sunny &amp; Milo)
                    </span>
                  </span>
                  <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
                </button>

                <button
                  type="button"
                  data-testid="demo-login-therapist"
                  disabled={!authReady || authBusy}
                  onClick={() => void signInDemo('therapist')}
                  className="w-full flex items-center justify-between gap-2.5 px-4 py-3 rounded-xl bg-white border border-[#D1D5DB] text-[#111318] text-xs sm:text-sm font-semibold hover:bg-[#F3F4F6] disabled:opacity-60 cursor-pointer"
                >
                  <span className="flex items-center gap-2 min-w-0">
                    <Stethoscope className="w-4 h-4 text-[#1D4ED8] shrink-0" aria-hidden="true" />
                    <span className="truncate whitespace-nowrap">
                      Demo Therapist · Dr. Arjun (1 Invite)
                    </span>
                  </span>
                  <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
                </button>
              </div>
            </div>
          )}

          {/* Privacy & DPDP Act Plain-Language Notice */}
          <div className="bg-white border border-[#E5E7EB] rounded-2xl p-6 space-y-3">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#111318]">
              <ShieldCheck className="w-4 h-4 text-[#1D4ED8]" aria-hidden="true" />
              Privacy &amp; Children’s Data Safeguards
            </div>
            <ul className="space-y-2 text-xs text-[#4B5563] leading-relaxed">
              <li>
                <strong className="text-[#111318]">Consent first:</strong> Parents record explicit
                consent before saving or sharing any child profile.
              </li>
              <li>
                <strong className="text-[#111318]">Data minimum:</strong> Only a nickname and
                picture avatar are used—never a child’s real name or photo.
              </li>
              <li>
                <strong className="text-[#111318]">Server-enforced isolation:</strong> Parents see
                only their own children; therapists see only accepted clients; therapist notes stay
                strictly private to that therapist.
              </li>
              <li>
                <strong className="text-[#111318]">Prototype note:</strong> Built for demo accounts
                with fictional data. Review applicable children’s privacy laws (including India’s
                DPDP Act) before using real recordings.
              </li>
            </ul>
            <p className="pt-2 border-t border-[#F1F3F5] text-[11px] text-[#6B7280]">
              Storage mode:{' '}
              {storageMode === 'mongodb'
                ? 'Connected to MongoDB'
                : 'Prototype in-memory store (add MONGODB_URI in Settings → Secrets for MongoDB)'}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
