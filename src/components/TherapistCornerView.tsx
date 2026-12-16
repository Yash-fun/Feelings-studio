import { useEffect, useMemo, useRef, useState } from 'react';
import Chart from 'chart.js/auto';
import {
  ArrowLeft,
  Camera,
  Download,
  Mic,
  Plus,
  ShieldCheck,
  Trash2,
  Undo2,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type { KidEpisode, TherapistTrackerState } from '../types/pictureStudio';
import type { KidSongRecord, MusicEngagementStats } from '../types/musicRoom';
import type { FilmEngagementStats, KidFilmRecord } from '../types/filmRoom';
import {
  KID_FEELINGS,
  countFeelingsAcrossEpisodes,
  getKidFeelingSpec,
} from '../lib/pictureStudioLogic';
import {
  MAX_VOLUME_LIMIT,
  MIN_VOLUME_LIMIT,
  formatSingingMinutes,
  getFavouriteLabelSpec,
} from '../lib/musicLogic';
import { getFilmModeSpec, getMostChosenFilmMode } from '../lib/filmLogic';
import { sanitizeCsvCell } from '../lib/studioLogic';
import { summarizeChildActivityStats } from '../lib/privacyAccessLogic';
import { useAdultAuth } from './AdultAuthContext';
import { AdultPrivacyGate } from './AdultPrivacyGate';
import { ChildRosterPanel } from './ChildRosterPanel';
import { TherapistPrivateNotesBox } from './TherapistPrivateNotesBox';

interface TherapistCornerViewProps {
  episodes: KidEpisode[];
  songs: KidSongRecord[];
  films: KidFilmRecord[];
  tracker: TherapistTrackerState;
  musicStats: MusicEngagementStats;
  filmStats: FilmEngagementStats;
  onToggleSound: () => void;
  onChangeVolumeLimit: (limit: number) => void;
  onTestMicPermission: () => Promise<void>;
  onDeleteSong: (id: string) => Promise<void>;
  onDeleteAllSongs: () => Promise<void>;
  onToggleAllowFrontCamera: () => void;
  onDeleteFilm: (id: string) => Promise<void>;
  onDeleteAllFilms: () => Promise<void>;
  onIncrementPrompt: () => void;
  onUndoPrompt: () => void;
  onToggleParentConsent: () => void;
  onOpenCameraStudio: () => void;
  onReturnToFrontPage?: () => void;
  onClose: () => void;
}

export function TherapistCornerView({
  episodes,
  songs,
  films,
  tracker,
  musicStats,
  filmStats,
  onToggleSound,
  onChangeVolumeLimit,
  onTestMicPermission,
  onDeleteSong,
  onDeleteAllSongs,
  onToggleAllowFrontCamera,
  onDeleteFilm,
  onDeleteAllFilms,
  onIncrementPrompt,
  onUndoPrompt,
  onToggleParentConsent,
  onOpenCameraStudio,
  onReturnToFrontPage,
  onClose,
}: TherapistCornerViewProps) {
  const { user, activeChild, activeChildRole, childActivities, updateChildSettings } =
    useAdultAuth();
  const feelingsCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const trendCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const feelingsChartRef = useRef<Chart | null>(null);
  const trendChartRef = useRef<Chart | null>(null);
  const [csvNotice, setCsvNotice] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null
  );

  const scopedStats = useMemo(
    () => summarizeChildActivityStats(childActivities),
    [childActivities]
  );

  const feelingCounts = useMemo(
    () => (activeChild ? scopedStats.feelingCounts : countFeelingsAcrossEpisodes(episodes)),
    [activeChild, scopedStats.feelingCounts, episodes]
  );

  const activeMinutesTotal = activeChild
    ? scopedStats.totalActiveMinutes
    : Math.max(1, Math.round(tracker.activeSeconds / 60));

  const topFeeling = useMemo(() => {
    let best = KID_FEELINGS[0];
    let max = -1;
    for (const f of KID_FEELINGS) {
      if (feelingCounts[f.id] > max) {
        max = feelingCounts[f.id];
        best = f;
      }
    }
    return best;
  }, [feelingCounts]);

  const topFilmMode = useMemo(() => getMostChosenFilmMode(films), [films]);
  const isOwningParent = activeChildRole === 'parent';

  // Chart 1: Feelings Chosen (only renders when signed in and a child is selected)
  useEffect(() => {
    if (!user || !activeChild) return;
    const canvas = feelingsCanvasRef.current;
    if (!canvas) return;
    feelingsChartRef.current?.destroy();

    feelingsChartRef.current = new Chart(canvas, {
      type: 'bar',
      data: {
        labels: KID_FEELINGS.map((f) => f.therapistLabel),
        datasets: [
          {
            label: 'Activities',
            data: KID_FEELINGS.map((f) => feelingCounts[f.id]),
            backgroundColor: KID_FEELINGS.map((f) => f.borderHex),
            borderRadius: 8,
            barThickness: 32,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        animation: false,
        plugins: { legend: { display: false } },
        scales: {
          x: { grid: { display: false }, ticks: { color: '#111318', font: { weight: 600 } } },
          y: {
            beginAtZero: true,
            ticks: { stepSize: 1, color: '#525866' },
            grid: { color: '#F1F3F5' },
          },
        },
      },
    });

    return () => {
      feelingsChartRef.current?.destroy();
      feelingsChartRef.current = null;
    };
  }, [user, activeChild, feelingCounts]);

  // Chart 2: Minutes Active vs Prompts per Activity (scoped to activeChild)
  useEffect(() => {
    if (!user || !activeChild) return;
    const canvas = trendCanvasRef.current;
    if (!canvas) return;
    trendChartRef.current?.destroy();

    const rows = [...childActivities].reverse().slice(-8);

    trendChartRef.current = new Chart(canvas, {
      type: 'bar',
      data: {
        labels: rows.map((r, idx) => `#${idx + 1} (${r.date.slice(5)})`),
        datasets: [
          {
            type: 'bar',
            label: 'Minutes Active',
            data: rows.map((r) => r.activeMinutes),
            backgroundColor: 'rgba(29, 78, 216, 0.82)',
            borderRadius: 6,
            yAxisID: 'y',
          },
          {
            type: 'line',
            label: 'Therapist Prompts',
            data: rows.map((r) => r.therapistPrompts),
            borderColor: '#E11D48',
            backgroundColor: '#E11D48',
            borderWidth: 2.5,
            tension: 0.25,
            pointRadius: 4,
            yAxisID: 'y1',
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        animation: false,
        plugins: {
          legend: { position: 'bottom' },
        },
        scales: {
          x: { grid: { display: false } },
          y: {
            beginAtZero: true,
            title: { display: true, text: 'Minutes' },
            grid: { color: '#F1F3F5' },
          },
          y1: {
            beginAtZero: true,
            position: 'right',
            title: { display: true, text: 'Prompts' },
            grid: { drawOnChartArea: false },
            ticks: { stepSize: 1 },
          },
        },
      },
    });

    return () => {
      trendChartRef.current?.destroy();
      trendChartRef.current = null;
    };
  }, [user, activeChild, childActivities]);

  const handleExportCsv = () => {
    if (!activeChild || childActivities.length === 0) {
      setCsvNotice({
        type: 'error',
        text: 'No private activities recorded for this child yet to export.',
      });
      return;
    }
    try {
      const header = [
        'Date',
        'Child',
        'Type',
        'Title',
        'Feeling',
        'Active Minutes',
        'Therapist Prompts',
        'Frames Captured',
        'Duration Seconds',
        'Notes',
      ];
      const lines = childActivities.map((row) =>
        [
          row.date,
          activeChild.nickname,
          row.activityType,
          row.title,
          getKidFeelingSpec(row.feeling).therapistLabel,
          row.activeMinutes,
          row.therapistPrompts,
          row.framesCaptured,
          row.durationSeconds,
          row.notes || row.detailLabel,
        ]
          .map(sanitizeCsvCell)
          .join(',')
      );
      const csv = [header.map(sanitizeCsvCell).join(','), ...lines].join('\n');
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      const safeSlug = activeChild.nickname.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'child';
      a.download = `feelings-studio-${safeSlug}-${new Date().toISOString().slice(0, 10)}.csv`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      setCsvNotice({
        type: 'success',
        text: `Downloaded ${childActivities.length} private activity rows for ${activeChild.nickname}.`,
      });
    } catch {
      setCsvNotice({
        type: 'error',
        text: 'Could not export the CSV file. Please try again.',
      });
    }
  };

  const handleVolumeChangeSynced = (nextVol: number) => {
    onChangeVolumeLimit(nextVol);
    if (activeChild && isOwningParent) {
      void updateChildSettings(activeChild.childId, {
        consentRecorded: activeChild.consentRecorded,
        allowFrontCamera: activeChild.allowFrontCamera,
        volumeLimit: nextVol,
      });
    }
  };

  const handleFrontCameraToggleSynced = () => {
    onToggleAllowFrontCamera();
    if (activeChild && isOwningParent) {
      void updateChildSettings(activeChild.childId, {
        consentRecorded: activeChild.consentRecorded,
        allowFrontCamera: !activeChild.allowFrontCamera,
        volumeLimit: activeChild.volumeLimit,
      });
    }
  };

  const handleConsentToggleSynced = () => {
    onToggleParentConsent();
    if (activeChild && isOwningParent) {
      void updateChildSettings(activeChild.childId, {
        consentRecorded: !activeChild.consentRecorded,
        allowFrontCamera: activeChild.allowFrontCamera,
        volumeLimit: activeChild.volumeLimit,
      });
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Therapist and Parent View"
      className="fixed inset-0 z-50 bg-[#111318]/55 backdrop-blur-xs overflow-y-auto p-4 sm:p-8"
    >
      <div className="max-w-5xl mx-auto bg-white rounded-3xl border border-[#E5E7EB] overflow-hidden">
        {/* Top Bar */}
        <div className="px-6 py-5 border-b border-[#E5E7EB] flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-xs font-semibold text-[#1D4ED8]">
              Therapist &amp; Parent Corner · Hidden from Child Navigation
            </p>
            <h2 className="font-display text-2xl font-bold text-[#111318]">
              {activeChild
                ? `${activeChild.nickname} · Private Controls & Activity`
                : 'Private Adult Sign-In & Child Controls'}
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {onReturnToFrontPage && (
              <button
                type="button"
                onClick={onReturnToFrontPage}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white border border-[#D1D5DB] text-[#111318] text-sm font-semibold hover:bg-[#F3F4F6] cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" aria-hidden="true" />
                Front Page
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Return to child studio"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#111318] text-white text-sm font-semibold hover:bg-[#272A34] cursor-pointer"
            >
              <X className="w-4 h-4" aria-hidden="true" />
              Back to Child View
            </button>
          </div>
        </div>

        <div className="p-6 sm:p-8 space-y-8">
          {!user ? (
            <AdultPrivacyGate compact onOpenKidsStudio={onClose} />
          ) : (
            <>
              <ChildRosterPanel compact />
            </>
          )}

          {user && activeChild && (
            <>
          {/* Quick Controls Row: Sound Toggle + One-Tap Prompt Counter + Optional Camera Mode */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {/* Sound Control */}
            <div className="p-5 rounded-2xl bg-[#FAFAFB] border border-[#E5E7EB] flex items-center justify-between gap-4">
              <div>
                <p className="text-sm font-bold text-[#111318]">App Sound & Voice</p>
                <p className="text-xs text-[#525866] mt-0.5">
                  {tracker.soundEnabled ? 'Tap pop & helper voice on' : 'Muted for quiet sessions'}
                </p>
              </div>
              <button
                type="button"
                onClick={onToggleSound}
                aria-pressed={tracker.soundEnabled}
                className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold cursor-pointer transition-colors ${
                  tracker.soundEnabled
                    ? 'bg-[#1D4ED8] text-white hover:bg-[#1E40AF]'
                    : 'bg-white border border-[#D1D5DB] text-[#374151] hover:bg-[#F3F4F6]'
                }`}
              >
                {tracker.soundEnabled ? (
                  <>
                    <Volume2 className="w-4 h-4" aria-hidden="true" />
                    Sound On
                  </>
                ) : (
                  <>
                    <VolumeX className="w-4 h-4" aria-hidden="true" />
                    Muted
                  </>
                )}
              </button>
            </div>

            {/* One-Tap Therapist Prompt Counter */}
            <div className="p-5 rounded-2xl bg-[#EFF6FF] border border-[#BFDBFE] flex items-center justify-between gap-3">
              <div>
                <p className="text-sm font-bold text-[#111318]">One-Tap Prompt Counter</p>
                <p className="text-xs text-[#4B5563] mt-0.5">
                  Logged redirects:{' '}
                  <strong
                    data-testid="therapist-prompt-total"
                    className="font-mono text-[#1D4ED8] tabular-nums"
                  >
                    {tracker.totalPrompts}
                  </strong>
                </p>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={onIncrementPrompt}
                  className="inline-flex items-center gap-1 px-4 py-2.5 rounded-xl bg-[#1D4ED8] text-white text-xs font-bold hover:bg-[#1E40AF] active:scale-95 cursor-pointer"
                >
                  <Plus className="w-4 h-4" aria-hidden="true" />
                  Prompt
                </button>
                {tracker.totalPrompts > 0 && (
                  <button
                    type="button"
                    onClick={onUndoPrompt}
                    aria-label="Undo one prompt"
                    className="p-2.5 rounded-xl bg-white border border-[#BFDBFE] text-[#374151] hover:bg-[#DBEAFE] cursor-pointer"
                  >
                    <Undo2 className="w-4 h-4" aria-hidden="true" />
                  </button>
                )}
              </div>
            </div>

            {/* Optional Lego/Clay Stop-Motion Camera Studio */}
            <div className="p-5 rounded-2xl bg-[#FAFAFB] border border-[#E5E7EB] flex items-center justify-between gap-3">
              <div>
                <p className="text-sm font-bold text-[#111318]">Lego & Clay Camera</p>
                <p className="text-xs text-[#525866] mt-0.5">
                  Optional stop-motion + onion skin
                </p>
              </div>
              <button
                type="button"
                onClick={onOpenCameraStudio}
                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-[#111318] text-white text-xs font-semibold hover:bg-[#272A34] whitespace-nowrap cursor-pointer"
              >
                <Camera className="w-4 h-4" aria-hidden="true" />
                Open Camera
              </button>
            </div>
          </div>

          {/* 4 KPI Summary Row */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="p-5 rounded-2xl border border-[#E5E7EB] bg-white">
              <p className="text-xs font-medium text-[#525866]">Episodes Made</p>
              <p
                data-testid="therapist-episode-count"
                className="mt-1.5 font-mono text-3xl font-bold text-[#111318] tabular-nums"
              >
                {scopedStats.episodesCount}
              </p>
            </div>
            <div className="p-5 rounded-2xl border border-[#E5E7EB] bg-white">
              <p className="text-xs font-medium text-[#525866]">Minutes Active</p>
              <p className="mt-1.5 font-mono text-3xl font-bold text-[#111318] tabular-nums">
                {activeMinutesTotal} min
              </p>
            </div>
            <div className="p-5 rounded-2xl border border-[#E5E7EB] bg-white">
              <p className="text-xs font-medium text-[#525866]">Therapist Prompts</p>
              <p className="mt-1.5 font-mono text-3xl font-bold text-[#111318] tabular-nums">
                {scopedStats.totalPrompts}
              </p>
            </div>
            <div className="p-5 rounded-2xl border border-[#E5E7EB] bg-white">
              <p className="text-xs font-medium text-[#525866]">Most Chosen Feeling</p>
              <p
                className="mt-1.5 font-display text-2xl font-bold"
                style={{ color: topFeeling.accentHex }}
              >
                {topFeeling.therapistLabel}
              </p>
            </div>
          </div>

          {/* Chart.js Row */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-5 p-5 rounded-2xl border border-[#E5E7EB] bg-white">
              <h3 className="font-display text-base font-bold text-[#111318]">Feelings Chosen</h3>
              <p className="text-xs text-[#525866] mt-0.5 mb-4">
                Count of saved episodes per feeling
              </p>
              <div className="h-[220px]">
                <canvas ref={feelingsCanvasRef} data-testid="therapist-feelings-chart" />
              </div>
            </div>

            <div className="lg:col-span-7 p-5 rounded-2xl border border-[#E5E7EB] bg-white">
              <h3 className="font-display text-base font-bold text-[#111318]">
                Active Time & Prompts by Episode
              </h3>
              <p className="text-xs text-[#525866] mt-0.5 mb-4">
                Tracked quietly without showing any timer or pressure to the child
              </p>
              <div className="h-[220px]">
                <canvas ref={trendCanvasRef} data-testid="therapist-trend-chart" />
              </div>
            </div>
          </div>

          {/* Music Room Pre-Session Mic Setup, Gentle Sound Cap & Engagement Counters */}
          <div className="p-5 sm:p-6 rounded-2xl bg-[#FFFBEB] border border-[#FDE68A] space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <p className="text-xs font-semibold text-[#B45309]">
                  Music Room · Pre-Session Audio Setup &amp; Engagement
                </p>
                <h3 className="font-display text-lg font-bold text-[#111318] mt-0.5">
                  Microphone permission, gentle volume cap, and music counters
                </h3>
              </div>

              <button
                type="button"
                data-testid="therapist-test-mic-button"
                onClick={() => void onTestMicPermission()}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#1D4ED8] text-white text-xs font-semibold hover:bg-[#1E40AF] cursor-pointer whitespace-nowrap"
              >
                <Mic className="w-4 h-4" aria-hidden="true" />
                {musicStats.micPermissionStatus === 'granted'
                  ? 'Microphone Ready'
                  : 'Test & Allow Microphone'}
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-center">
              {/* Gentle Volume Limit Slider for sound-sensitive children */}
              <div className="p-4 rounded-xl bg-white border border-[#FDE68A] space-y-2">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <label htmlFor="therapist-volume-limit" className="font-semibold text-[#111318]">
                    Gentle Sound Limit (Max Volume)
                  </label>
                  <span
                    data-testid="therapist-volume-value"
                    className="font-mono font-semibold text-[#B45309] tabular-nums"
                  >
                    {Math.round(musicStats.volumeLimit * 100)}%
                  </span>
                </div>
                <input
                  id="therapist-volume-limit"
                  type="range"
                  min={Math.round(MIN_VOLUME_LIMIT * 100)}
                  max={Math.round(MAX_VOLUME_LIMIT * 100)}
                  step={5}
                  value={Math.round(musicStats.volumeLimit * 100)}
                  onChange={(e) => handleVolumeChangeSynced(Number(e.target.value) / 100)}
                  className="w-full accent-[#D97706] cursor-pointer"
                />
                <p className="text-[11px] text-[#525866]">
                  Caps sound pads, mood tracks, and song playback for children sensitive to loud
                  sounds.
                </p>
              </div>

              {/* Step 8: 3 Music Room Engagement Counters */}
              <div className="grid grid-cols-3 gap-3">
                <div className="p-3.5 rounded-xl bg-white border border-[#FDE68A]">
                  <p className="text-[11px] font-medium text-[#525866]">Songs Recorded</p>
                  <p
                    data-testid="therapist-songs-recorded"
                    className="mt-1 font-mono text-2xl font-bold text-[#111318] tabular-nums"
                  >
                    {scopedStats.songsCount}
                  </p>
                </div>
                <div className="p-3.5 rounded-xl bg-white border border-[#FDE68A]">
                  <p className="text-[11px] font-medium text-[#525866]">Singing Time</p>
                  <p
                    data-testid="therapist-singing-minutes"
                    className="mt-1 font-mono text-xl font-bold text-[#111318] tabular-nums"
                  >
                    {formatSingingMinutes(scopedStats.totalSingingSeconds)}
                  </p>
                </div>
                <div className="p-3.5 rounded-xl bg-white border border-[#FDE68A]">
                  <p className="text-[11px] font-medium text-[#525866]">Pads Tapped</p>
                  <p
                    data-testid="therapist-pads-tapped"
                    className="mt-1 font-mono text-2xl font-bold text-[#111318] tabular-nums"
                  >
                    {musicStats.padsTapped}
                  </p>
                </div>
              </div>
            </div>

            {/* Easy Local Voice Recording Deletion */}
            <div className="p-4 rounded-xl bg-white border border-[#FDE68A] space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-semibold text-[#111318]">
                  Saved Voice Recordings on This Device ({songs.length})
                </p>
                {songs.length > 0 && (
                  <button
                    type="button"
                    onClick={() => void onDeleteAllSongs()}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#FECACA] bg-[#FEF2F2] text-[#991B1B] text-[11px] font-semibold hover:bg-[#FEE2E2] cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    Delete All Songs
                  </button>
                )}
              </div>

              {songs.length === 0 ? (
                <p className="text-xs text-[#6B7280]">No voice recordings stored on this device.</p>
              ) : (
                <ul className="divide-y divide-[#F3F4F6]">
                  {songs.slice(0, 6).map((song) => {
                    const label = getFavouriteLabelSpec(song.pictureLabel).therapistLabel;
                    const mood = getKidFeelingSpec(song.feeling).therapistLabel;
                    return (
                      <li
                        key={song.id}
                        className="py-2 flex items-center justify-between gap-3 text-xs"
                      >
                        <span className="text-[#374151] truncate">
                          {label} · {mood} · {song.createdAt} ({song.durationSeconds}s)
                        </span>
                        <button
                          type="button"
                          aria-label={`Delete recording ${label}`}
                          onClick={() => void onDeleteSong(song.id)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[#991B1B] hover:bg-[#FEF2F2] font-medium cursor-pointer shrink-0"
                        >
                          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                          Delete
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </div>

          {/* Film Room Privacy Control (Allow Front Camera OFF by default) & Counters */}
          <div className="p-5 sm:p-6 rounded-2xl bg-[#FFF1F2] border border-[#FECDD3] space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <p className="text-xs font-semibold text-[#BE123C]">
                  Film Room · Privacy &amp; Filming Engagement
                </p>
                <h3 className="font-display text-lg font-bold text-[#111318] mt-0.5">
                  Camera direction lock, film counters, and local clip deletion
                </h3>
              </div>

              <label
                data-testid="therapist-allow-front-camera-label"
                className="inline-flex items-center gap-2.5 px-4 py-2.5 rounded-xl bg-white border border-[#FECDD3] cursor-pointer text-xs font-semibold text-[#111318]"
              >
                <input
                  type="checkbox"
                  data-testid="therapist-allow-front-camera-toggle"
                  checked={activeChild.allowFrontCamera}
                  disabled={!isOwningParent}
                  onChange={handleFrontCameraToggleSynced}
                  className="w-4 h-4 accent-[#E11D48] rounded"
                />
                <span>Allow front camera (OFF by default)</span>
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="p-3.5 rounded-xl bg-white border border-[#FECDD3]">
                <p className="text-[11px] font-medium text-[#525866]">Clips Made</p>
                <p
                  data-testid="therapist-film-clips-made"
                  className="mt-1 font-mono text-2xl font-bold text-[#111318] tabular-nums"
                >
                  {scopedStats.filmsCount}
                </p>
              </div>
              <div className="p-3.5 rounded-xl bg-white border border-[#FECDD3]">
                <p className="text-[11px] font-medium text-[#525866]">Frames Taken</p>
                <p
                  data-testid="therapist-film-frames-taken"
                  className="mt-1 font-mono text-2xl font-bold text-[#111318] tabular-nums"
                >
                  {scopedStats.totalFrames}
                </p>
              </div>
              <div className="p-3.5 rounded-xl bg-white border border-[#FECDD3]">
                <p className="text-[11px] font-medium text-[#525866]">Most Chosen Mode</p>
                <p
                  data-testid="therapist-film-top-mode"
                  className="mt-1 font-display text-lg font-bold text-[#BE123C]"
                >
                  {topFilmMode.therapistLabel}
                </p>
              </div>
            </div>

            <div className="p-4 rounded-xl bg-white border border-[#FECDD3] space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-semibold text-[#111318]">
                  Saved Film Clips on This Device ({films.length})
                </p>
                {films.length > 0 && (
                  <button
                    type="button"
                    onClick={() => void onDeleteAllFilms()}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#FECACA] bg-[#FEF2F2] text-[#991B1B] text-[11px] font-semibold hover:bg-[#FEE2E2] cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    Delete All Clips
                  </button>
                )}
              </div>

              {films.length === 0 ? (
                <p className="text-xs text-[#6B7280]">No film clips stored on this device.</p>
              ) : (
                <ul className="divide-y divide-[#F3F4F6]">
                  {films.slice(0, 6).map((film) => {
                    const modeLabel = getFilmModeSpec(film.mode).therapistLabel;
                    return (
                      <li
                        key={film.id}
                        className="py-2 flex items-center justify-between gap-3 text-xs"
                      >
                        <span className="text-[#374151] truncate">
                          {modeLabel} · {film.createdAt} ({film.durationSeconds}s
                          {film.frameCount > 0 ? `, ${film.frameCount} frames` : ''})
                        </span>
                        <button
                          type="button"
                          aria-label={`Delete film clip ${modeLabel}`}
                          onClick={() => void onDeleteFilm(film.id)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[#991B1B] hover:bg-[#FEF2F2] font-medium cursor-pointer shrink-0"
                        >
                          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                          Delete
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </div>

          {/* Therapist-Only Private Notes (strictly hidden from parents) */}
          <TherapistPrivateNotesBox />

          {/* Privacy, Consent & CSV Export */}
          <div className="p-5 rounded-2xl bg-[#FAFAFB] border border-[#E5E7EB] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <ShieldCheck className="w-5 h-5 text-[#1D4ED8] mt-0.5 shrink-0" aria-hidden="true" />
              <div className="space-y-2 text-xs text-[#4B5563]">
                <p className="font-semibold text-[#111318]">
                  Voice recordings stay strictly on this device in IndexedDB—never uploaded.
                  Feelings Studio is a prototype to support therapy, not a clinical treatment.
                </p>
                <label className="inline-flex items-center gap-2 cursor-pointer text-[#374151]">
                  <input
                    type="checkbox"
                    checked={activeChild.consentRecorded}
                    disabled={!isOwningParent}
                    onChange={handleConsentToggleSynced}
                    className="w-4 h-4 accent-[#1D4ED8] rounded"
                  />
                  Parent/guardian consent recorded for {activeChild.nickname}’s studio activities
                </label>
              </div>
            </div>

            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white border border-[#D1D5DB] text-xs font-semibold text-[#111318] hover:bg-[#F3F4F6] whitespace-nowrap cursor-pointer self-start sm:self-center"
            >
              <Download className="w-4 h-4" aria-hidden="true" />
              Download CSV
            </button>
          </div>

          {csvNotice && (
            <div
              role={csvNotice.type === 'error' ? 'alert' : 'status'}
              aria-live="polite"
              className={`p-3.5 rounded-xl border text-xs font-medium flex items-center justify-between gap-3 ${
                csvNotice.type === 'error'
                  ? 'bg-[#FEF2F2] border-[#FECACA] text-[#991B1B]'
                  : 'bg-[#ECFDF5] border-[#A7F3D0] text-[#065F46]'
              }`}
            >
              <span>{csvNotice.text}</span>
              <button
                type="button"
                onClick={() => setCsvNotice(null)}
                className="underline underline-offset-2 shrink-0 cursor-pointer"
              >
                Dismiss
              </button>
            </div>
          )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
