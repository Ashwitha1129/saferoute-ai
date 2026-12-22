import {
  APILoadingStatus,
  APIProvider,
  AdvancedMarker,
  InfoWindow,
  Map as GoogleMap,
  Pin,
  useAdvancedMarkerRef,
  useApiIsLoaded,
  useApiLoadingStatus,
  useMap,
  useMapsLibrary,
} from '@vis.gl/react-google-maps';
import {
  AlertCircle,
  ArrowRight,
  ArrowUpDown,
  Bike,
  Bookmark,
  Bus,
  Car,
  CheckCircle2,
  Clock,
  Footprints,
  Heart,
  LocateFixed,
  Loader2,
  MapPin,
  Route as RouteIcon,
  X,
} from 'lucide-react';
import { type FormEvent, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { LightingInformationSection } from '@/src/components/map/LightingInformationSection';
import { LiveWeatherSection } from '@/src/components/map/LiveWeatherSection';
import { LocationInputField } from '@/src/components/map/LocationInputField';
import { RecommendedRouteCard } from '@/src/components/map/RecommendedRouteCard';
import { RoadTypeDetectionSection } from '@/src/components/map/RoadTypeDetectionSection';
import { RouteComparisonSection } from '@/src/components/map/RouteComparisonSection';
import { RouteDetailsPanel } from '@/src/components/map/RouteDetailsPanel';
import { RoutePolylinesOverlay } from '@/src/components/map/RoutePolylinesOverlay';
import { RouteSafetyInformationSection } from '@/src/components/map/RouteSafetyInformationSection';
import { RouteSafetyPredictionPanel } from '@/src/components/map/RouteSafetyPredictionPanel';
import { ShareRouteControl } from '@/src/components/map/ShareRouteControl';
import { TrafficAndRoadConditionsSection } from '@/src/components/map/TrafficAndRoadConditionsSection';
import {
  isQuotaError,
  searchPlaceByText,
} from '@/src/hooks/useAutocompleteSuggestions';
import { useRoutePlanner } from '@/src/hooks/useRoutePlanner';
import { useRouteWeather } from '@/src/hooks/useRouteWeather';
import { useSafetyPrediction } from '@/src/hooks/useSafetyPrediction';
import type { SelectedLocation } from '@/src/types/location';
import {
  type ComputedRouteOption,
  type SupportedTravelMode,
  TRAVEL_MODE_OPTIONS,
  areSameLocations,
  getTravelModeLabel,
  isValidLatLng,
} from '@/src/types/route';
import {
  RISK_VISUAL_STYLES,
  type SafetyRiskCategory,
  getRoutePredictionKey,
} from '@/src/types/safetyPrediction';
import type { ShareableRouteInfo } from '@/src/utils/emergencySupport';
import {
  type FavouriteRouteEntry,
  isRouteInFavourites,
} from '@/src/utils/favouriteRoutes';
import type {
  OpenRouteHistoryRequest,
  RouteHistoryEntry,
} from '@/src/utils/routeHistory';
import { computeRouteRecommendation } from '@/src/utils/routeRecommendation';

const DEFAULT_CENTER: google.maps.LatLngLiteral = { lat: 37.7749, lng: -122.4194 };
const DEFAULT_ZOOM = 12;

export interface RouteMapSectionProps {
  startInputRef?: React.RefObject<HTMLInputElement | null>;
  openRouteRequest?: OpenRouteHistoryRequest | null;
  historyEntries?: RouteHistoryEntry[];
  favouriteEntries?: FavouriteRouteEntry[];
  onActiveShareableRouteChange?: (route: ShareableRouteInfo | null) => void;
  onRouteSearchRecorded?: (params: {
    startLocation: SelectedLocation;
    destinationLocation: SelectedLocation;
    routeOption: ComputedRouteOption;
  }) => string | null;
  onRoutePredictionUpdated?: (params: {
    entryId: string;
    riskCategory: SafetyRiskCategory;
    riskProbability: number;
  }) => void;
  onToggleSaveActiveRoute?: (params: {
    startLocation: SelectedLocation;
    destinationLocation: SelectedLocation;
    routeOption: ComputedRouteOption;
    riskCategory: SafetyRiskCategory | null;
    riskProbability: number | null;
  }) => boolean;
  onSaveFavouriteRoute?: (params: {
    startLocation: SelectedLocation;
    destinationLocation: SelectedLocation;
    routeOption: ComputedRouteOption;
    riskCategory: SafetyRiskCategory | null;
    riskProbability: number | null;
  }) => { added: boolean; isDuplicate: boolean; message: string };
  onRemoveFavouriteRoute?: (favouriteId: string) => string;
}

interface MarkerWithPopupProps {
  location: SelectedLocation;
  roleLabel: string;
  background: string;
  borderColor: string;
  glyphText: string;
}

function MarkerWithPopup({
  location,
  roleLabel,
  background,
  borderColor,
  glyphText,
}: MarkerWithPopupProps) {
  const [markerRef, marker] = useAdvancedMarkerRef();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    setOpen(false);
  }, [location.position.lat, location.position.lng, location.label]);

  return (
    <>
      <AdvancedMarker
        ref={markerRef}
        position={location.position}
        title={`${roleLabel}: ${location.label}`}
        onClick={() => setOpen((prev) => !prev)}
      >
        <Pin
          background={background}
          borderColor={borderColor}
          glyphColor="#FFFFFF"
          glyphText={glyphText}
          scale={1.15}
        />
      </AdvancedMarker>

      {open && marker && (
        <InfoWindow anchor={marker} onCloseClick={() => setOpen(false)} maxWidth={260}>
          <div className="p-1 text-slate-900">
            <p className="text-xs font-semibold text-blue-700">{roleLabel}</p>
            <p className="mt-0.5 text-sm font-bold text-navy-950">{location.label}</p>
            {location.address && location.address !== location.label && (
              <p className="mt-1 text-xs text-slate-600">{location.address}</p>
            )}
            <p className="mt-1.5 text-xs text-slate-500 tabular-nums">
              {location.position.lat.toFixed(5)}, {location.position.lng.toFixed(5)}
            </p>
          </div>
        </InfoWindow>
      )}
    </>
  );
}

