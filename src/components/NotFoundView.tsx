import { ArrowLeft, ArrowRight, Mail, Phone } from 'lucide-react';
import type { AppView } from '../types/studio';
import { HelperBuddySvg } from './KidIllustrations';

interface NotFoundViewProps {
  missingPath: string;
  onNavigate: (view: Exclude<AppView, 'not-found'>) => void;
}

export function NotFoundView({ missingPath, onNavigate }: NotFoundViewProps) {
  return (
    <section
      aria-label="Page not found"
      data-testid="custom-404-page"
      className="max-w-[780px] mx-auto px-5 sm:px-8 py-16 sm:py-24 text-center"
    >
      <div className="bg-white border border-[#E5E7EB] rounded-3xl p-8 sm:p-12 space-y-6">
        <div className="flex justify-center">
          <div className="w-24 h-24 rounded-3xl bg-[#EFF6FF] border border-[#DBEAFE] flex items-center justify-center">
            <HelperBuddySvg waving={true} className="w-20 h-20" />
          </div>
        </div>

        <div className="space-y-3">
          <p className="font-mono text-sm font-semibold text-[#1D4ED8] tabular-nums">Error 404</p>
          <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#111318] text-balance">
            We couldn’t find that studio page.
          </h1>
          <p className="text-base text-[#4B5563] max-w-md mx-auto leading-relaxed">
            The address{' '}
            <code className="font-mono text-xs bg-[#F3F4F6] text-[#111318] px-2 py-1 rounded-md break-all">
              {missingPath}
            </code>{' '}
            doesn’t match an active workshop screen. Head back to the main front page or jump right
            into Kids Picture Studio.
          </p>
        </div>

        <div className="pt-2 flex flex-wrap items-center justify-center gap-3.5">
          <button
            type="button"
            onClick={() => onNavigate('landing')}
            className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl bg-[#1D4ED8] text-white text-sm font-semibold hover:bg-[#1E40AF] active:scale-[0.99] transition-all cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            Back to Main Front Page
          </button>
          <button
            type="button"
            onClick={() => onNavigate('kid-studio')}
            className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl bg-white border border-[#D1D5DB] text-[#111318] text-sm font-semibold hover:bg-[#F3F4F6] transition-colors cursor-pointer"
          >
            Open Kids Picture Studio
            <ArrowRight className="w-4 h-4 text-[#1D4ED8]" aria-hidden="true" />
          </button>
        </div>

        <div className="pt-6 border-t border-[#E5E7EB] flex flex-wrap items-center justify-center gap-6 text-xs text-[#525866]">
          <a
            href="mailto:hello@feelingsstudio.org"
            className="inline-flex items-center gap-1.5 hover:text-[#1D4ED8] transition-colors"
          >
            <Mail className="w-3.5 h-3.5 text-[#1D4ED8]" aria-hidden="true" />
            hello@feelingsstudio.org
          </a>
          <a
            href="tel:+18005550199"
            className="inline-flex items-center gap-1.5 hover:text-[#1D4ED8] transition-colors"
          >
            <Phone className="w-3.5 h-3.5 text-[#1D4ED8]" aria-hidden="true" />
            +1 (800) 555-0199
          </a>
        </div>
      </div>
    </section>
  );
}
