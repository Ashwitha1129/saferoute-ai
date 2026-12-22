import { Brain, Info, Map, Shield } from 'lucide-react';
import { WHY_SAFEROUTE_BENEFITS, type BenefitItem } from '@/src/config/site';

function BenefitIcon({ name }: { name: BenefitItem['iconName'] }) {
  switch (name) {
    case 'map':
      return <Map className="h-5 w-5" aria-hidden="true" />;
    case 'brain':
      return <Brain className="h-5 w-5" aria-hidden="true" />;
    case 'info':
      return <Info className="h-5 w-5" aria-hidden="true" />;
    case 'shield':
      return <Shield className="h-5 w-5" aria-hidden="true" />;
  }
}

export function WhySafeRouteSection() {
  return (
    <section
      id="why-saferoute"
      className="border-b border-slate-200/80 bg-white py-16 sm:py-20"
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="max-w-2xl">
          <p className="text-sm font-semibold text-blue-700">Key Benefits</p>
          <h2 className="mt-2 font-display text-2xl font-bold tracking-tight text-navy-950 sm:text-3xl text-balance">
            Why Choose SafeRoute AI?
          </h2>
          <p className="mt-3 text-base leading-relaxed text-slate-600">
            Regular map apps focus mostly on speed and distance. SafeRoute AI adds clear safety
            context in plain language so you can compare your options before setting out.
          </p>
        </div>

        <div className="mt-10 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {WHY_SAFEROUTE_BENEFITS.map((benefit) => (
            <article
              key={benefit.id}
              className="flex flex-col rounded-2xl border border-blue-100 bg-white p-6 shadow-xs transition-all duration-150 hover:-translate-y-0.5 hover:border-blue-200 hover:bg-[#F4F8FF]/60 hover:shadow-md"
            >
              <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-blue-200 bg-blue-50 text-blue-700">
                <BenefitIcon name={benefit.iconName} />
              </div>

              <h3 className="mt-5 font-display text-lg font-bold text-navy-950">
                {benefit.title}
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">
                {benefit.description}
              </p>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
