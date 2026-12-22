import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Footer } from '@/src/components/layout/Footer';
import { Navbar } from '@/src/components/layout/Navbar';
import { AboutSection } from '@/src/components/sections/AboutSection';
import { DashboardSection } from '@/src/components/sections/DashboardSection';
import { EmergencySupportSection } from '@/src/components/sections/EmergencySupportSection';
import { HeroSection } from '@/src/components/sections/HeroSection';
import { HowItWorksSection } from '@/src/components/sections/HowItWorksSection';
import { RouteMapSection } from '@/src/components/sections/RouteMapSection';
import { SafetyLevelsSection } from '@/src/components/sections/SafetyLevelsSection';
import { WhySafeRouteSection } from '@/src/components/sections/WhySafeRouteSection';
import {
  FeaturePendingModal,
  type PendingModalMode,
} from '@/src/components/ui/FeaturePendingModal';
import type { SelectedLocation } from '@/src/types/location';
import type { ComputedRouteOption } from '@/src/types/route';
import type { SafetyRiskCategory } from '@/src/types/safetyPrediction';
import type { ShareableRouteInfo } from '@/src/utils/emergencySupport';
import {
  type FavouriteRouteEntry,
  addFavouriteFromHistoryEntry,
  addFavouriteRoute,
  buildOpenFavouriteRouteRequest,
  loadFavouriteRoutes,
  removeFavouriteRoute,
} from '@/src/utils/favouriteRoutes';
import {
  type OpenRouteHistoryRequest,
  type RouteHistoryEntry,
  type RouteSearchCounters,
  buildOpenRouteRequest,
  clearAllRouteHistory,
  computeDashboardStats,
  loadRouteHistory,
  loadRouteSearchCounters,
  recordSearchedRoute,
  removeRouteHistoryEntry,
  saveExplicitRouteToHistory,
  updateHistoryEntryPrediction,
} from '@/src/utils/routeHistory';

