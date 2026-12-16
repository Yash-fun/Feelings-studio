import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import type { FeelingId, LearningStatus, SessionPhase } from '../types/studio';
import {
  signInWithGooglePopup,
  signOutAdult,
  subscribeFirebaseAuth,
} from '../lib/firebase';
import {
  ADULT_ACCESS_LIMITS,
  resolveViewerRoleForChild,
  type AdultRole,
  type AdultUserProfile,
  type ChildActivityType,
  type ChildAvatarId,
  type ChildEpisodeRecord,
  type ChildProfile,
  type ChildViewerRole,
  type TherapistInviteRecord,
  type TherapistPrivateNote,
} from '../lib/adultAccessTypes';
import {
  acceptTherapistInviteApi,
  createChildEpisodeApi,
  createChildWithConsentApi,
  createTherapistPrivateNoteApi,
  declineTherapistInviteApi,
  deleteChildApi,
  deleteChildEpisodeApi,
  deleteTherapistPrivateNoteApi,
  fetchChildEpisodesApi,
  fetchChildInvitesApi,
  fetchChildrenApi,
  fetchCurrentAdultApi,
  fetchPendingTherapistInvitesApi,
  fetchServerHealth,
  fetchTherapistPrivateNotesApi,
  inviteTherapistApi,
  loginAdultApi,
  loginDemoAdultApi,
  removeTherapistApi,
  requestPasswordResetApi,
  resetPasswordApi,
  revokeInviteApi,
  signupAdultApi,
  syncGoogleAdultRoleApi,
  updateChildSettingsApi,
} from '../lib/adultApiClient';

interface RecordActivityPayload {
  activityType: ChildActivityType;
  title: string;
  date?: string;
  feeling: FeelingId;
  mediaRef?: string;
  phase?: SessionPhase;
  activeMinutes?: number;
  therapistPrompts?: number;
  framesCaptured?: number;
  durationSeconds?: number;
  learningStatus?: LearningStatus;
  detailLabel?: string;
  notes?: string;
}

interface AdultAuthContextValue {
  sessionToken: string | null;
  user: AdultUserProfile | null;
  authReady: boolean;
  authBusy: boolean;
  authError: string | null;
  storageMode: 'mongodb' | 'prototype-memory';
  demoEnabled: boolean;
  inactivityWarningSeconds: number | null;
  kidsSpaceLocked: boolean;

  childrenList: ChildProfile[];
  childrenLoading: boolean;
  activeChildId: string | null;
  activeChild: ChildProfile | null;
  activeChildRole: ChildViewerRole;

  childActivities: ChildEpisodeRecord[];
  activitiesLoading: boolean;

  pendingInvites: TherapistInviteRecord[];
  childOutgoingInvites: TherapistInviteRecord[];

  therapistNotes: TherapistPrivateNote[];
  notesLoading: boolean;

  signUpWithEmail: (params: {
    email: string;
    password: string;
    role: AdultRole;
    displayName?: string;
  }) => Promise<boolean>;
  signInWithEmail: (params: { email: string; password: string }) => Promise<boolean>;
  signInDemo: (role: AdultRole) => Promise<boolean>;
  signInWithGoogle: (preferredRole: AdultRole) => Promise<boolean>;
  requestPasswordReset: (
    email: string
  ) => Promise<{ ok: true; message: string; prototypeResetCode?: string } | { ok: false; error: string }>;
  confirmPasswordReset: (params: {
    email: string;
    code: string;
    newPassword: string;
  }) => Promise<{ ok: true; message: string } | { ok: false; error: string }>;
  signOut: (reason?: string) => Promise<void>;
  staySignedIn: () => void;

  selectChild: (childId: string | null) => void;
  setKidsSpaceLocked: (locked: boolean) => void;

