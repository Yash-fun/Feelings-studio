import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Download,
  Film,
  Loader2,
  Play,
  Save,
  Sparkles,
  Trash2,
  Upload,
  Wand2,
} from 'lucide-react';
import { useAdultAuth } from './AdultAuthContext';
import { AdultPrivacyGate } from './AdultPrivacyGate';
import {
  animateImageAiApi,
  deleteVideoAnimationApi,
  listSavedVideosApi,
  saveVideoAnimationApi,
  type SavedVideoAnimation,
} from '../lib/adultApiClient';

type MotionPresetId = 'gentle-breeze' | 'clay-zoom' | 'storybook-pan' | 'bouncy-joy';

const MOTION_PRESETS: Array<{ id: MotionPresetId; label: string; promptHint: string }> = [
  {
    id: 'gentle-breeze',
    label: 'Gentle Breeze',
    promptHint: 'Soft sunlight shimmers and a gentle breeze ripples warmly through the scene.',
  },
  {
    id: 'clay-zoom',
    label: 'Storybook Zoom',
    promptHint: 'Smooth cinematic push-in toward the clay hero with cozy depth motion.',
  },
  {
    id: 'storybook-pan',
    label: 'Stage Pan',
    promptHint: 'Calm left-to-right camera pan across the handcrafted tabletop set.',
  },
  {
    id: 'bouncy-joy',
    label: 'Happy Bounce',
    promptHint: 'Cheerful subtle bounce and twinkling paper highlights bring the scene alive.',
  },
];

