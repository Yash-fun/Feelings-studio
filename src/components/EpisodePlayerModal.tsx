import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Pause,
  Play,
  Printer,
  QrCode,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type { EpisodeMetadata } from '../types/studio';
import {
  calculateClipDurationSeconds,
  formatLearningStatusLabel,
  generateDeterministicQrMatrix,
  getFeelingMeta,
  getRoleMeta,
  getTemplateMeta,
} from '../lib/studioLogic';
import { getEpisodeFramesWithFallback } from '../lib/storage';
import { soundEngine } from '../lib/soundEngine';

interface EpisodePlayerModalProps {
  episode: EpisodeMetadata;
  playlist: EpisodeMetadata[];
  premiereMode?: boolean;
  onSelectEpisode: (ep: EpisodeMetadata) => void;
  onClose: () => void;
}

export function EpisodePlayerModal({
  episode,
  playlist,
  premiereMode = false,
  onSelectEpisode,
  onClose,
}: EpisodePlayerModalProps) {
  const [frames, setFrames] = useState<string[]>([]);
  const [voiceOverUrl, setVoiceOverUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [isPlaying, setIsPlaying] = useState<boolean>(true);
  const [muted, setMuted] = useState<boolean>(false);
  const [frameIndex, setFrameIndex] = useState<number>(0);
  const [showQrCard, setShowQrCard] = useState<boolean>(false);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const currentIdx = playlist.findIndex((p) => p.id === episode.id);
  const feelingMeta = getFeelingMeta(episode.feeling);
  const roleMeta = getRoleMeta(episode.role);
  const templateMeta = getTemplateMeta(episode.template);

  const qrMatrix = useMemo(() => {
    const shareToken = `feelings-studio://season1/ep-${episode.episodeNumber}/${episode.id}`;
    return generateDeterministicQrMatrix(shareToken, 21);
  }, [episode.id, episode.episodeNumber]);

  // Load frames from IndexedDB
  useEffect(() => {
    let active = true;
    setLoading(true);
    setFrameIndex(0);

    getEpisodeFramesWithFallback(episode).then((res) => {
      if (!active) return;
      setFrames(res.frames);
      setVoiceOverUrl(res.voiceOverDataUrl);
      setLoading(false);
    });

    return () => {
      active = false;
    };
  }, [episode]);

  // Draw current frame onto <canvas>
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || frames.length === 0) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const img = new Image();
    img.onload = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    };
    img.src = frames[frameIndex % frames.length];
  }, [frames, frameIndex]);

  // Animation loop + Web Audio mood bed
  useEffect(() => {
    if (!isPlaying || loading || frames.length === 0) {
      soundEngine.stopMoodLoop();
      return;
    }

    if (!muted) {
      soundEngine.startMoodLoop(episode.moodSound);
      if (voiceOverUrl && audioRef.current) {
        audioRef.current.currentTime = 0;
        void audioRef.current.play().catch(() => {});
      }
    } else {
      soundEngine.stopMoodLoop();
    }

    const ms = Math.max(80, Math.round(1000 / Math.max(4, episode.fps)));
    const timer = window.setInterval(() => {
      setFrameIndex((prev) => (prev + 1) % frames.length);
    }, ms);

    return () => {
      window.clearInterval(timer);
      soundEngine.stopMoodLoop();
    };
  }, [isPlaying, loading, frames.length, episode.fps, episode.moodSound, muted, voiceOverUrl]);

  // Close on Escape
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      soundEngine.stopMoodLoop();
    };
  }, [onClose]);

  const goPrev = () => {
    if (playlist.length <= 1) return;
    const nextIdx = (currentIdx - 1 + playlist.length) % playlist.length;
    onSelectEpisode(playlist[nextIdx]);
  };

  const goNext = () => {
    if (playlist.length <= 1) return;
    const nextIdx = (currentIdx + 1) % playlist.length;
    onSelectEpisode(playlist[nextIdx]);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Playing episode: ${episode.title}`}
      className={`fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 overflow-y-auto ${
        premiereMode ? 'bg-[#090B10]/95' : 'bg-black/65 backdrop-blur-xs'
      }`}
    >
      <div
        className={`w-full max-w-4xl rounded-2xl overflow-hidden border ${
          premiereMode
            ? 'bg-[#111318] border-[#272B36] text-white'
            : 'bg-white border-[#E5E7EB] text-[#111318]'
        }`}
      >
        {/* Top Modal Header */}
        <div
          className={`px-6 py-4 flex items-center justify-between gap-4 border-b ${
            premiereMode ? 'border-[#272B36]' : 'border-[#E5E7EB]'
          }`}
        >
          <div className="min-w-0">
            <p
              className={`text-xs font-medium ${
                premiereMode ? 'text-[#93C5FD]' : 'text-[#525866]'
              }`}
            >
              {premiereMode ? 'Family Premiere Night Screening' : episode.seriesTitle} · Episode{' '}
              {episode.episodeNumber}
            </p>
            <h2 className="font-display text-xl sm:text-2xl font-bold truncate">{episode.title}</h2>
          </div>

          <div className="flex items-center gap-2 shrink-0 no-print">
            <button
              type="button"
              onClick={() => setShowQrCard((v) => !v)}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg border transition-colors cursor-pointer ${
                premiereMode
                  ? 'border-[#374151] bg-[#1F2430] text-white hover:bg-[#2B3140]'
                  : 'border-[#D1D5DB] bg-white text-[#111318] hover:bg-[#F3F4F6]'
              }`}
            >
              <QrCode className="w-4 h-4" aria-hidden="true" />
              {showQrCard ? 'Back to Player' : 'Parent QR Card'}
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close episode player"
              className={`w-10 h-10 inline-flex items-center justify-center rounded-lg border cursor-pointer ${
                premiereMode
                  ? 'border-[#374151] text-white hover:bg-[#1F2430]'
                  : 'border-[#E5E7EB] text-[#111318] hover:bg-[#F3F4F6]'
              }`}
            >
              <X className="w-5 h-5" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Body: Either Stop-Motion Canvas Player or Printable Parent QR Card */}
        {!showQrCard ? (
          <div className="p-6 space-y-5">
            <div className="relative rounded-xl overflow-hidden bg-black aspect-video border border-black/10">
              {loading ? (
                <div className="w-full h-full flex items-center justify-center text-sm text-white/70">
                  Loading stop-motion frames…
                </div>
              ) : (
                <canvas
                  ref={canvasRef}
                  width={640}
                  height={360}
                  data-testid="modal-playback-canvas"
                  className="w-full h-full block"
                />
              )}
              <div className="absolute bottom-3 left-3 px-2.5 py-1 rounded bg-black/70 text-white font-mono text-xs tabular-nums">
                Frame {frames.length > 0 ? (frameIndex % frames.length) + 1 : 0} / {frames.length} ·{' '}
                {episode.fps} fps
              </div>
            </div>

            {voiceOverUrl && <audio ref={audioRef} src={voiceOverUrl} className="hidden" />}

            {/* Controls Row */}
            <div className="flex flex-wrap items-center justify-between gap-4 no-print">
              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => setIsPlaying((p) => !p)}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#1D4ED8] text-white text-sm font-semibold hover:bg-[#1E40AF] cursor-pointer"
                >
                  {isPlaying ? (
                    <>
                      <Pause className="w-4 h-4" aria-hidden="true" />
                      Pause
                    </>
                  ) : (
                    <>
                      <Play className="w-4 h-4" aria-hidden="true" />
                      Play
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => setMuted((m) => !m)}
                  aria-label={muted ? 'Unmute mood music' : 'Mute mood music'}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border text-xs font-semibold cursor-pointer ${
                    premiereMode
                      ? 'border-[#374151] text-white hover:bg-[#1F2430]'
                      : 'border-[#D1D5DB] text-[#374151] hover:bg-[#F3F4F6]'
                  }`}
                >
                  {muted ? (
                    <VolumeX className="w-4 h-4" aria-hidden="true" />
                  ) : (
                    <Volume2 className="w-4 h-4" aria-hidden="true" />
                  )}
                  {muted ? 'Muted' : 'Sound On'}
                </button>
              </div>

              {playlist.length > 1 && (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={goPrev}
                    className={`inline-flex items-center gap-1 px-3.5 py-2 rounded-lg border text-xs font-semibold cursor-pointer ${
                      premiereMode
                        ? 'border-[#374151] text-white hover:bg-[#1F2430]'
                        : 'border-[#D1D5DB] text-[#374151] hover:bg-[#F3F4F6]'
                    }`}
                  >
                    <ChevronLeft className="w-4 h-4" aria-hidden="true" />
                    Previous
                  </button>
                  <span className="font-mono text-xs opacity-70 tabular-nums">
                    {currentIdx + 1} / {playlist.length}
                  </span>
                  <button
                    type="button"
                    onClick={goNext}
                    className={`inline-flex items-center gap-1 px-3.5 py-2 rounded-lg border text-xs font-semibold cursor-pointer ${
                      premiereMode
                        ? 'border-[#374151] text-white hover:bg-[#1F2430]'
                        : 'border-[#D1D5DB] text-[#374151] hover:bg-[#F3F4F6]'
                    }`}
                  >
                    Next
                    <ChevronRight className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>
              )}
            </div>

            {/* Reflection & Metadata Strip */}
            <div
              className={`pt-5 border-t grid grid-cols-1 md:grid-cols-12 gap-6 ${
                premiereMode ? 'border-[#272B36]' : 'border-[#E5E7EB]'
              }`}
            >
              <div className="md:col-span-7">
                <p className="text-xs font-medium opacity-70">
                  Talk Reflection · “How does {episode.characterName} feel?”
                </p>
                <p className="mt-1.5 text-sm leading-relaxed">{episode.reflectionNote}</p>
              </div>
              <dl className="md:col-span-5 grid grid-cols-2 gap-3 text-xs">
                <div>
                  <dt className="opacity-65">Feeling Tagged</dt>
                  <dd className="mt-0.5 font-semibold" style={{ color: feelingMeta.colorHex }}>
                    {feelingMeta.label}
                  </dd>
                </div>
                <div>
                  <dt className="opacity-65">Child Role</dt>
                  <dd className="mt-0.5 font-semibold">{roleMeta.label}</dd>
                </div>
                <div>
                  <dt className="opacity-65">Template</dt>
                  <dd className="mt-0.5 font-semibold">{templateMeta.title}</dd>
                </div>
                <div>
                  <dt className="opacity-65">Feeling Naming</dt>
                  <dd className="mt-0.5 font-semibold">
                    {formatLearningStatusLabel(episode.learningStatus)}
                  </dd>
                </div>
              </dl>
            </div>
          </div>
        ) : (
          /* Printable Parent Take-Home QR Card */
          <div className="p-6 sm:p-8 bg-white text-[#111318]">
            <div className="max-w-xl mx-auto rounded-2xl border border-[#D1D5DB] p-6 sm:p-8 grid grid-cols-1 sm:grid-cols-12 gap-6 items-center">
              <div className="sm:col-span-5 flex flex-col items-center">
                <svg
                  viewBox="0 0 21 21"
                  className="w-40 h-40 p-2 bg-white border border-[#E5E7EB] rounded-xl"
                  role="img"
                  aria-label={`QR code for ${episode.title}`}
                >
                  <rect width="21" height="21" fill="#FFFFFF" />
                  {qrMatrix.map((row, rIdx) =>
                    row.map((cell, cIdx) =>
                      cell ? (
                        <rect
                          key={`${rIdx}-${cIdx}`}
                          x={cIdx}
                          y={rIdx}
                          width="1"
                          height="1"
                          fill="#111318"
                        />
                      ) : null
                    )
                  )}
                </svg>
                <p className="mt-2 font-mono text-[11px] text-[#6B7280]">
                  LOCAL PASS · EP-{String(episode.episodeNumber).padStart(2, '0')}
                </p>
              </div>

              <div className="sm:col-span-7 space-y-2.5">
                <p className="text-xs font-semibold text-[#1D4ED8]">
                  Feelings Studio · Parent Take-Home Card
                </p>
                <h3 className="font-display text-2xl font-bold text-[#111318]">{episode.title}</h3>
                <p className="text-xs text-[#525866]">
                  {episode.seriesTitle} · Character: {episode.characterName} ·{' '}
                  {calculateClipDurationSeconds(episode.frameCount, episode.fps)}s stop-motion
                </p>
                <p className="text-sm text-[#374151] leading-relaxed pt-2 border-t border-[#E5E7EB]">
                  “{episode.reflectionNote}”
                </p>
                <p className="text-[11px] text-[#6B7280] pt-1">
                  Privacy verified: hands & clay only · Consent initials: {episode.guardianInitials} ·
                  Stored on local school device.
                </p>
              </div>
            </div>

            <div className="mt-6 flex justify-center gap-3 no-print">
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#111318] text-white text-sm font-semibold hover:bg-[#272A34] cursor-pointer"
              >
                <Printer className="w-4 h-4" aria-hidden="true" />
                Print Take-Home Card
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
