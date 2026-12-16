import { useEffect, useMemo, useRef, useState } from 'react';
import Chart from 'chart.js/auto';
import { Download, FileText, Play, Plus, ShieldCheck, Trash2 } from 'lucide-react';
import type {
  FeelingId,
  LearningStatus,
  SessionMetricRecord,
  SessionPhase,
} from '../types/studio';
import type { MusicEngagementStats } from '../types/musicRoom';
import type { FilmEngagementStats, KidFilmRecord } from '../types/filmRoom';
import { formatSingingMinutes } from '../lib/musicLogic';
import {
  FEELINGS,
  computeTherapistAnalytics,
  formatLearningStatusLabel,
  formatSessionsToCsv,
  getFeelingMeta,
  validateManualSession,
} from '../lib/studioLogic';
import {
  activitiesToSessionRecords,
  summarizeChildActivityStats,
} from '../lib/privacyAccessLogic';
import { resolveAppAssetPath } from '../lib/routing';
import { useAdultAuth } from './AdultAuthContext';
import { AdultPrivacyGate } from './AdultPrivacyGate';
import { ChildAvatarSvg } from './ChildAvatarSvg';
import { ChildRosterPanel } from './ChildRosterPanel';
import { TherapistPrivateNotesBox } from './TherapistPrivateNotesBox';

interface TherapistDashboardProps {
  sessions: SessionMetricRecord[];
  musicStats?: MusicEngagementStats;
  films?: KidFilmRecord[];
  filmStats?: FilmEngagementStats;
  onAddSession: (record: SessionMetricRecord) => void;
  onOpenStudio: () => void;
  onStartKidsSpace?: (childId: string) => void;
  onOpenMusicRoom?: () => void;
  onOpenFilmRoom?: () => void;
  onToggleAllowFrontCamera?: () => void;
}

