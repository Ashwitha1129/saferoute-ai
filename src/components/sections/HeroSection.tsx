import type { MouseEvent } from 'react';
import { ArrowRight, Compass } from 'lucide-react';
import { HeroRouteIllustration } from '@/src/components/illustrations/HeroRouteIllustration';
import { SITE_CONFIG } from '@/src/config/site';

interface HeroSectionProps {
  onFindRouteClick: () => void;
  onHowItWorksPending?: () => void;
}

export function HeroSection({ onFindRouteClick, onHowItWorksPending }: HeroSectionProps) {
  const handleHowItWorksClick = (event: MouseEvent<HTMLAnchorElement>) => {
    const target = document.getElementById('how-it-works');
    if (!target && onHowItWorksPending) {
      event.preventDefault();
      onHowItWorksPending();
    }
  };

  return (
    <section
      id="home"
      className="relative flex flex-1 items-center overflow-hidden bg-gradient-to-b from-[#F4F8FF] via-white to-white"
    >
      <div className="mx-auto w-full max-w-6xl px-4 py-12 sm:px-6 sm:py-16 lg:px-8 lg:py-20">
        <div className="grid grid-cols-1 items-stretch gap-10 lg:grid-cols-12 lg:gap-12">
          {/* Left Column: Clear, Child-Friendly Headline & Actions */}
          <div className="flex flex-col justify-center lg:col-span-6">
            <p className="text-sm font-semibold text-blue-700">
              {SITE_CONFIG.projectTitle}
            </p>

            <h1 className="mt-3 font-display text-[clamp(2.25rem,4vw,3.5rem)] font-bold leading-[1.1] tracking-tight text-navy-950 text-balance">
              {SITE_CONFIG.tagline}
            </h1>

            <p className="mt-5 max-w-xl text-base leading-relaxed text-slate-600 sm:text-lg">
              {SITE_CONFIG.heroSupportingText}
            </p>

            <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:gap-4">
              <button
                type="button"
                onClick={onFindRouteClick}
                className="inline-flex min-h-[48px] w-full sm:w-auto items-center justify-center gap-2 rounded-xl bg-navy-900 px-6 py-3 text-sm font-semibold text-white whitespace-nowrap shrink-0 shadow-sm transition-colors duration-150 hover:bg-navy-800 active:bg-navy-950 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy-900 cursor-pointer"
              >
                <Compass className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{SITE_CONFIG.primaryCta}</span>
              </button>

              <a
                href="#how-it-works"
                onClick={handleHowItWorksClick}
                className="inline-flex min-h-[48px] w-full sm:w-auto items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-6 py-3 text-sm font-semibold text-navy-900 whitespace-nowrap shrink-0 transition-colors duration-150 hover:border-blue-300 hover:bg-blue-50/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
              >
                <span>{SITE_CONFIG.secondaryCta}</span>
                <ArrowRight className="h-4 w-4 shrink-0 text-blue-700" aria-hidden="true" />
              </a>
            </div>

            <div className="mt-8 flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-slate-200/80 pt-5 text-xs text-slate-500">
              <span>No account required</span>
              <span aria-hidden="true">·</span>
              <span>3 clear safety levels</span>
              <span aria-hidden="true">·</span>
              <span>Simple route comparisons</span>
            </div>
          </div>

          {/* Right Column: Illustrative Map Preview */}
          <div className="flex flex-col lg:col-span-6">
            <HeroRouteIllustration />
            <p className="mt-2.5 text-center text-xs text-slate-500">
              Preview graphic — use the Interactive Map &amp; Route Planner below to explore live
              Google Maps routes and ML safety estimates.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
