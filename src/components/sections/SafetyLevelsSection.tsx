import { AlertOctagon, AlertTriangle, ShieldCheck } from 'lucide-react';
import { SAFETY_LEVELS, type RiskLevelId } from '@/src/config/site';
import { SAFETY_LEVEL_STYLES } from '@/src/styles/safetyTheme';

function RiskIcon({ id, className }: { id: RiskLevelId; className?: string }) {
  switch (id) {
    case 'low':
      return <ShieldCheck className={className} aria-hidden="true" />;
    case 'moderate':
      return <AlertTriangle className={className} aria-hidden="true" />;
    case 'high':
      return <AlertOctagon className={className} aria-hidden="true" />;
  }
}

export function SafetyLevelsSection() {
  return (
    <section
      id="safety-levels"
      className="border-t border-b border-slate-200/80 bg-white py-16 sm:py-20"
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="max-w-2xl">
          <p className="text-sm font-semibold text-blue-700">Easy-to-Read Safety Levels</p>
          <h2 className="mt-2 font-display text-2xl font-bold tracking-tight text-navy-950 sm:text-3xl text-balance">
            Understand Safety Levels
          </h2>
          <p className="mt-3 text-base leading-relaxed text-slate-600">
            Every route is grouped into one of three simple categories using clear colors, icons,
            and plain words so anyone can read it at a glance.
          </p>
        </div>

        <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-3">
          {SAFETY_LEVELS.map((level) => {
            const style = SAFETY_LEVEL_STYLES[level.id];

            return (
              <article
                key={level.id}
                className={`flex flex-col justify-between rounded-2xl border p-6 sm:p-7 transition-all duration-150 hover:-translate-y-0.5 hover:shadow-md ${style.surfaceClass} ${style.borderClass}`}
              >
                <div>
                  <div className="flex items-center gap-3.5">
                    <div
                      className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl ${style.iconContainerClass} ${style.iconTextClass}`}
                    >
                      <RiskIcon id={level.id} className="h-6 w-6" />
                    </div>
                    <div>
                      <h3 className={`font-display text-xl font-bold ${style.titleTextClass}`}>
                        {level.title}
                      </h3>
                      <p className={`text-xs font-medium ${style.labelTextClass}`}>
                        {level.shortLabel}
                      </p>
                    </div>
                  </div>

                  <p className="mt-5 text-base font-medium leading-relaxed text-slate-800">
                    {level.description}
                  </p>
                </div>

                <p className="mt-4 border-t border-slate-900/10 pt-4 text-sm leading-relaxed text-slate-600">
                  {level.guidance}
                </p>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
