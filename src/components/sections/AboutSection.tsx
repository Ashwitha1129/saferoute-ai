import { CloudRain, History, Lightbulb, Route, Target, Users } from 'lucide-react';
import { ABOUT_CONTENT } from '@/src/config/site';

const FACTOR_ICONS = [History, Lightbulb, CloudRain, Users, Route] as const;

export function AboutSection() {
  return (
    <section
      id="about"
      className="border-b border-slate-200/80 bg-[#F4F8FF]/60 py-16 sm:py-20"
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:gap-12">
          {/* Left Column: About Explanation & Our Goal Subsection */}
          <div className="lg:col-span-6">
            <p className="text-sm font-semibold text-blue-700">{ABOUT_CONTENT.eyebrow}</p>
            <h2 className="mt-2 font-display text-2xl font-bold tracking-tight text-navy-950 sm:text-3xl text-balance">
              {ABOUT_CONTENT.heading}
            </h2>
            <p className="mt-4 text-base leading-relaxed text-slate-700">
              {ABOUT_CONTENT.description}
            </p>

            {/* Our Goal Subsection */}
            <div className="mt-8 rounded-2xl border border-blue-100 bg-white p-6 shadow-xs">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-blue-200 bg-blue-50 text-blue-700">
                  <Target className="h-5 w-5" aria-hidden="true" />
                </div>
                <h3 className="font-display text-lg font-bold text-navy-950">
                  {ABOUT_CONTENT.goalTitle}
                </h3>
              </div>
              <p className="mt-3 text-sm leading-relaxed text-slate-600">
                {ABOUT_CONTENT.goalDescription}
              </p>
            </div>
          </div>

          {/* Right Column: Safety Factors Considered */}
          <div className="lg:col-span-6">
            <div className="h-full rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 shadow-xs">
              <h3 className="font-display text-lg font-bold text-navy-950">
                {ABOUT_CONTENT.factorsHeading}
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">
                SafeRoute AI is designed to evaluate practical environmental and road details so
                routes can be grouped into clear risk levels:
              </p>

              <ul className="mt-6 divide-y divide-slate-100">
                {ABOUT_CONTENT.factors.map((factor, index) => {
                  const Icon = FACTOR_ICONS[index] ?? Route;

                  return (
                    <li
                      key={factor}
                      className="flex items-center gap-3.5 py-3.5 first:pt-0 last:pb-0"
                    >
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-blue-100 bg-blue-50/80 text-blue-700">
                        <Icon className="h-4 w-4" aria-hidden="true" />
                      </div>
                      <span className="text-sm font-medium text-slate-800">{factor}</span>
                    </li>
                  );
                })}
              </ul>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