export function HomePage() {
  const [modalMode, setModalMode] = useState<PendingModalMode>(null);
  const [activeView, setActiveView] = useState<'home' | 'dashboard'>(() => {
    if (typeof window !== 'undefined' && window.location.hash === '#dashboard') {
      return 'dashboard';
    }
    return 'home';
  });

  const [activeShareableRoute, setActiveShareableRoute] = useState<ShareableRouteInfo | null>(null);
  const [historyEntries, setHistoryEntries] = useState<RouteHistoryEntry[]>(() =>
    loadRouteHistory()
  );
  const [favouriteEntries, setFavouriteEntries] = useState<FavouriteRouteEntry[]>(() =>
    loadFavouriteRoutes()
  );
  const [searchCounters, setSearchCounters] = useState<RouteSearchCounters>(() =>
    loadRouteSearchCounters()
  );
  const [openRouteRequest, setOpenRouteRequest] = useState<OpenRouteHistoryRequest | null>(null);
  const openNonceRef = useRef(0);
  const startInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const onHashChange = () => {
      if (window.location.hash === '#dashboard') {
        setActiveView('dashboard');
      }
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const dashboardStats = useMemo(
    () => computeDashboardStats(historyEntries, searchCounters),
    [historyEntries, searchCounters]
  );

  const scrollToElementById = useCallback((id: string, focusHeadingId?: string) => {
    window.setTimeout(() => {
      const el = document.getElementById(id);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
      if (focusHeadingId) {
        window.setTimeout(() => {
          const heading = document.getElementById(focusHeadingId);
          if (heading instanceof HTMLElement) {
            heading.setAttribute('tabindex', '-1');
            heading.focus({ preventScroll: true });
          }
        }, 300);
      }
    }, 60);
  }, []);

  const handleOpenDashboard = useCallback(() => {
    setActiveView('dashboard');
    if (typeof window !== 'undefined' && window.location.hash !== '#dashboard') {
      window.history.replaceState(null, '', '#dashboard');
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleNavigateHomeSection = useCallback(
    (href: string, _label: string) => {
      const targetId = href.startsWith('#') ? href.slice(1) : 'home';
      setActiveView('home');
      if (typeof window !== 'undefined') {
        window.history.replaceState(null, '', href);
      }
      scrollToElementById(targetId);
    },
    [scrollToElementById]
  );

  const handleFindSafeRoute = useCallback(() => {
    setActiveView('home');
    if (typeof window !== 'undefined') {
      window.history.replaceState(null, '', '#route-finder');
    }
    window.setTimeout(() => {
      const mapSection = document.getElementById('route-finder');
      if (mapSection) {
        mapSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
      window.setTimeout(() => {
        startInputRef.current?.focus({ preventScroll: true });
      }, 350);
    }, 60);
  }, []);

  const handleScrollToEmergency = useCallback(() => {
    setActiveView('home');
    if (typeof window !== 'undefined') {
      window.history.replaceState(null, '', '#emergency-support');
    }
    scrollToElementById('emergency-support', 'emergency-support-heading');
  }, [scrollToElementById]);

  const handleRouteSearchRecorded = useCallback(
    (params: {
      startLocation: SelectedLocation;
      destinationLocation: SelectedLocation;
      routeOption: ComputedRouteOption;
    }): string | null => {
      const result = recordSearchedRoute(params);
      if (!result) return null;
      setHistoryEntries(result.entries);
      setSearchCounters(result.counters);
      return result.recordedEntry.id;
    },
    []
  );

  const handleRoutePredictionUpdated = useCallback(
    (params: {
      entryId: string;
      riskCategory: SafetyRiskCategory;
      riskProbability: number;
    }) => {
      const nextEntries = updateHistoryEntryPrediction(params);
      setHistoryEntries(nextEntries);
    },
    []
  );

  const handleToggleSaveActiveRoute = useCallback(
    (params: {
      startLocation: SelectedLocation;
      destinationLocation: SelectedLocation;
      routeOption: ComputedRouteOption;
      riskCategory: SafetyRiskCategory | null;
      riskProbability: number | null;
    }): boolean => {
      const result = saveExplicitRouteToHistory({
        startLocation: params.startLocation,
        destinationLocation: params.destinationLocation,
        routeOption: params.routeOption,
        predictedRiskCategory: params.riskCategory,
        riskProbability: params.riskProbability,
      });
      if (!result) return false;
      setHistoryEntries(result.entries);
      return result.nextSavedState;
    },
    []
  );

  const handleSaveFavouriteRoute = useCallback(
    (params: {
      startLocation: SelectedLocation;
      destinationLocation: SelectedLocation;
      routeOption: ComputedRouteOption;
      riskCategory: SafetyRiskCategory | null;
      riskProbability: number | null;
    }): { added: boolean; isDuplicate: boolean; message: string } => {
      const result = addFavouriteRoute({
        startLocation: params.startLocation,
        destinationLocation: params.destinationLocation,
        routeOption: params.routeOption,
        predictedRiskCategory: params.riskCategory,
        riskProbability: params.riskProbability,
      });
      setFavouriteEntries(result.entries);
      return {
        added: Boolean(result.added),
        isDuplicate: result.isDuplicate,
        message: result.message,
      };
    },
    []
  );

  const handleRemoveFavouriteRoute = useCallback((favouriteId: string): string => {
    const result = removeFavouriteRoute(favouriteId);
    setFavouriteEntries(result.entries);
    return result.message;
  }, []);

  const handleSaveHistoryEntryToFavourites = useCallback(
    (entry: RouteHistoryEntry): { added: boolean; isDuplicate: boolean; message: string } => {
      const result = addFavouriteFromHistoryEntry(entry);
      setFavouriteEntries(result.entries);
      return {
        added: Boolean(result.added),
        isDuplicate: result.isDuplicate,
        message: result.message,
      };
    },
    []
  );

  const handleOpenHistoryRoute = useCallback(
    (entry: RouteHistoryEntry) => {
      openNonceRef.current += 1;
      const req = buildOpenRouteRequest(entry, openNonceRef.current);
      if (!req) return;
      setOpenRouteRequest(req);
      setActiveView('home');
      if (typeof window !== 'undefined') {
        window.history.replaceState(null, '', '#route-finder');
      }
      scrollToElementById('route-finder');
    },
    [scrollToElementById]
  );

  const handleOpenFavouriteRoute = useCallback(
    (entry: FavouriteRouteEntry) => {
      openNonceRef.current += 1;
      const req = buildOpenFavouriteRouteRequest(entry, openNonceRef.current);
      if (!req) return;
      setOpenRouteRequest(req);
      setActiveView('home');
      if (typeof window !== 'undefined') {
        window.history.replaceState(null, '', '#route-finder');
      }
      scrollToElementById('route-finder');
    },
    [scrollToElementById]
  );

  const handleRemoveEntry = useCallback((entryId: string) => {
    setHistoryEntries(removeRouteHistoryEntry(entryId));
  }, []);

  const handleClearHistory = useCallback(() => {
    const cleared = clearAllRouteHistory();
    setHistoryEntries(cleared.entries);
    setSearchCounters(cleared.counters);
  }, []);

  return (
    <div className="flex min-h-screen flex-col bg-white text-slate-900">
      <Navbar
        activeView={activeView}
        onOpenDashboard={handleOpenDashboard}
        onNavigateHomeSection={handleNavigateHomeSection}
        onOpenEmergency={handleScrollToEmergency}
        onSectionPending={(title) => setModalMode({ type: 'section-coming', title })}
      />

      <main className="flex-1">
        {activeView === 'dashboard' ? (
          <DashboardSection
            entries={historyEntries}
            favourites={favouriteEntries}
            stats={dashboardStats}
            onOpenRoute={handleOpenHistoryRoute}
            onOpenFavourite={handleOpenFavouriteRoute}
            onRemoveFavourite={handleRemoveFavouriteRoute}
            onSaveHistoryToFavourites={handleSaveHistoryEntryToFavourites}
            onRemoveEntry={handleRemoveEntry}
            onClearHistory={handleClearHistory}
            onPlanNewRoute={handleFindSafeRoute}
          />
        ) : (
          <>
            <HeroSection
              onFindRouteClick={handleFindSafeRoute}
              onHowItWorksPending={() =>
                setModalMode({ type: 'section-coming', title: 'How It Works' })
              }
            />
            <RouteMapSection
              startInputRef={startInputRef}
              openRouteRequest={openRouteRequest}
              historyEntries={historyEntries}
              favouriteEntries={favouriteEntries}
              onActiveShareableRouteChange={setActiveShareableRoute}
              onRouteSearchRecorded={handleRouteSearchRecorded}
              onRoutePredictionUpdated={handleRoutePredictionUpdated}
              onToggleSaveActiveRoute={handleToggleSaveActiveRoute}
              onSaveFavouriteRoute={handleSaveFavouriteRoute}
              onRemoveFavouriteRoute={handleRemoveFavouriteRoute}
            />
            <SafetyLevelsSection />
            <HowItWorksSection />
            <WhySafeRouteSection />
            <AboutSection />
            <EmergencySupportSection
              activeShareableRoute={activeShareableRoute}
              onJumpToPlanner={handleFindSafeRoute}
            />
          </>
        )}
      </main>

      <Footer
        onOpenEmergency={handleScrollToEmergency}
        onOpenDashboard={handleOpenDashboard}
        onNavigateHomeSection={handleNavigateHomeSection}
      />

      <FeaturePendingModal mode={modalMode} onClose={() => setModalMode(null)} />
    </div>
  );
}
