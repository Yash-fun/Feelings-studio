import { useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Lock,
  LogOut,
  MailPlus,
  Play,
  Plus,
  ShieldCheck,
  Stethoscope,
  Trash2,
  UserCheck,
  X,
} from 'lucide-react';
import type { FeelingId } from '../types/studio';
import {
  ADULT_ACCESS_LIMITS,
  CHILD_AVATAR_OPTIONS,
  CONSENT_POLICY_STATEMENT,
  type ChildAvatarId,
} from '../lib/adultAccessTypes';
import { useAdultAuth } from './AdultAuthContext';
import { ChildAvatarSvg } from './ChildAvatarSvg';

interface ChildRosterPanelProps {
  compact?: boolean;
  onStartKidsSpace?: (childId: string) => void;
}

export function ChildRosterPanel({ compact = false, onStartKidsSpace }: ChildRosterPanelProps) {
  const {
    user,
    storageMode,
    inactivityWarningSeconds,
    childrenList,
    childrenLoading,
    activeChild,
    activeChildRole,
    pendingInvites,
    childOutgoingInvites,
    signOut,
    staySignedIn,
    selectChild,
    addChildWithConsent,
    inviteTherapist,
    revokePendingInvite,
    acceptInvite,
    declineInvite,
    removeTherapist,
    removeChild,
    authError,
    clearAuthError,
  } = useAdultAuth();

  const [showAddForm, setShowAddForm] = useState(false);
  const [nickname, setNickname] = useState('');
  const [avatar, setAvatar] = useState<ChildAvatarId>('owl');
  const [avatarFeeling, setAvatarFeeling] = useState<FeelingId>('happy');
  const [consentAgreed, setConsentAgreed] = useState(false);

  const [inviteEmail, setInviteEmail] = useState('');
  const [busyAction, setBusyAction] = useState(false);
  const [confirmDeleteChildId, setConfirmDeleteChildId] = useState<string | null>(null);
  const [confirmRemoveTherapistId, setConfirmRemoveTherapistId] = useState<string | null>(null);
  const [panelFeedback, setPanelFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  if (!user) return null;

  const isParentAccount = user.role === 'parent';

  const handleCreateChild = async (e: React.FormEvent) => {
    e.preventDefault();
    setPanelFeedback(null);
    if (!consentAgreed) {
      setPanelFeedback({
        type: 'error',
        text: 'Please check the parental consent agreement before creating a child profile.',
      });
      return;
    }
    setBusyAction(true);
    try {
      const created = await addChildWithConsent({
        nickname,
        avatar,
        avatarFeeling,
        consentAgreed,
      });
      setNickname('');
      setConsentAgreed(false);
      setShowAddForm(false);
      setPanelFeedback({
        type: 'success',
        text: `Created private profile for “${created.nickname}” with parental consent recorded. Tap “Start Kids Space” whenever you’re ready.`,
      });
    } catch (err) {
      setPanelFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Could not create child profile.',
      });
    } finally {
      setBusyAction(false);
    }
  };

  const handleInviteTherapist = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeChild) return;
    setPanelFeedback(null);
    setBusyAction(true);
    try {
      const res = await inviteTherapist(activeChild.childId, inviteEmail);
      if (!res.ok) {
        setPanelFeedback({ type: 'error', text: res.error });
      } else {
        setInviteEmail('');
        setPanelFeedback({
          type: 'success',
          text: `Invitation sent to ${res.invite.therapistEmail}. Once they log in and accept, they will see only ${activeChild.nickname}’s activity.`,
        });
      }
    } catch (err) {
      setPanelFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Could not invite therapist.',
      });
    } finally {
      setBusyAction(false);
    }
  };

  const handleRemoveTherapist = async (therapistId: string, therapistName: string) => {
    if (!activeChild) return;
    setBusyAction(true);
    setPanelFeedback(null);
    try {
      await removeTherapist(activeChild.childId, therapistId);
      setConfirmRemoveTherapistId(null);
      setPanelFeedback({
        type: 'success',
        text: `Removed ${therapistName}. They can no longer access ${activeChild.nickname}’s records.`,
      });
    } catch (err) {
      setPanelFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Could not remove therapist.',
      });
    } finally {
      setBusyAction(false);
    }
  };

  const handleAcceptInvite = async (inviteId: string, childNickname: string) => {
    setBusyAction(true);
    setPanelFeedback(null);
    try {
      await acceptInvite(inviteId);
      setPanelFeedback({
        type: 'success',
        text: `Accepted invitation for ${childNickname}. You can now view ${childNickname}’s assigned progress and keep private therapist notes.`,
      });
    } catch (err) {
      setPanelFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Could not accept invitation.',
      });
    } finally {
      setBusyAction(false);
    }
  };

  const handleDeclineInvite = async (inviteId: string, childNickname: string) => {
    setBusyAction(true);
    setPanelFeedback(null);
    try {
      await declineInvite(inviteId);
      setPanelFeedback({
        type: 'success',
        text: `Declined invitation for ${childNickname}.`,
      });
    } catch (err) {
      setPanelFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Could not decline invitation.',
      });
    } finally {
      setBusyAction(false);
    }
  };

  const handleDeleteChild = async (childId: string, childNickname: string) => {
    setBusyAction(true);
    setPanelFeedback(null);
    try {
      await removeChild(childId);
      setConfirmDeleteChildId(null);
      setPanelFeedback({
        type: 'success',
        text: `Deleted “${childNickname}” and all linked episodes, invites, and consent records.`,
      });
    } catch (err) {
      setPanelFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Could not delete child profile.',
      });
    } finally {
      setBusyAction(false);
    }
  };

  return (
    <section
      data-testid="child-roster-panel"
      aria-label="Adult account and private child profiles"
      className={`bg-white border border-[#E5E7EB] rounded-2xl ${compact ? 'p-4 sm:p-5' : 'p-6'} space-y-6`}
    >
      {/* Inactivity Auto-Logout Warning (Step 8) */}
      {inactivityWarningSeconds !== null && (
        <div
          role="alert"
          className="p-4 rounded-xl bg-[#FFFBEB] border border-[#FCD34D] flex flex-wrap items-center justify-between gap-3 text-xs sm:text-sm text-[#92400E]"
        >
          <span className="flex items-center gap-2 font-medium">
            <Clock className="w-4 h-4 shrink-0" aria-hidden="true" />
            For privacy, you will be signed out in{' '}
            <strong className="font-mono tabular-nums">{inactivityWarningSeconds}s</strong> due to
            inactivity.
          </span>
          <button
            type="button"
            onClick={staySignedIn}
            className="px-3.5 py-1.5 rounded-lg bg-[#111318] text-white text-xs font-semibold hover:bg-[#272A34] cursor-pointer"
          >
            Stay Signed In
          </button>
        </div>
      )}

      {/* Signed-in Adult Identity Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 pb-5 border-b border-[#E5E7EB]">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-xl bg-[#EFF6FF] text-[#1D4ED8] flex items-center justify-center shrink-0">
            {isParentAccount ? (
              <UserCheck className="w-5 h-5" aria-hidden="true" />
            ) : (
              <Stethoscope className="w-5 h-5" aria-hidden="true" />
            )}
          </div>
          <div className="min-w-0">
            <p className="text-xs font-semibold text-[#1D4ED8]">
              {isParentAccount ? 'Parent / Guardian Portal' : 'Therapist Portal'} ·{' '}
              {storageMode === 'mongodb' ? 'MongoDB Storage' : 'Prototype Demo Mode'}
            </p>
            <p className="text-sm font-bold text-[#111318] truncate">
              {user.displayName}{' '}
              <span className="font-normal text-[#525866]">({user.email})</span>
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {isParentAccount && (
            <button
              type="button"
              data-testid="add-child-toggle-btn"
              onClick={() => {
                setShowAddForm((v) => !v);
                setPanelFeedback(null);
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#1D4ED8] text-white text-xs font-semibold hover:bg-[#1E40AF] cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              {showAddForm ? 'Close Form' : 'Add Child Profile'}
            </button>
          )}

          <button
            type="button"
            data-testid="adult-signout-btn"
            onClick={() => void signOut()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#D1D5DB] bg-white text-xs font-semibold text-[#374151] hover:bg-[#F3F4F6] cursor-pointer whitespace-nowrap"
          >
            <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
            Log Out
          </button>
        </div>
      </div>

      {/* Notices */}
      {authError && (
        <div
          role="alert"
          className="p-3.5 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-xs text-[#991B1B] flex items-center justify-between gap-3"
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

      {panelFeedback && (
        <div
          role={panelFeedback.type === 'error' ? 'alert' : 'status'}
          className={`p-3.5 rounded-xl border text-xs font-medium flex items-center justify-between gap-3 ${
            panelFeedback.type === 'error'
              ? 'bg-[#FEF2F2] border-[#FECACA] text-[#991B1B]'
              : 'bg-[#ECFDF5] border-[#A7F3D0] text-[#065F46]'
          }`}
        >
          <span>{panelFeedback.text}</span>
          <button
            type="button"
            onClick={() => setPanelFeedback(null)}
            className="underline underline-offset-2 shrink-0 cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Step 5 (Therapist Side): Pending Invitations from Parents */}
      {!isParentAccount && pendingInvites.length > 0 && (
        <div
          data-testid="therapist-pending-invites"
          className="p-5 rounded-2xl bg-[#EFF6FF] border border-[#BFDBFE] space-y-3"
        >
          <div>
            <p className="text-xs font-semibold text-[#1D4ED8]">
              Pending Parent Invitations ({pendingInvites.length})
            </p>
            <p className="text-xs text-[#374151] mt-0.5">
              Accept an invitation to link your therapist account strictly to that child.
            </p>
          </div>
          <div className="space-y-2.5">
            {pendingInvites.map((inv) => (
              <div
                key={inv.inviteId}
                className="bg-white border border-[#DBEAFE] rounded-xl p-3.5 flex flex-wrap items-center justify-between gap-3"
              >
                <div className="flex items-center gap-3">
                  <ChildAvatarSvg avatar={inv.childAvatar} className="w-11 h-11 shrink-0" />
                  <div>
                    <p className="font-display text-sm font-bold text-[#111318]">
                      {inv.childNickname}
                    </p>
                    <p className="text-xs text-[#525866]">
                      Invited by {inv.parentName} · {inv.createdAt}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    data-testid={`accept-invite-${inv.inviteId}`}
                    disabled={busyAction}
                    onClick={() => void handleAcceptInvite(inv.inviteId, inv.childNickname)}
                    className="px-3.5 py-2 rounded-lg bg-[#1D4ED8] text-white text-xs font-semibold hover:bg-[#1E40AF] disabled:opacity-60 cursor-pointer"
                  >
                    Accept
                  </button>
                  <button
                    type="button"
                    data-testid={`decline-invite-${inv.inviteId}`}
                    disabled={busyAction}
                    onClick={() => void handleDeclineInvite(inv.inviteId, inv.childNickname)}
                    className="px-3.5 py-2 rounded-lg border border-[#D1D5DB] bg-white text-xs font-semibold text-[#374151] hover:bg-[#F3F4F6] disabled:opacity-60 cursor-pointer"
                  >
                    Decline
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Step 3 & Step 6 (Parent Side): Create Child Profile with Avatar + Parental Consent */}
      {isParentAccount && showAddForm && (
        <form
          onSubmit={handleCreateChild}
          className="p-5 rounded-2xl bg-[#FAFAFB] border border-[#E5E7EB] space-y-5"
        >
          <div>
            <h3 className="font-display text-base font-bold text-[#111318]">
              Create a Child Profile (Nickname &amp; Avatar Only)
            </h3>
            <p className="text-xs text-[#525866] mt-0.5">
              No real name, photo, or child login is ever needed.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="child-nickname-input" className="block text-xs font-semibold text-[#374151]">
                Child nickname
              </label>
              <input
                id="child-nickname-input"
                type="text"
                required
                maxLength={ADULT_ACCESS_LIMITS.nicknameMaxLength}
                value={nickname}
                onChange={(e) => setNickname(e.target.value)}
                placeholder="e.g., Sunny, Milo, or Star"
                className="mt-1.5 w-full px-3.5 py-2 text-sm bg-white border border-[#D1D5DB] rounded-lg"
              />
            </div>

            <div>
              <label htmlFor="child-feeling-select" className="block text-xs font-semibold text-[#374151]">
                Starting studio mood
              </label>
              <select
                id="child-feeling-select"
                value={avatarFeeling}
                onChange={(e) => setAvatarFeeling(e.target.value as FeelingId)}
                className="mt-1.5 w-full px-3.5 py-2 text-sm bg-white border border-[#D1D5DB] rounded-lg"
              >
                <option value="happy">Happy</option>
                <option value="sad">Sad</option>
                <option value="angry">Angry</option>
                <option value="scared">Scared</option>
              </select>
            </div>
          </div>

          {/* Picture Avatar Picker */}
          <fieldset className="space-y-2">
            <legend className="text-xs font-semibold text-[#374151]">Choose a picture avatar</legend>
            <div className="grid grid-cols-3 sm:grid-cols-6 gap-2.5">
              {CHILD_AVATAR_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setAvatar(opt.id)}
                  aria-pressed={avatar === opt.id}
                  className={`p-2.5 rounded-xl border flex flex-col items-center gap-1.5 cursor-pointer transition-all ${
                    avatar === opt.id
                      ? 'bg-[#EFF6FF] border-[#2563EB] ring-2 ring-[#BFDBFE]'
                      : 'bg-white border-[#E5E7EB] hover:bg-[#FAFAFB]'
                  }`}
                >
                  <ChildAvatarSvg avatar={opt.id} className="w-12 h-12" />
                  <span className="text-[11px] font-semibold text-[#111318]">{opt.label}</span>
                </button>
              ))}
            </div>
          </fieldset>

          {/* Mandatory Parental Consent Checkbox */}
          <div className="p-4 rounded-xl bg-white border border-[#D1D5DB] space-y-2">
            <p className="text-xs font-bold text-[#111318] flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-[#1D4ED8]" aria-hidden="true" />
              Parental Consent (Required Before Saving)
            </p>
            <label className="flex items-start gap-2.5 text-xs text-[#374151] leading-relaxed cursor-pointer">
              <input
                type="checkbox"
                data-testid="child-consent-checkbox"
                checked={consentAgreed}
                onChange={(e) => setConsentAgreed(e.target.checked)}
                className="mt-0.5 w-4 h-4 accent-[#1D4ED8] rounded shrink-0"
              />
              <span>{CONSENT_POLICY_STATEMENT}</span>
            </label>
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className="px-4 py-2 rounded-lg border border-[#D1D5DB] text-xs font-semibold text-[#374151] hover:bg-white cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              data-testid="create-child-submit"
              disabled={busyAction}
              className="px-5 py-2 rounded-lg bg-[#1D4ED8] text-white text-xs font-semibold hover:bg-[#1E40AF] disabled:opacity-60 cursor-pointer"
            >
              {busyAction ? 'Saving...' : 'Agree & Create Child Profile'}
            </button>
          </div>
        </form>
      )}

      {/* Step 6: Large Child Avatar Cards with "Start Kids Space" */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-display text-base font-bold text-[#111318]">
            {isParentAccount
              ? `Your Children (${childrenList.length})`
              : `Assigned Children (${childrenList.length})`}
          </h2>
          {activeChild && (
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#065F46]">
              <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
              Selected: {activeChild.nickname}
            </span>
          )}
        </div>

        {childrenLoading ? (
          <p className="text-xs text-[#6B7280] py-2">Loading child profiles...</p>
        ) : childrenList.length === 0 ? (
          <div className="p-5 rounded-xl bg-[#FAFAFB] border border-[#E5E7EB] text-xs text-[#4B5563] space-y-1.5">
            <p className="font-semibold text-[#111318]">
              {isParentAccount
                ? 'You haven’t added a child profile yet.'
                : 'No children are assigned to you yet.'}
            </p>
            <p>
              {isParentAccount
                ? 'Tap “Add Child Profile” above to pick a picture avatar, choose a nickname, and record your parental consent.'
                : `Ask a parent to invite your therapist email (${user.email}). Once you accept their invitation above, only their child will appear here.`}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {childrenList.map((child) => {
              const isSelected = child.childId === activeChild?.childId;
              return (
                <div
                  key={child.childId}
                  data-testid={`child-avatar-card-${child.childId}`}
                  className={`p-4 rounded-2xl border transition-all flex flex-col justify-between gap-4 ${
                    isSelected
                      ? 'bg-[#EFF6FF]/60 border-[#2563EB] ring-2 ring-[#BFDBFE]'
                      : 'bg-white border-[#E5E7EB] hover:bg-[#FAFAFB]'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => selectChild(child.childId)}
                    className="flex items-center gap-3.5 text-left cursor-pointer"
                  >
                    <ChildAvatarSvg avatar={child.avatar} className="w-16 h-16 shrink-0" />
                    <div className="min-w-0 space-y-0.5">
                      <p className="font-display text-lg font-bold text-[#111318] truncate">
                        {child.nickname}
                      </p>
                      <p className="text-xs text-[#525866]">
                        {child.parentId === user.id
                          ? `${child.linkedTherapists.length} therapist${
                              child.linkedTherapists.length === 1 ? '' : 's'
                            } linked`
                          : `Parent: ${child.parentName}`}
                      </p>
                      <p className="text-[11px] text-[#047857] font-medium">
                        {child.consentRecorded
                          ? `Consent recorded ${child.consentDate ?? ''}`
                          : 'Consent pending'}
                      </p>
                    </div>
                  </button>

                  {onStartKidsSpace && (
                    <button
                      type="button"
                      data-testid={`start-kids-space-${child.childId}`}
                      onClick={() => {
                        selectChild(child.childId);
                        onStartKidsSpace(child.childId);
                      }}
                      className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#111318] text-white text-xs font-semibold hover:bg-[#272A34] cursor-pointer"
                    >
                      <Play className="w-3.5 h-3.5" aria-hidden="true" />
                      Start Kids Space for {child.nickname}
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Step 5 (Parent Side): Therapist Linking & Removal + Delete Child Data Confirmation */}
      {activeChild && activeChildRole === 'parent' && (
        <div className="p-5 rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Stethoscope className="w-4 h-4 text-[#1D4ED8]" aria-hidden="true" />
              <p className="text-xs font-bold text-[#111318]">
                Therapist Access for {activeChild.nickname} ({activeChild.linkedTherapists.length}/
                {ADULT_ACCESS_LIMITS.maxTherapistsPerChild})
              </p>
            </div>

            {confirmDeleteChildId === activeChild.childId ? (
              <div className="inline-flex flex-wrap items-center gap-2 text-xs">
                <span className="text-[#991B1B] font-semibold">
                  Permanently delete {activeChild.nickname} &amp; all episodes?
                </span>
                <button
                  type="button"
                  data-testid="confirm-delete-child-btn"
                  disabled={busyAction}
                  onClick={() => void handleDeleteChild(activeChild.childId, activeChild.nickname)}
                  className="px-3 py-1 rounded-lg bg-[#DC2626] text-white font-semibold cursor-pointer"
                >
                  Yes, Delete All Data
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmDeleteChildId(null)}
                  className="px-3 py-1 rounded-lg border border-[#D1D5DB] bg-white text-[#374151] cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            ) : (
              <button
                type="button"
                data-testid="delete-child-btn"
                onClick={() => setConfirmDeleteChildId(activeChild.childId)}
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#991B1B] hover:underline cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                Delete {activeChild.nickname}’s Data
              </button>
            )}
          </div>

          {/* Linked Therapists (Parent can remove anytime with confirmation) */}
          {activeChild.linkedTherapists.length === 0 ? (
            <p className="text-xs text-[#525866]">
              No therapist linked yet. Only you can currently see {activeChild.nickname}’s gallery
              and episodes.
            </p>
          ) : (
            <div className="space-y-2">
              {activeChild.linkedTherapists.map((therapist) => (
                <div
                  key={therapist.id}
                  className="bg-white border border-[#CBD5E1] rounded-xl px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs"
                >
                  <div>
                    <span className="font-semibold text-[#111318]">{therapist.displayName}</span>{' '}
                    <span className="font-mono text-[#525866]">({therapist.email})</span>
                  </div>
                  {confirmRemoveTherapistId === therapist.id ? (
                    <div className="inline-flex items-center gap-2">
                      <span className="text-[#991B1B] font-semibold">Remove access?</span>
                      <button
                        type="button"
                        disabled={busyAction}
                        onClick={() =>
                          void handleRemoveTherapist(therapist.id, therapist.displayName)
                        }
                        className="px-2.5 py-1 rounded-lg bg-[#DC2626] text-white font-semibold cursor-pointer"
                      >
                        Remove
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmRemoveTherapistId(null)}
                        className="px-2.5 py-1 rounded-lg border border-[#D1D5DB] text-[#374151] cursor-pointer"
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmRemoveTherapistId(therapist.id)}
                      className="inline-flex items-center gap-1 text-[#991B1B] font-semibold hover:underline cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" aria-hidden="true" />
                      Remove Therapist
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}

          {/* Pending Outgoing Invites */}
          {childOutgoingInvites.length > 0 && (
            <div className="space-y-1.5">
              <p className="text-[11px] font-semibold text-[#525866]">Waiting for therapist to accept:</p>
              <div className="flex flex-wrap gap-2">
                {childOutgoingInvites.map((inv) => (
                  <span
                    key={inv.inviteId}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#FFFBEB] border border-[#FDE68A] text-xs text-[#92400E]"
                  >
                    <span className="font-mono">{inv.therapistEmail}</span>
                    <button
                      type="button"
                      aria-label={`Cancel invite to ${inv.therapistEmail}`}
                      disabled={busyAction}
                      onClick={() => void revokePendingInvite(inv.inviteId)}
                      className="p-0.5 rounded hover:bg-[#FEF3C7] cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Invite Therapist by Email Form */}
          {activeChild.linkedTherapists.length < ADULT_ACCESS_LIMITS.maxTherapistsPerChild && (
            <form onSubmit={handleInviteTherapist} className="flex flex-col sm:flex-row gap-2">
              <label htmlFor="invite-therapist-email" className="sr-only">
                Therapist email address
              </label>
              <input
                id="invite-therapist-email"
                type="email"
                required
                value={inviteEmail}
                onChange={(e) => setInviteEmail(e.target.value)}
                placeholder="Enter therapist email to invite (e.g., therapist.demo@feelingsstudio.org)"
                className="flex-1 px-3.5 py-2 text-xs bg-white border border-[#CBD5E1] rounded-lg"
              />
              <button
                type="submit"
                data-testid="invite-therapist-submit"
                disabled={busyAction}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-[#1D4ED8] text-white text-xs font-semibold hover:bg-[#1E40AF] disabled:opacity-60 whitespace-nowrap cursor-pointer"
              >
                <MailPlus className="w-3.5 h-3.5" aria-hidden="true" />
                Invite Therapist
              </button>
            </form>
          )}
        </div>
      )}

      {/* Therapist Scoped Access Note */}
      {activeChild && activeChildRole === 'therapist' && (
        <div className="p-4 rounded-xl bg-[#ECFDF5] border border-[#A7F3D0] flex items-start gap-2.5 text-xs text-[#065F46]">
          <ShieldCheck className="w-4 h-4 mt-0.5 shrink-0" aria-hidden="true" />
          <p className="leading-relaxed">
            <strong className="font-semibold">Assigned Therapist Access:</strong> You are viewing
            only <strong>{activeChild.nickname}</strong> (linked by parent {activeChild.parentName}
            ). Unassigned children are strictly hidden by server permission rules.
          </p>
        </div>
      )}

      <div className="flex items-center gap-2 text-[11px] text-[#6B7280]">
        <Lock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        <span>
          Tapping “Start Kids Space” opens the picture-only child studio with the Adult Lock active
          (hold 3 seconds or solve a quick adult math check to leave).
        </span>
      </div>
    </section>
  );
}
