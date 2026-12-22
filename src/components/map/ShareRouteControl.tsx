import {
  AlertCircle,
  Check,
  CheckCircle2,
  Copy,
  Navigation,
  Share2,
  X,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { getTravelModeLabel } from '@/src/types/route';
import {
  type LocationSharePayload,
  type ShareableRouteInfo,
  buildRouteSharePayload,
} from '@/src/utils/emergencySupport';

interface ShareRouteControlProps {
  route: ShareableRouteInfo | null;
  compact?: boolean;
  onJumpToPlanner?: () => void;
}

export function ShareRouteControl({
  route,
  compact = false,
  onJumpToPlanner,
}: ShareRouteControlProps) {
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [pendingPayload, setPendingPayload] = useState<LocationSharePayload | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);

  const canUseNativeShare =
    typeof navigator !== 'undefined' && typeof navigator.share === 'function';

  useEffect(() => {
    // Reset confirmation modal state cleanly if the active route changes
    setConfirmOpen(false);
    setPendingPayload(null);
    setStatusMessage(null);
    setErrorMessage(null);
    setCopiedLink(false);
  }, [
    route?.routeTitle,
    route?.travelMode,
    route?.origin.lat,
    route?.origin.lng,
    route?.destination.lat,
    route?.destination.lng,
  ]);

  const handleOpenConfirm = () => {
    setStatusMessage(null);
    setErrorMessage(null);
    setCopiedLink(false);

    if (!route) {
      setErrorMessage(
        'No active route is selected yet. Plan a route first to share starting and destination coordinates.'
      );
      return;
    }

    const payload = buildRouteSharePayload(route);
    if (!payload) {
      setErrorMessage(
        'Unable to generate a Google Maps directions link because route coordinates are invalid or identical.'
      );
      return;
    }

    setPendingPayload(payload);
    setConfirmOpen(true);
  };

  const handleConfirmNativeShare = async () => {
    if (!pendingPayload) return;
    setStatusMessage(null);
    setErrorMessage(null);

    if (!canUseNativeShare) {
      setErrorMessage(
        'Native device sharing is unavailable in this browser. Use Confirm & Copy Link below.'
      );
      return;
    }

    try {
      await navigator.share(pendingPayload);
      setStatusMessage(
        'Device share sheet opened with your Google Maps route link. Please verify sending in your chosen app — SafeRoute AI does not automatically confirm message delivery.'
      );
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') {
        setErrorMessage('Route sharing was cancelled before sending.');
      } else {
        setErrorMessage(
          'Unable to complete native device sharing. Please use Confirm & Copy Link instead.'
        );
      }
    }
  };

  const handleConfirmCopyLink = async () => {
    if (!pendingPayload) return;
    setStatusMessage(null);
    setErrorMessage(null);

    if (typeof navigator === 'undefined' || !navigator.clipboard?.writeText) {
      setErrorMessage(
        'Automatic clipboard copying is not supported in this browser. Select and copy the link shown above manually.'
      );
      return;
    }

    try {
      await navigator.clipboard.writeText(pendingPayload.url);
      setCopiedLink(true);
      setStatusMessage(
        'Google Maps route directions link copied to clipboard. Paste and share it only with people you trust — SafeRoute AI does not send SMS or confirm delivery.'
      );
      window.setTimeout(() => setCopiedLink(false), 3000);
    } catch {
      setErrorMessage(
        'Unable to copy link due to browser permissions. Copy the Google Maps link shown above manually.'
      );
    }
  };

  return (
    <div className={compact ? 'flex w-full sm:w-auto flex-col items-stretch sm:items-end' : 'space-y-3'}>
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={handleOpenConfirm}
          className={`inline-flex items-center justify-center gap-1.5 rounded-xl font-semibold transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 cursor-pointer ${
            compact
              ? 'min-h-[44px] w-full sm:w-auto border border-blue-200 bg-white px-3.5 py-2 text-xs text-blue-900 hover:bg-blue-50'
              : 'min-h-[46px] w-full bg-navy-900 px-4 py-2.5 text-sm text-white shadow-xs hover:bg-navy-800'
          }`}
        >
          <Share2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>Share My Route</span>
        </button>

        {!route && onJumpToPlanner && !compact && (
          <button
            type="button"
            onClick={onJumpToPlanner}
            className="inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-navy-900 transition-colors hover:bg-slate-50 cursor-pointer"
          >
            <Navigation className="h-3.5 w-3.5 text-blue-700 shrink-0" aria-hidden="true" />
            <span>Open Route Planner</span>
          </button>
        )}
      </div>

      {confirmOpen && pendingPayload && route && (
        <div
          role="dialog"
          aria-label="Confirm before sharing route"
          className="mt-3 w-full max-w-full sm:max-w-xl rounded-xl border border-blue-200 bg-[#F4F8FF] p-4 text-left text-xs shadow-xs"
        >
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="font-bold text-navy-950">Confirm Before Sharing Your Route</p>
              <p className="mt-0.5 text-[11px] text-slate-600">
                {route.routeTitle} &middot; {getTravelModeLabel(route.travelMode)}
                {route.distanceText ? ` · ${route.distanceText}` : ''}
                {route.durationText ? ` · ${route.durationText}` : ''}
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setConfirmOpen(false);
                setPendingPayload(null);
              }}
              aria-label="Close route share confirmation"
              className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-medium text-slate-500 hover:bg-white hover:text-navy-950 cursor-pointer"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Cancel</span>
            </button>
          </div>

          <dl className="mt-2.5 space-y-1 text-[11px] text-slate-700">
            <div>
              <dt className="inline font-semibold text-navy-950">Start: </dt>
              <dd className="inline">
                {route.origin.label}{' '}
                <span className="text-slate-500 tabular-nums">
                  ({route.origin.lat.toFixed(5)}, {route.origin.lng.toFixed(5)})
                </span>
              </dd>
            </div>
            <div>
              <dt className="inline font-semibold text-navy-950">Destination: </dt>
              <dd className="inline">
                {route.destination.label}{' '}
                <span className="text-slate-500 tabular-nums">
                  ({route.destination.lat.toFixed(5)}, {route.destination.lng.toFixed(5)})
                </span>
              </dd>
            </div>
          </dl>

          <p className="mt-2 break-all rounded-lg border border-blue-200/80 bg-white px-2.5 py-2 font-mono text-[11px] text-blue-900">
            {pendingPayload.url}
          </p>

          <p className="mt-2 text-[11px] leading-relaxed text-slate-600">
            Saved emergency contact details are never exposed in shared links. No SMS or message is
            sent automatically.
          </p>

          <div className="mt-3 flex flex-col gap-2 sm:flex-row">
            {canUseNativeShare && (
              <button
                type="button"
                onClick={() => {
                  void handleConfirmNativeShare();
                }}
                className="inline-flex flex-1 min-h-[40px] items-center justify-center gap-1.5 rounded-xl bg-blue-700 px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-blue-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 cursor-pointer"
              >
                <Share2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>Confirm &amp; Share</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                void handleConfirmCopyLink();
              }}
              className={`inline-flex flex-1 min-h-[40px] items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 cursor-pointer ${
                canUseNativeShare
                  ? 'border border-slate-300 bg-white text-navy-950 hover:bg-slate-50'
                  : 'bg-blue-700 text-white hover:bg-blue-800'
              }`}
            >
              {copiedLink ? (
                <Check className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              ) : (
                <Copy className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              )}
              <span>{copiedLink ? 'Link Copied' : 'Confirm & Copy Link'}</span>
            </button>
          </div>
        </div>
      )}

      {statusMessage && (
        <div
          role="status"
          className="mt-2.5 flex items-start gap-2 rounded-xl border border-green-200 bg-green-50 p-3 text-left text-xs leading-relaxed text-green-900"
        >
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-green-700" aria-hidden="true" />
          <span>{statusMessage}</span>
        </div>
      )}

      {errorMessage && (
        <div
          role="alert"
          className="mt-2.5 flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-left text-xs leading-relaxed text-amber-950"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />
          <span>{errorMessage}</span>
        </div>
      )}
    </div>
  );
}
