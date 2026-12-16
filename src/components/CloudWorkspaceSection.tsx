import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, Check, Search, Sparkles, X } from 'lucide-react';
import type { AppView } from '../types/studio';
import {
  WORKFLOW_COMPARISON,
  WORKSPACE_PRICING_TIERS,
  filterWorkspaceCommands,
  getTierDisplayPrice,
  type BillingCycle,
  type PricingTier,
} from '../lib/workspaceCatalog';

interface CloudWorkspaceSectionProps {
  onNavigate: (view: Exclude<AppView, 'not-found'>) => void;
  standalonePage?: boolean;
}

export function CloudWorkspaceSection({
  onNavigate,
  standalonePage = false,
}: CloudWorkspaceSectionProps) {
  const [query, setQuery] = useState('');
  const [billing, setBilling] = useState<BillingCycle>('annual');
  const [selectedPlanNotice, setSelectedPlanNotice] = useState<string | null>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  const filteredCommands = useMemo(() => filterWorkspaceCommands(query), [query]);

  // Support Cmd+K / Ctrl+K focus shortcut on standalone workspace view
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const handlePlanChoose = (tier: PricingTier) => {
    if (tier.id === 'starter') {
      onNavigate('play-learn');
      return;
    }
    const price = getTierDisplayPrice(tier, billing);
    setSelectedPlanNotice(
      `${tier.name} ($${price}/mo billed ${billing}) selected — open Therapist & Parent Hub to link your clinic account.`
    );
  };

  return (
    <section
      data-testid="cloud-workspace-section"
      className="relative bg-gradient-to-b from-[#EFF6FF] via-[#F8FAFC] to-[#FAFAFB] border-t border-[#E5E7EB]"
    >
      <div className="max-w-[1280px] mx-auto px-5 sm:px-8 py-16 lg:py-24 space-y-16">
        {/* 1. Command-Search Hero with Subtle Gradient Accents */}
        <div className="rounded-3xl bg-gradient-to-br from-white via-[#F8FAFF] to-[#EFF6FF] border border-[#DBEAFE] p-6 sm:p-10 lg:p-12 shadow-xs">
          <div className="max-w-3xl">
            <p className="text-sm font-semibold text-[#1D4ED8]">
              Feelings Studio Cloud Workspace
            </p>
            {standalonePage ? (
              <h1 className="mt-2 font-display text-3xl sm:text-5xl font-bold tracking-tight text-[#111318] text-balance">
                Every therapy game, creative room, and progress report in one calm command bar.
              </h1>
            ) : (
              <h2 className="mt-2 font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#111318] text-balance">
                One calm workspace from morning emotion check-in to clinic sync.
              </h2>
            )}
            <p className="mt-4 text-base text-[#4B5563] leading-relaxed max-w-[62ch]">
              Jump straight to any child-friendly game or clinical tool, compare manual paper workflows
              with unified digital tracking, and pick a plan built for families or schools.
            </p>
          </div>

          {/* Interactive Command Search Input */}
          <div className="mt-8">
            <label htmlFor="workspace-command-search" className="sr-only">
              Search workspace modules and feeling games
            </label>
            <div className="relative max-w-2xl">
              <Search
                className="w-5 h-5 text-[#6B7280] absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                ref={searchInputRef}
                id="workspace-command-search"
                data-testid="workspace-command-input"
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Try searching 'teddy', 'bubble', 'svg', or 'therapist'..."
                className="w-full h-13 pl-12 pr-24 rounded-2xl bg-white border border-[#CBD5E1] focus:border-[#1D4ED8] focus:ring-4 focus:ring-[#1D4ED8]/15 outline-none text-sm sm:text-base text-[#111318]"
              />
              {query ? (
                <button
                  type="button"
                  onClick={() => setQuery('')}
                  aria-label="Clear workspace search"
                  className="absolute right-3 top-1/2 -translate-y-1/2 p-1.5 rounded-lg text-[#6B7280] hover:bg-[#F3F4F6] cursor-pointer"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              ) : (
                <kbd className="hidden sm:inline-flex items-center px-2 py-1 rounded-md border border-[#E5E7EB] bg-[#F9FAFB] font-mono text-xs text-[#6B7280] absolute right-3.5 top-1/2 -translate-y-1/2">
                  ⌘K
                </kbd>
              )}
            </div>

            {/* Live Filtered Workspace Modules */}
            <div
              data-testid="workspace-command-results"
              className="mt-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5"
            >
              {filteredCommands.length > 0 ? (
                filteredCommands.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    data-testid={`workspace-cmd-${item.targetView}`}
                    onClick={() => onNavigate(item.targetView)}
                    className="group text-left p-4 rounded-2xl bg-white border border-[#E5E7EB] hover:border-[#1D4ED8] hover:shadow-xs transition-all cursor-pointer flex flex-col justify-between gap-3"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2 text-xs text-[#6B7280]">
                        <span className="font-semibold text-[#1D4ED8]">{item.sectionLabel}</span>
                        <span className="font-mono">{item.shortcut}</span>
                      </div>
                      <h3 className="mt-1.5 font-display text-base font-bold text-[#111318] group-hover:text-[#1D4ED8] transition-colors">
                        {item.title}
                      </h3>
                      <p className="mt-1 text-xs text-[#525866] leading-relaxed">
                        {item.description}
                      </p>
                    </div>
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#1D4ED8]">
                      Open module
                      <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
                    </span>
                  </button>
                ))
              ) : (
                <div className="col-span-full rounded-2xl border border-dashed border-[#CBD5E1] bg-white/80 p-6 text-center text-sm text-[#525866]">
                  No studio modules matched “{query}”. Clear search to see all 8 modules.
                </div>
              )}
            </div>
          </div>
        </div>

        {/* 2. Workflow Comparison Cards */}
        <div data-testid="workspace-workflow-comparison" className="space-y-6">
          <div className="max-w-2xl">
            <p className="text-sm font-semibold text-[#1D4ED8]">Workflow Comparison</p>
            <h3 className="mt-1 font-display text-2xl sm:text-3xl font-bold text-[#111318]">
              Calm consistency compared with scattered tools.
            </h3>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Traditional / Manual Card */}
            <article className="rounded-2xl bg-white border border-[#E5E7EB] p-6 sm:p-8 flex flex-col justify-between">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-[#6B7280]">
                  Traditional Setup
                </p>
                <h4 className="mt-1.5 font-display text-xl font-bold text-[#111318]">
                  Manual Paper & Disconnected Apps
                </h4>
                <dl className="mt-6 space-y-5 divide-y divide-[#F1F3F5]">
                  {WORKFLOW_COMPARISON.map((row) => (
                    <div key={row.aspect} className="pt-4 first:pt-0">
                      <dt className="text-sm font-semibold text-[#111318]">{row.aspect}</dt>
                      <dd className="mt-1 text-sm text-[#525866] leading-relaxed">
                        {row.manualWorkflow}
                      </dd>
                    </div>
                  ))}
                </dl>
              </div>
            </article>

            {/* Cloud Workspace Card */}
            <article className="rounded-2xl bg-gradient-to-br from-[#1E3A8A] to-[#1D4ED8] text-white p-6 sm:p-8 flex flex-col justify-between shadow-sm">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-[#BFDBFE]">
                  Unified Studio
                </p>
                <h4 className="mt-1.5 font-display text-xl font-bold text-white">
                  Feelings Studio Cloud Workspace
                </h4>
                <dl className="mt-6 space-y-5 divide-y divide-white/15">
                  {WORKFLOW_COMPARISON.map((row) => (
                    <div key={row.aspect} className="pt-4 first:pt-0">
                      <dt className="text-sm font-semibold text-[#DBEAFE]">{row.aspect}</dt>
                      <dd className="mt-1 text-sm text-white/90 leading-relaxed">
                        {row.cloudWorkspace}
                      </dd>
                    </div>
                  ))}
                </dl>
              </div>
            </article>
          </div>
        </div>

        {/* 3. Pricing Table */}
        <div data-testid="workspace-pricing-table" className="space-y-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <p className="text-sm font-semibold text-[#1D4ED8]">Simple Plans</p>
              <h3 className="mt-1 font-display text-2xl sm:text-3xl font-bold text-[#111318]">
                Free on-device forever, cloud sync when your team grows.
              </h3>
            </div>

            {/* Billing Cycle Switch (inside pricing section, never TopNav) */}
            <div className="inline-flex rounded-xl border border-[#E5E7EB] bg-white p-1 self-start">
              <button
                type="button"
                data-testid="billing-toggle-monthly"
                onClick={() => setBilling('monthly')}
                className={`px-4 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                  billing === 'monthly'
                    ? 'bg-[#111318] text-white'
                    : 'text-[#525866] hover:text-[#111318]'
                }`}
              >
                Monthly
              </button>
              <button
                type="button"
                data-testid="billing-toggle-annual"
                onClick={() => setBilling('annual')}
                className={`px-4 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                  billing === 'annual'
                    ? 'bg-[#1D4ED8] text-white'
                    : 'text-[#525866] hover:text-[#111318]'
                }`}
              >
                Annual (Save 20%)
              </button>
            </div>
          </div>

          {selectedPlanNotice && (
            <div
              role="status"
              data-testid="pricing-selection-banner"
              className="rounded-2xl bg-[#EFF6FF] border border-[#93C5FD] px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            >
              <div className="flex items-center gap-2.5 text-sm font-medium text-[#1E3A8A]">
                <Sparkles className="w-4 h-4 shrink-0 text-[#1D4ED8]" aria-hidden="true" />
                <span>{selectedPlanNotice}</span>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('therapist')}
                className="text-xs font-bold text-[#1D4ED8] hover:underline whitespace-nowrap cursor-pointer self-start sm:self-auto"
              >
                Open Therapist Hub →
              </button>
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-stretch">
            {WORKSPACE_PRICING_TIERS.map((tier) => {
              const price = getTierDisplayPrice(tier, billing);
              return (
                <article
                  key={tier.id}
                  data-testid={`pricing-tier-${tier.id}`}
                  className={`rounded-2xl p-6 sm:p-8 flex flex-col justify-between bg-white ${
                    tier.highlighted
                      ? 'border-2 border-[#1D4ED8] shadow-sm'
                      : 'border border-[#E5E7EB]'
                  }`}
                >
                  <div>
                    <div className="flex items-baseline justify-between gap-2">
                      <h4 className="font-display text-xl font-bold text-[#111318]">{tier.name}</h4>
                      {tier.highlighted && (
                        <span className="text-xs font-bold text-[#1D4ED8]">Recommended</span>
                      )}
                    </div>
                    <p className="mt-2 text-sm text-[#525866] leading-relaxed">{tier.tagline}</p>

                    <div className="mt-6 flex items-baseline gap-1.5">
                      <span
                        data-testid={`pricing-amount-${tier.id}`}
                        className="font-mono text-4xl font-bold text-[#111318] tabular-nums"
                      >
                        ${price}
                      </span>
                      <span className="text-sm text-[#6B7280]">
                        {price === 0 ? 'forever local' : '/ month'}
                      </span>
                    </div>

                    <ul className="mt-6 pt-6 border-t border-[#F1F3F5] space-y-3">
                      {tier.features.map((feat) => (
                        <li key={feat} className="flex items-start gap-2.5 text-sm text-[#374151]">
                          <Check className="w-4 h-4 text-[#1D4ED8] shrink-0 mt-0.5" aria-hidden="true" />
                          <span>{feat}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <button
                    type="button"
                    data-testid={`choose-tier-${tier.id}`}
                    onClick={() => handlePlanChoose(tier)}
                    className={`mt-8 w-full py-3 px-4 rounded-xl text-sm font-semibold transition-colors cursor-pointer ${
                      tier.highlighted
                        ? 'bg-[#1D4ED8] hover:bg-[#1E40AF] text-white'
                        : 'bg-[#F3F4F6] hover:bg-[#E5E7EB] text-[#111318]'
                    }`}
                  >
                    {tier.ctaLabel}
                  </button>
                </article>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
