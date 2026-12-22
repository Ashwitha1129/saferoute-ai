import { AlertOctagon, AlertTriangle, MapPin, Navigation, ShieldCheck } from 'lucide-react';

export function HeroRouteIllustration() {
  return (
    <figure
      className="relative w-full h-full flex flex-col justify-between rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden"
      aria-label="Illustrative map preview showing three example routes with Low, Moderate, and High safety risk levels"
    >
      {/* Top Illustrative Context Bar */}
      <div className="flex items-center justify-between gap-4 border-b border-slate-100 bg-slate-50/80 px-5 py-3">
        <div className="flex items-center gap-2 text-xs font-medium text-slate-600">
          <Navigation className="h-3.5 w-3.5 text-blue-700 shrink-0" aria-hidden="true" />
          <span>Illustrative Route Preview</span>
        </div>
        <span className="text-xs text-slate-500 whitespace-nowrap">Sample Map Visual</span>
      </div>

      {/* Stylized Vector Map Canvas */}
      <div className="relative flex-1 min-h-[320px] sm:min-h-[360px] bg-[#F4F8FF]">
        <svg
          viewBox="0 0 600 400"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className="h-full w-full object-cover"
          role="img"
          aria-labelledby="hero-map-illustration-title"
        >
          <title id="hero-map-illustration-title">
            Map illustration comparing Low Risk, Moderate Risk, and High Risk paths from start to destination
          </title>

          {/* Soft Water & Park Geometry */}
          <path
            d="M-10 315C75 292 145 340 235 335C325 330 390 278 495 292C548 299 585 316 615 328V410H-10V315Z"
            fill="#DCEBFF"
          />
          <rect x="42" y="36" width="110" height="72" rx="12" fill="#E3F2E8" />
          <rect x="405" y="185" width="125" height="76" rx="12" fill="#E3F2E8" />

          {/* Clean City Street Blocks */}
          <g stroke="#FFFFFF" strokeWidth="8" strokeLinecap="round" strokeLinejoin="round">
            <path d="M0 95H600" />
            <path d="M0 198H600" />
            <path d="M0 282H600" />
            <path d="M128 0V400" />
            <path d="M276 0V400" />
            <path d="M428 0V400" />
          </g>
          <g stroke="#DCE6F5" strokeWidth="1.5">
            <path d="M0 146H600" />
            <path d="M202 0V320" />
            <path d="M352 0V320" />
            <path d="M510 0V320" />
          </g>

          {/* Route 3: High Risk (Red Path) */}
          <path
            d="M112 276C148 230 165 138 228 112C290 86 382 104 476 98"
            stroke="#DC2626"
            strokeWidth="4.5"
            strokeLinecap="round"
            strokeDasharray="8 8"
            opacity="0.72"
          />

          {/* Route 2: Moderate Risk (Amber Path) */}
          <path
            d="M112 276C184 268 232 212 310 198C388 184 432 142 476 98"
            stroke="#D97706"
            strokeWidth="5"
            strokeLinecap="round"
            strokeDasharray="10 6"
            opacity="0.82"
          />

          {/* Route 1: Recommended Low Risk (Green Path) */}
          <path
            d="M112 276C165 294 268 286 346 250C424 214 456 158 476 98"
            stroke="#15803D"
            strokeWidth="7"
            strokeLinecap="round"
          />
          <path
            d="M112 276C165 294 268 286 346 250C424 214 456 158 476 98"
            stroke="#4ADE80"
            strokeWidth="2.5"
            strokeLinecap="round"
            opacity="0.55"
          />

          {/* Starting Location Pin */}
          <g transform="translate(88, 232)">
            <circle cx="24" cy="44" r="10" fill="#0F2547" opacity="0.14" />
            <path
              d="M24 4C15.7157 4 9 10.7157 9 19C9 29.2 22.4 39.8 24 41C25.6 39.8 39 29.2 39 19C39 10.7157 32.2843 4 24 4Z"
              fill="#0F2547"
            />
            <circle cx="24" cy="18.5" r="5.5" fill="#FFFFFF" />
          </g>

          {/* Destination Location Pin */}
          <g transform="translate(452, 54)">
            <circle cx="24" cy="44" r="10" fill="#1D4ED8" opacity="0.16" />
            <path
              d="M24 4C15.7157 4 9 10.7157 9 19C9 29.2 22.4 39.8 24 41C25.6 39.8 39 29.2 39 19C39 10.7157 32.2843 4 24 4Z"
              fill="#1D4ED8"
            />
            <circle cx="24" cy="18.5" r="5.5" fill="#FFFFFF" />
          </g>
        </svg>

        {/* Start & Destination Clean Labels */}
        <div className="pointer-events-none absolute left-4 bottom-4 sm:left-6 sm:bottom-5 rounded-lg border border-slate-200 bg-white/95 px-3 py-1.5 shadow-xs">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-navy-900">
            <MapPin className="h-3.5 w-3.5 text-navy-900 shrink-0" aria-hidden="true" />
            <span>Start Point</span>
          </div>
        </div>

        <div className="pointer-events-none absolute right-4 top-4 sm:right-6 sm:top-5 rounded-lg border border-blue-200 bg-white/95 px-3 py-1.5 shadow-xs">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-blue-900">
            <MapPin className="h-3.5 w-3.5 text-blue-700 shrink-0" aria-hidden="true" />
            <span>Destination</span>
          </div>
        </div>

        {/* Floating Safety Indicator Callouts (Icon + Explicit Text) */}
        <div className="pointer-events-none absolute left-[34%] top-[18%] hidden sm:flex items-center gap-1.5 rounded-lg border border-rose-200 bg-white/95 px-2.5 py-1 text-xs font-medium text-rose-800 shadow-xs">
          <AlertOctagon className="h-3.5 w-3.5 text-rose-600 shrink-0" aria-hidden="true" />
          <span>High Risk</span>
        </div>

        <div className="pointer-events-none absolute left-[44%] top-[44%] hidden sm:flex items-center gap-1.5 rounded-lg border border-amber-200 bg-white/95 px-2.5 py-1 text-xs font-medium text-amber-800 shadow-xs">
          <AlertTriangle className="h-3.5 w-3.5 text-amber-600 shrink-0" aria-hidden="true" />
          <span>Moderate Risk</span>
        </div>
      </div>

      {/* Bottom Route Information Card */}
      <div className="border-t border-slate-200 bg-white px-5 py-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700 border border-emerald-200">
              <ShieldCheck className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                <p className="text-sm font-semibold text-slate-900">Route A · Low Risk</p>
                <span className="text-xs text-slate-500 tabular-nums">14 min · 3.2 km</span>
              </div>
              <p className="mt-0.5 text-xs text-slate-600">
                Well-lit main streets with fewer identified safety concerns.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-4 text-xs text-slate-500 border-t sm:border-t-0 pt-2 sm:pt-0 border-slate-100 shrink-0">
            <span className="inline-flex items-center gap-1 text-emerald-700 font-medium">
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
              Low
            </span>
            <span className="inline-flex items-center gap-1 text-amber-700 font-medium">
              <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
              Moderate
            </span>
            <span className="inline-flex items-center gap-1 text-rose-700 font-medium">
              <AlertOctagon className="h-3.5 w-3.5" aria-hidden="true" />
              High
            </span>
          </div>
        </div>
      </div>
    </figure>
  );
}
