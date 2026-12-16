import { useState } from 'react';
import { Film, Play, Plus, Trash2, Tv } from 'lucide-react';
import type { EpisodeMetadata, EpisodeTemplateId, FeelingId } from '../types/studio';
import {
  FEELINGS,
  TEMPLATES,
  calculateClipDurationSeconds,
  filterEpisodes,
  getFeelingMeta,
  getRoleMeta,
  getTemplateMeta,
} from '../lib/studioLogic';

interface GalleryViewProps {
  episodes: EpisodeMetadata[];
  onPlayEpisode: (episode: EpisodeMetadata, premiereMode?: boolean) => void;
  onStartNewEpisode: () => void;
  onDeleteEpisode: (id: string) => void;
}

export function GalleryView({
  episodes,
  onPlayEpisode,
  onStartNewEpisode,
  onDeleteEpisode,
}: GalleryViewProps) {
  const [feelingFilter, setFeelingFilter] = useState<FeelingId | 'all'>('all');
  const [templateFilter, setTemplateFilter] = useState<EpisodeTemplateId | 'all'>('all');

  const visibleEpisodes = filterEpisodes(episodes, feelingFilter, templateFilter);

  return (
    <div className="max-w-[1280px] mx-auto px-5 sm:px-8 py-10 pb-20">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 pb-8 border-b border-[#E5E7EB]">
        <div>
          <p className="text-sm font-medium text-[#1D4ED8]">
            Docu-Series Wall · {episodes.length} {episodes.length === 1 ? 'Episode' : 'Episodes'}{' '}
            Saved on Device
          </p>
          <h1 className="mt-2 font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#111318]">
            Our Feelings, Season 1
          </h1>
          <p className="mt-2 text-base text-[#4B5563] max-w-2xl">
            Every short clay-and-Lego episode builds pride and visible progress. Click any thumbnail
            to watch at 6 to 8 fps or print a parent take-home QR card.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <button
            type="button"
            disabled={episodes.length === 0}
            onClick={() => {
              if (episodes[0]) onPlayEpisode(episodes[0], true);
            }}
            className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#111318] text-white text-sm font-semibold hover:bg-[#272A34] disabled:opacity-45 whitespace-nowrap cursor-pointer"
          >
            <Tv className="w-4 h-4" aria-hidden="true" />
            Premiere Night Mode
          </button>
          <button
            type="button"
            onClick={onStartNewEpisode}
            className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#1D4ED8] text-white text-sm font-semibold hover:bg-[#1E40AF] whitespace-nowrap cursor-pointer"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            Film New Episode
          </button>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="mt-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div
          role="group"
          aria-label="Filter episodes by feeling"
          className="inline-flex flex-wrap items-center gap-1 p-1 bg-[#ECEEF2] rounded-xl"
        >
          <button
            type="button"
            onClick={() => setFeelingFilter('all')}
            className={`px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
              feelingFilter === 'all'
                ? 'bg-white text-[#111318] shadow-xs'
                : 'text-[#525866] hover:text-[#111318]'
            }`}
          >
            All Feelings ({episodes.length})
          </button>
          {FEELINGS.map((f) => {
            const count = episodes.filter((e) => e.feeling === f.id).length;
            const active = feelingFilter === f.id;
            return (
              <button
                key={f.id}
                type="button"
                onClick={() => setFeelingFilter(f.id)}
                className={`px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                  active
                    ? 'bg-white text-[#111318] shadow-xs'
                    : 'text-[#525866] hover:text-[#111318]'
                }`}
              >
                {f.label} ({count})
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2.5">
          <label htmlFor="template-filter" className="text-xs font-semibold text-[#525866]">
            Template
          </label>
          <select
            id="template-filter"
            value={templateFilter}
            onChange={(e) => setTemplateFilter(e.target.value as EpisodeTemplateId | 'all')}
            className="px-3.5 py-2 text-xs font-semibold bg-white border border-[#D1D5DB] rounded-lg text-[#111318]"
          >
            <option value="all">All Templates</option>
            {TEMPLATES.map((tpl) => (
              <option key={tpl.id} value={tpl.id}>
                {tpl.title}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Episode Grid */}
      {visibleEpisodes.length === 0 ? (
        <div className="mt-10 bg-white border border-[#E5E7EB] rounded-2xl p-12 text-center">
          <Film className="w-8 h-8 text-[#9CA3AF] mx-auto mb-3" aria-hidden="true" />
          <h2 className="font-display text-xl font-bold text-[#111318]">
            No episodes match this filter yet
          </h2>
          <p className="mt-1.5 text-sm text-[#525866]">
            Clear your filters or jump into the studio to film the next Season 1 story.
          </p>
          <div className="mt-5 flex justify-center gap-3">
            <button
              type="button"
              onClick={() => {
                setFeelingFilter('all');
                setTemplateFilter('all');
              }}
              className="px-4 py-2.5 text-xs font-semibold rounded-lg border border-[#D1D5DB] text-[#111318] hover:bg-[#F3F4F6] cursor-pointer"
            >
              Show All Episodes
            </button>
            <button
              type="button"
              onClick={onStartNewEpisode}
              className="px-4 py-2.5 text-xs font-semibold rounded-lg bg-[#1D4ED8] text-white hover:bg-[#1E40AF] cursor-pointer"
            >
              Open Studio
            </button>
          </div>
        </div>
      ) : (
        <div
          data-testid="episode-gallery-grid"
          className="mt-8 grid grid-cols-1 md:grid-cols-2 gap-7"
        >
          {visibleEpisodes.map((ep) => {
            const fMeta = getFeelingMeta(ep.feeling);
            const rMeta = getRoleMeta(ep.role);
            const tMeta = getTemplateMeta(ep.template);
            const duration = calculateClipDurationSeconds(ep.frameCount, ep.fps);

            return (
              <article
                key={ep.id}
                className="bg-white border border-[#E5E7EB] rounded-2xl overflow-hidden flex flex-col hover:border-[#9CA3AF] transition-colors"
              >
                {/* Big Clickable Thumbnail */}
                <button
                  type="button"
                  onClick={() => onPlayEpisode(ep, false)}
                  aria-label={`Watch Episode ${ep.episodeNumber}: ${ep.title}`}
                  className="group relative aspect-video w-full bg-[#111318] overflow-hidden text-left cursor-pointer"
                >
                  {ep.thumbnailDataUrl ? (
                    <img
                      src={ep.thumbnailDataUrl}
                      alt={`Stop-motion still from ${ep.title}`}
                      className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-200"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-white/70 text-sm">
                      Episode {ep.episodeNumber}
                    </div>
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/15 to-transparent flex items-end justify-between p-5">
                    <span className="font-mono text-xs text-white/90 tabular-nums">
                      EP {String(ep.episodeNumber).padStart(2, '0')} · {ep.frameCount} frames ·{' '}
                      {duration}s
                    </span>
                    <span className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-white text-[#111318] text-xs font-bold group-hover:bg-[#1D4ED8] group-hover:text-white transition-colors">
                      <Play className="w-3.5 h-3.5" aria-hidden="true" />
                      Watch
                    </span>
                  </div>
                </button>

                {/* Clean Unboxed Metadata & Story */}
                <div className="p-6 flex-1 flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between gap-3 text-xs text-[#525866]">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="font-semibold" style={{ color: fMeta.colorHex }}>
                          {fMeta.label}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="truncate">{tMeta.title}</span>
                        <span aria-hidden="true">·</span>
                        <span>{rMeta.label}</span>
                      </div>
                      <span className="font-mono text-[11px] text-[#6B7280] tabular-nums shrink-0">
                        {ep.createdAt}
                      </span>
                    </div>

                    <h2 className="mt-2 font-display text-2xl font-bold text-[#111318]">
                      {ep.title}
                    </h2>
                    <p className="mt-1.5 text-sm text-[#4B5563] leading-relaxed">
                      {ep.reflectionNote}
                    </p>
                  </div>

                  <div className="mt-5 pt-4 border-t border-[#F1F3F5] flex items-center justify-between gap-4 text-xs text-[#6B7280]">
                    <span>
                      Character: <strong className="text-[#111318]">{ep.characterName}</strong>
                      {ep.hasVoiceOver ? ' · Voice-over recorded' : ''}
                    </span>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onPlayEpisode(ep, false)}
                        className="font-semibold text-[#1D4ED8] hover:text-[#1E40AF] cursor-pointer"
                      >
                        Player & QR
                      </button>
                      {!ep.isSeeded && (
                        <button
                          type="button"
                          onClick={() => onDeleteEpisode(ep.id)}
                          aria-label={`Delete episode ${ep.title}`}
                          className="p-1.5 rounded hover:bg-[#FEE2E2] text-[#B91C1C] cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
