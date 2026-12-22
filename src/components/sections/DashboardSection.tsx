import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Bike,
  Bookmark,
  Bus,
  Calendar,
  Car,
  CheckCircle2,
  Clock,
  Database,
  Footprints,
  Heart,
  History,
  Info,
  MapPin,
  Navigation,
  Route as RouteIcon,
  ShieldCheck,
  Trash2,
  UserX,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import type { SupportedTravelMode } from '@/src/types/route';
import { RISK_VISUAL_STYLES } from '@/src/types/safetyPrediction';
import {
  type FavouriteRouteEntry,
  isRouteInFavourites,
} from '@/src/utils/favouriteRoutes';
import type {
  DashboardSummaryStats,
  RouteHistoryEntry,
} from '@/src/utils/routeHistory';

interface DashboardSectionProps {
  entries: RouteHistoryEntry[];
  favourites: FavouriteRouteEntry[];
  stats: DashboardSummaryStats;
  onOpenRoute: (entry: RouteHistoryEntry) => void;
  onOpenFavourite: (entry: FavouriteRouteEntry) => void;
  onRemoveFavourite: (favouriteId: string) => string;
  onSaveHistoryToFavourites: (entry: RouteHistoryEntry) => {
    added: boolean;
    isDuplicate: boolean;
    message: string;
  };
  onRemoveEntry: (entryId: string) => void;
  onClearHistory: () => void;
  onPlanNewRoute: () => void;
}

function TravelModeBadgeIcon({ mode }: { mode: SupportedTravelMode }) {
  switch (mode) {
    case 'WALKING':
      return <Footprints className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />;
    case 'BICYCLING':
      return <Bike className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />;
    case 'TRANSIT':
      return <Bus className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />;
    default:
      return <Car className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />;
  }
}

