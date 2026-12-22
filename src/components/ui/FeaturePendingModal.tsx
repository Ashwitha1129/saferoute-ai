import { Map, PhoneCall, ShieldAlert, X } from 'lucide-react';
import { useEffect } from 'react';
import { SITE_CONFIG, UPCOMING_FEATURES } from '@/src/config/site';

export type PendingModalMode =
  | 'route-finder'
  | 'emergency-sos'
  | { type: 'section-coming'; title: string }
  | null;

interface FeaturePendingModalProps {
  mode: PendingModalMode;
  onClose: () => void;
}

export function FeaturePendingModal({ mode, onClose }: FeaturePendingModalProps) {
  useEffect(() => {
    if (!mode) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [mode, onClose]);

  if (!mode) return null;

  const isEmergency = mode === 'emergency-sos';
  const isSectionComing = typeof mode === 'object' && mode.type === 'section-coming';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-navy-950/50 p-4 backdrop-blur-xs"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="pending-modal-title"
    >
      <div
        className="relative w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <div
              className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border ${
                isEmergency
                  ? 'border-rose-200 bg-rose-50 text-rose-700'
                  : 'border-blue-200 bg-blue-50 text-blue-700'
              }`}
            >
              {isEmergency ? (
                <PhoneCall className="h-5 w-5" aria-hidden="true" />
              ) : (
                <Map className="h-5 w-5" aria-hidden="true" />
              )}
            </div>
            <div>
              <p className="text-xs font-medium text-slate-500">
                {isEmergency
                  ? 'Emergency Support Preview'
                  : isSectionComing
                    ? 'Homepage Build in Progress'
                    : 'Upcoming Feature Stage'}
              </p>
              <h2
                id="pending-modal-title"
                className="font-display text-xl font-bold text-navy-900"
              >
                {isEmergency
                  ? 'Emergency SOS Is Coming Soon'
                  : isSectionComing
                    ? `${mode.title} Section Next`
                    : 'Interactive Route Finder Is Coming Soon'}
              </h2>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-slate-500 transition-colors duration-150 hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 cursor-pointer"
            aria-label="Close dialog"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {isEmergency ? (
          <div className="mt-5 space-y-4">
            <p className="text-sm leading-relaxed text-slate-600">
              In-app Emergency SOS calling and one-tap location sharing with trusted contacts are
              currently planned for a later stage of {SITE_CONFIG.brandName} and are not active yet.
            </p>

            <div className="rounded-xl border border-rose-200 bg-rose-50/70 p-4">
              <div className="flex items-start gap-3">
                <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-rose-700" aria-hidden="true" />
                <div className="text-sm text-rose-950">
                  <p className="font-semibold">Need help right now?</p>
                  <p className="mt-1 leading-relaxed text-rose-900/90">
                    Please use your phone directly to call your local emergency services (such as
                    911 in the US/Canada, 112 in the EU/India, or 999 in the UK) and move to a
                    well-lit, public place if possible.
                  </p>
                </div>
              </div>
            </div>
          </div>
        ) : isSectionComing ? (
          <div className="mt-5 space-y-3">
            <p className="text-sm leading-relaxed text-slate-600">
              We are building the {SITE_CONFIG.brandName} homepage step by step. The{' '}
              <span className="font-semibold text-navy-900">{mode.title}</span> section will be
              added in the next stage after reviewing the navigation bar, hero section, and
              map-style illustration.
            </p>
          </div>
        ) : (
          <div className="mt-5 space-y-4">
            <p className="text-sm leading-relaxed text-slate-600">
              This stage introduces the {SITE_CONFIG.brandName} homepage and safety guide. Real
              map navigation and live safety predictions are not active yet and will be added next:
            </p>

            <ul className="divide-y divide-slate-100 rounded-xl border border-slate-200 bg-slate-50/60">
              {UPCOMING_FEATURES.map((item) => (
                <li key={item.id} className="px-4 py-3">
                  <p className="text-sm font-semibold text-navy-900">{item.title}</p>
                  <p className="mt-0.5 text-xs leading-relaxed text-slate-600">
                    {item.description}
                  </p>
                </li>
              ))}
            </ul>
          </div>
        )}

        <div className="mt-6 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="inline-flex min-h-[42px] items-center justify-center rounded-xl bg-navy-900 px-5 py-2.5 text-sm font-semibold text-white transition-colors duration-150 hover:bg-navy-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy-900 cursor-pointer"
          >
            Got It
          </button>
        </div>
      </div>
    </div>
  );
}