  addChildWithConsent: (params: {
    nickname: string;
    avatar: ChildAvatarId;
    avatarFeeling: FeelingId;
    consentAgreed: boolean;
  }) => Promise<ChildProfile>;
  updateChildSettings: (
    childId: string,
    settings: { allowFrontCamera: boolean; volumeLimit: number; consentRecorded?: boolean }
  ) => Promise<void>;
  removeChild: (childId: string) => Promise<void>;

  inviteTherapist: (
    childId: string,
    therapistEmail: string
  ) => Promise<{ ok: true; invite: TherapistInviteRecord } | { ok: false; error: string }>;
  revokePendingInvite: (inviteId: string) => Promise<void>;
  acceptInvite: (inviteId: string) => Promise<boolean>;
  declineInvite: (inviteId: string) => Promise<void>;
  removeTherapist: (childId: string, therapistId: string) => Promise<void>;

  recordActivityForActiveChild: (payload: RecordActivityPayload) => Promise<boolean>;
  removeChildActivity: (childId: string, activityId: string) => Promise<void>;

  addTherapistNote: (childId: string, content: string) => Promise<TherapistPrivateNote | null>;
  removeTherapistNote: (childId: string, noteId: string) => Promise<void>;

  clearAuthError: () => void;
}

const AdultAuthContext = createContext<AdultAuthContextValue | null>(null);