function createSampleClayFrameDataUrl(): string {
  const canvas = document.createElement('canvas');
  canvas.width = 960;
  canvas.height = 540;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  const sky = ctx.createLinearGradient(0, 0, 0, 540);
  sky.addColorStop(0, '#DBEAFE');
  sky.addColorStop(1, '#FEF9C3');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, 960, 540);

  // Sun
  ctx.fillStyle = '#FACC15';
  ctx.beginPath();
  ctx.arc(780, 120, 62, 0, Math.PI * 2);
  ctx.fill();

  // Rolling paper hills
  ctx.fillStyle = '#86EFAC';
  ctx.beginPath();
  ctx.moveTo(0, 380);
  ctx.quadraticCurveTo(260, 290, 520, 370);
  ctx.quadraticCurveTo(760, 440, 960, 350);
  ctx.lineTo(960, 540);
  ctx.lineTo(0, 540);
  ctx.closePath();
  ctx.fill();

  // Clay character
  ctx.fillStyle = '#FB923C';
  ctx.beginPath();
  ctx.ellipse(460, 345, 72, 84, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.arc(435, 320, 16, 0, Math.PI * 2);
  ctx.arc(485, 320, 16, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#111318';
  ctx.beginPath();
  ctx.arc(437, 320, 7, 0, Math.PI * 2);
  ctx.arc(483, 320, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#7C2D12';
  ctx.lineWidth = 6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(460, 345, 24, 0.2, Math.PI - 0.2);
  ctx.stroke();

  return canvas.toDataURL('image/png');
}

export function AnimateVideoStudio() {
  const { user, sessionToken } = useAdultAuth();
  const [imageDataUrl, setImageDataUrl] = useState<string>('');
  const [imageMime, setImageMime] = useState<'image/png' | 'image/jpeg' | 'image/webp'>('image/png');
  const [aspectRatio, setAspectRatio] = useState<'16:9' | '9:16'>('16:9');
  const [preset, setPreset] = useState<MotionPresetId>('gentle-breeze');
  const [title, setTitle] = useState<string>('Clay Friend Motion Clip');
  const [prompt, setPrompt] = useState<string>(MOTION_PRESETS[0].promptHint);

  const [videoUrl, setVideoUrl] = useState<string>('');
  const [renderingLocal, setRenderingLocal] = useState(false);
  const [generatingAi, setGeneratingAi] = useState(false);
  const [saving, setSaving] = useState(false);
  const [savedVideos, setSavedVideos] = useState<SavedVideoAnimation[]>([]);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [noticeMsg, setNoticeMsg] = useState<string | null>(null);
  const [showAuthModal, setShowAuthModal] = useState(false);

  const renderCanvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    setImageDataUrl(createSampleClayFrameDataUrl());
  }, []);

  const loadSavedVideos = useCallback(async () => {
    if (!sessionToken) return;
    try {
      const list = await listSavedVideosApi(sessionToken);
      setSavedVideos(list);
    } catch {
      // Non-fatal on mount
    }
  }, [sessionToken]);

  useEffect(() => {
    if (sessionToken && user) {
      setShowAuthModal(false);
      void loadSavedVideos();
    } else {
      setSavedVideos([]);
    }
  }, [sessionToken, user, loadSavedVideos]);

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setErrorMsg(null);
    if (
      file.type !== 'image/png' &&
      file.type !== 'image/jpeg' &&
      file.type !== 'image/webp'
    ) {
      setErrorMsg('Please upload a PNG, JPEG, or WebP image.');
      return;
    }
    if (file.size > 6 * 1024 * 1024) {
      setErrorMsg('Image file must be under 6 MB.');
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setImageDataUrl(reader.result);
        setImageMime(file.type as 'image/png' | 'image/jpeg' | 'image/webp');
        setTitle(file.name.replace(/\.[^.]+$/, '').slice(0, 50) || 'Animated Story Clip');
      }
    };
    reader.readAsDataURL(file);
  };

  const handleRenderInstantMotion = async () => {
    if (!imageDataUrl) {
      setErrorMsg('Please upload or pick a starting image first.');
      return;
    }
    setErrorMsg(null);
    setNoticeMsg(null);

    const canvas = renderCanvasRef.current;
    if (!canvas || typeof MediaRecorder === 'undefined' || !canvas.captureStream) {
      setErrorMsg('Video recording is not supported in this browser.');
      return;
    }

    setRenderingLocal(true);
    try {
      const img = new Image();
      img.src = imageDataUrl;
      await new Promise<void>((resolve, reject) => {
        img.onload = () => resolve();
        img.onerror = () => reject(new Error('Could not decode uploaded image.'));
      });

      canvas.width = aspectRatio === '9:16' ? 540 : 960;
      canvas.height = aspectRatio === '9:16' ? 960 : 540;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Canvas 2D unavailable.');

      const stream = canvas.captureStream(30);
      const mimeType = MediaRecorder.isTypeSupported('video/webm;codecs=vp9')
        ? 'video/webm;codecs=vp9'
        : 'video/webm';
      const recorder = new MediaRecorder(stream, { mimeType });
      const chunks: Blob[] = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunks.push(ev.data);
      };

      const done = new Promise<string>((resolve) => {
        recorder.onstop = () => {
          const blob = new Blob(chunks, { type: 'video/webm' });
          const reader = new FileReader();
          reader.onloadend = () => {
            resolve(typeof reader.result === 'string' ? reader.result : '');
          };
          reader.readAsDataURL(blob);
        };
      });

      recorder.start();
      const totalFrames = 90; // 3 seconds at 30fps
      for (let f = 0; f < totalFrames; f++) {
        const t = f / totalFrames;
        ctx.clearRect(0, 0, canvas.width, canvas.height);

        const baseScale = Math.max(canvas.width / img.width, canvas.height / img.height);
        let zoom = 1.04;
        let dx = 0;
        let dy = 0;

        if (preset === 'clay-zoom') {
          zoom = 1 + t * 0.14;
        } else if (preset === 'storybook-pan') {
          zoom = 1.12;
          dx = (t - 0.5) * 48;
        } else if (preset === 'bouncy-joy') {
          zoom = 1.05 + Math.sin(t * Math.PI * 4) * 0.03;
          dy = Math.sin(t * Math.PI * 4) * 10;
        } else {
          zoom = 1.04 + Math.sin(t * Math.PI * 2) * 0.02;
          dx = Math.sin(t * Math.PI * 2) * 14;
        }

        const drawW = img.width * baseScale * zoom;
        const drawH = img.height * baseScale * zoom;
        const drawX = (canvas.width - drawW) / 2 + dx;
        const drawY = (canvas.height - drawH) / 2 + dy;
        ctx.drawImage(img, drawX, drawY, drawW, drawH);

        // Soft animated sparkle overlay
        ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
        for (let s = 0; s < 5; s++) {
          const sx = ((s * 193 + f * 6) % canvas.width);
          const sy = ((s * 127 + Math.sin(t * 6 + s) * 28 + 80) % canvas.height);
          ctx.beginPath();
          ctx.arc(sx, sy, 3.5, 0, Math.PI * 2);
          ctx.fill();
        }

        await new Promise((r) => setTimeout(r, 30));
      }

      recorder.stop();
      const recordedDataUrl = await done;
      if (recordedDataUrl) {
        setVideoUrl(recordedDataUrl);
        setNoticeMsg('Rendered 3-second animated motion clip ready to play and save.');
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not render motion video.');
    } finally {
      setRenderingLocal(false);
    }
  };

  const handleAnimateWithOmniFlash = async () => {
    setErrorMsg(null);
    setNoticeMsg(null);
    if (!sessionToken) {
      setShowAuthModal(true);
      return;
    }
    if (!imageDataUrl) {
      setErrorMsg('Please upload or choose a starting frame image first.');
      return;
    }

    setGeneratingAi(true);
    try {
      const res = await animateImageAiApi(sessionToken, {
        imageBase64: imageDataUrl,
        mimeType: imageMime,
        prompt: prompt.trim(),
        aspectRatio,
      });
      setVideoUrl(res.videoDataUrl);
      setNoticeMsg('Generated AI video clip with Omni Flash.');
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Omni Flash video generation failed. Please check Settings > Secrets.'
      );
    } finally {
      setGeneratingAi(false);
    }
  };

  const handleSaveClip = async () => {
    if (!videoUrl) return;
    setErrorMsg(null);
    if (!sessionToken) {
      setShowAuthModal(true);
      return;
    }

    setSaving(true);
    try {
      const saved = await saveVideoAnimationApi(sessionToken, {
        title: title.trim() || 'Animated Story Clip',
        prompt: prompt.trim() || 'Motion clip',
        aspectRatio,
        motionPreset: preset,
        videoUrl,
        posterDataUrl: imageDataUrl,
      });
      setSavedVideos((prev) => [saved, ...prev]);
      setNoticeMsg('Saved animated video clip to your account.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not save animated video.');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteSaved = async (id: number) => {
    if (!sessionToken) return;
    try {
      await deleteVideoAnimationApi(sessionToken, id);
      setSavedVideos((prev) => prev.filter((v) => v.id !== id));
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not delete video.');
    }
  };

  return (
    <div className="max-w-[1280px] mx-auto px-5 sm:px-8 py-10 space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-[#E5E7EB] pb-6">
        <div>
          <p className="text-sm font-semibold text-[#1D4ED8] flex items-center gap-2">
            <Film className="w-4 h-4" aria-hidden="true" />
            Animate Images into Video
          </p>
          <h1 className="mt-1 font-display text-3xl sm:text-4xl font-bold text-[#111318]">
            Bring Story Frames to Life
          </h1>
          <p className="mt-2 text-sm text-[#4B5563] max-w-2xl">
            Upload a clay snapshot or artwork, select 16:9 landscape or 9:16 portrait framing,
            and render smooth motion clips or generate AI video with Omni Flash.
          </p>
        </div>

        {!user ? (
          <button
            type="button"
            onClick={() => setShowAuthModal(true)}
            className="px-4 py-2.5 text-sm font-semibold text-white bg-[#1D4ED8] rounded-xl hover:bg-[#1E40AF] cursor-pointer"
          >
            Sign In for AI Video & Cloud Save
          </button>
        ) : (
          <span className="px-3.5 py-2 rounded-xl bg-[#EFF6FF] border border-[#BFDBFE] text-xs font-semibold text-[#1E40AF]">
            Signed in as {user.displayName}
          </span>
        )}
      </div>

      {errorMsg && (
        <div
          role="alert"
          className="px-4 py-3 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-sm font-medium text-[#991B1B]"
        >
          {errorMsg}
        </div>
      )}

      {noticeMsg && (
        <div
          role="status"
          className="px-4 py-3 rounded-xl bg-[#ECFDF5] border border-[#A7F3D0] text-sm font-medium text-[#065F46]"
        >
          {noticeMsg}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Controls Column */}
        <div className="lg:col-span-5 p-6 rounded-2xl bg-white border border-[#E5E7EB] space-y-5">
          <div>
            <label htmlFor="video-title" className="block text-sm font-semibold text-[#111318] mb-1.5">
              Clip Title
            </label>
            <input
              id="video-title"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-[#D1D5DB] text-sm text-[#111318]"
            />
          </div>

          <div>
            <span className="block text-sm font-semibold text-[#111318] mb-2">
              1. Starting Image Frame
            </span>
            <div className="flex flex-wrap items-center gap-2.5">
              <label className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-[#D1D5DB] bg-[#FAFAFB] text-sm font-semibold text-[#111318] hover:bg-[#F3F4F6] cursor-pointer">
                <Upload className="w-4 h-4 text-[#1D4ED8]" aria-hidden="true" />
                Upload PNG / JPEG
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={handleImageUpload}
                  className="sr-only"
                />
              </label>
              <button
                type="button"
                onClick={() => {
                  setImageDataUrl(createSampleClayFrameDataUrl());
                  setImageMime('image/png');
                }}
                className="px-3.5 py-2.5 rounded-xl border border-[#E5E7EB] text-xs font-semibold text-[#4B5563] hover:bg-[#F3F4F6] cursor-pointer"
              >
                Use Sample Clay Scene
              </button>
            </div>
          </div>

          <div>
            <span className="block text-sm font-semibold text-[#111318] mb-2">
              2. Video Aspect Ratio
            </span>
            <div className="grid grid-cols-2 gap-3">
              {(['16:9', '9:16'] as const).map((ratio) => (
                <button
                  key={ratio}
                  type="button"
                  onClick={() => setAspectRatio(ratio)}
                  className={`py-2.5 px-3 rounded-xl border text-sm font-semibold cursor-pointer ${
                    aspectRatio === ratio
                      ? 'bg-[#EFF6FF] border-[#1D4ED8] text-[#1D4ED8]'
                      : 'bg-white border-[#E5E7EB] text-[#4B5563] hover:bg-[#F9FAFB]'
                  }`}
                >
                  {ratio === '16:9' ? '16:9 Landscape' : '9:16 Portrait'}
                </button>
              ))}
            </div>
          </div>

          <div>
            <span className="block text-sm font-semibold text-[#111318] mb-2">
              3. Motion Style
            </span>
            <div className="grid grid-cols-2 gap-2">
              {MOTION_PRESETS.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setPreset(item.id);
                    setPrompt(item.promptHint);
                  }}
                  className={`py-2 px-3 rounded-xl border text-xs font-semibold text-left cursor-pointer ${
                    preset === item.id
                      ? 'bg-[#EFF6FF] border-[#1D4ED8] text-[#1D4ED8]'
                      : 'bg-white border-[#E5E7EB] text-[#4B5563] hover:bg-[#F9FAFB]'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label htmlFor="video-prompt" className="block text-sm font-semibold text-[#111318] mb-1.5">
              Motion Prompt
            </label>
            <textarea
              id="video-prompt"
              rows={3}
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-[#D1D5DB] text-sm text-[#111318]"
            />
          </div>

          <div className="space-y-2.5 pt-2">
            <button
              type="button"
              disabled={renderingLocal || generatingAi}
              onClick={handleRenderInstantMotion}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-[#111318] text-white text-sm font-semibold hover:bg-[#272A34] disabled:opacity-60 cursor-pointer"
            >
              {renderingLocal ? (
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
              ) : (
                <Wand2 className="w-4 h-4" aria-hidden="true" />
              )}
              {renderingLocal ? 'Rendering Motion Clip...' : 'Render Instant Motion Video'}
            </button>

            <button
              type="button"
              disabled={generatingAi || renderingLocal}
              onClick={handleAnimateWithOmniFlash}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-[#1D4ED8] text-white text-sm font-semibold hover:bg-[#1E40AF] disabled:opacity-60 cursor-pointer"
            >
              {generatingAi ? (
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
              ) : (
                <Sparkles className="w-4 h-4" aria-hidden="true" />
              )}
              {generatingAi ? 'Generating AI Video...' : 'Animate with Omni Flash AI (Paid Key)'}
            </button>
          </div>
        </div>

        {/* Preview & Saved Clips Column */}
        <div className="lg:col-span-7 space-y-6">
          <div className="p-5 rounded-2xl bg-white border border-[#E5E7EB] space-y-4">
            <div className="flex items-center justify-between gap-3">
              <h2 className="font-display text-lg font-bold text-[#111318]">
                {videoUrl ? 'Animated Video Preview' : 'Starting Frame Preview'}
              </h2>
              {videoUrl && (
                <div className="flex items-center gap-2">
                  <a
                    href={videoUrl}
                    download={`${(title || 'clip').toLowerCase().replace(/[^a-z0-9]+/g, '-')}.webm`}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#D1D5DB] text-xs font-semibold text-[#111318] hover:bg-[#F3F4F6]"
                  >
                    <Download className="w-3.5 h-3.5" aria-hidden="true" />
                    Download
                  </a>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={handleSaveClip}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#1D4ED8] text-white text-xs font-semibold hover:bg-[#1E40AF] disabled:opacity-60 cursor-pointer"
                  >
                    <Save className="w-3.5 h-3.5" aria-hidden="true" />
                    {saving ? 'Saving...' : 'Save Clip'}
                  </button>
                </div>
              )}
            </div>

            <div
              className={`w-full mx-auto rounded-xl overflow-hidden border border-[#E5E7EB] bg-[#0F172A] flex items-center justify-center ${
                aspectRatio === '9:16' ? 'max-w-[320px] aspect-[9/16]' : 'aspect-video'
              }`}
            >
              {videoUrl ? (
                <video
                  src={videoUrl}
                  controls
                  autoPlay
                  loop
                  playsInline
                  className="w-full h-full object-contain"
                />
              ) : imageDataUrl ? (
                <img
                  src={imageDataUrl}
                  alt="Starting frame ready for animation"
                  className="w-full h-full object-contain"
                />
              ) : null}
            </div>
            <canvas ref={renderCanvasRef} className="hidden" aria-hidden="true" />
          </div>

          <div className="p-5 rounded-2xl bg-white border border-[#E5E7EB] space-y-3">
            <h2 className="font-display text-lg font-bold text-[#111318]">
              Saved Video Clips
            </h2>
            {!user ? (
              <p className="text-sm text-[#6B7280]">
                Sign in to save your animated videos and play them back anytime.
              </p>
            ) : savedVideos.length === 0 ? (
              <p className="text-sm text-[#6B7280]">
                No saved animations yet. Render or generate a clip above and click “Save Clip”.
              </p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {savedVideos.map((clip) => (
                  <div
                    key={clip.id}
                    className="p-3 rounded-xl border border-[#E5E7EB] bg-[#FAFAFB] flex items-center justify-between gap-2"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setVideoUrl(clip.videoUrl);
                        setTitle(clip.title);
                        setAspectRatio(clip.aspectRatio === '9:16' ? '9:16' : '16:9');
                      }}
                      className="flex items-center gap-2.5 text-left min-w-0 flex-1 cursor-pointer"
                    >
                      <span className="w-9 h-9 rounded-lg bg-[#EFF6FF] text-[#1D4ED8] flex items-center justify-center shrink-0">
                        <Play className="w-4 h-4" />
                      </span>
                      <span className="min-w-0">
                        <span className="block text-sm font-semibold text-[#111318] truncate">
                          {clip.title}
                        </span>
                        <span className="block text-xs text-[#6B7280]">
                          {clip.aspectRatio} · {clip.motionPreset}
                        </span>
                      </span>
                    </button>
                    <button
                      type="button"
                      aria-label={`Delete ${clip.title}`}
                      onClick={() => handleDeleteSaved(clip.id)}
                      className="p-1.5 rounded-lg text-[#991B1B] hover:bg-[#FEF2F2] cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {showAuthModal && !user && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4 overflow-y-auto">
          <div className="relative w-full max-w-2xl bg-white rounded-2xl shadow-2xl p-2">
            <button
              type="button"
              onClick={() => setShowAuthModal(false)}
              className="absolute top-4 right-4 px-3 py-1.5 text-xs font-semibold rounded-lg border border-[#E5E7EB] hover:bg-[#F3F4F6] cursor-pointer z-10"
            >
              Close
            </button>
            <AdultPrivacyGate />
          </div>
        </div>
      )}
    </div>
  );
}
