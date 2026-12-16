import { useEffect, useState } from 'react';
import { Menu, X } from 'lucide-react';
import type { AppView } from '../types/studio';
import { getHrefForView, resolveAppAssetPath } from '../lib/routing';

interface TopNavProps {
  activeView: AppView;
  onNavigate: (view: Exclude<AppView, 'not-found'>) => void;
}

const NAV_ITEMS: Array<{ id: Exclude<AppView, 'not-found'>; label: string }> = [
  { id: 'landing', label: 'Overview' },
  { id: 'play-learn', label: 'Play & Learn' },
  { id: 'game', label: 'Play Clay' },
  { id: 'layers', label: 'SVG Layers' },
  { id: 'animate', label: 'Animate' },
  { id: 'therapist', label: 'Therapist Hub' },
];

export function TopNav({ activeView, onNavigate }: TopNavProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleSelect = (view: Exclude<AppView, 'not-found'>) => {
    onNavigate(view);
    setMobileOpen(false);
  };

  const handleAnchorClick = (
    e: React.MouseEvent<HTMLAnchorElement>,
    view: Exclude<AppView, 'not-found'>
  ) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    handleSelect(view);
  };

  useEffect(() => {
    if (!mobileOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mobileOpen]);

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-sm border-b border-[#E5E7EB] no-print">
      <div className="max-w-[1280px] mx-auto px-4 sm:px-8 h-16 flex items-center justify-between gap-4 sm:gap-8">
        {/* Zone 1: Clickable brand logo wordmark */}
        <a
          href={getHrefForView('landing')}
          onClick={(e) => handleAnchorClick(e, 'landing')}
          aria-label="Feelings Studio Home"
          className="inline-flex items-center gap-2.5 font-display text-lg sm:text-xl font-bold tracking-tight text-[#111318] whitespace-nowrap shrink-0 hover:text-[#1D4ED8] transition-colors"
        >
          <img
            src={resolveAppAssetPath('/favicon.svg')}
            alt=""
            width={28}
            height={28}
            className="w-7 h-7 rounded-lg shrink-0"
            aria-hidden="true"
          />
          <span>Feelings Studio</span>
        </a>

        {/* Zone 2: Clean single-line navigation links */}
        <nav aria-label="Primary navigation" className="hidden md:flex items-center gap-7">
          {NAV_ITEMS.map((item) => {
            const isActive = activeView === item.id;
            return (
              <a
                key={item.id}
                href={getHrefForView(item.id)}
                onClick={(e) => handleAnchorClick(e, item.id)}
                aria-current={isActive ? 'page' : undefined}
                className={`relative py-1 text-sm font-medium whitespace-nowrap shrink-0 transition-colors ${
                  isActive
                    ? 'text-[#111318] after:absolute after:left-0 after:right-0 after:-bottom-1 after:h-[2px] after:bg-[#1D4ED8]'
                    : 'text-[#525866] hover:text-[#111318]'
                }`}
              >
                {item.label}
              </a>
            );
          })}
        </nav>

        {/* Zone 3: Single primary CTA + mobile menu toggle */}
        <div className="flex items-center gap-3 shrink-0">
          <a
            href={getHrefForView('kid-studio')}
            onClick={(e) => handleAnchorClick(e, 'kid-studio')}
            className="hidden sm:inline-flex items-center justify-center px-5 py-2.5 text-sm font-semibold text-white bg-[#1D4ED8] rounded-lg hover:bg-[#1E40AF] active:scale-[0.99] transition-all whitespace-nowrap shrink-0"
          >
            Open Kids Studio
          </a>

          <button
            type="button"
            onClick={() => setMobileOpen((v) => !v)}
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileOpen}
            aria-controls="mobile-primary-nav"
            className="md:hidden inline-flex items-center justify-center w-11 h-11 rounded-lg border border-[#E5E7EB] text-[#111318] hover:bg-[#F5F6F8] cursor-pointer"
          >
            {mobileOpen ? (
              <X className="w-5 h-5" aria-hidden="true" />
            ) : (
              <Menu className="w-5 h-5" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <>
          <div
            className="fixed inset-0 top-16 z-30 bg-[#111318]/25 md:hidden"
            onClick={() => setMobileOpen(false)}
            aria-hidden="true"
          />
          <nav
            id="mobile-primary-nav"
            aria-label="Mobile navigation"
            className="relative z-40 md:hidden bg-white border-t border-[#E5E7EB] px-4 py-4 space-y-1 shadow-lg"
          >
            {NAV_ITEMS.map((item) => {
              const isActive = activeView === item.id;
              return (
                <a
                  key={item.id}
                  href={getHrefForView(item.id)}
                  onClick={(e) => handleAnchorClick(e, item.id)}
                  aria-current={isActive ? 'page' : undefined}
                  className={`flex items-center min-h-[44px] w-full px-3.5 py-2.5 rounded-lg text-base font-medium transition-colors ${
                    isActive
                      ? 'bg-[#EFF6FF] text-[#1D4ED8]'
                      : 'text-[#374151] hover:bg-[#F5F6F8]'
                  }`}
                >
                  {item.label}
                </a>
              );
            })}
            <div className="pt-2">
              <a
                href={getHrefForView('kid-studio')}
                onClick={(e) => handleAnchorClick(e, 'kid-studio')}
                className="flex items-center justify-center min-h-[48px] w-full py-3 px-4 text-sm font-semibold text-white bg-[#1D4ED8] rounded-lg hover:bg-[#1E40AF]"
              >
                Open Kids Picture Studio
              </a>
            </div>
          </nav>
        </>
      )}
    </header>
  );
}