export function DashboardSection({
  entries,
  favourites,
  stats,
  onOpenRoute,
  onOpenFavourite,
  onRemoveFavourite,
  onSaveHistoryToFavourites,
  onRemoveEntry,
  onClearHistory,
  onPlanNewRoute,
}: DashboardSectionProps) {
  const [filterMode, setFilterMode] = useState<'all' | 'favourites'>('all');
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);
  const [favouriteNotice, setFavouriteNotice] = useState<string | null>(null);
  const [historyFeedback, setHistoryFeedback] = useState<string | null>(null);

  const syncedSavedCount = favourites.length;

  const visibleHistoryEntries = useMemo(() => {
    if (filterMode === 'favourites') {
      return entries.filter((entry) =>
        Boolean(
          isRouteInFavourites({
            favourites,
            origin: { lat: entry.origin.lat, lng: entry.origin.lng },
            destination: { lat: entry.destination.lat, lng: entry.destination.lng },
            travelMode: entry.travelMode,
            routeTitle: entry.routeTitle,
          })
        )
      );
    }
    return entries;
  }, [entries, favourites, filterMode]);

  const handleRemoveSingleHistory = (entry: RouteHistoryEntry) => {
    onRemoveEntry(entry.id);
    setHistoryFeedback(
      `Removed route "${entry.origin.label} to ${entry.destination.label}" from recent history.`
    );
  };

  const handleConfirmClearAllHistory = () => {
    onClearHistory();
    setConfirmClearOpen(false);
    setFilterMode('all');
    setHistoryFeedback('Cleared all local route history and search summary counters.');
  };

  const handleRemoveFavouriteCard = (favId: string) => {
    const msg = onRemoveFavourite(favId);
    setFavouriteNotice(msg);
  };

  const handleSaveFromHistory = (entry: RouteHistoryEntry) => {
    const res = onSaveHistoryToFavourites(entry);
    setFavouriteNotice(res.message);
  };

  return (
    <section
      id="dashboard"
      aria-labelledby="dashboard-heading"
      className="bg-gradient-to-b from-[#F4F8FF] via-white to-[#F4F8FF]/45 py-12 sm:py-16"
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        {/* Top Bar & Welcome Heading */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <button
              type="button"
              onClick={onPlanNewRoute}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-700 hover:text-blue-800 cursor-pointer"
            >
              <ArrowLeft className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Back to Route Planner</span>
            </button>

            <h1
              id="dashboard-heading"
              className="mt-2 font-display text-2xl font-bold tracking-tight text-navy-950 sm:text-3xl text-balance"
            >
              Welcome to Your SafeRoute AI Dashboard
            </h1>
            <p className="mt-2 max-w-2xl text-sm leading-relaxed text-slate-600 sm:text-base">
              Review your actual searched routes, manage Favourite Routes, inspect predicted safety
              risks, and reopen any journey directly on the map.
            </p>
          </div>

          <button
            type="button"
            onClick={onPlanNewRoute}
            className="inline-flex min-h-[44px] w-full sm:w-auto items-center justify-center gap-2 rounded-xl bg-navy-900 px-5 py-2.5 text-sm font-semibold text-white whitespace-nowrap shrink-0 shadow-xs transition-colors hover:bg-navy-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy-900 cursor-pointer"
          >
            <Navigation className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Search New Route</span>
          </button>
        </div>

        {/* Honest Authentication & Database Persistence Notice */}
        <div
          role="note"
          className="mt-6 grid grid-cols-1 gap-3 rounded-2xl border border-amber-200/90 bg-amber-50/75 p-4 text-xs text-amber-950 md:grid-cols-2"
        >
          <div className="flex items-start gap-2.5">
            <UserX className="mt-0.5 h-4 w-4 shrink-0 text-amber-800" aria-hidden="true" />
            <div>
              <p className="font-bold text-amber-950">
                User Account Status: Not Signed In (Authentication Unavailable)
              </p>
              <p className="mt-1 leading-relaxed text-amber-900">
                User authentication is not implemented yet, so route history and favourites are
                tied to this browser rather than a signed-in user account.
              </p>
            </div>
          </div>

          <div className="flex items-start gap-2.5">
            <Database className="mt-0.5 h-4 w-4 shrink-0 text-amber-800" aria-hidden="true" />
            <div>
              <p className="font-bold text-amber-950">
                Storage Status: Temporary Browser Storage Only (No Database Connected)
              </p>
              <p className="mt-1 leading-relaxed text-amber-900">
                No backend cloud database is connected yet. History and favourites stay in this
                browser&apos;s{' '}
                <code className="rounded bg-amber-100 px-1 py-0.5 text-[11px]">localStorage</code>{' '}
                and are not persisted across devices.
              </p>
            </div>
          </div>
        </div>

        {/* 3 Summary Cards */}
        <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-3">
          <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-semibold text-slate-500">Total Routes Searched</p>
              <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-blue-200/80 bg-[#F4F8FF] text-blue-700">
                <RouteIcon className="h-4 w-4" aria-hidden="true" />
              </div>
            </div>
            <p className="mt-3 font-display text-3xl font-extrabold text-navy-950 tabular-nums">
              {stats.totalRoutesSearched}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              {stats.totalRoutesSearched === 0
                ? 'No route searches recorded yet'
                : 'Actual searches completed in this browser'}
            </p>
          </article>

          <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-semibold text-slate-500">Routes Saved (Favourites)</p>
              <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-rose-200 bg-rose-50 text-rose-600">
                <Heart className="h-4 w-4" aria-hidden="true" />
              </div>
            </div>
            <p className="mt-3 font-display text-3xl font-extrabold text-navy-950 tabular-nums">
              {syncedSavedCount}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              {syncedSavedCount === 0
                ? 'Save routes from comparison cards'
                : `Synced with Favourite Routes (${syncedSavedCount} saved)`}
            </p>
          </article>

          <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-semibold text-slate-500">
                Most Frequently Used Travel Mode
              </p>
              <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-blue-200/80 bg-[#F4F8FF] text-blue-700">
                <ShieldCheck className="h-4 w-4" aria-hidden="true" />
              </div>
            </div>
            <p className="mt-3 font-display text-xl font-bold text-navy-950 sm:text-2xl">
              {stats.mostFrequentTravelMode ?? 'Unavailable'}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              {stats.mostFrequentTravelMode
                ? 'Derived from your actual searched routes'
                : 'Unavailable until at least one route is searched'}
            </p>
          </article>
        </div>

        {/* Dedicated Favourite Routes Section */}
        <section
          aria-labelledby="favourite-routes-heading"
          className="mt-8 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:p-8"
        >
          <div className="flex flex-col gap-3 border-b border-slate-200/80 pb-5 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-rose-700">
                <Heart className="h-4 w-4 fill-rose-600 text-rose-600 shrink-0" aria-hidden="true" />
                <span>Saved Journey Bookmarks</span>
              </div>
              <h2
                id="favourite-routes-heading"
                className="mt-1 font-display text-xl font-bold text-navy-950"
              >
                Favourite Routes ({favourites.length})
              </h2>
              <p className="mt-1 text-xs text-slate-600">
                Duplicate entries are prevented automatically and changes stay synced with the Route
                Planner.
              </p>
            </div>
          </div>

          {favouriteNotice && (
            <div
              role="status"
              className="mt-4 flex items-center gap-2 rounded-xl border border-green-200 bg-green-50 px-4 py-3 text-xs font-medium text-green-900"
            >
              <CheckCircle2 className="h-4 w-4 shrink-0 text-green-700" aria-hidden="true" />
              <span>{favouriteNotice}</span>
            </div>
          )}

          {favourites.length === 0 ? (
            <div className="mt-6 rounded-2xl border border-dashed border-slate-300 bg-slate-50/70 px-6 py-10 text-center">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border border-rose-200 bg-white text-rose-600 shadow-xs">
                <Heart className="h-6 w-6" aria-hidden="true" />
              </div>
              <h3 className="mt-4 font-display text-lg font-bold text-navy-950">
                No favourite routes yet
              </h3>
              <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-slate-600">
                Generate routes in the Route Planner and click{' '}
                <strong className="font-semibold text-navy-950">Save to Favourites</strong> on any
                route comparison card to bookmark it here.
              </p>
              <div className="mt-5">
                <button
                  type="button"
                  onClick={onPlanNewRoute}
                  className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-xl bg-navy-900 px-5 py-2 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-navy-800 cursor-pointer"
                >
                  <Navigation className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>Browse Routes in Planner</span>
                </button>
              </div>
            </div>
          ) : (
            <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
              {favourites.map((fav) => {
                const riskStyle = fav.predictedRiskCategory
                  ? RISK_VISUAL_STYLES[fav.predictedRiskCategory]
                  : null;
                const savedDateLabel = new Date(fav.savedAtIso).toLocaleString([], {
                  year: 'numeric',
                  month: 'short',
                  day: 'numeric',
                  hour: '2-digit',
                  minute: '2-digit',
                });

                return (
                  <article
                    key={fav.id}
                    className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-4 shadow-xs transition-colors hover:border-blue-300"
                  >
                    <div>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 rounded-lg border border-blue-200/80 bg-[#F4F8FF] px-2.5 py-1 text-xs font-semibold text-navy-900">
                          <TravelModeBadgeIcon mode={fav.travelMode} />
                          <span>{fav.travelModeLabel}</span>
                        </span>

                        {riskStyle ? (
                          <span
                            className={`inline-flex items-center gap-1.5 rounded-lg border px-2 py-0.5 text-[11px] font-semibold ${riskStyle.badgeClass}`}
                          >
                            <span
                              className={`h-1.5 w-1.5 rounded-full ${riskStyle.dotClass}`}
                              aria-hidden="true"
                            />
                            <span>{riskStyle.label}</span>
                          </span>
                        ) : (
                          <span className="rounded-lg border border-slate-200 bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600">
                            Risk unavailable
                          </span>
                        )}
                      </div>

                      <p className="mt-3 text-xs font-semibold text-blue-700">
                        {fav.routeTitle}
                        {fav.corridorDescription ? ` · via ${fav.corridorDescription}` : ''}
                      </p>

                      <div className="mt-1.5 space-y-1 text-sm font-bold text-navy-950">
                        <p className="flex min-w-0 items-start gap-1.5">
                          <MapPin
                            className="mt-0.5 h-3.5 w-3.5 shrink-0 text-navy-900"
                            aria-hidden="true"
                          />
                          <span className="min-w-0 break-words">{fav.origin.label}</span>
                        </p>
                        <p className="flex min-w-0 items-start gap-1.5 text-blue-800">
                          <MapPin
                            className="mt-0.5 h-3.5 w-3.5 shrink-0 text-blue-700"
                            aria-hidden="true"
                          />
                          <span className="min-w-0 break-words">{fav.destination.label}</span>
                        </p>
                      </div>

                      <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-600 tabular-nums">
                        <span className="inline-flex items-center gap-1">
                          <Clock className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                          <span>{fav.durationText}</span>
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <RouteIcon className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                          <span>{fav.distanceText}</span>
                        </span>
                      </div>

                      <p className="mt-2 text-[11px] text-slate-500">Saved {savedDateLabel}</p>
                    </div>

                    <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3">
                      <button
                        type="button"
                        onClick={() => onOpenFavourite(fav)}
                        className="inline-flex flex-1 min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-navy-900 px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-navy-800 cursor-pointer"
                      >
                        <Navigation className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        <span>Open Route</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleRemoveFavouriteCard(fav.id)}
                        aria-label={`Remove ${fav.origin.label} to ${fav.destination.label} from favourites`}
                        className="inline-flex min-h-[44px] items-center justify-center gap-1 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-800 transition-colors hover:bg-rose-100 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        <span>Remove</span>
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>

        {/* Recent Routes Section */}
        <section
          aria-labelledby="recent-routes-heading"
          className="mt-8 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:p-8"
        >
          <div className="flex flex-col gap-4 border-b border-slate-200/80 pb-5 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-700">
                <History className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Browser-Local Journey Log</span>
              </div>
              <h2
                id="recent-routes-heading"
                className="mt-1 font-display text-xl font-bold text-navy-950"
              >
                Recent Routes ({entries.length})
              </h2>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              {/* Filter Tabs */}
              <div
                role="tablist"
                aria-label="Filter recent routes"
                className="inline-flex w-full sm:w-auto rounded-xl border border-slate-200 bg-slate-50 p-1 text-xs"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={filterMode === 'all'}
                  onClick={() => setFilterMode('all')}
                  className={`flex-1 sm:flex-initial min-h-[40px] rounded-lg px-3 py-1.5 font-semibold transition-colors cursor-pointer ${
                    filterMode === 'all'
                      ? 'bg-white text-navy-950 shadow-xs'
                      : 'text-slate-600 hover:text-navy-950'
                  }`}
                >
                  All Recent ({entries.length})
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={filterMode === 'favourites'}
                  onClick={() => setFilterMode('favourites')}
                  className={`flex-1 sm:flex-initial min-h-[40px] rounded-lg px-3 py-1.5 font-semibold transition-colors cursor-pointer ${
                    filterMode === 'favourites'
                      ? 'bg-white text-navy-950 shadow-xs'
                      : 'text-slate-600 hover:text-navy-950'
                  }`}
                >
                  In Favourites
                </button>
              </div>

              {(entries.length > 0 || stats.totalRoutesSearched > 0) && !confirmClearOpen && (
                <button
                  type="button"
                  onClick={() => {
                    setConfirmClearOpen(true);
                    setHistoryFeedback(null);
                  }}
                  className="inline-flex min-h-[44px] w-full sm:w-auto items-center justify-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-semibold text-rose-800 transition-colors hover:bg-rose-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-600 cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>Clear History</span>
                </button>
              )}
            </div>
          </div>

          {/* Clear History Confirmation Banner */}
          {confirmClearOpen && (
            <div
              role="alertdialog"
              aria-label="Confirm clearing route history"
              className="mt-5 flex flex-col gap-3 rounded-xl border border-rose-200 bg-rose-50/90 p-4 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="flex items-start gap-2.5 text-xs text-rose-950">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-700" aria-hidden="true" />
                <div>
                  <p className="font-bold">Confirm Clear All Route History</p>
                  <p className="mt-0.5 text-rose-900">
                    Removes all {entries.length} recent history entries and resets search counters.
                    Your saved Favourite Routes remain intact unless removed individually.
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={handleConfirmClearAllHistory}
                  className="inline-flex min-h-[38px] items-center justify-center rounded-xl bg-rose-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-rose-700 cursor-pointer"
                >
                  Confirm Clear History
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmClearOpen(false)}
                  className="inline-flex min-h-[38px] items-center justify-center rounded-xl border border-slate-200 bg-white px-4 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            </div>
          )}

          {historyFeedback && (
            <div
              role="status"
              className="mt-4 flex items-center gap-2 rounded-xl border border-green-200 bg-green-50 px-4 py-3 text-xs font-medium text-green-900"
            >
              <CheckCircle2 className="h-4 w-4 shrink-0 text-green-700" aria-hidden="true" />
              <span>{historyFeedback}</span>
            </div>
          )}

          {/* Friendly Empty State or Route History List */}
          {visibleHistoryEntries.length === 0 ? (
            <div className="mt-6 rounded-2xl border border-dashed border-slate-300 bg-slate-50/70 px-6 py-10 text-center">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border border-blue-200 bg-white text-blue-700 shadow-xs">
                <History className="h-6 w-6" aria-hidden="true" />
              </div>
              <h3 className="mt-4 font-display text-lg font-bold text-navy-950">
                {filterMode === 'favourites' && entries.length > 0
                  ? 'No recent routes match your favourites'
                  : 'No route history yet'}
              </h3>
              <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-slate-600">
                {filterMode === 'favourites' && entries.length > 0
                  ? 'Click Save to Favourites on any recent route entry or route comparison card.'
                  : 'When you search for a safe route between two locations, your actual searched routes, travel modes, and ML risk assessments will appear here.'}
              </p>
              <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
                {filterMode === 'favourites' && entries.length > 0 ? (
                  <button
                    type="button"
                    onClick={() => setFilterMode('all')}
                    className="inline-flex min-h-[42px] items-center justify-center rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-navy-900 hover:bg-slate-50 cursor-pointer"
                  >
                    View All Recent Routes
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={onPlanNewRoute}
                    className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-navy-900 px-5 py-2.5 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-navy-800 cursor-pointer"
                  >
                    <Navigation className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>Plan Your First Route</span>
                  </button>
                )}
              </div>
            </div>
          ) : (
            <div className="mt-6 space-y-4">
              {visibleHistoryEntries.map((entry) => {
                const riskStyle = entry.predictedRiskCategory
                  ? RISK_VISUAL_STYLES[entry.predictedRiskCategory]
                  : null;
                const matchedFav = isRouteInFavourites({
                  favourites,
                  origin: { lat: entry.origin.lat, lng: entry.origin.lng },
                  destination: { lat: entry.destination.lat, lng: entry.destination.lng },
                  travelMode: entry.travelMode,
                  routeTitle: entry.routeTitle,
                });
                const searchedDateLabel = new Date(entry.searchedAtIso).toLocaleString([], {
                  year: 'numeric',
                  month: 'short',
                  day: 'numeric',
                  hour: '2-digit',
                  minute: '2-digit',
                });

                return (
                  <article
                    key={entry.id}
                    className="rounded-xl border border-slate-200 bg-white p-4 transition-colors hover:border-slate-300 sm:p-5"
                  >
                    <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                      {/* Left: Origin, Destination & Metadata */}
                      <div className="min-w-0 flex-1 space-y-2.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="inline-flex items-center gap-1.5 rounded-lg border border-blue-200/80 bg-[#F4F8FF] px-2.5 py-1 text-xs font-semibold text-navy-900">
                            <TravelModeBadgeIcon mode={entry.travelMode} />
                            <span>{entry.travelModeLabel}</span>
                          </span>

                          {riskStyle ? (
                            <span
                              className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-semibold ${riskStyle.badgeClass}`}
                            >
                              <span
                                className={`h-2 w-2 rounded-full ${riskStyle.dotClass}`}
                                aria-hidden="true"
                              />
                              <span>
                                {riskStyle.label}
                                {entry.riskProbability !== null
                                  ? ` (${(entry.riskProbability * 100).toFixed(0)}%)`
                                  : ''}
                              </span>
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-600">
                              <Info className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                              <span>Risk prediction unavailable</span>
                            </span>
                          )}

                          {matchedFav && (
                            <span className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2 py-0.5 text-[11px] font-semibold text-rose-800">
                              <Heart
                                className="h-3 w-3 fill-rose-600 text-rose-600"
                                aria-hidden="true"
                              />
                              <span>In Favourites</span>
                            </span>
                          )}
                        </div>

                        <div className="flex flex-col gap-1 sm:flex-row sm:flex-wrap sm:items-center sm:gap-2">
                          <span className="inline-flex min-w-0 items-start gap-1.5 text-sm font-bold text-navy-950">
                            <MapPin
                              className="mt-0.5 h-3.5 w-3.5 shrink-0 text-navy-900"
                              aria-hidden="true"
                            />
                            <span className="min-w-0 break-words">{entry.origin.label}</span>
                          </span>
                          <ArrowRight
                            className="hidden h-3.5 w-3.5 shrink-0 text-slate-400 sm:inline"
                            aria-hidden="true"
                          />
                          <span className="inline-flex min-w-0 items-start gap-1.5 text-sm font-bold text-blue-800">
                            <MapPin
                              className="mt-0.5 h-3.5 w-3.5 shrink-0 text-blue-700"
                              aria-hidden="true"
                            />
                            <span className="min-w-0 break-words">{entry.destination.label}</span>
                          </span>
                        </div>

                        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600 tabular-nums">
                          <span className="inline-flex items-center gap-1">
                            <RouteIcon className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                            <span>{entry.distanceText || 'Distance unavailable'}</span>
                          </span>
                          <span className="inline-flex items-center gap-1">
                            <Clock className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                            <span>{entry.durationText || 'Travel time unavailable'}</span>
                          </span>
                          <span className="inline-flex items-center gap-1 text-slate-500">
                            <Calendar className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                            <span>Searched {searchedDateLabel}</span>
                          </span>
                        </div>
                      </div>

                      {/* Right: Action Buttons */}
                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => onOpenRoute(entry)}
                          className="inline-flex min-h-[44px] flex-1 sm:flex-initial items-center justify-center gap-1.5 rounded-xl bg-navy-900 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-navy-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy-900 cursor-pointer"
                        >
                          <Navigation className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                          <span>Open Route</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            if (matchedFav) {
                              handleRemoveFavouriteCard(matchedFav.id);
                            } else {
                              handleSaveFromHistory(entry);
                            }
                          }}
                          className={`inline-flex min-h-[44px] flex-1 sm:flex-initial items-center justify-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                            matchedFav
                              ? 'border-rose-200 bg-rose-50 text-rose-800 hover:bg-rose-100'
                              : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                          }`}
                        >
                          <Bookmark
                            className={`h-3.5 w-3.5 shrink-0 ${
                              matchedFav ? 'fill-rose-600 text-rose-600' : ''
                            }`}
                            aria-hidden="true"
                          />
                          <span>{matchedFav ? 'Remove Favourite' : 'Save to Favourites'}</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => handleRemoveSingleHistory(entry)}
                          aria-label={`Remove route from ${entry.origin.label} to ${entry.destination.label}`}
                          className="inline-flex min-h-[44px] items-center justify-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition-colors hover:border-rose-200 hover:bg-rose-50 hover:text-rose-800 cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                          <span>Remove</span>
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </section>
  );
}