export function TherapistDashboard({
  musicStats,
  onAddSession,
  onOpenStudio,
  onStartKidsSpace,
  onOpenMusicRoom,
  onOpenFilmRoom,
  onToggleAllowFrontCamera,
}: TherapistDashboardProps) {
  const {
    user,
    activeChild,
    activeChildRole,
    childActivities,
    activitiesLoading,
    recordActivityForActiveChild,
    removeChildActivity,
    updateChildSettings,
  } = useAdultAuth();

  const [phaseFilter, setPhaseFilter] = useState<'all' | SessionPhase>('all');
  const [showLogForm, setShowLogForm] = useState<boolean>(false);
  const [confirmDeleteActivityId, setConfirmDeleteActivityId] = useState<string | null>(null);

  // Manual session logger state (assigned therapist only)
  const [label, setLabel] = useState<string>('');
  const [date, setDate] = useState<string>(() => new Date().toISOString().slice(0, 10));
  const [phase, setPhase] = useState<SessionPhase>('pilot');
  const [activeMinutes, setActiveMinutes] = useState<string>('18');
  const [therapistPrompts, setTherapistPrompts] = useState<string>('3');
  const [framesCaptured, setFramesCaptured] = useState<string>('16');
  const [feelingTagged, setFeelingTagged] = useState<FeelingId>('happy');
  const [learningStatus, setLearningStatus] = useState<LearningStatus>('independent');
  const [notes, setNotes] = useState<string>('');
  const [formErrors, setFormErrors] = useState<string[]>([]);
  const [logSuccess, setLogSuccess] = useState<string | null>(null);
  const [savingSession, setSavingSession] = useState<boolean>(false);
  const [exportFeedback, setExportFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const trendCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const emotionCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const trendChartRef = useRef<Chart | null>(null);
  const emotionChartRef = useRef<Chart | null>(null);

  // Strictly scoped to ONLY the selected child's authorized server episodes
  const scopedSessions = useMemo(
    () => (activeChild ? activitiesToSessionRecords(childActivities) : []),
    [activeChild, childActivities]
  );

  const childStats = useMemo(
    () => summarizeChildActivityStats(childActivities),
    [childActivities]
  );

  const summary = useMemo(() => computeTherapistAnalytics(scopedSessions), [scopedSessions]);

  const filteredActivities = useMemo(() => {
    if (phaseFilter === 'all') return childActivities;
    return childActivities.filter((a) => a.phase === phaseFilter);
  }, [childActivities, phaseFilter]);

  const isAssignedTherapist = activeChildRole === 'therapist';
  const isOwningParent = activeChildRole === 'parent';

  // Render Chart.js: Time on Task vs Therapist Prompts (scoped strictly to activeChild)
  useEffect(() => {
    if (!user || !activeChild) return;
    const canvas = trendCanvasRef.current;
    if (!canvas) return;
    if (trendChartRef.current) {
      trendChartRef.current.destroy();
    }

    const ordered = [...scopedSessions].sort((a, b) => a.date.localeCompare(b.date));
    const labels = ordered.map((s) =>
      s.phase === 'baseline' ? `Before (${s.date.slice(5)})` : `Pilot (${s.date.slice(5)})`
    );

    trendChartRef.current = new Chart(canvas, {
      type: 'bar',
      data: {
        labels,
        datasets: [
          {
            type: 'bar',
            label: 'Baseline Time on Task (min)',
            data: ordered.map((s) => (s.phase === 'baseline' ? s.activeMinutes : null)),
            backgroundColor: 'rgba(148, 163, 184, 0.78)',
            borderRadius: 6,
            yAxisID: 'y',
            grouped: false,
          },
          {
            type: 'bar',
            label: 'Feelings Studio Pilot (min)',
            data: ordered.map((s) => (s.phase === 'pilot' ? s.activeMinutes : null)),
            backgroundColor: 'rgba(29, 78, 216, 0.88)',
            borderRadius: 6,
            yAxisID: 'y',
            grouped: false,
          },
          {
            type: 'line',
            label: 'Therapist Prompts (redirects)',
            data: ordered.map((s) => s.therapistPrompts),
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
        interaction: { mode: 'index', intersect: false },
        plugins: {
          legend: {
            position: 'bottom',
            labels: {
              boxWidth: 12,
              font: { family: 'Plus Jakarta Sans, sans-serif', size: 12 },
              color: '#374151',
            },
          },
        },
        scales: {
          x: {
            grid: { display: false },
            ticks: { color: '#525866', font: { size: 11 } },
          },
          y: {
            beginAtZero: true,
            title: { display: true, text: 'Minutes', color: '#525866', font: { size: 11 } },
            grid: { color: '#F1F3F5' },
            ticks: { color: '#525866' },
          },
          y1: {
            beginAtZero: true,
            position: 'right',
            title: { display: true, text: 'Prompts', color: '#E11D48', font: { size: 11 } },
            grid: { drawOnChartArea: false },
            ticks: { color: '#E11D48', stepSize: 2 },
          },
        },
      },
    });

    return () => {
      trendChartRef.current?.destroy();
      trendChartRef.current = null;
    };
  }, [user, activeChild, scopedSessions]);

  // Render Chart.js: Emotions Explored (scoped strictly to activeChild)
  useEffect(() => {
    if (!user || !activeChild) return;
    const canvas = emotionCanvasRef.current;
    if (!canvas) return;
    if (emotionChartRef.current) {
      emotionChartRef.current.destroy();
    }

    emotionChartRef.current = new Chart(canvas, {
      type: 'bar',
      data: {
        labels: FEELINGS.map((f) => f.label),
        datasets: [
          {
            label: 'Activities Tagged',
            data: FEELINGS.map((f) => summary.emotionCounts[f.id]),
            backgroundColor: FEELINGS.map((f) => f.colorHex),
            borderRadius: 6,
            barThickness: 28,
          },
        ],
      },
      options: {
        indexAxis: 'y',
        responsive: true,
        maintainAspectRatio: false,
        animation: false,
        plugins: {
          legend: { display: false },
        },
        scales: {
          x: {
            beginAtZero: true,
            ticks: { stepSize: 1, color: '#525866' },
            grid: { color: '#F1F3F5' },
          },
          y: {
            grid: { display: false },
            ticks: { color: '#111318', font: { weight: 600, size: 12 } },
          },
        },
      },
    });

    return () => {
      emotionChartRef.current?.destroy();
      emotionChartRef.current = null;
    };
  }, [user, activeChild, summary]);

  // Strict privacy gate: never reveal any child's activity before adult sign-in
  if (!user) {
    return <AdultPrivacyGate onOpenKidsStudio={onOpenStudio} />;
  }

  const handleDownloadCsv = () => {
    if (!activeChild || scopedSessions.length === 0) {
      setExportFeedback({
        type: 'error',
        text: 'No activities are recorded for this child yet.',
      });
      return;
    }
    try {
      const csv = formatSessionsToCsv(scopedSessions);
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      const safeSlug = activeChild.nickname.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'child';
      link.href = url;
      link.download = `feelings-studio-${safeSlug}-${new Date().toISOString().slice(0, 10)}.csv`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
      setExportFeedback({
        type: 'success',
        text: `Downloaded ${scopedSessions.length} private activity records for ${activeChild.nickname}.`,
      });
    } catch {
      setExportFeedback({
        type: 'error',
        text: 'Could not generate the CSV file in this browser. Please try again.',
      });
    }
  };

  const handleCreateSession = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeChild || !isAssignedTherapist) return;

    const parsedMinutes = Number(activeMinutes);
    const parsedPrompts = Number(therapistPrompts);
    const parsedFrames = Number(framesCaptured);

    const validation = validateManualSession({
      label,
      date,
      activeMinutes: parsedMinutes,
      therapistPrompts: parsedPrompts,
      framesCaptured: parsedFrames,
    });

    if (!validation.valid) {
      setFormErrors(validation.errors);
      setLogSuccess(null);
      return;
    }

    setFormErrors([]);
    setSavingSession(true);

    try {
      await recordActivityForActiveChild({
        activityType: 'session',
        title: label.trim(),
        date,
        feeling: feelingTagged,
        phase,
        activeMinutes: parsedMinutes,
        therapistPrompts: parsedPrompts,
        framesCaptured: parsedFrames,
        durationSeconds: parsedMinutes * 60,
        learningStatus,
        detailLabel: phase === 'baseline' ? 'Baseline observation' : 'Therapist session log',
        notes: notes.trim() || 'Logged directly from Therapist Hub.',
      });

      onAddSession({
        id: `sess-${Date.now()}`,
        date,
        label: label.trim(),
        phase,
        activeMinutes: parsedMinutes,
        therapistPrompts: parsedPrompts,
        framesCaptured: parsedFrames,
        clipsCompleted: phase === 'pilot' && parsedFrames >= 2 ? 1 : 0,
        feelingTagged,
        learningStatus,
        notes: notes.trim() || 'Logged directly from Therapist Hub.',
      });

      setLabel('');
      setNotes('');
      setLogSuccess(`Saved “${label.trim()}” privately under ${activeChild.nickname}.`);
    } catch (err) {
      setFormErrors([
        err instanceof Error ? err.message : 'Could not save this session record.',
      ]);
    } finally {
      setSavingSession(false);
    }
  };

  const handleToggleFrontCameraForChild = async () => {
    if (!activeChild || !isOwningParent) return;
    onToggleAllowFrontCamera?.();
    try {
      await updateChildSettings(activeChild.childId, {
        consentRecorded: activeChild.consentRecorded,
        allowFrontCamera: !activeChild.allowFrontCamera,
        volumeLimit: activeChild.volumeLimit,
      });
    } catch {
      // Handled by context error banner
    }
  };

  return (
    <div className="max-w-[1280px] mx-auto px-5 sm:px-8 py-10 pb-20 space-y-8">
      {/* Scoped Child Avatar Cards, Consent & Therapist Linking Panel */}
      <ChildRosterPanel onStartKidsSpace={onStartKidsSpace} />

      {!activeChild ? null : (
        <>
          {/* Header for the Selected Child ONLY */}
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 pb-8 border-b border-[#E5E7EB]">
            <div className="flex items-start gap-4">
              <ChildAvatarSvg avatar={activeChild.avatar} className="w-16 h-16 shrink-0 hidden sm:block" />
              <div>
                <p className="text-sm font-medium text-[#1D4ED8]">
                  {isAssignedTherapist ? 'Therapist Dashboard' : 'Parent / Guardian Dashboard'} ·{' '}
                  {activeChild.nickname}
                </p>
                <h1 className="mt-1 font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#111318]">
                  {activeChild.nickname}’s Feelings, Music &amp; Film Activity
                </h1>
                <p className="mt-2 text-base text-[#4B5563] max-w-2xl">
                  Showing only <strong>{activeChild.nickname}</strong>’s private episodes and
                  progress. Other children are strictly hidden by server permission rules.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3 shrink-0">
              {onStartKidsSpace && (
                <button
                  type="button"
                  onClick={() => onStartKidsSpace(activeChild.childId)}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#1D4ED8] text-white text-sm font-semibold hover:bg-[#1E40AF] whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Play className="w-4 h-4" aria-hidden="true" />
                  Start Kids Space
                </button>
              )}
              {isAssignedTherapist && (
                <button
                  type="button"
                  onClick={() => {
                    setShowLogForm((v) => !v);
                    setFormErrors([]);
                    setLogSuccess(null);
                  }}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-[#D1D5DB] bg-white text-sm font-semibold text-[#111318] hover:bg-[#F3F4F6] whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Plus className="w-4 h-4 text-[#1D4ED8]" aria-hidden="true" />
                  {showLogForm ? 'Hide Session Form' : 'Log Session'}
                </button>
              )}
              <a
                href={resolveAppAssetPath('/Feelings-Studio-Project-Report.pdf')}
                download="Feelings-Studio-Project-Report.pdf"
                data-testid="download-pdf-report"
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-[#D1D5DB] bg-white text-sm font-semibold text-[#111318] hover:bg-[#F3F4F6] whitespace-nowrap shrink-0"
              >
                <FileText className="w-4 h-4 text-[#1D4ED8]" aria-hidden="true" />
                Project Report (PDF)
              </a>
              <button
                type="button"
                onClick={handleDownloadCsv}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#111318] text-white text-sm font-semibold hover:bg-[#272A34] whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Download className="w-4 h-4" aria-hidden="true" />
                Download CSV
              </button>
            </div>
          </div>

          {exportFeedback && (
            <div
              role={exportFeedback.type === 'error' ? 'alert' : 'status'}
              aria-live="polite"
              className={`p-4 rounded-xl border text-sm font-medium flex items-center justify-between gap-4 ${
                exportFeedback.type === 'error'
                  ? 'bg-[#FEF2F2] border-[#FECACA] text-[#991B1B]'
                  : 'bg-[#ECFDF5] border-[#A7F3D0] text-[#065F46]'
              }`}
            >
              <span>{exportFeedback.text}</span>
              <button
                type="button"
                onClick={() => setExportFeedback(null)}
                className="text-xs underline underline-offset-2 shrink-0 cursor-pointer"
              >
                Dismiss
              </button>
            </div>
          )}

          {/* Optional Manual Session / Baseline Logger (Assigned Therapist ONLY) */}
          {showLogForm && isAssignedTherapist && (
            <form
              onSubmit={handleCreateSession}
              className="bg-white border border-[#E5E7EB] rounded-2xl p-6 sm:p-7 space-y-5"
            >
              <div>
                <h2 className="font-display text-xl font-bold text-[#111318]">
                  Log Observation for {activeChild.nickname}
                </h2>
                <p className="text-sm text-[#525866] mt-0.5">
                  Saved privately under {activeChild.nickname}’s profile only.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="sm:col-span-2">
                  <label htmlFor="log-label" className="block text-xs font-semibold text-[#374151]">
                    Session title
                  </label>
                  <input
                    id="log-label"
                    type="text"
                    value={label}
                    onChange={(e) => setLabel(e.target.value)}
                    placeholder="Enter session title"
                    className="mt-1.5 w-full px-3.5 py-2 text-sm bg-white border border-[#D1D5DB] rounded-lg"
                  />
                </div>

                <div>
                  <label htmlFor="log-date" className="block text-xs font-semibold text-[#374151]">
                    Date
                  </label>
                  <input
                    id="log-date"
                    type="date"
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    className="mt-1.5 w-full px-3.5 py-2 text-sm bg-white border border-[#D1D5DB] rounded-lg font-mono"
                  />
                </div>

                <div>
                  <label htmlFor="log-phase" className="block text-xs font-semibold text-[#374151]">
                    Comparison phase
                  </label>
                  <select
                    id="log-phase"
                    value={phase}
                    onChange={(e) => setPhase(e.target.value as SessionPhase)}
                    className="mt-1.5 w-full px-3.5 py-2 text-sm bg-white border border-[#D1D5DB] rounded-lg"
                  >
                    <option value="pilot">Pilot (Feelings Studio)</option>
                    <option value="baseline">Baseline (Before)</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="log-minutes" className="block text-xs font-semibold text-[#374151]">
                    Active minutes (time on task)
                  </label>
                  <input
                    id="log-minutes"
                    type="number"
                    min={1}
                    max={120}
                    value={activeMinutes}
                    onChange={(e) => setActiveMinutes(e.target.value)}
                    className="mt-1.5 w-full px-3.5 py-2 text-sm bg-white border border-[#D1D5DB] rounded-lg font-mono tabular-nums"
                  />
                </div>

                <div>
                  <label htmlFor="log-prompts" className="block text-xs font-semibold text-[#374151]">
                    Therapist prompts (redirects)
                  </label>
                  <input
                    id="log-prompts"
                    type="number"
                    min={0}
                    max={99}
                    value={therapistPrompts}
                    onChange={(e) => setTherapistPrompts(e.target.value)}
                    className="mt-1.5 w-full px-3.5 py-2 text-sm bg-white border border-[#D1D5DB] rounded-lg font-mono tabular-nums"
                  />
                </div>

                <div>
                  <label htmlFor="log-frames" className="block text-xs font-semibold text-[#374151]">
                    Frames captured
                  </label>
                  <input
                    id="log-frames"
                    type="number"
                    min={0}
                    max={300}
                    value={framesCaptured}
                    onChange={(e) => setFramesCaptured(e.target.value)}
                    className="mt-1.5 w-full px-3.5 py-2 text-sm bg-white border border-[#D1D5DB] rounded-lg font-mono tabular-nums"
                  />
                </div>

                <div>
                  <label htmlFor="log-feeling" className="block text-xs font-semibold text-[#374151]">
                    Feeling tagged
                  </label>
                  <select
                    id="log-feeling"
                    value={feelingTagged}
                    onChange={(e) => setFeelingTagged(e.target.value as FeelingId)}
                    className="mt-1.5 w-full px-3.5 py-2 text-sm bg-white border border-[#D1D5DB] rounded-lg"
                  >
                    {FEELINGS.map((f) => (
                      <option key={f.id} value={f.id}>
                        {f.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="sm:col-span-2">
                  <label htmlFor="log-learning" className="block text-xs font-semibold text-[#374151]">
                    Emotional learning (named character’s feeling?)
                  </label>
                  <select
                    id="log-learning"
                    value={learningStatus}
                    onChange={(e) => setLearningStatus(e.target.value as LearningStatus)}
                    className="mt-1.5 w-full px-3.5 py-2 text-sm bg-white border border-[#D1D5DB] rounded-lg"
                  >
                    <option value="independent">Named independently</option>
                    <option value="with-prompt">Named with prompt</option>
                    <option value="exploring">Still exploring</option>
                  </select>
                </div>

                <div className="sm:col-span-2">
                  <label htmlFor="log-notes" className="block text-xs font-semibold text-[#374151]">
                    Observation notes
                  </label>
                  <input
                    id="log-notes"
                    type="text"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Optional observation notes"
                    className="mt-1.5 w-full px-3.5 py-2 text-sm bg-white border border-[#D1D5DB] rounded-lg"
                  />
                </div>
              </div>

              {formErrors.length > 0 && (
                <div
                  role="alert"
                  className="p-4 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-xs text-[#991B1B]"
                >
                  <ul className="list-disc pl-4 space-y-1">
                    {formErrors.map((err) => (
                      <li key={err}>{err}</li>
                    ))}
                  </ul>
                </div>
              )}

              {logSuccess && (
                <div
                  role="status"
                  className="p-3.5 rounded-xl bg-[#ECFDF5] border border-[#A7F3D0] text-xs font-medium text-[#065F46]"
                >
                  {logSuccess}
                </div>
              )}

              <div className="flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setShowLogForm(false)}
                  className="px-4 py-2.5 text-xs font-semibold border border-[#D1D5DB] rounded-lg text-[#374151] hover:bg-[#F3F4F6] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingSession}
                  className="px-5 py-2.5 text-xs font-semibold bg-[#1D4ED8] text-white rounded-lg hover:bg-[#1E40AF] disabled:opacity-60 cursor-pointer"
                >
                  {savingSession ? 'Saving...' : 'Save Private Session'}
                </button>
              </div>
            </form>
          )}

          {/* 4-Column Flat KPI Grid (Scoped strictly to activeChild) */}
          <section
            aria-label="Key clinical and engagement metrics"
            className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5"
          >
            <div className="bg-white border border-[#E5E7EB] rounded-2xl p-6">
              <p className="text-xs font-semibold text-[#525866]">Avg Time on Task (Pilot)</p>
              <p
                data-testid="kpi-active-minutes"
                className="mt-2 font-mono text-3xl font-bold text-[#111318] tabular-nums"
              >
                {summary.avgActiveMinutesPilot} min
              </p>
              <p className="mt-2 text-xs text-[#525866] tabular-nums">
                {childStats.totalActiveMinutes} total active minutes recorded
              </p>
            </div>

            <div className="bg-white border border-[#E5E7EB] rounded-2xl p-6">
              <p className="text-xs font-semibold text-[#525866]">Avg Therapist Prompts</p>
              <p
                data-testid="kpi-prompts"
                className="mt-2 font-mono text-3xl font-bold text-[#111318] tabular-nums"
              >
                {summary.avgPromptsPilot}
              </p>
              <p className="mt-2 text-xs text-[#525866] tabular-nums">
                {childStats.totalPrompts} total prompts logged
              </p>
            </div>

            <div className="bg-white border border-[#E5E7EB] rounded-2xl p-6">
              <p className="text-xs font-semibold text-[#525866]">Creative Output</p>
              <p
                data-testid="kpi-output"
                className="mt-2 font-mono text-3xl font-bold text-[#111318] tabular-nums"
              >
                {childStats.episodesCount + childStats.songsCount + childStats.filmsCount} items
              </p>
              <p className="mt-2 text-xs text-[#525866] font-mono tabular-nums">
                {childStats.episodesCount} episodes · {childStats.songsCount} songs ·{' '}
                {childStats.filmsCount} films
              </p>
            </div>

            <div className="bg-white border border-[#E5E7EB] rounded-2xl p-6">
              <p className="text-xs font-semibold text-[#525866]">Named Feeling Independently</p>
              <p
                data-testid="kpi-learning"
                className="mt-2 font-mono text-3xl font-bold text-[#111318] tabular-nums"
              >
                {summary.independentNamingRate}%
              </p>
              <p className="mt-2 text-xs text-[#525866] tabular-nums">
                {childActivities.length} total private activities for {activeChild.nickname}
              </p>
            </div>
          </section>

          {/* Music & Film Summary Strips for activeChild */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <section
              aria-label="Music Room engagement counters"
              className="bg-[#FFFBEB] border border-[#FDE68A] rounded-2xl p-6 flex flex-col justify-between gap-4"
            >
              <div>
                <p className="text-xs font-semibold text-[#B45309]">
                  Music Room · {activeChild.nickname}
                </p>
                <h2 className="mt-1 font-display text-lg font-bold text-[#111318]">
                  Singing &amp; Sound Pad Activity
                </h2>
                <p className="mt-1 text-xs text-[#525866]">
                  Voice recordings remain on-device in IndexedDB with a gentle{' '}
                  <span className="font-mono font-semibold tabular-nums">
                    {Math.round((activeChild.volumeLimit ?? musicStats?.volumeLimit ?? 0.7) * 100)}%
                  </span>{' '}
                  volume cap.
                </p>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-4">
                  <div className="bg-white border border-[#FDE68A] rounded-xl px-4 py-2.5">
                    <p className="text-[11px] font-medium text-[#525866]">Songs Saved</p>
                    <p className="font-mono text-xl font-bold text-[#111318] tabular-nums">
                      {childStats.songsCount}
                    </p>
                  </div>
                  <div className="bg-white border border-[#FDE68A] rounded-xl px-4 py-2.5">
                    <p className="text-[11px] font-medium text-[#525866]">Singing Time</p>
                    <p className="font-mono text-xl font-bold text-[#111318] tabular-nums">
                      {formatSingingMinutes(childStats.totalSingingSeconds)}
                    </p>
                  </div>
                </div>
                {onOpenMusicRoom && (
                  <button
                    type="button"
                    onClick={onOpenMusicRoom}
                    className="px-4 py-2.5 rounded-xl bg-[#111318] text-white text-xs font-semibold hover:bg-[#272A34] cursor-pointer"
                  >
                    Open Music Room
                  </button>
                )}
              </div>
            </section>

            <section
              aria-label="Film Room engagement and privacy controls"
              className="bg-[#FFF1F2] border border-[#FECDD3] rounded-2xl p-6 flex flex-col justify-between gap-4"
            >
              <div className="space-y-1.5">
                <p className="text-xs font-semibold text-[#BE123C]">
                  Film Room · {activeChild.nickname}
                </p>
                <h2 className="font-display text-lg font-bold text-[#111318]">
                  Toys, Stop-Motion, Puppets &amp; Drawing Movies
                </h2>
                {isOwningParent ? (
                  <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#111318] cursor-pointer pt-1">
                    <input
                      type="checkbox"
                      data-testid="dashboard-allow-front-camera-toggle"
                      checked={activeChild.allowFrontCamera}
                      onChange={() => void handleToggleFrontCameraForChild()}
                      className="w-4 h-4 accent-[#E11D48] rounded"
                    />
                    <span>Allow front camera for {activeChild.nickname} (OFF by default)</span>
                  </label>
                ) : (
                  <p className="text-xs text-[#525866]">
                    Front camera lock:{' '}
                    <strong>{activeChild.allowFrontCamera ? 'Unlocked by parent' : 'Locked OFF'}</strong>
                  </p>
                )}
              </div>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-4">
                  <div className="bg-white border border-[#FECDD3] rounded-xl px-4 py-2.5">
                    <p className="text-[11px] font-medium text-[#525866]">Films Saved</p>
                    <p className="font-mono text-xl font-bold text-[#111318] tabular-nums">
                      {childStats.filmsCount}
                    </p>
                  </div>
                  <div className="bg-white border border-[#FECDD3] rounded-xl px-4 py-2.5">
                    <p className="text-[11px] font-medium text-[#525866]">Frames Taken</p>
                    <p className="font-mono text-xl font-bold text-[#111318] tabular-nums">
                      {childStats.totalFrames}
                    </p>
                  </div>
                </div>
                {onOpenFilmRoom && (
                  <button
                    type="button"
                    onClick={onOpenFilmRoom}
                    className="px-4 py-2.5 rounded-xl bg-[#111318] text-white text-xs font-semibold hover:bg-[#272A34] cursor-pointer"
                  >
                    Open Film Room
                  </button>
                )}
              </div>
            </section>
          </div>

          {/* Chart.js Grid */}
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-7">
            <div className="lg:col-span-8 bg-white border border-[#E5E7EB] rounded-2xl p-6">
              <div className="flex flex-wrap items-baseline justify-between gap-2 mb-5">
                <div>
                  <h2 className="font-display text-xl font-bold text-[#111318]">
                    {activeChild.nickname}: Time on Task &amp; Redirect Prompts
                  </h2>
                  <p className="text-xs text-[#525866] mt-0.5">
                    Gray bars mark baseline sessions; cobalt bars track Feelings Studio sessions;
                    crimson line tracks therapist redirects.
                  </p>
                </div>
              </div>
              <div className="h-[290px] w-full">
                <canvas ref={trendCanvasRef} data-testid="chart-trend" />
              </div>
            </div>

            <div className="lg:col-span-4 bg-white border border-[#E5E7EB] rounded-2xl p-6 flex flex-col justify-between">
              <div>
                <h2 className="font-display text-xl font-bold text-[#111318]">Emotions Explored</h2>
                <p className="text-xs text-[#525866] mt-0.5">
                  Feelings tagged across {activeChild.nickname}’s private activities.
                </p>
                <div className="h-[220px] w-full mt-5">
                  <canvas ref={emotionCanvasRef} data-testid="chart-emotions" />
                </div>
              </div>

              <div className="mt-5 pt-4 border-t border-[#E5E7EB] text-xs text-[#4B5563] leading-relaxed">
                <strong className="text-[#111318]">Privacy note:</strong> Only{' '}
                {activeChild.parentName} and linked therapists for {activeChild.nickname} can view
                these charts.
              </div>
            </div>
          </section>

          {/* Therapist-Only Private Notes (Strictly hidden from parents on client & server) */}
          <TherapistPrivateNotesBox />

          {/* Private Activity Log Table */}
          <section className="bg-white border border-[#E5E7EB] rounded-2xl overflow-hidden">
            <div className="p-6 border-b border-[#E5E7EB] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h2 className="font-display text-xl font-bold text-[#111318]">
                  {activeChild.nickname}’s Activity Log ({filteredActivities.length})
                </h2>
                <p className="text-xs text-[#525866] mt-0.5">
                  Episodes, songs, film clips, and therapist observations created while{' '}
                  {activeChild.nickname} is selected appear here automatically.
                </p>
              </div>

              <div
                role="group"
                aria-label="Filter activity log by phase"
                className="inline-flex items-center gap-1 p-1 bg-[#F3F4F6] rounded-lg self-start sm:self-auto"
              >
                {(
                  [
                    { id: 'all', label: 'All' },
                    { id: 'baseline', label: 'Before (Baseline)' },
                    { id: 'pilot', label: 'Feelings Studio' },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setPhaseFilter(opt.id)}
                    className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                      phaseFilter === opt.id
                        ? 'bg-white text-[#111318] shadow-xs'
                        : 'text-[#525866] hover:text-[#111318]'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {activitiesLoading ? (
              <div className="p-10 text-center text-sm text-[#525866]">
                Loading {activeChild.nickname}’s private activities...
              </div>
            ) : filteredActivities.length === 0 ? (
              <div className="p-10 text-center space-y-3">
                <p className="text-sm text-[#525866]">
                  No activities recorded for {activeChild.nickname} yet. Let them create in Kids
                  Studio, Music Room, or Film Room (no kid login needed) — everything will appear
                  privately here.
                </p>
                <button
                  type="button"
                  onClick={onOpenStudio}
                  className="px-4 py-2 text-xs font-semibold bg-[#1D4ED8] text-white rounded-lg cursor-pointer"
                >
                  Open Kids Studio for {activeChild.nickname}
                </button>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-[#E5E7EB] bg-[#FAFAFB] text-xs font-semibold text-[#525866]">
                      <th className="py-3.5 px-5">Date</th>
                      <th className="py-3.5 px-5">Activity</th>
                      <th className="py-3.5 px-5">Type</th>
                      <th className="py-3.5 px-5 text-right">Minutes</th>
                      <th className="py-3.5 px-5 text-right">Prompts</th>
                      <th className="py-3.5 px-5">Feeling</th>
                      <th className="py-3.5 px-5">Learning</th>
                      <th className="py-3.5 px-5 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F1F3F5] text-sm">
                    {filteredActivities.map((row) => {
                      const fMeta = getFeelingMeta(row.feeling);
                      const canDeleteRow =
                        isOwningParent || (isAssignedTherapist && row.createdByUid === user.id);
                      return (
                        <tr key={row.activityId} className="hover:bg-[#FAFAFB]">
                          <td className="py-3.5 px-5 font-mono text-xs text-[#525866] tabular-nums whitespace-nowrap">
                            {row.date}
                          </td>
                          <td className="py-3.5 px-5">
                            <p className="font-semibold text-[#111318]">{row.title}</p>
                            {(row.notes || row.detailLabel) && (
                              <p className="text-xs text-[#6B7280] mt-0.5 max-w-md">
                                {row.notes || row.detailLabel}
                              </p>
                            )}
                          </td>
                          <td className="py-3.5 px-5 text-xs font-medium text-[#374151] capitalize whitespace-nowrap">
                            {row.activityType}
                          </td>
                          <td className="py-3.5 px-5 text-right font-mono text-xs font-semibold text-[#111318] tabular-nums whitespace-nowrap">
                            {row.activeMinutes} min
                          </td>
                          <td className="py-3.5 px-5 text-right font-mono text-xs font-semibold text-[#111318] tabular-nums whitespace-nowrap">
                            {row.therapistPrompts}
                          </td>
                          <td
                            className="py-3.5 px-5 text-xs font-semibold whitespace-nowrap"
                            style={{ color: fMeta.colorHex }}
                          >
                            {fMeta.label}
                          </td>
                          <td className="py-3.5 px-5 text-xs text-[#374151] whitespace-nowrap">
                            {formatLearningStatusLabel(row.learningStatus)}
                          </td>
                          <td className="py-3.5 px-5 text-right whitespace-nowrap">
                            {canDeleteRow &&
                              (confirmDeleteActivityId === row.activityId ? (
                                <div className="inline-flex items-center gap-1.5 text-xs">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      void removeChildActivity(activeChild.childId, row.activityId);
                                      setConfirmDeleteActivityId(null);
                                    }}
                                    className="px-2.5 py-1 rounded-lg bg-[#DC2626] text-white font-semibold cursor-pointer"
                                  >
                                    Confirm
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteActivityId(null)}
                                    className="px-2 py-1 rounded-lg border border-[#D1D5DB] text-[#374151] cursor-pointer"
                                  >
                                    Cancel
                                  </button>
                                </div>
                              ) : (
                                <button
                                  type="button"
                                  aria-label={`Delete activity ${row.title}`}
                                  onClick={() => setConfirmDeleteActivityId(row.activityId)}
                                  className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-xs text-[#991B1B] hover:bg-[#FEF2F2] cursor-pointer"
                                >
                                  <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                                </button>
                              ))}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          {/* Privacy Footer */}
          <div className="bg-white border border-[#E5E7EB] rounded-2xl p-6 flex items-start gap-3">
            <ShieldCheck className="w-5 h-5 text-[#1D4ED8] mt-0.5 shrink-0" aria-hidden="true" />
            <div className="text-xs text-[#4B5563] leading-relaxed">
              <p className="font-semibold text-[#111318]">
                Server-enforced privacy, parental consent &amp; adult-only access
              </p>
              <p className="mt-0.5">
                Permission checks run on the server so only {activeChild.parentName} and therapists
                who accepted an invite can view {activeChild.nickname}’s episodes. Therapist private
                notes are strictly hidden from parents. Raw voice audio and camera frames stay
                private on-device with no public links.
              </p>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
