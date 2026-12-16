import type { FeelingId, LearningStatus, SessionPhase } from '../types/studio';
import type {
  AdultRole,
  AdultUserProfile,
  ChildActivityType,
  ChildAvatarId,
  ChildEpisodeRecord,
  ChildProfile,
  TherapistInviteRecord,
  TherapistPrivateNote,
} from './adultAccessTypes';

export class AdultApiError extends Error {
  status: number;
  code?: string;

  constructor(message: string, status: number, code?: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

async function apiFetch<T>(
  path: string,
  options: {
    method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
    token?: string | null;
    body?: unknown;
  } = {}
): Promise<T> {
  const headers: Record<string, string> = {
    'X-Requested-With': 'FeelingsStudio',
  };
  if (options.token) {
    headers.Authorization = `Bearer ${options.token}`;
  }
  if (options.body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }

  const res = await fetch(path, {
    method: options.method ?? 'GET',
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });

  const data = (await res.json().catch(() => ({}))) as { error?: string; code?: string };
  if (!res.ok) {
    throw new AdultApiError(data.error || 'Request failed.', res.status, data.code);
  }
  return data as T;
}

export async function fetchServerHealth(): Promise<{
  storage: 'mongodb' | 'prototype-memory';
  demoEnabled: boolean;
}> {
  return apiFetch('/api/health');
}

export async function signupAdultApi(params: {
  email: string;
  password: string;
  role: AdultRole;
  displayName?: string;
}): Promise<{ user: AdultUserProfile; token: string; storageMode: string }> {
  return apiFetch('/api/auth/signup', { method: 'POST', body: params });
}

export async function loginAdultApi(params: {
  email: string;
  password: string;
}): Promise<{ user: AdultUserProfile; token: string; storageMode: string }> {
  return apiFetch('/api/auth/login', { method: 'POST', body: params });
}

export async function loginDemoAdultApi(
  role: AdultRole
): Promise<{ user: AdultUserProfile; token: string; storageMode: string }> {
  return apiFetch('/api/auth/demo-session', { method: 'POST', body: { role } });
}

export async function requestPasswordResetApi(email: string): Promise<{
  ok: boolean;
  message: string;
  prototypeResetCode?: string;
}> {
  return apiFetch('/api/auth/forgot-password', { method: 'POST', body: { email } });
}

export async function resetPasswordApi(params: {
  email: string;
  code: string;
  newPassword: string;
}): Promise<{ ok: boolean; message: string }> {
  return apiFetch('/api/auth/reset-password', { method: 'POST', body: params });
}

export async function fetchCurrentAdultApi(
  token: string
): Promise<{ user: AdultUserProfile; storageMode: string }> {
  return apiFetch('/api/auth/me', { token });
}

export async function syncGoogleAdultRoleApi(
  token: string,
  role: AdultRole,
  displayName: string
): Promise<{ user: AdultUserProfile }> {
  return apiFetch('/api/users/me', {
    method: 'PUT',
    token,
    body: { role, displayName },
  });
}

export async function fetchChildrenApi(token: string): Promise<ChildProfile[]> {
  const res = await apiFetch<{ children: ChildProfile[] }>('/api/children', { token });
  return res.children ?? [];
}

export async function createChildWithConsentApi(
  token: string,
  params: {
    nickname: string;
    avatar: ChildAvatarId;
    avatarFeeling: FeelingId;
    consentAgreed: boolean;
  }
): Promise<ChildProfile> {
  const res = await apiFetch<{ child: ChildProfile }>('/api/children', {
    method: 'POST',
    token,
    body: params,
  });
  return res.child;
}

export async function updateChildSettingsApi(
  token: string,
  childId: string,
  settings: { allowFrontCamera: boolean; volumeLimit: number; consentRecorded?: boolean }
): Promise<ChildProfile> {
  const res = await apiFetch<{ child: ChildProfile }>(
    `/api/children/${encodeURIComponent(childId)}/settings`,
    { method: 'PATCH', token, body: settings }
  );
  return res.child;
}

export async function deleteChildApi(token: string, childId: string): Promise<void> {
  await apiFetch(`/api/children/${encodeURIComponent(childId)}`, {
    method: 'DELETE',
    token,
  });
}

export async function inviteTherapistApi(
  token: string,
  childId: string,
  therapistEmail: string
): Promise<TherapistInviteRecord> {
  const res = await apiFetch<{ invite: TherapistInviteRecord }>(
    `/api/children/${encodeURIComponent(childId)}/invites`,
    { method: 'POST', token, body: { therapistEmail } }
  );
  return res.invite;
}

export async function fetchChildInvitesApi(
  token: string,
  childId: string
): Promise<TherapistInviteRecord[]> {
  const res = await apiFetch<{ invites: TherapistInviteRecord[] }>(
    `/api/children/${encodeURIComponent(childId)}/invites`,
    { token }
  );
  return res.invites ?? [];
}

export async function fetchPendingTherapistInvitesApi(
  token: string
): Promise<TherapistInviteRecord[]> {
  const res = await apiFetch<{ invites: TherapistInviteRecord[] }>('/api/invites/pending', {
    token,
  });
  return res.invites ?? [];
}

export async function acceptTherapistInviteApi(
  token: string,
  inviteId: string
): Promise<{ accepted: boolean; child?: ChildProfile }> {
  return apiFetch(`/api/invites/${encodeURIComponent(inviteId)}/accept`, {
    method: 'POST',
    token,
  });
}

export async function declineTherapistInviteApi(
  token: string,
  inviteId: string
): Promise<void> {
  await apiFetch(`/api/invites/${encodeURIComponent(inviteId)}/decline`, {
    method: 'POST',
    token,
  });
}

export async function revokeInviteApi(token: string, inviteId: string): Promise<void> {
  await apiFetch(`/api/invites/${encodeURIComponent(inviteId)}`, {
    method: 'DELETE',
    token,
  });
}

export async function removeTherapistApi(
  token: string,
  childId: string,
  therapistId: string
): Promise<ChildProfile> {
  const res = await apiFetch<{ child: ChildProfile }>(
    `/api/children/${encodeURIComponent(childId)}/therapists/${encodeURIComponent(therapistId)}`,
    { method: 'DELETE', token }
  );
  return res.child;
}

export async function fetchChildEpisodesApi(
  token: string,
  childId: string
): Promise<ChildEpisodeRecord[]> {
  const res = await apiFetch<{ activities: ChildEpisodeRecord[] }>(
    `/api/children/${encodeURIComponent(childId)}/activities`,
    { token }
  );
  return res.activities ?? [];
}

export async function createChildEpisodeApi(
  token: string,
  childId: string,
  payload: {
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
): Promise<ChildEpisodeRecord> {
  const res = await apiFetch<{ activity: ChildEpisodeRecord }>(
    `/api/children/${encodeURIComponent(childId)}/activities`,
    { method: 'POST', token, body: payload }
  );
  return res.activity;
}

export async function deleteChildEpisodeApi(
  token: string,
  childId: string,
  activityId: string
): Promise<void> {
  await apiFetch(
    `/api/children/${encodeURIComponent(childId)}/activities/${encodeURIComponent(activityId)}`,
    { method: 'DELETE', token }
  );
}

export async function fetchTherapistPrivateNotesApi(
  token: string,
  childId: string
): Promise<TherapistPrivateNote[]> {
  const res = await apiFetch<{ notes: TherapistPrivateNote[] }>(
    `/api/children/${encodeURIComponent(childId)}/notes`,
    { token }
  );
  return res.notes ?? [];
}

export async function createTherapistPrivateNoteApi(
  token: string,
  childId: string,
  content: string
): Promise<TherapistPrivateNote> {
  const res = await apiFetch<{ note: TherapistPrivateNote }>(
    `/api/children/${encodeURIComponent(childId)}/notes`,
    { method: 'POST', token, body: { content } }
  );
  return res.note;
}

export async function deleteTherapistPrivateNoteApi(
  token: string,
  childId: string,
  noteId: string
): Promise<void> {
  await apiFetch(
    `/api/children/${encodeURIComponent(childId)}/notes/${encodeURIComponent(noteId)}`,
    { method: 'DELETE', token }
  );
}

// ============================================================================
// Editable SVG Layers, Animate Video & 2D Game Scores APIs (PostgreSQL + Gemini)
// ============================================================================

export interface SavedLayeredDesign {
  id: number;
  title: string;
  prompt: string;
  svgXml: string;
  modelUsed: string;
  createdAt: string;
  updatedAt: string;
}

export interface SavedVideoAnimation {
  id: number;
  title: string;
  prompt: string;
  aspectRatio: '16:9' | '9:16';
  motionPreset: string;
  status: string;
  videoUrl: string;
  posterDataUrl: string;
  createdAt: string;
}

export interface SavedGameScore {
  id: number;
  playerName: string;
  score: number;
  starsCollected: number;
  waveReached: number;
  durationSeconds: number;
  outcome: string;
  createdAt: string;
}

export async function generateSvgLayersAiApi(
  token: string,
  params: { prompt: string; mode?: 'standard' | 'nano-banana-3' }
): Promise<{
  svgXml: string;
  previewDataUrl?: string;
  modelUsed: string;
  layerCount: number;
}> {
  return apiFetch('/api/ai/svg-layers', {
    method: 'POST',
    token,
    body: params,
  });
}

export async function listSavedLayersApi(token: string): Promise<SavedLayeredDesign[]> {
  const res = await apiFetch<{ designs: SavedLayeredDesign[] }>('/api/layers', { token });
  return res.designs ?? [];
}

export async function saveLayeredDesignApi(
  token: string,
  params: { title: string; prompt: string; svgXml: string; modelUsed: string }
): Promise<SavedLayeredDesign> {
  const res = await apiFetch<{ design: SavedLayeredDesign }>('/api/layers', {
    method: 'POST',
    token,
    body: params,
  });
  return res.design;
}

export async function updateLayeredDesignApi(
  token: string,
  id: number,
  params: { title: string; svgXml: string }
): Promise<SavedLayeredDesign> {
  const res = await apiFetch<{ design: SavedLayeredDesign }>(`/api/layers/${id}`, {
    method: 'PUT',
    token,
    body: params,
  });
  return res.design;
}

export async function deleteLayeredDesignApi(token: string, id: number): Promise<void> {
  await apiFetch(`/api/layers/${id}`, { method: 'DELETE', token });
}

export async function animateImageAiApi(
  token: string,
  params: {
    imageBase64: string;
    mimeType: 'image/png' | 'image/jpeg' | 'image/webp';
    prompt: string;
    aspectRatio: '16:9' | '9:16';
  }
): Promise<{ videoDataUrl: string; mimeType: string }> {
  return apiFetch('/api/ai/animate-video', {
    method: 'POST',
    token,
    body: params,
  });
}

export async function listSavedVideosApi(token: string): Promise<SavedVideoAnimation[]> {
  const res = await apiFetch<{ videos: SavedVideoAnimation[] }>('/api/videos', { token });
  return res.videos ?? [];
}

export async function saveVideoAnimationApi(
  token: string,
  params: {
    title: string;
    prompt: string;
    aspectRatio: '16:9' | '9:16';
    motionPreset: string;
    videoUrl: string;
    posterDataUrl?: string;
  }
): Promise<SavedVideoAnimation> {
  const res = await apiFetch<{ video: SavedVideoAnimation }>('/api/videos', {
    method: 'POST',
    token,
    body: params,
  });
  return res.video;
}

export async function deleteVideoAnimationApi(token: string, id: number): Promise<void> {
  await apiFetch(`/api/videos/${id}`, { method: 'DELETE', token });
}

export async function listGameScoresApi(token: string): Promise<SavedGameScore[]> {
  const res = await apiFetch<{ scores: SavedGameScore[] }>('/api/game/scores', { token });
  return res.scores ?? [];
}

export async function recordGameScoreApi(
  token: string,
  params: {
    playerName: string;
    score: number;
    starsCollected: number;
    waveReached: number;
    durationSeconds: number;
    outcome: 'victory' | 'gameover';
  }
): Promise<SavedGameScore> {
  const res = await apiFetch<{ score: SavedGameScore }>('/api/game/scores', {
    method: 'POST',
    token,
    body: params,
  });
  return res.score;
}
