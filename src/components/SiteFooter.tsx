import { FileText, Mail, Phone } from 'lucide-react';
import type { AppView } from '../types/studio';
import { getHrefForView, resolveAppAssetPath } from '../lib/routing';

interface SiteFooterProps {
  onNavigate: (view: Exclude<AppView, 'not-found'>) => void;
}

const FOOTER_LINKS: Array<{ id: Exclude<AppView, 'not-found'>; label: string }> = [
  { id: 'landing', label: 'Overview' },
  { id: 'play-learn', label: 'Play & Learn Games' },
  { id: 'kid-studio', label: 'Kids Picture Studio' },
  { id: 'music-room', label: 'Kids Music Room' },
  { id: 'film-room', label: 'Kids Film Room' },
  { id: 'workspace', label: 'Cloud Workspace & Pricing' },
  { id: 'studio', label: 'Camera Stop-Motion' },
  { id: 'gallery', label: 'Season 1 Gallery' },
  { id: 'therapist', label: 'Therapist Hub' },
];

export function SiteFooter({ onNavigate }: SiteFooterProps) {
  const currentYear = new Date().getFullYear();

  const handleLinkClick = (
    e: React.MouseEvent<HTMLAnchorElement>,
    view: Exclude<AppView, 'not-found'>
  ) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    onNavigate(view);
  };

  return (
    <footer className="border-t border-[#E5E7EB] bg-white no-print">
      <div className="max-w-[1280px] mx-auto px-5 sm:px-8 py-10 space-y-8">
        <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-8">
          <div className="space-y-2.5 max-w-sm">
            <a
              href={getHrefForView('landing')}
              onClick={(e) => handleLinkClick(e, 'landing')}
              className="inline-flex items-center gap-2.5 font-display text-lg font-bold tracking-tight text-[#111318] hover:text-[#1D4ED8] transition-colors"
            >
              <img
                src={resolveAppAssetPath('/favicon.svg')}
                alt=""
                width={26}
                height={26}
                className="w-6 h-6 rounded-md shrink-0"
                aria-hidden="true"
              />
              <span>Feelings Studio</span>
            </a>
            <p className="text-xs text-[#525866] leading-relaxed">
              Offline-first picture studio, clay-and-Lego stop-motion workshop, and therapist
              reflection hub supporting structured sessions.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-8 lg:gap-12">
            <div>
              <p className="text-xs font-semibold text-[#111318] mb-3">Explore Studio</p>
              <ul className="space-y-2 text-xs font-medium text-[#525866]">
                {FOOTER_LINKS.map((item) => (
                  <li key={item.id}>
                    <a
                      href={getHrefForView(item.id)}
                      onClick={(e) => handleLinkClick(e, item.id)}
                      className="inline-flex items-center py-1 hover:text-[#1D4ED8] transition-colors"
                    >
                      {item.label}
                    </a>
                  </li>
                ))}
                <li>
                  <a
                    href={resolveAppAssetPath('/Feelings-Studio-Project-Report.pdf')}
                    download="Feelings-Studio-Project-Report.pdf"
                    className="inline-flex items-center gap-1.5 py-1 text-[#1D4ED8] hover:text-[#1E40AF] transition-colors"
                  >
                    <FileText className="w-3.5 h-3.5" aria-hidden="true" />
                    Project Report (PDF)
                  </a>
                </li>
              </ul>
            </div>

            <div>
              <p className="text-xs font-semibold text-[#111318] mb-3">Workshop Support</p>
              <ul className="space-y-2.5 text-xs text-[#525866]">
                <li>
                  <a
                    href="mailto:hello@feelingsstudio.org"
                    className="inline-flex items-center gap-2 py-1 hover:text-[#1D4ED8] transition-colors break-all"
                  >
                    <Mail className="w-4 h-4 text-[#1D4ED8] shrink-0" aria-hidden="true" />
                    <span>hello@feelingsstudio.org</span>
                  </a>
                </li>
                <li>
                  <a
                    href="tel:+18005550199"
                    className="inline-flex items-center gap-2 py-1 hover:text-[#1D4ED8] transition-colors whitespace-nowrap"
                  >
                    <Phone className="w-4 h-4 text-[#1D4ED8] shrink-0" aria-hidden="true" />
                    <span>+1 (800) 555-0199</span>
                  </a>
                </li>
                <li className="text-[11px] text-[#6B7280] leading-relaxed pt-1">
                  100% local on-device storage. No child faces or recordings leave your browser.
                </li>
              </ul>
            </div>
          </div>
        </div>

        <div className="pt-6 border-t border-[#E5E7EB] flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-[#6B7280]">
          <p data-testid="footer-copyright">
            &copy; {currentYear} Feelings Studio. All rights reserved.
          </p>
          <p>Creative pilot tool supporting guided therapy sessions.</p>
        </div>
      </div>
    </footer>
  );
}