function InteractiveMapWorkspace({
  startInputRef,
  openRouteRequest,
  historyEntries = [],
  favouriteEntries = [],
  onActiveShareableRouteChange,
  onRouteSearchRecorded,
  onRoutePredictionUpdated,
  onToggleSaveActiveRoute,
  onSaveFavouriteRoute,
  onRemoveFavouriteRoute,
}: RouteMapSectionProps) {
  const map = useMap();
  const placesLib = useMapsLibrary('places');
  const geocodingLib = useMapsLibrary('geocoding');
  const isApiLoaded = useApiIsLoaded();
  const loadingStatus = useApiLoadingStatus();

  const [startQuery, setStartQuery] = useState('');
  const [destinationQuery, setDestinationQuery] = useState('');
  const [startLocation, setStartLocation] = useState<SelectedLocation | null>(null);
  const [destinationLocation, setDestinationLocation] = useState<SelectedLocation | null>(null);
  const [selectedTravelMode, setSelectedTravelMode] = useState<SupportedTravelMode>('DRIVING');

  const [isLocating, setIsLocating] = useState(false);
  const [isValidatingLocations, setIsValidatingLocations] = useState(false);
  const [statusError, setStatusError] = useState<string | null>(null);
  const [statusSuccess, setStatusSuccess] = useState<string | null>(null);
  const [favouriteFeedback, setFavouriteFeedback] = useState<{
    type: 'saved' | 'removed' | 'duplicate';
    text: string;
  } | null>(null);
  const [authFailed, setAuthFailed] = useState(false);

  const recordedHistoryTargetRef = useRef<{ entryId: string; routeKey: string } | null>(null);
  const lastHandledOpenNonceRef = useRef<number | null>(null);

  const {
    routes,
    selectedRouteData,
    selectedRouteIndex,
    setSelectedRouteIndex,
    activeTravelMode,
    isComputing: isComputingRoutes,
    routeError,
    computeRoutes,
    clearRoutes,
    isRoutesReady,
  } = useRoutePlanner();

  const {
    isPredicting,
    predictionsByRouteId,
    unavailableState,
    predictionError,
    requestPrediction,
    predictAllRoutes,
    clearPredictions,
  } = useSafetyPrediction();

  const {
    weatherData,
    isLoadingWeather,
    weatherError,
    refreshWeather,
  } = useRouteWeather(selectedRouteData);

  const resetRouteAndPredictionState = useCallback(() => {
    clearRoutes();
    clearPredictions();
    recordedHistoryTargetRef.current = null;
    setFavouriteFeedback(null);
  }, [clearRoutes, clearPredictions]);

  useEffect(() => {
    const handleAuthFailure = () => setAuthFailed(true);
    window.addEventListener('gmp-auth-failure', handleAuthFailure);
    return () => window.removeEventListener('gmp-auth-failure', handleAuthFailure);
  }, []);

  const fitMapToSelections = useCallback(
    (start: SelectedLocation | null, destination: SelectedLocation | null) => {
      if (!map) return;

      if (start && destination) {
        const bounds = new google.maps.LatLngBounds();
        bounds.extend(start.position);
        bounds.extend(destination.position);
        map.fitBounds(bounds, { top: 64, right: 64, bottom: 64, left: 64 });
      } else if (start) {
        map.panTo(start.position);
        map.setZoom(14);
      } else if (destination) {
        map.panTo(destination.position);
        map.setZoom(14);
      }
    },
    [map]
  );

  useEffect(() => {
    if (routes.length === 0) {
      fitMapToSelections(startLocation, destinationLocation);
    }
  }, [startLocation, destinationLocation, routes.length, fitMapToSelections]);

  const reverseGeocodeCoordinates = useCallback(
    async (coords: google.maps.LatLngLiteral): Promise<string> => {
      const coordinateFallback = `Current Location (${coords.lat.toFixed(4)}, ${coords.lng.toFixed(4)})`;

      if (geocodingLib) {
        try {
          const geocoder = new geocodingLib.Geocoder();
          const response = await geocoder.geocode({ location: coords });
          const firstAddress = response.results?.[0]?.formatted_address;
          if (firstAddress) {
            return firstAddress;
          }
        } catch (err) {
          if (isQuotaError(err)) {
            window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
          }
          // Fall back gracefully to Places Nearby or readable coordinates if Geocoding API is disabled
        }
      }

      if (placesLib) {
        try {
          const { places } = await placesLib.Place.searchNearby({
            locationRestriction: { center: coords, radius: 120 },
            fields: ['displayName', 'formattedAddress'],
            maxResultCount: 1,
          });
          const nearby = places?.[0];
          if (nearby?.formattedAddress) return nearby.formattedAddress;
          if (nearby?.displayName) return nearby.displayName;
        } catch {
          // Ignore fallback errors and return formatted coordinates
        }
      }

      return coordinateFallback;
    },
    [geocodingLib, placesLib]
  );

  const handleUseMyCurrentLocation = () => {
    setStatusError(null);
    setStatusSuccess(null);
    resetRouteAndPredictionState();

    if (!navigator.geolocation) {
      setStatusError('Location unavailable. Geolocation is not supported by your browser.');
      return;
    }

    setIsLocating(true);
    navigator.geolocation.getCurrentPosition(
      async (position) => {
        const coords: google.maps.LatLngLiteral = {
          lat: position.coords.latitude,
          lng: position.coords.longitude,
        };

        if (!isValidLatLng(coords)) {
          setIsLocating(false);
          setStatusError('Detected coordinates are invalid. Please select your starting location manually.');
          return;
        }

        const readableAddress = await reverseGeocodeCoordinates(coords);

        setStartLocation({
          label: readableAddress,
          address: readableAddress,
          position: coords,
          source: 'geolocation',
        });
        setStartQuery(readableAddress);
        setStatusSuccess('Current location detected and pinned on the map.');
        setIsLocating(false);
      },
      (geoError) => {
        setIsLocating(false);
        if (geoError.code === geoError.PERMISSION_DENIED) {
          setStatusError(
            'Permission denied. Please allow location access in your browser settings or type your starting location.'
          );
        } else if (geoError.code === geoError.POSITION_UNAVAILABLE) {
          setStatusError(
            'Location unavailable. Your device could not determine your current position right now.'
          );
        } else if (geoError.code === geoError.TIMEOUT) {
          setStatusError(
            'Location request timed out. Please try again or enter your starting location manually.'
          );
        } else {
          setStatusError('Location unavailable. Unable to detect your current location.');
        }
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 }
    );
  };

  const handleSwapLocations = () => {
    setStatusError(null);
    setStatusSuccess(null);
    resetRouteAndPredictionState();

    const prevStartQuery = startQuery;
    const prevDestQuery = destinationQuery;
    const prevStartLoc = startLocation;
    const prevDestLoc = destinationLocation;

    setStartQuery(prevDestQuery);
    setDestinationQuery(prevStartQuery);
    setStartLocation(prevDestLoc);
    setDestinationLocation(prevStartLoc);
  };

  const handleClear = () => {
    setStartQuery('');
    setDestinationQuery('');
    setStartLocation(null);
    setDestinationLocation(null);
    setStatusError(null);
    setStatusSuccess(null);
    resetRouteAndPredictionState();

    if (map) {
      map.panTo(DEFAULT_CENTER);
      map.setZoom(DEFAULT_ZOOM);
    }
  };

  const handleContinueToRoutePlanning = async (event: FormEvent) => {
    event.preventDefault();
    setStatusError(null);
    setStatusSuccess(null);

    const trimmedStart = startQuery.trim();
    const trimmedDest = destinationQuery.trim();

    if (!startLocation && !trimmedStart) {
      setStatusError('Starting location is missing. Please enter and select your starting point.');
      return;
    }

    if (!destinationLocation && !trimmedDest) {
      setStatusError('Destination is missing. Please enter and select your destination.');
      return;
    }

    if (!startLocation && trimmedStart.length < 2) {
      setStatusError(
        'Starting location is too short. Please enter at least 2 characters and select a suggestion.'
      );
      return;
    }

    if (!destinationLocation && trimmedDest.length < 2) {
      setStatusError(
        'Destination is too short. Please enter at least 2 characters and select a suggestion.'
      );
      return;
    }

    let resolvedStart = startLocation;
    let resolvedDest = destinationLocation;

    if (!resolvedStart || !resolvedDest) {
      if (!placesLib) {
        setStatusError('Google Places service is still loading. Please try again in a moment.');
        return;
      }

      setIsValidatingLocations(true);
      try {
        if (!resolvedStart && trimmedStart) {
          const foundStart = await searchPlaceByText(placesLib, trimmedStart);
          if (!foundStart) {
            setStatusError(
              `No valid location was found for Starting Location "${trimmedStart}". Please choose a suggestion from the list.`
            );
            setIsValidatingLocations(false);
            return;
          }
          resolvedStart = foundStart;
          setStartLocation(foundStart);
          setStartQuery(foundStart.address || foundStart.label);
        }

        if (!resolvedDest && trimmedDest) {
          const foundDest = await searchPlaceByText(placesLib, trimmedDest);
          if (!foundDest) {
            setStatusError(
              `No valid location was found for Destination "${trimmedDest}". Please choose a suggestion from the list.`
            );
            setIsValidatingLocations(false);
            return;
          }
          resolvedDest = foundDest;
          setDestinationLocation(foundDest);
          setDestinationQuery(foundDest.address || foundDest.label);
        }
      } catch (err) {
        setIsValidatingLocations(false);
        if (isQuotaError(err)) {
          window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
          setStatusError('Location lookup quota reached. Please try again later.');
        } else {
          setStatusError(
            'Unable to verify your locations right now. Please select a suggestion from the dropdown.'
          );
        }
        return;
      }
      setIsValidatingLocations(false);
    }

    if (!resolvedStart || !isValidLatLng(resolvedStart.position)) {
      setStatusError(
        'Starting location coordinates are invalid. Please choose a valid place from the suggestions.'
      );
      return;
    }

    if (!resolvedDest || !isValidLatLng(resolvedDest.position)) {
      setStatusError(
        'Destination coordinates are invalid. Please choose a valid place from the suggestions.'
      );
      return;
    }

    if (areSameLocations(resolvedStart, resolvedDest)) {
      setStatusError(
        'Starting Location and Destination cannot be the same. Please choose two different locations.'
      );
      resetRouteAndPredictionState();
      return;
    }

    clearPredictions();
    const computedRoutes = await computeRoutes(resolvedStart, resolvedDest, selectedTravelMode);
    if (computedRoutes && computedRoutes.length > 0) {
      if (onRouteSearchRecorded) {
        const primaryRoute = computedRoutes[0];
        const entryId = onRouteSearchRecorded({
          startLocation: resolvedStart,
          destinationLocation: resolvedDest,
          routeOption: primaryRoute,
        });
        recordedHistoryTargetRef.current = entryId
          ? { entryId, routeKey: getRoutePredictionKey(primaryRoute) }
          : null;
      }
      setStatusSuccess(
        `${getTravelModeLabel(selectedTravelMode)} routes generated. Running ML safety analysis on all routes...`
      );
      await predictAllRoutes(computedRoutes, resolvedStart, resolvedDest);
    }
  };

  const handleTravelModeChange = async (mode: SupportedTravelMode) => {
    if (mode === selectedTravelMode) return;
    setSelectedTravelMode(mode);
    setStatusError(null);
    setStatusSuccess(null);
    resetRouteAndPredictionState();

    if (
      startLocation &&
      destinationLocation &&
      isValidLatLng(startLocation.position) &&
      isValidLatLng(destinationLocation.position) &&
      !areSameLocations(startLocation, destinationLocation)
    ) {
      const computedRoutes = await computeRoutes(startLocation, destinationLocation, mode);
      if (computedRoutes && computedRoutes.length > 0) {
        if (onRouteSearchRecorded) {
          const primaryRoute = computedRoutes[0];
          const entryId = onRouteSearchRecorded({
            startLocation,
            destinationLocation,
            routeOption: primaryRoute,
          });
          recordedHistoryTargetRef.current = entryId
            ? { entryId, routeKey: getRoutePredictionKey(primaryRoute) }
            : null;
        }
        setStatusSuccess(
          `${getTravelModeLabel(mode)} routes generated. Running ML safety analysis on all routes...`
        );
        await predictAllRoutes(computedRoutes, startLocation, destinationLocation);
      }
    }
  };

  const handleRefreshTraffic = useCallback(async () => {
    if (
      !startLocation ||
      !destinationLocation ||
      !isValidLatLng(startLocation.position) ||
      !isValidLatLng(destinationLocation.position) ||
      areSameLocations(startLocation, destinationLocation)
    ) {
      return;
    }

    const previousIndex = selectedRouteIndex;
    setStatusError(null);
    const computedRoutes = await computeRoutes(startLocation, destinationLocation, activeTravelMode);
    if (computedRoutes && computedRoutes.length > 0) {
      const clampedIndex = Math.min(Math.max(previousIndex, 0), computedRoutes.length - 1);
      setSelectedRouteIndex(clampedIndex);
      await predictAllRoutes(computedRoutes, startLocation, destinationLocation);
    }
  }, [
    startLocation,
    destinationLocation,
    selectedRouteIndex,
    activeTravelMode,
    computeRoutes,
    setSelectedRouteIndex,
    predictAllRoutes,
  ]);

  // Open a previous route from Dashboard history when triggered
  useEffect(() => {
    if (!openRouteRequest || !isApiLoaded || !isRoutesReady) return;
    if (lastHandledOpenNonceRef.current === openRouteRequest.nonce) return;

    lastHandledOpenNonceRef.current = openRouteRequest.nonce;
    const { origin, destination, travelMode } = openRouteRequest;

    setStatusError(null);
    setStartLocation(origin);
    setStartQuery(origin.address || origin.label);
    setDestinationLocation(destination);
    setDestinationQuery(destination.address || destination.label);
    setSelectedTravelMode(travelMode);
    resetRouteAndPredictionState();

    void (async () => {
      const computedRoutes = await computeRoutes(origin, destination, travelMode);
      if (computedRoutes && computedRoutes.length > 0) {
        if (onRouteSearchRecorded) {
          const primaryRoute = computedRoutes[0];
          const entryId = onRouteSearchRecorded({
            startLocation: origin,
            destinationLocation: destination,
            routeOption: primaryRoute,
          });
          recordedHistoryTargetRef.current = entryId
            ? { entryId, routeKey: getRoutePredictionKey(primaryRoute) }
            : null;
        }
        setStatusSuccess(
          `Reopened previous ${getTravelModeLabel(travelMode).toLowerCase()} route. Running ML safety analysis...`
        );
        await predictAllRoutes(computedRoutes, origin, destination);
      }
    })();
  }, [
    openRouteRequest,
    isApiLoaded,
    isRoutesReady,
    computeRoutes,
    predictAllRoutes,
    resetRouteAndPredictionState,
    onRouteSearchRecorded,
  ]);

  // Sync ML prediction outcome back to recorded route history entry
  useEffect(() => {
    const target = recordedHistoryTargetRef.current;
    if (!target || !onRoutePredictionUpdated) return;
    const pred = predictionsByRouteId[target.routeKey];
    if (!pred) return;

    onRoutePredictionUpdated({
      entryId: target.entryId,
      riskCategory: pred.riskCategory,
      riskProbability: pred.riskProbability,
    });
    recordedHistoryTargetRef.current = null;
  }, [predictionsByRouteId, onRoutePredictionUpdated]);

  const hasMapLoadFailure =
    authFailed ||
    loadingStatus === APILoadingStatus.FAILED ||
    loadingStatus === APILoadingStatus.AUTH_FAILURE;

  const isDisabled = hasMapLoadFailure || !isApiLoaded;
  const isBusy = isValidatingLocations || isComputingRoutes;
  const hasAnyInput = Boolean(
    startQuery || destinationQuery || startLocation || destinationLocation || routes.length > 0
  );
  const combinedError = statusError || routeError;
  const activeRoute = routes[selectedRouteIndex] ?? routes[0] ?? null;

  const recommendation = useMemo(
    () => computeRouteRecommendation(routes, predictionsByRouteId),
    [routes, predictionsByRouteId]
  );

  const activeShareableRoute: ShareableRouteInfo | null = useMemo(() => {
    if (!activeRoute || !startLocation || !destinationLocation) return null;
    return {
      routeTitle: activeRoute.title,
      origin: {
        label: startLocation.label,
        lat: startLocation.position.lat,
        lng: startLocation.position.lng,
      },
      destination: {
        label: destinationLocation.label,
        lat: destinationLocation.position.lat,
        lng: destinationLocation.position.lng,
      },
      travelMode: activeRoute.structuredData.travelMode,
      distanceText: activeRoute.distanceText,
      durationText: activeRoute.durationText,
    };
  }, [activeRoute, startLocation, destinationLocation]);

  useEffect(() => {
    onActiveShareableRouteChange?.(activeShareableRoute);
  }, [activeShareableRoute, onActiveShareableRouteChange]);

  const matchedActiveFavourite = useMemo(
    () =>
      startLocation && destinationLocation && activeRoute
        ? isRouteInFavourites({
            favourites: favouriteEntries,
            origin: startLocation.position,
            destination: destinationLocation.position,
            travelMode: activeRoute.structuredData.travelMode,
            routeTitle: activeRoute.title,
          })
        : null,
    [favouriteEntries, startLocation, destinationLocation, activeRoute]
  );

  const handleToggleSaveCurrentRoute = () => {
    if (!activeRoute || !startLocation || !destinationLocation) {
      return;
    }
    const pred = predictionsByRouteId[getRoutePredictionKey(activeRoute)] ?? null;
    if (matchedActiveFavourite && onRemoveFavouriteRoute) {
      const msg = onRemoveFavouriteRoute(matchedActiveFavourite.id);
      setFavouriteFeedback({ type: 'removed', text: msg });
      return;
    }
    if (onSaveFavouriteRoute) {
      const res = onSaveFavouriteRoute({
        startLocation,
        destinationLocation,
        routeOption: activeRoute,
        riskCategory: pred ? pred.riskCategory : null,
        riskProbability: pred ? pred.riskProbability : null,
      });
      setFavouriteFeedback({
        type: res.isDuplicate ? 'duplicate' : 'saved',
        text: res.message,
      });
    } else if (onToggleSaveActiveRoute) {
      const savedState = onToggleSaveActiveRoute({
        startLocation,
        destinationLocation,
        routeOption: activeRoute,
        riskCategory: pred ? pred.riskCategory : null,
        riskProbability: pred ? pred.riskProbability : null,
      });
      setFavouriteFeedback({
        type: savedState ? 'saved' : 'removed',
        text: savedState
          ? 'Route bookmarked in your Dashboard (browser-local storage).'
          : 'Removed route bookmark from Saved Routes.',
      });
    }
  };

  const ModeIcon =
    activeTravelMode === 'WALKING'
      ? Footprints
      : activeTravelMode === 'BICYCLING'
        ? Bike
        : activeTravelMode === 'TRANSIT'
          ? Bus
          : Car;

  return (
    <div className="mt-8 space-y-6">
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-stretch">
        {/* Left Panel: Location Search, Validation & Controls */}
        <div className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-4 sm:p-6 shadow-xs lg:col-span-5">
          <form onSubmit={handleContinueToRoutePlanning} className="space-y-4" noValidate>
            <div>
              <LocationInputField
                label="Starting Location"
                placeholder="Search start address or landmark"
                value={startQuery}
                selectedLocation={startLocation}
                inputRef={startInputRef}
                accentColor="navy"
                disabled={isDisabled || isBusy}
                onChangeText={(text) => {
                  setStartQuery(text);
                  if (startLocation) setStartLocation(null);
                  resetRouteAndPredictionState();
                  setStatusSuccess(null);
                  setStatusError(null);
                }}
                onSelectLocation={(loc) => {
                  setStartLocation(loc);
                  setStartQuery(loc.address || loc.label);
                  resetRouteAndPredictionState();
                  setStatusSuccess(null);
                  setStatusError(null);
                }}
                onClear={() => {
                  setStartQuery('');
                  setStartLocation(null);
                  resetRouteAndPredictionState();
                  setStatusSuccess(null);
                  setStatusError(null);
                }}
              />

              <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={handleUseMyCurrentLocation}
                  disabled={isLocating || isDisabled || isBusy}
                  className="inline-flex min-h-[44px] flex-1 sm:flex-initial items-center justify-center gap-2 rounded-xl border border-blue-200 bg-blue-50/70 px-3.5 py-2 text-xs font-semibold text-blue-800 whitespace-nowrap shrink-0 transition-colors duration-150 hover:bg-blue-100/80 disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 cursor-pointer"
                >
                  {isLocating ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin shrink-0" aria-hidden="true" />
                  ) : (
                    <LocateFixed className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  )}
                  <span>{isLocating ? 'Detecting your location...' : 'Use My Current Location'}</span>
                </button>

                <button
                  type="button"
                  onClick={handleSwapLocations}
                  disabled={isDisabled || isBusy || (!startQuery && !destinationQuery && !startLocation && !destinationLocation)}
                  className="inline-flex min-h-[44px] flex-1 sm:flex-initial items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-navy-900 whitespace-nowrap shrink-0 transition-colors duration-150 hover:bg-slate-50 hover:border-slate-300 disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 cursor-pointer"
                >
                  <ArrowUpDown className="h-3.5 w-3.5 text-blue-700 shrink-0" aria-hidden="true" />
                  <span>Swap Locations</span>
                </button>
              </div>
            </div>

            <LocationInputField
              label="Destination"
              placeholder="Search destination address or place"
              value={destinationQuery}
              selectedLocation={destinationLocation}
              accentColor="blue"
              disabled={isDisabled || isBusy}
              onChangeText={(text) => {
                setDestinationQuery(text);
                if (destinationLocation) setDestinationLocation(null);
                resetRouteAndPredictionState();
                setStatusSuccess(null);
                setStatusError(null);
              }}
              onSelectLocation={(loc) => {
                setDestinationLocation(loc);
                setDestinationQuery(loc.address || loc.label);
                resetRouteAndPredictionState();
                setStatusSuccess(null);
                setStatusError(null);
              }}
              onClear={() => {
                setDestinationQuery('');
                setDestinationLocation(null);
                resetRouteAndPredictionState();
                setStatusSuccess(null);
                setStatusError(null);
              }}
            />

            {/* Travel Mode Selector */}
            <div>
              <p className="block text-sm font-semibold text-navy-950">Travel Mode</p>
              <div
                className="mt-1.5 grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-2"
                role="group"
                aria-label="Select travel mode"
              >
                {TRAVEL_MODE_OPTIONS.map((modeOption) => {
                  const isModeSelected = selectedTravelMode === modeOption.id;
                  const OptionIcon =
                    modeOption.id === 'WALKING'
                      ? Footprints
                      : modeOption.id === 'BICYCLING'
                        ? Bike
                        : modeOption.id === 'TRANSIT'
                          ? Bus
                          : Car;

                  return (
                    <button
                      key={modeOption.id}
                      type="button"
                      onClick={() => {
                        void handleTravelModeChange(modeOption.id);
                      }}
                      disabled={isDisabled || isBusy}
                      aria-pressed={isModeSelected}
                      className={`inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold whitespace-nowrap transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 cursor-pointer disabled:cursor-not-allowed disabled:opacity-60 ${
                        isModeSelected
                          ? 'border-navy-900 bg-navy-900 text-white shadow-xs'
                          : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50'
                      }`}
                    >
                      <OptionIcon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span>{modeOption.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {statusSuccess && !combinedError && (
              <div
                role="status"
                className="flex items-start gap-2.5 rounded-xl border border-green-200 bg-green-50 px-3.5 py-3 text-xs leading-relaxed text-green-900"
              >
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-green-700" aria-hidden="true" />
                <span>{statusSuccess}</span>
              </div>
            )}

            {combinedError && (
              <div
                role="alert"
                className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-3 text-xs leading-relaxed text-rose-900"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" aria-hidden="true" />
                <span>{combinedError}</span>
              </div>
            )}

            <div className="flex flex-col gap-2.5 pt-1 sm:flex-row sm:items-center sm:gap-3">
              <button
                type="submit"
                disabled={isBusy || isDisabled}
                className="inline-flex w-full sm:w-auto sm:flex-1 min-h-[46px] items-center justify-center gap-2 rounded-xl bg-navy-900 px-5 py-2.5 text-center text-sm font-semibold text-white shadow-xs transition-colors duration-150 hover:bg-navy-800 disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy-900 cursor-pointer"
              >
                {isBusy ? (
                  <Loader2 className="h-4 w-4 animate-spin shrink-0" aria-hidden="true" />
                ) : (
                  <RouteIcon className="h-4 w-4 shrink-0" aria-hidden="true" />
                )}
                <span>
                  {isValidatingLocations
                    ? 'Verifying Locations...'
                    : isComputingRoutes
                      ? 'Generating Routes...'
                      : 'Continue to Route Planning'}
                </span>
              </button>

              {hasAnyInput && (
                <button
                  type="button"
                  onClick={handleClear}
                  disabled={isBusy}
                  className="inline-flex w-full sm:w-auto min-h-[46px] items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 whitespace-nowrap shrink-0 transition-colors duration-150 hover:bg-slate-50 hover:text-navy-950 disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 cursor-pointer"
                >
                  <X className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>Clear</span>
                </button>
              )}
            </div>
          </form>

          {/* Selected Locations Summary */}
          <div className="mt-6 border-t border-slate-200/80 pt-5">
            <p className="text-xs font-semibold text-slate-500">Selected Map Markers</p>

            <dl className="mt-3 space-y-2.5 text-xs">
              <div className="flex items-start justify-between gap-3">
                <dt className="inline-flex items-center gap-1.5 font-medium text-navy-900 shrink-0">
                  <MapPin className="h-3.5 w-3.5 text-navy-900" aria-hidden="true" />
                  <span>Start:</span>
                </dt>
                <dd className="min-w-0 break-words text-right text-slate-600">
                  {startLocation ? (
                    <span>
                      {startLocation.label}{' '}
                      <span className="text-slate-400 tabular-nums">
                        ({startLocation.position.lat.toFixed(4)}, {startLocation.position.lng.toFixed(4)})
                      </span>
                    </span>
                  ) : (
                    <span className="text-slate-400">Not selected yet</span>
                  )}
                </dd>
              </div>

              <div className="flex items-start justify-between gap-3">
                <dt className="inline-flex items-center gap-1.5 font-medium text-blue-800 shrink-0">
                  <MapPin className="h-3.5 w-3.5 text-blue-700" aria-hidden="true" />
                  <span>Destination:</span>
                </dt>
                <dd className="min-w-0 break-words text-right text-slate-600">
                  {destinationLocation ? (
                    <span>
                      {destinationLocation.label}{' '}
                      <span className="text-slate-400 tabular-nums">
                        ({destinationLocation.position.lat.toFixed(4)},{' '}
                        {destinationLocation.position.lng.toFixed(4)})
                      </span>
                    </span>
                  ) : (
                    <span className="text-slate-400">Not selected yet</span>
                  )}
                </dd>
              </div>
            </dl>

            <p className="mt-4 text-xs leading-relaxed text-slate-500">
              Select both locations and a travel mode, then continue to view alternative routes,
              ML-predicted risk colors, and route recommendations.
            </p>
          </div>
        </div>

        {/* Right Panel: Interactive Google Map */}
        <div className="relative overflow-hidden rounded-2xl border border-slate-200 bg-slate-50 shadow-xs lg:col-span-7">
          {hasMapLoadFailure ? (
            <div className="flex h-[320px] sm:h-[440px] lg:h-full lg:min-h-[520px] flex-col items-center justify-center p-6 text-center">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-rose-200 bg-rose-50 text-rose-700">
                <AlertCircle className="h-6 w-6" aria-hidden="true" />
              </div>
              <h3 className="mt-4 font-display text-lg font-bold text-navy-950">
                Unable to Load Google Maps
              </h3>
              <p className="mt-2 max-w-md text-sm leading-relaxed text-slate-600">
                Your Google Maps API key may be invalid, restricted, or missing required APIs (Maps
                JavaScript API, Places API New, Geocoding API, and Routes API). Please check your{' '}
                <code className="rounded bg-slate-200/70 px-1.5 py-0.5 text-xs">
                  VITE_GOOGLE_MAPS_API_KEY
                </code>{' '}
                configuration and refresh.
              </p>
            </div>
          ) : (
            <div className="relative h-[320px] w-full sm:h-[440px] lg:h-full lg:min-h-[520px]">
              {!isApiLoaded && (
                <div className="absolute inset-0 z-10 flex flex-col items-center justify-center bg-[#F4F8FF]/90 p-6 text-center">
                  <Loader2 className="h-7 w-7 animate-spin text-blue-700" aria-hidden="true" />
                  <p className="mt-3 text-sm font-medium text-navy-900">
                    Loading interactive map...
                  </p>
                </div>
              )}

              {isComputingRoutes && (
                <div className="absolute inset-x-4 top-4 z-10 flex items-center justify-center">
                  <div className="inline-flex items-center gap-2 rounded-xl border border-blue-200 bg-white/95 px-4 py-2 text-xs font-semibold text-navy-900 shadow-sm backdrop-blur-xs">
                    <Loader2 className="h-3.5 w-3.5 animate-spin text-blue-700" aria-hidden="true" />
                    <span>
                      Calculating {getTravelModeLabel(selectedTravelMode).toLowerCase()} routes...
                    </span>
                  </div>
                </div>
              )}

              <GoogleMap
                mapId="DEMO_MAP_ID"
                defaultCenter={DEFAULT_CENTER}
                defaultZoom={DEFAULT_ZOOM}
                gestureHandling="greedy"
                streetViewControl={false}
                mapTypeControl={false}
                internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
                style={{ width: '100%', height: '100%' }}
              >
                {startLocation && (
                  <MarkerWithPopup
                    location={startLocation}
                    roleLabel="Starting Location"
                    background="#0F2547"
                    borderColor="#0A192F"
                    glyphText="S"
                  />
                )}

                {destinationLocation && (
                  <MarkerWithPopup
                    location={destinationLocation}
                    roleLabel="Destination"
                    background="#1D4ED8"
                    borderColor="#1E3A8A"
                    glyphText="D"
                  />
                )}

                {routes.length > 0 && (
                  <RoutePolylinesOverlay
                    routes={routes}
                    selectedRouteIndex={selectedRouteIndex}
                    travelMode={activeTravelMode}
                    predictionsByRouteId={predictionsByRouteId}
                    onSelectRoute={setSelectedRouteIndex}
                  />
                )}
              </GoogleMap>
            </div>
          )}

          {/* Map Risk Legend */}
          <div className="flex flex-wrap items-center justify-between gap-x-5 gap-y-2 border-t border-slate-200 bg-white px-4 py-3 text-xs text-slate-700">
            <span className="font-semibold text-navy-950">Map Route Risk Legend:</span>
            <div className="flex flex-wrap items-center gap-4">
              <span className="inline-flex items-center gap-1.5">
                <span className="inline-block h-1.5 w-5 rounded-full bg-green-600" aria-hidden="true" />
                <span className="font-medium text-green-900">Low Risk</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="inline-block h-1.5 w-5 rounded-full bg-orange-600" aria-hidden="true" />
                <span className="font-medium text-orange-900">Moderate Risk</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="inline-block h-1.5 w-5 rounded-full bg-red-600" aria-hidden="true" />
                <span className="font-medium text-red-900">High Risk</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="inline-block h-1.5 w-5 rounded-full bg-blue-700" aria-hidden="true" />
                <span className="text-slate-600">Not Predicted Yet</span>
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Route Planning Results Panel */}
      {(isComputingRoutes || routes.length > 0) && (
        <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-6 shadow-xs">
          <div className="flex flex-col gap-3 border-b border-slate-200/80 pb-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0">
              <p className="text-xs font-semibold text-blue-700">
                {getTravelModeLabel(activeTravelMode)} Route Options
              </p>
              <h3 className="mt-1 font-display text-lg font-bold text-navy-950">
                {isComputingRoutes
                  ? 'Finding available routes...'
                  : `${routes.length} ${routes.length === 1 ? 'route' : 'routes'} found`}
              </h3>
            </div>

            {startLocation && destinationLocation && (
              <div className="flex min-w-0 flex-wrap items-center gap-2 text-xs text-slate-600">
                <span className="font-medium text-navy-950 break-words">{startLocation.label}</span>
                <ArrowRight className="h-3.5 w-3.5 text-slate-400 shrink-0" aria-hidden="true" />
                <span className="font-medium text-blue-800 break-words">{destinationLocation.label}</span>
              </div>
            )}
          </div>

          {isComputingRoutes ? (
            <div className="flex items-center gap-3 py-8 text-sm text-slate-600">
              <Loader2 className="h-5 w-5 animate-spin text-blue-700 shrink-0" aria-hidden="true" />
              <span>
                Calculating real {getTravelModeLabel(selectedTravelMode).toLowerCase()} routes from
                Google Maps...
              </span>
            </div>
          ) : (
            <>
              {/* Step 4: Intelligent Route Recommendation */}
              <RecommendedRouteCard
                recommendation={recommendation}
                isPredicting={isPredicting}
                hasRoutes={routes.length > 0}
                selectedRouteIndex={selectedRouteIndex}
                onViewRecommendedRoute={(routeIndex) => setSelectedRouteIndex(routeIndex)}
              />

              {/* Synchronized Route Comparison Cards */}
              <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
                {routes.map((option) => {
                  const isSelected = option.index === selectedRouteIndex;
                  const routePrediction = predictionsByRouteId[getRoutePredictionKey(option)] ?? null;
                  const riskStyle = routePrediction
                    ? RISK_VISUAL_STYLES[routePrediction.riskCategory]
                    : null;
                  const isRecommended = recommendation?.recommendedRoute.index === option.index;
                  const matchedFavourite =
                    startLocation && destinationLocation
                      ? isRouteInFavourites({
                          favourites: favouriteEntries,
                          origin: startLocation.position,
                          destination: destinationLocation.position,
                          travelMode: option.structuredData.travelMode,
                          routeTitle: option.title,
                        })
                      : null;

                  const cardStyleClass = riskStyle
                    ? isSelected
                      ? riskStyle.cardActiveClass
                      : `${riskStyle.cardBorderClass} bg-white`
                    : isSelected
                      ? 'border-blue-700 bg-[#F4F8FF] ring-2 ring-blue-700/15 shadow-xs'
                      : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50/70';

                  return (
                    <article
                      key={option.index}
                      className={`flex flex-col justify-between rounded-xl border p-4 transition-all duration-150 ${cardStyleClass}`}
                    >
                      <button
                        type="button"
                        onClick={() => setSelectedRouteIndex(option.index)}
                        aria-pressed={isSelected}
                        className="block w-full text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 cursor-pointer"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1.5 text-sm font-bold text-navy-950">
                            <ModeIcon
                              className={`h-4 w-4 shrink-0 ${
                                riskStyle
                                  ? riskStyle.textClass
                                  : isSelected
                                    ? 'text-blue-700'
                                    : 'text-slate-500'
                              }`}
                              aria-hidden="true"
                            />
                            <span>{option.title}</span>
                          </span>
                          <span className="text-xs font-semibold text-blue-700">
                            {isSelected ? 'Selected' : isRecommended ? 'Recommended' : ''}
                          </span>
                        </div>

                        {option.description && (
                          <p className="mt-1.5 text-xs text-slate-600">via {option.description}</p>
                        )}

                        {riskStyle && routePrediction ? (
                          <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                            <span
                              className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-xs font-semibold ${riskStyle.badgeClass}`}
                            >
                              <span
                                className={`h-2 w-2 rounded-full ${riskStyle.dotClass}`}
                                aria-hidden="true"
                              />
                              <span>{riskStyle.label}</span>
                            </span>
                            <span className="text-xs font-semibold text-slate-700 tabular-nums">
                              {(routePrediction.riskProbability * 100).toFixed(1)}% probability
                            </span>
                          </div>
                        ) : (
                          <p className="mt-3 text-xs text-slate-500">
                            {isPredicting ? 'Predicting risk...' : 'Risk prediction not available'}
                          </p>
                        )}

                        <div className="mt-4 flex flex-wrap items-center gap-4 border-t border-slate-200/70 pt-3 text-sm">
                          <div className="flex items-center gap-1.5 text-navy-950">
                            <Clock className="h-4 w-4 text-blue-700 shrink-0" aria-hidden="true" />
                            <span className="font-semibold tabular-nums">{option.durationText}</span>
                          </div>
                          <span className="text-slate-300" aria-hidden="true">
                            &middot;
                          </span>
                          <div className="flex items-center gap-1.5 text-slate-700">
                            <RouteIcon className="h-4 w-4 text-slate-500 shrink-0" aria-hidden="true" />
                            <span className="font-medium tabular-nums">{option.distanceText}</span>
                          </div>
                        </div>
                      </button>

                      {onSaveFavouriteRoute && startLocation && destinationLocation && (
                        <div className="mt-3 flex items-center justify-between gap-2 border-t border-slate-200/60 pt-2.5">
                          <button
                            type="button"
                            onClick={() => {
                              if (matchedFavourite && onRemoveFavouriteRoute) {
                                const msg = onRemoveFavouriteRoute(matchedFavourite.id);
                                setFavouriteFeedback({ type: 'removed', text: msg });
                              } else {
                                const res = onSaveFavouriteRoute({
                                  startLocation,
                                  destinationLocation,
                                  routeOption: option,
                                  riskCategory: routePrediction
                                    ? routePrediction.riskCategory
                                    : null,
                                  riskProbability: routePrediction
                                    ? routePrediction.riskProbability
                                    : null,
                                });
                                setFavouriteFeedback({
                                  type: res.isDuplicate ? 'duplicate' : 'saved',
                                  text: res.message,
                                });
                              }
                            }}
                            aria-pressed={Boolean(matchedFavourite)}
                            className={`inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                              matchedFavourite
                                ? 'border-rose-200 bg-rose-50 text-rose-800 hover:bg-rose-100'
                                : 'border-slate-200 bg-white text-navy-900 hover:border-blue-300 hover:bg-[#F4F8FF]'
                            }`}
                          >
                            <Heart
                              className={`h-3.5 w-3.5 shrink-0 ${
                                matchedFavourite ? 'fill-rose-600 text-rose-600' : 'text-slate-500'
                              }`}
                              aria-hidden="true"
                            />
                            <span>
                              {matchedFavourite ? 'Saved to Favourites · Remove' : 'Save to Favourites'}
                            </span>
                          </button>
                        </div>
                      )}
                    </article>
                  );
                })}
              </div>

              {favouriteFeedback && (
                <div
                  role="status"
                  className={`mt-4 flex items-center justify-between gap-3 rounded-xl border px-4 py-2.5 text-xs font-medium ${
                    favouriteFeedback.type === 'removed'
                      ? 'border-slate-200 bg-slate-50 text-slate-800'
                      : favouriteFeedback.type === 'duplicate'
                        ? 'border-amber-200 bg-amber-50 text-amber-950'
                        : 'border-green-200 bg-green-50 text-green-900'
                  }`}
                >
                  <span className="inline-flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{favouriteFeedback.text}</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => setFavouriteFeedback(null)}
                    aria-label="Dismiss favourite feedback"
                    className="rounded p-0.5 text-slate-500 hover:text-navy-950 cursor-pointer"
                  >
                    <X className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              )}

              {activeRoute && (
                <>
                  <div className="mt-5 rounded-xl border border-slate-200/80 bg-slate-50/70 px-4 py-3 text-xs text-slate-600">
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                      <div>
                        <span className="font-semibold text-navy-950">Active Route Summary:</span>{' '}
                        <span>
                          {activeRoute.title} &middot; {activeRoute.durationText} &middot;{' '}
                          {activeRoute.distanceText}
                        </span>
                        {routes.length > 1 && (
                          <p className="mt-0.5 text-[11px] text-slate-500">
                            Click any route card or line on the map to inspect details and switch
                            routes.
                          </p>
                        )}
                      </div>

                      <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
                        {(onSaveFavouriteRoute || onToggleSaveActiveRoute) &&
                          startLocation &&
                          destinationLocation && (
                            <button
                              type="button"
                              onClick={handleToggleSaveCurrentRoute}
                              aria-pressed={Boolean(matchedActiveFavourite)}
                              className={`inline-flex min-h-[44px] w-full sm:w-auto items-center justify-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                                matchedActiveFavourite
                                  ? 'border-rose-200 bg-rose-50 text-rose-800 hover:bg-rose-100'
                                  : 'border-slate-200 bg-white text-navy-950 hover:bg-slate-50'
                              }`}
                            >
                              <Bookmark
                                className={`h-3.5 w-3.5 shrink-0 ${
                                  matchedActiveFavourite ? 'fill-rose-600 text-rose-600' : ''
                                }`}
                                aria-hidden="true"
                              />
                              <span>
                                {matchedActiveFavourite ? 'Saved in Favourites' : 'Save to Favourites'}
                              </span>
                            </button>
                          )}

                        <ShareRouteControl route={activeShareableRoute} compact />
                      </div>
                    </div>
                  </div>

                  {startLocation && destinationLocation && (
                    <>
                      <RouteSafetyPredictionPanel
                        activeRoute={activeRoute}
                        startLocation={startLocation}
                        destinationLocation={destinationLocation}
                        weatherData={weatherData}
                        isPredicting={isPredicting}
                        prediction={
                          predictionsByRouteId[getRoutePredictionKey(activeRoute)] ?? null
                        }
                        unavailableState={unavailableState}
                        predictionError={predictionError}
                        onRequestPrediction={() => {
                          void predictAllRoutes(
                            routes,
                            startLocation,
                            destinationLocation,
                            weatherData ? { [weatherData.routeId]: weatherData } : undefined
                          );
                        }}
                      />

                      <RouteComparisonSection
                        routes={routes}
                        selectedRouteIndex={selectedRouteIndex}
                        onSelectRoute={setSelectedRouteIndex}
                        isPredicting={isPredicting}
                        predictionsByRouteId={predictionsByRouteId}
                        unavailableState={unavailableState}
                        predictionError={predictionError}
                        onRetryPredictions={() => {
                          void predictAllRoutes(
                            routes,
                            startLocation,
                            destinationLocation,
                            weatherData ? { [weatherData.routeId]: weatherData } : undefined
                          );
                        }}
                      />
                    </>
                  )}

                  {selectedRouteData && (
                    <>
                      <LiveWeatherSection
                        routeData={selectedRouteData}
                        weatherData={weatherData}
                        isLoadingWeather={isLoadingWeather}
                        weatherError={weatherError}
                        onRefreshWeather={() => {
                          void (async () => {
                            const refreshed = await refreshWeather();
                            if (activeRoute && startLocation && destinationLocation && refreshed) {
                              await requestPrediction(
                                activeRoute,
                                startLocation,
                                destinationLocation,
                                refreshed
                              );
                            }
                          })();
                        }}
                      />

                      <TrafficAndRoadConditionsSection
                        routeData={selectedRouteData}
                        routes={routes}
                        selectedRouteIndex={selectedRouteIndex}
                        onSelectRoute={setSelectedRouteIndex}
                        isRefreshing={isComputingRoutes}
                        onRefreshTraffic={
                          startLocation && destinationLocation
                            ? () => {
                                void handleRefreshTraffic();
                              }
                            : undefined
                        }
                      />

                      <LightingInformationSection
                        routeData={selectedRouteData}
                        weatherData={weatherData}
                      />

                      <RoadTypeDetectionSection
                        routeData={selectedRouteData}
                        routes={routes}
                        selectedRouteIndex={selectedRouteIndex}
                        onSelectRoute={setSelectedRouteIndex}
                        isRefreshing={isComputingRoutes}
                        onRefreshRoadData={
                          startLocation && destinationLocation
                            ? () => {
                                void handleRefreshTraffic();
                              }
                            : undefined
                        }
                      />

                      <RouteSafetyInformationSection
                        routeData={selectedRouteData}
                        weatherData={weatherData}
                        prediction={
                          predictionsByRouteId[getRoutePredictionKey(activeRoute)] ?? null
                        }
                      />

                      <RouteDetailsPanel
                        routeData={selectedRouteData}
                        totalRoutesCount={routes.length}
                      />
                    </>
                  )}
                </>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}

export function RouteMapSection({
  startInputRef,
  openRouteRequest,
  historyEntries,
  favouriteEntries,
  onActiveShareableRouteChange,
  onRouteSearchRecorded,
  onRoutePredictionUpdated,
  onToggleSaveActiveRoute,
  onSaveFavouriteRoute,
  onRemoveFavouriteRoute,
}: RouteMapSectionProps) {
  const apiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY?.trim() ?? '';

  return (
    <section
      id="route-finder"
      className="border-t border-slate-200/80 bg-[#F4F8FF]/45 py-16 sm:py-20 scroll-mt-16"
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="max-w-2xl">
          <p className="text-sm font-semibold text-blue-700">Interactive Map &amp; Route Planner</p>
          <h2 className="mt-2 font-display text-2xl font-bold tracking-tight text-navy-950 sm:text-3xl text-balance">
            Select Your Starting Point and Destination
          </h2>
          <p className="mt-3 text-base leading-relaxed text-slate-600">
            Search for places with live suggestions, compare travel modes, inspect ML-predicted
            route risk colors on the map, and review route recommendations.
          </p>
        </div>

        {!apiKey ? (
          <div className="mt-8 rounded-2xl border border-amber-200 bg-amber-50/80 p-6 sm:p-8">
            <div className="flex items-start gap-3.5">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-amber-200 bg-amber-100 text-amber-800">
                <AlertCircle className="h-5 w-5" aria-hidden="true" />
              </div>
              <div>
                <h3 className="font-display text-lg font-bold text-amber-950">
                  Google Maps API Key Required
                </h3>
                <p className="mt-1.5 text-sm leading-relaxed text-amber-900">
                  The interactive map is ready, but{' '}
                  <code className="rounded bg-amber-100 px-1.5 py-0.5 text-xs font-semibold">
                    VITE_GOOGLE_MAPS_API_KEY
                  </code>{' '}
                  is missing from your environment configuration. Add your API key in the Secrets
                  panel or your local <code className="text-xs font-semibold">.env</code> file and
                  reload the page.
                </p>
              </div>
            </div>
          </div>
        ) : (
          <APIProvider
            apiKey={apiKey}
            libraries={['places', 'marker', 'geocoding', 'routes']}
            language="en"
          >
            <InteractiveMapWorkspace
              startInputRef={startInputRef}
              openRouteRequest={openRouteRequest}
              historyEntries={historyEntries}
              favouriteEntries={favouriteEntries}
              onActiveShareableRouteChange={onActiveShareableRouteChange}
              onRouteSearchRecorded={onRouteSearchRecorded}
              onRoutePredictionUpdated={onRoutePredictionUpdated}
              onToggleSaveActiveRoute={onToggleSaveActiveRoute}
              onSaveFavouriteRoute={onSaveFavouriteRoute}
              onRemoveFavouriteRoute={onRemoveFavouriteRoute}
            />
          </APIProvider>
        )}
      </div>
    </section>
  );
}
