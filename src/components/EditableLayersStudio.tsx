import { useCallback, useEffect, useMemo, useState } from 'react';
import DOMPurify from 'dompurify';
import {
  ArrowDown,
  ArrowUp,
  Download,
  Eye,
  EyeOff,
  Layers,
  Loader2,
  RotateCcw,
  Save,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import { useAdultAuth } from './AdultAuthContext';
import { AdultPrivacyGate } from './AdultPrivacyGate';
import {
  deleteLayeredDesignApi,
  generateSvgLayersAiApi,
  listSavedLayersApi,
  saveLayeredDesignApi,
  updateLayeredDesignApi,
  type SavedLayeredDesign,
} from '../lib/adultApiClient';
import {
  STARTER_LAYERED_SCENE_SVG,
  inspectSvgMarkup,
  moveSvgLayerOrder,
  stripUnsafeSvgMarkup,
  toggleSvgLayerVisibility,
  updateSvgLayerFillColor,
  updateSvgTextElement,
} from '../lib/svgLayersLogic';

export function EditableLayersStudio() {
  const { user, sessionToken } = useAdultAuth();
  const [svgXml, setSvgXml] = useState<string>(STARTER_LAYERED_SCENE_SVG);
  const [title, setTitle] = useState<string>('Brave Clay Garden');
  const [prompt, setPrompt] = useState<string>(
    'A cheerful clay fox and colorful Duplo bridge under a warm sun with story banner text'
  );
  const [modelMode, setModelMode] = useState<'standard' | 'nano-banana-3'>('standard');
  const [modelUsed, setModelUsed] = useState<string>('starter-scene');
  const [activeDesignId, setActiveDesignId] = useState<number | null>(null);
  const [savedDesigns, setSavedDesigns] = useState<SavedLayeredDesign[]>([]);

  const [generating, setGenerating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [loadingList, setLoadingList] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [noticeMsg, setNoticeMsg] = useState<string | null>(null);
  const [showAuthModal, setShowAuthModal] = useState(false);

  const sanitizedSvg = useMemo(
    () => DOMPurify.sanitize(svgXml, { USE_PROFILES: { svg: true } }),
    [svgXml]
  );

  const inspected = useMemo(() => inspectSvgMarkup(sanitizedSvg), [sanitizedSvg]);

  const loadSavedDesigns = useCallback(async () => {
    if (!sessionToken) return;
    setLoadingList(true);
    try {
      const designs = await listSavedLayersApi(sessionToken);
      setSavedDesigns(designs);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not load saved scenes.');
    } finally {
      setLoadingList(false);
    }
  }, [sessionToken]);

  useEffect(() => {
    if (sessionToken && user) {
      setShowAuthModal(false);
      void loadSavedDesigns();
    } else {
      setSavedDesigns([]);
    }
  }, [sessionToken, user, loadSavedDesigns]);

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setNoticeMsg(null);
    if (!sessionToken) {
      setShowAuthModal(true);
      return;
    }
    if (!prompt.trim()) {
      setErrorMsg('Please describe the layered illustration you want to generate.');
      return;
    }

    setGenerating(true);
    try {
      const res = await generateSvgLayersAiApi(sessionToken, {
        prompt: prompt.trim(),
        mode: modelMode,
      });
      setSvgXml(res.svgXml);
      setModelUsed(res.modelUsed);
      setActiveDesignId(null);
      setTitle(prompt.trim().slice(0, 42) || 'AI Layered Scene');
      setNoticeMsg(`Generated ${res.layerCount} editable layers using ${res.modelUsed}.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not generate layered SVG.');
    } finally {
      setGenerating(false);
    }
  };

  const handleSaveToCloud = async () => {
    setErrorMsg(null);
    setNoticeMsg(null);
    if (!sessionToken) {
      setShowAuthModal(true);
      return;
    }

    setSaving(true);
    try {
      if (activeDesignId !== null) {
        const updated = await updateLayeredDesignApi(sessionToken, activeDesignId, {
          title: title.trim() || 'Updated Layered Scene',
          svgXml,
        });
        setSavedDesigns((prev) => prev.map((d) => (d.id === updated.id ? updated : d)));
        setNoticeMsg('Updated layered scene in your cloud library.');
      } else {
        const created = await saveLayeredDesignApi(sessionToken, {
          title: title.trim() || 'Untitled Layered Scene',
          prompt: prompt.trim() || 'Custom layered scene',
          svgXml,
          modelUsed,
        });
        setActiveDesignId(created.id);
        setSavedDesigns((prev) => [created, ...prev]);
        setNoticeMsg('Saved layered scene to your account.');
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not save layered design.');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteDesign = async (id: number) => {
    if (!sessionToken) return;
    setErrorMsg(null);
    try {
      await deleteLayeredDesignApi(sessionToken, id);
      setSavedDesigns((prev) => prev.filter((d) => d.id !== id));
      if (activeDesignId === id) {
        setActiveDesignId(null);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not delete scene.');
    }
  };

  const handleUploadSvg = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setErrorMsg(null);
    if (file.size > 500_000) {
      setErrorMsg('SVG file must be under 500 KB.');
      return;
    }
    const text = await file.text();
    const cleaned = stripUnsafeSvgMarkup(text);
    if (!cleaned) {
      setErrorMsg('Please select a valid .svg file containing <svg> markup.');
      return;
    }
    setSvgXml(cleaned);
    setTitle(file.name.replace(/\.svg$/i, '').slice(0, 50) || 'Imported Vector');
    setModelUsed('imported-svg');
    setActiveDesignId(null);
    setNoticeMsg('Imported SVG layers ready for editing.');
  };

  const handleExportSvg = () => {
    const blob = new Blob([sanitizedSvg], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${(title || 'feelings-layers').toLowerCase().replace(/[^a-z0-9]+/g, '-')}.svg`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="max-w-[1280px] mx-auto px-5 sm:px-8 py-10 space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-[#E5E7EB] pb-6">
        <div>
          <p className="text-sm font-semibold text-[#1D4ED8] flex items-center gap-2">
            <Layers className="w-4 h-4" aria-hidden="true" />
            Editable Vector Layers Studio
          </p>
          <h1 className="mt-1 font-display text-3xl sm:text-4xl font-bold text-[#111318]">
            Create & Remix Layered Scenes
          </h1>
          <p className="mt-2 text-sm text-[#4B5563] max-w-2xl">
            Generate multi-layer SVG illustrations, toggle individual groups, reorder depth, edit
            story banner text live, and save revisions to your account.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {!user ? (
            <button
              type="button"
              onClick={() => setShowAuthModal(true)}
              className="px-4 py-2.5 text-sm font-semibold text-white bg-[#1D4ED8] rounded-xl hover:bg-[#1E40AF] cursor-pointer"
            >
              Sign In to Generate & Save
            </button>
          ) : (
            <span className="px-3.5 py-2 rounded-xl bg-[#EFF6FF] border border-[#BFDBFE] text-xs font-semibold text-[#1E40AF]">
              Signed in as {user.displayName}
            </span>
          )}
          <button
            type="button"
            onClick={handleExportSvg}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-[#111318] bg-white border border-[#D1D5DB] rounded-xl hover:bg-[#F3F4F6] cursor-pointer"
          >
            <Download className="w-4 h-4" aria-hidden="true" />
            Export .SVG
          </button>
        </div>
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

      {/* Prompt + Generation Bar */}
      <form
        onSubmit={handleGenerate}
        className="p-5 sm:p-6 rounded-2xl bg-white border border-[#E5E7EB] space-y-4"
      >
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-end">
          <div className="lg:col-span-7">
            <label htmlFor="layers-prompt" className="block text-sm font-semibold text-[#111318] mb-1.5">
              Describe your layered scene
            </label>
            <input
              id="layers-prompt"
              type="text"
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder="e.g. A cozy clay dragon sitting on pastel Lego hills with a welcome sign"
              className="w-full px-4 py-2.5 rounded-xl border border-[#D1D5DB] text-sm text-[#111318] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]"
            />
          </div>

          <div className="lg:col-span-3">
            <label htmlFor="layers-model-mode" className="block text-sm font-semibold text-[#111318] mb-1.5">
              Generator Mode
            </label>
            <select
              id="layers-model-mode"
              value={modelMode}
              onChange={(e) =>
                setModelMode(e.target.value === 'nano-banana-3' ? 'nano-banana-3' : 'standard')
              }
              className="w-full px-3.5 py-2.5 rounded-xl border border-[#D1D5DB] bg-white text-sm text-[#111318]"
            >
              <option value="standard">Gemini 4 Vector Layers</option>
              <option value="nano-banana-3">Nano Banana 3 SVG (Paid Key)</option>
            </select>
          </div>

          <div className="lg:col-span-2">
            <button
              type="submit"
              disabled={generating}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-[#1D4ED8] rounded-xl hover:bg-[#1E40AF] disabled:opacity-60 cursor-pointer"
            >
              {generating ? (
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
              ) : (
                <Sparkles className="w-4 h-4" aria-hidden="true" />
              )}
              {generating ? 'Generating...' : 'Generate'}
            </button>
          </div>
        </div>
      </form>

      {/* Main Editor Split: Canvas Preview + Layer Inspector */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 space-y-4">
          <div className="p-4 sm:p-5 rounded-2xl bg-white border border-[#E5E7EB]">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
              <div className="flex-1 min-w-[200px]">
                <label htmlFor="design-title" className="sr-only">
                  Scene title
                </label>
                <input
                  id="design-title"
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="w-full px-3 py-1.5 rounded-lg border border-[#E5E7EB] font-display text-lg font-bold text-[#111318]"
                />
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#D1D5DB] text-xs font-semibold text-[#374151] hover:bg-[#F9FAFB] cursor-pointer">
                  <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                  Import SVG
                  <input
                    type="file"
                    accept=".svg,image/svg+xml"
                    onChange={handleUploadSvg}
                    className="sr-only"
                  />
                </label>

                <button
                  type="button"
                  onClick={() => {
                    setSvgXml(STARTER_LAYERED_SCENE_SVG);
                    setTitle('Brave Clay Garden');
                    setModelUsed('starter-scene');
                    setActiveDesignId(null);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#D1D5DB] text-xs font-semibold text-[#374151] hover:bg-[#F9FAFB] cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                  Reset
                </button>

                <button
                  type="button"
                  onClick={handleSaveToCloud}
                  disabled={saving}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#111318] text-white text-xs font-semibold hover:bg-[#272A34] disabled:opacity-60 cursor-pointer"
                >
                  {saving ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                  ) : (
                    <Save className="w-3.5 h-3.5" aria-hidden="true" />
                  )}
                  {activeDesignId !== null ? 'Update Cloud' : 'Save to Cloud'}
                </button>
              </div>
            </div>

            <div
              data-testid="svg-layers-canvas"
              className="w-full aspect-[16/10] rounded-xl border border-[#E5E7EB] bg-[#F8FAFC] overflow-hidden flex items-center justify-center p-2"
            >
              <div
                className="w-full h-full [&>svg]:w-full [&>svg]:h-full [&>svg]:max-h-full"
                dangerouslySetInnerHTML={{ __html: sanitizedSvg }}
              />
            </div>
          </div>
        </div>

        {/* Inspector Panel */}
        <div className="lg:col-span-5 space-y-5">
          <div className="p-5 rounded-2xl bg-white border border-[#E5E7EB] space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-bold text-[#111318]">
                Layers ({inspected.layers.length})
              </h2>
              <span className="text-xs text-[#6B7280]">Back to Front</span>
            </div>

            {inspected.layers.length === 0 ? (
              <p className="text-sm text-[#6B7280]">
                No &lt;g&gt; layer groups detected in this SVG yet.
              </p>
            ) : (
              <ul className="space-y-2.5">
                {inspected.layers.map((layer) => (
                  <li
                    key={`${layer.id}-${layer.index}`}
                    className="flex items-center justify-between gap-3 p-3 rounded-xl border border-[#E5E7EB] bg-[#FAFAFB]"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <input
                        type="color"
                        aria-label={`Color for ${layer.label}`}
                        value={layer.primaryFill}
                        onChange={(e) =>
                          setSvgXml((prev) =>
                            updateSvgLayerFillColor(prev, layer.index, e.target.value)
                          )
                        }
                        className="w-7 h-7 rounded cursor-pointer border border-[#D1D5DB] bg-white shrink-0"
                      />
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-[#111318] truncate">
                          {layer.label}
                        </p>
                        <p className="text-xs text-[#6B7280]">{layer.elementCount} shapes</p>
                      </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        aria-label={`Move ${layer.label} backward`}
                        disabled={layer.index === 0}
                        onClick={() =>
                          setSvgXml((prev) => moveSvgLayerOrder(prev, layer.index, 'up'))
                        }
                        className="p-1.5 rounded-lg border border-[#E5E7EB] bg-white text-[#374151] hover:bg-[#F3F4F6] disabled:opacity-40 cursor-pointer"
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        aria-label={`Move ${layer.label} forward`}
                        disabled={layer.index === inspected.layers.length - 1}
                        onClick={() =>
                          setSvgXml((prev) => moveSvgLayerOrder(prev, layer.index, 'down'))
                        }
                        className="p-1.5 rounded-lg border border-[#E5E7EB] bg-white text-[#374151] hover:bg-[#F3F4F6] disabled:opacity-40 cursor-pointer"
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        aria-label={layer.visible ? `Hide ${layer.label}` : `Show ${layer.label}`}
                        onClick={() =>
                          setSvgXml((prev) => toggleSvgLayerVisibility(prev, layer.index))
                        }
                        className={`p-1.5 rounded-lg border cursor-pointer ${
                          layer.visible
                            ? 'border-[#BFDBFE] bg-[#EFF6FF] text-[#1D4ED8]'
                            : 'border-[#E5E7EB] bg-white text-[#9CA3AF]'
                        }`}
                      >
                        {layer.visible ? (
                          <Eye className="w-3.5 h-3.5" />
                        ) : (
                          <EyeOff className="w-3.5 h-3.5" />
                        )}
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {inspected.texts.length > 0 && (
            <div className="p-5 rounded-2xl bg-white border border-[#E5E7EB] space-y-3">
              <h2 className="font-display text-lg font-bold text-[#111318]">
                Live Text Labels
              </h2>
              {inspected.texts.map((node) => (
                <div key={node.index}>
                  <label
                    htmlFor={`svg-text-edit-${node.index}`}
                    className="block text-xs font-medium text-[#6B7280] mb-1"
                  >
                    Text in {node.layerId}
                  </label>
                  <input
                    id={`svg-text-edit-${node.index}`}
                    type="text"
                    value={node.text}
                    onChange={(e) =>
                      setSvgXml((prev) => updateSvgTextElement(prev, node.index, e.target.value))
                    }
                    className="w-full px-3 py-2 rounded-lg border border-[#D1D5DB] text-sm text-[#111318]"
                  />
                </div>
              ))}
            </div>
          )}

          {/* Saved Cloud Library */}
          <div className="p-5 rounded-2xl bg-white border border-[#E5E7EB] space-y-3">
            <h2 className="font-display text-lg font-bold text-[#111318]">
              Saved Layered Scenes
            </h2>
            {!user ? (
              <p className="text-sm text-[#6B7280]">
                Sign in to save your layered artwork and revisit edits across sessions.
              </p>
            ) : loadingList ? (
              <p className="text-sm text-[#6B7280]">Loading your saved designs...</p>
            ) : savedDesigns.length === 0 ? (
              <p className="text-sm text-[#6B7280]">
                No saved scenes yet. Click “Save to Cloud” above to store your artwork.
              </p>
            ) : (
              <ul className="space-y-2">
                {savedDesigns.map((design) => (
                  <li
                    key={design.id}
                    className="flex items-center justify-between gap-2 p-2.5 rounded-xl border border-[#E5E7EB] hover:bg-[#FAFAFB]"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setSvgXml(design.svgXml);
                        setTitle(design.title);
                        setPrompt(design.prompt);
                        setModelUsed(design.modelUsed);
                        setActiveDesignId(design.id);
                      }}
                      className="text-left flex-1 min-w-0 cursor-pointer"
                    >
                      <p className="text-sm font-semibold text-[#111318] truncate">
                        {design.title}
                      </p>
                      <p className="text-xs text-[#6B7280] truncate">{design.modelUsed}</p>
                    </button>
                    <button
                      type="button"
                      aria-label={`Delete ${design.title}`}
                      onClick={() => handleDeleteDesign(design.id)}
                      className="p-1.5 rounded-lg text-[#991B1B] hover:bg-[#FEF2F2] cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </li>
                ))}
              </ul>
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
