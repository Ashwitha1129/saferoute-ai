import { ArrowRight, GitBranch, MapPin, Navigation, ShieldCheck } from 'lucide-react';
import { HOW_IT_WORKS_STEPS, type HowItWorksStep } from '@/src/config/site';

function StepIcon({ name }: { name: HowItWorksStep['iconName'] }) {
  switch (name) {
    case 'map-pin':
      return <MapPin className="h-6 w-6" aria-hidden="true" />;
    case 'git-branch':
      return <GitBranch className="h-6 w-6" aria-hidden="true" />;
    case 'shield-check':
      return <ShieldCheck className="h-6 w-6" aria-hidden="true" />;
    case 'navigation':
      return <Navigation className="h-6 w-6" aria-hidden="true" />;
  }
}

export function HowItWorksSection() {
  return (
    <section
      id="how-it-works"
      className="border-b border-slate-200/80 bg-[#F4F8FF]/70 py-16 sm:py-20"
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="max-w-2xl">
          <p className="text-sm font-semibold text-blue-700">Simple 4-Step Guide</p>
          <h2 className="mt-2 font-display text-2xl font-bold tracking-tight text-navy-950 sm:text-3xl text-balance">
            How SafeRoute AI Works
          </h2>
          <p className="mt-3 text-base leading-relaxed text-slate-600">
            SafeRoute AI is designed to be quick and clear from start to finish, with no account or
            setup needed.
          </p>
        </div>

        {/* Connected 4-Step Flow */}
        <div className="relative mt-12">
          {/* Desktop Horizontal Connector Track */}
          <div
            className="pointer-events-none absolute top-12 left-10 right-10 hidden h-0.5 bg-blue-200/80 lg:block"
            aria-hidden="true"
          />

          <ol className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {HOW_IT_WORKS_STEPS.map((step, index) => (
              <li
                key={step.number}
                className="relative flex flex-col rounded-2xl border border-slate-200 bg-white p-6 shadow-xs transition-all duration-150 hover:-translate-y-0.5 hover:border-blue-200 hover:shadow-md"
              >
                {/* Connector Arrow between cards on desktop */}
                {index < HOW_IT_WORKS_STEPS.length - 1 && (
                  <span
                    className="pointer-events-none absolute -right-4 top-10 z-20 hidden h-6 w-6 items-center justify-center rounded-full border border-blue-200 bg-white text-blue-700 shadow-xs lg:flex"
                    aria-hidden="true"
                  >
                    <ArrowRight className="h-3.5 w-3.5" />
                  </span>
                )}

                <div className="flex items-center justify-between gap-4">
                  <div className="relative z-10 flex h-12 w-12 items-center justify-center rounded-xl border border-blue-200 bg-blue-50 text-blue-700">
                    <StepIcon name={step.iconName} />
                  </div>
                  <span className="font-display text-sm font-bold text-navy-900/50 tabular-nums">
                    Step {step.number}
                  </span>
                </div>

                <h3 className="mt-5 font-display text-lg font-bold text-navy-950">
                  {step.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">
                  {step.description}
                </p>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </section>
  );
}