export function AdultAuthProvider({ children }: { children: ReactNode }) {
  // Token lives strictly in React memory — never in localStorage or sessionStorage!
  const [sessionToken, setSessionToken] = useState<string | null>(null);
  const [user, setUser] = useState<AdultUserProfile | null>(null);
  const [authReady, setAuthReady] = useState<boolean>(false);
  const [authBusy, setAuthBusy] = useState<boolean>(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [storageMode, setStorageMode] = useState<'mongodb' | 'prototype-memory'>('prototype-memory');
  const [demoEnabled, setDemoEnabled] = useState<boolean>(true);
  const [kidsSpaceLocked, setKidsSpaceLocked] = useState<boolean>(false);

  const [childrenList, setChildrenList] = useState<ChildProfile[]>([]);
  const [childrenLoading, setChildrenLoading] = useState<boolean>(false);
  const [activeChildId, setActiveChildId] = useState<string | null>(null);

  const [childActivities, setChildActivities] = useState<ChildEpisodeRecord[]>([]);
  const [activitiesLoading, setActivitiesLoading] = useState<boolean>(false);

  const [pendingInvites, setPendingInvites] = useState<TherapistInviteRecord[]>([]);
  const [childOutgoingInvites, setChildOutgoingInvites] = useState<TherapistInviteRecord[]>([]);

  const [therapistNotes, setTherapistNotes] = useState<TherapistPrivateNote[]>([]);
  const [notesLoading, setNotesLoading] = useState<boolean>(false);

  // Inactivity auto-logout state (Step 8)
  const lastActivityRef = useRef<number>(Date.now());
  const [inactivityWarningSeconds, setInactivityWarningSeconds] = useState<number | null>(null);

  // Check server health & restore Firebase Google Auth session (if already signed in) on mount
  useEffect(() => {
    let cancelled = false;
    void fetchServerHealth()
      .then((info) => {
        if (cancelled) return;
        setStorageMode(info.storage);
        setDemoEnabled(info.demoEnabled);
        setAuthReady(true);
      })
      .catch(() => {
        if (cancelled) return;
        setAuthReady(true);
      });

    const unsubscribe = subscribeFirebaseAuth((fbUser) => {
      if (!fbUser || cancelled) return;
      void fbUser
        .getIdToken()
        .then(async (idToken) => {
          const me = await fetchCurrentAdultApi(idToken);
          if (cancelled) return;
          setSessionToken((prev) => prev ?? idToken);
          setUser((prev) => prev ?? me.user);
        })
        .catch(() => {});
    });

    return () => {
      cancelled = true;
      unsubscribe();
    };
  }, []);

  const clearSessionState = useCallback((reason?: string) => {
    setSessionToken(null);
    setUser(null);
    setChildrenList([]);
    setActiveChildId(null);
    setChildActivities([]);
    setPendingInvites([]);
    setChildOutgoingInvites([]);
    setTherapistNotes([]);
    setKidsSpaceLocked(false);
    setInactivityWarningSeconds(null);
    setAuthError(reason ?? null);
  }, []);

  const signOut = useCallback(
    async (reason?: string) => {
      setAuthBusy(true);
      try {
        await signOutAdult().catch(() => {});
      } finally {
        clearSessionState(reason);
        setAuthBusy(false);
      }
    },
    [clearSessionState]
  );

  // Step 8: Auto-logout adult accounts after inactivity (paused while Kids Space is active)
  const staySignedIn = useCallback(() => {
    lastActivityRef.current = Date.now();
    setInactivityWarningSeconds(null);
  }, []);

  useEffect(() => {
    if (!user || kidsSpaceLocked) {
      setInactivityWarningSeconds(null);
      return;
    }

    lastActivityRef.current = Date.now();
    const markActivity = () => {
      lastActivityRef.current = Date.now();
      setInactivityWarningSeconds(null);
    };

    window.addEventListener('pointerdown', markActivity, { passive: true });
    window.addEventListener('keydown', markActivity, { passive: true });

    const interval = window.setInterval(() => {
      const elapsed = Date.now() - lastActivityRef.current;
      const remaining = ADULT_ACCESS_LIMITS.inactivityTimeoutMs - elapsed;
      if (remaining <= 0) {
        void signOut('Signed out automatically after 15 minutes of inactivity for safety.');
      } else if (remaining <= ADULT_ACCESS_LIMITS.inactivityWarningMs) {
        setInactivityWarningSeconds(Math.ceil(remaining / 1000));
      } else {
        setInactivityWarningSeconds(null);
      }
    }, 1000);

    return () => {
      window.removeEventListener('pointerdown', markActivity);
      window.removeEventListener('keydown', markActivity);
      window.clearInterval(interval);
    };
  }, [user, kidsSpaceLocked, signOut]);

  // Load authorized children & pending invites whenever adult signs in
  const refreshChildrenAndInvites = useCallback(
    async (token: string, currentUser: AdultUserProfile) => {
      setChildrenLoading(true);
      try {
        const [kids, invites] = await Promise.all([
          fetchChildrenApi(token),
          currentUser.role === 'therapist'
            ? fetchPendingTherapistInvitesApi(token)
            : Promise.resolve([]),
        ]);
        setChildrenList(kids);
        setPendingInvites(invites);
        setActiveChildId((prev) => {
          if (prev && kids.some((c) => c.childId === prev)) return prev;
          return kids[0]?.childId ?? null;
        });
      } catch (err) {
        setAuthError(err instanceof Error ? err.message : 'Could not load your children.');
      } finally {
        setChildrenLoading(false);
      }
    },
    []
  );

  useEffect(() => {
    if (!sessionToken || !user) {
      setChildrenList([]);
      setPendingInvites([]);
      setActiveChildId(null);
      return;
    }
    void refreshChildrenAndInvites(sessionToken, user);
  }, [sessionToken, user, refreshChildrenAndInvites]);

  const activeChild = useMemo(
    () => childrenList.find((c) => c.childId === activeChildId) ?? null,
    [childrenList, activeChildId]
  );

  const activeChildRole: ChildViewerRole = useMemo(() => {
    if (!user || !activeChild) return 'none';
    return resolveViewerRoleForChild({ id: user.id }, activeChild);
  }, [user, activeChild]);

  // Load scoped episodes, parent outgoing invites, and therapist-only private notes for activeChild
  const verifiedChildId = activeChild?.childId ?? null;
  const userRole = user?.role ?? null;

  useEffect(() => {
    if (!sessionToken || !user || !verifiedChildId) {
      setChildActivities([]);
      setChildOutgoingInvites([]);
      setTherapistNotes([]);
      setActivitiesLoading(false);
      setNotesLoading(false);
      return;
    }

    let cancelled = false;
    setActivitiesLoading(true);
    setNotesLoading(userRole === 'therapist');

    const loadAll = async () => {
      try {
        const episodes = await fetchChildEpisodesApi(sessionToken, verifiedChildId);
        if (!cancelled) setChildActivities(episodes);
      } catch (err) {
        if (!cancelled) {
          setAuthError(err instanceof Error ? err.message : 'Could not load child episodes.');
        }
      } finally {
        if (!cancelled) setActivitiesLoading(false);
      }

      if (activeChildRole === 'parent') {
        try {
          const outgoing = await fetchChildInvitesApi(sessionToken, verifiedChildId);
          if (!cancelled) setChildOutgoingInvites(outgoing);
        } catch {
          if (!cancelled) setChildOutgoingInvites([]);
        }
        if (!cancelled) {
          setTherapistNotes([]);
          setNotesLoading(false);
        }
      } else if (activeChildRole === 'therapist' && userRole === 'therapist') {
        if (!cancelled) setChildOutgoingInvites([]);
        try {
          const notes = await fetchTherapistPrivateNotesApi(sessionToken, verifiedChildId);
          if (!cancelled) setTherapistNotes(notes);
        } catch {
          if (!cancelled) setTherapistNotes([]);
        } finally {
          if (!cancelled) setNotesLoading(false);
        }
      } else {
        if (!cancelled) {
          setChildOutgoingInvites([]);
          setTherapistNotes([]);
          setNotesLoading(false);
        }
      }
    };

    void loadAll();
    return () => {
      cancelled = true;
    };
  }, [sessionToken, user, verifiedChildId, activeChildRole, userRole]);

  // Auth actions
  const signUpWithEmail = useCallback(
    async (params: {
      email: string;
      password: string;
      role: AdultRole;
      displayName?: string;
    }): Promise<boolean> => {
      setAuthBusy(true);
      setAuthError(null);
      try {
        const res = await signupAdultApi(params);
        setSessionToken(res.token);
        setUser(res.user);
        lastActivityRef.current = Date.now();
        return true;
      } catch (err) {
        setAuthError(err instanceof Error ? err.message : 'Could not create account.');
        return false;
      } finally {
        setAuthBusy(false);
      }
    },
    []
  );

  const signInWithEmail = useCallback(
    async (params: { email: string; password: string }): Promise<boolean> => {
      setAuthBusy(true);
      setAuthError(null);
      try {
        const res = await loginAdultApi(params);
        setSessionToken(res.token);
        setUser(res.user);
        lastActivityRef.current = Date.now();
        return true;
      } catch (err) {
        setAuthError(err instanceof Error ? err.message : 'Incorrect email or password.');
        return false;
      } finally {
        setAuthBusy(false);
      }
    },
    []
  );

  const signInDemo = useCallback(async (role: AdultRole): Promise<boolean> => {
    setAuthBusy(true);
    setAuthError(null);
    try {
      const res = await loginDemoAdultApi(role);
      setSessionToken(res.token);
      setUser(res.user);
      lastActivityRef.current = Date.now();
      return true;
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Demo login is unavailable.');
      return false;
    } finally {
      setAuthBusy(false);
    }
  }, []);

  const signInWithGoogle = useCallback(async (preferredRole: AdultRole): Promise<boolean> => {
    setAuthBusy(true);
    setAuthError(null);
    try {
      const fbUser = await signInWithGooglePopup();
      const idToken = await fbUser.getIdToken();
      const displayName = fbUser.displayName || fbUser.email?.split('@')[0] || 'Caregiver';
      const synced = await syncGoogleAdultRoleApi(idToken, preferredRole, displayName);
      setSessionToken(idToken);
      setUser(synced.user);
      lastActivityRef.current = Date.now();
      return true;
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Google sign-in failed.';
      if (!msg.includes('popup-closed-by-user')) {
        setAuthError(msg);
      }
      return false;
    } finally {
      setAuthBusy(false);
    }
  }, []);

  const requestPasswordReset = useCallback(async (email: string) => {
    try {
      const res = await requestPasswordResetApi(email);
      return {
        ok: true as const,
        message: res.message,
        prototypeResetCode: res.prototypeResetCode,
      };
    } catch (err) {
      return {
        ok: false as const,
        error: err instanceof Error ? err.message : 'Could not request password reset.',
      };
    }
  }, []);

  const confirmPasswordReset = useCallback(
    async (params: { email: string; code: string; newPassword: string }) => {
      try {
        const res = await resetPasswordApi(params);
        return { ok: true as const, message: res.message };
      } catch (err) {
        return {
          ok: false as const,
          error: err instanceof Error ? err.message : 'Could not reset password.',
        };
      }
    },
    []
  );

  const selectChild = useCallback((childId: string | null) => {
    setActiveChildId(childId);
  }, []);

  const addChildWithConsent = useCallback(
    async (params: {
      nickname: string;
      avatar: ChildAvatarId;
      avatarFeeling: FeelingId;
      consentAgreed: boolean;
    }) => {
      if (!sessionToken) throw new Error('Please log in first.');
      const created = await createChildWithConsentApi(sessionToken, params);
      setChildrenList((prev) => [created, ...prev]);
      setActiveChildId(created.childId);
      return created;
    },
    [sessionToken]
  );

  const updateChildSettings = useCallback(
    async (
      childId: string,
      settings: { allowFrontCamera: boolean; volumeLimit: number; consentRecorded?: boolean }
    ) => {
      if (!sessionToken) return;
      const updated = await updateChildSettingsApi(sessionToken, childId, settings);
      setChildrenList((prev) => prev.map((c) => (c.childId === childId ? updated : c)));
    },
    [sessionToken]
  );

  const removeChild = useCallback(
    async (childId: string) => {
      if (!sessionToken) return;
      await deleteChildApi(sessionToken, childId);
      setChildrenList((prev) => {
        const remaining = prev.filter((c) => c.childId !== childId);
        if (activeChildId === childId) {
          setActiveChildId(remaining[0]?.childId ?? null);
        }
        return remaining;
      });
    },
    [sessionToken, activeChildId]
  );

  const inviteTherapist = useCallback(
    async (childId: string, therapistEmail: string) => {
      if (!sessionToken) return { ok: false as const, error: 'Please log in first.' };
      try {
        const invite = await inviteTherapistApi(sessionToken, childId, therapistEmail);
        setChildOutgoingInvites((prev) => [invite, ...prev]);
        return { ok: true as const, invite };
      } catch (err) {
        return {
          ok: false as const,
          error: err instanceof Error ? err.message : 'Could not send invitation.',
        };
      }
    },
    [sessionToken]
  );

  const revokePendingInvite = useCallback(
    async (inviteId: string) => {
      if (!sessionToken) return;
      await revokeInviteApi(sessionToken, inviteId);
      setChildOutgoingInvites((prev) => prev.filter((inv) => inv.inviteId !== inviteId));
    },
    [sessionToken]
  );

  const acceptInvite = useCallback(
    async (inviteId: string): Promise<boolean> => {
      if (!sessionToken || !user) return false;
      const res = await acceptTherapistInviteApi(sessionToken, inviteId);
      setPendingInvites((prev) => prev.filter((inv) => inv.inviteId !== inviteId));
      if (res.child) {
        setChildrenList((prev) => {
          const exists = prev.some((c) => c.childId === res.child!.childId);
          return exists
            ? prev.map((c) => (c.childId === res.child!.childId ? res.child! : c))
            : [res.child!, ...prev];
        });
        setActiveChildId(res.child.childId);
      } else {
        await refreshChildrenAndInvites(sessionToken, user);
      }
      return true;
    },
    [sessionToken, user, refreshChildrenAndInvites]
  );

  const declineInvite = useCallback(
    async (inviteId: string) => {
      if (!sessionToken) return;
      await declineTherapistInviteApi(sessionToken, inviteId);
      setPendingInvites((prev) => prev.filter((inv) => inv.inviteId !== inviteId));
    },
    [sessionToken]
  );

  const removeTherapist = useCallback(
    async (childId: string, therapistId: string) => {
      if (!sessionToken) return;
      const updated = await removeTherapistApi(sessionToken, childId, therapistId);
      setChildrenList((prev) => prev.map((c) => (c.childId === childId ? updated : c)));
    },
    [sessionToken]
  );

  const recordActivityForActiveChild = useCallback(
    async (payload: RecordActivityPayload): Promise<boolean> => {
      if (!sessionToken || !user || !activeChild) return false;
      if (activeChildRole === 'parent' && payload.activityType === 'session') return false;
      if (activeChildRole === 'none') return false;

      const created = await createChildEpisodeApi(sessionToken, activeChild.childId, payload);
      setChildActivities((prev) => [created, ...prev]);
      return true;
    },
    [sessionToken, user, activeChild, activeChildRole]
  );

  const removeChildActivity = useCallback(
    async (childId: string, activityId: string) => {
      if (!sessionToken) return;
      await deleteChildEpisodeApi(sessionToken, childId, activityId);
      setChildActivities((prev) => prev.filter((a) => a.activityId !== activityId));
    },
    [sessionToken]
  );

  const addTherapistNote = useCallback(
    async (childId: string, content: string): Promise<TherapistPrivateNote | null> => {
      if (!sessionToken) return null;
      const created = await createTherapistPrivateNoteApi(sessionToken, childId, content);
      setTherapistNotes((prev) => [created, ...prev]);
      return created;
    },
    [sessionToken]
  );

  const removeTherapistNote = useCallback(
    async (childId: string, noteId: string) => {
      if (!sessionToken) return;
      await deleteTherapistPrivateNoteApi(sessionToken, childId, noteId);
      setTherapistNotes((prev) => prev.filter((n) => n.noteId !== noteId));
    },
    [sessionToken]
  );

  const clearAuthError = useCallback(() => setAuthError(null), []);

  const value: AdultAuthContextValue = {
    sessionToken,
    user,
    authReady,
    authBusy,
    authError,
    storageMode,
    demoEnabled,
    inactivityWarningSeconds,
    kidsSpaceLocked,
    childrenList,
    childrenLoading,
    activeChildId,
    activeChild,
    activeChildRole,
    childActivities,
    activitiesLoading,
    pendingInvites,
    childOutgoingInvites,
    therapistNotes,
    notesLoading,
    signUpWithEmail,
    signInWithEmail,
    signInDemo,
    signInWithGoogle,
    requestPasswordReset,
    confirmPasswordReset,
    signOut,
    staySignedIn,
    selectChild,
    setKidsSpaceLocked,
    addChildWithConsent,
    updateChildSettings,
    removeChild,
    inviteTherapist,
    revokePendingInvite,
    acceptInvite,
    declineInvite,
    removeTherapist,
    recordActivityForActiveChild,
    removeChildActivity,
    addTherapistNote,
    removeTherapistNote,
    clearAuthError,
  };

  return <AdultAuthContext.Provider value={value}>{children}</AdultAuthContext.Provider>;
}

export function useAdultAuth(): AdultAuthContextValue {
  const ctx = useContext(AdultAuthContext);
  if (!ctx) {
    throw new Error('useAdultAuth must be used inside AdultAuthProvider');
  }
  return ctx;
}
