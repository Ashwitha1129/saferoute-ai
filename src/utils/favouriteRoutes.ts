import type { SelectedLocation } from '@/src/types/location';
import {
  type ComputedRouteOption,
  type SupportedTravelMode,
  getTravelModeLabel,
  isValidLatLng,
} from '@/src/types/route';
import type { SafetyRiskCategory } from '@/src/types/safetyPrediction';
import type {
  OpenRouteHistoryRequest,
  RouteHistoryEndpoint,
  RouteHistoryEntry,
} from '@/src/utils/routeHistory';

export const FAVOURITE_ROUTES_STORAGE_KEY = 'saferoute_favourite_routes_v1';
const MAX_FAVOURITE_ROUTES = 50;

export interface FavouriteRouteEntry {
  id: string;
  fingerprint: string;
  origin: RouteHistoryEndpoint;
  destination: RouteHistoryEndpoint;
  travelMode: SupportedTravelMode;
  travelModeLabel: string;
  routeTitle: string;
  corridorDescription: string | null;
  distanceText: string;
  distanceMeters: number | null;
  durationText: string;
  durationMillis: number | null;
  predictedRiskCategory: SafetyRiskCategory | null;
  riskProbability: number | null;
  savedAtIso: string;
}

const VALID_TRAVEL_MODES: SupportedTravelMode[] = [
  'WALKING',
  'DRIVING',
  'BICYCLING',
  'TRANSIT',
];
const VALID_RISK_CATEGORIES: SafetyRiskCategory[] = ['Low', 'Moderate', 'High'];

function generateFavouriteId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `fav_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
}

export function buildFavouriteFingerprint(params: {
  origin: { lat: number; lng: number };
  destination: { lat: number; lng: number };
  travelMode: SupportedTravelMode;
  routeTitle: string;
}): string {
  return [
    params.origin.lat.toFixed(4),
    params.origin.lng.toFixed(4),
    params.destination.lat.toFixed(4),
    params.destination.lng.toFixed(4),
    params.travelMode,
    params.routeTitle.trim().toLowerCase(),
  ].join('|');
}

function isValidEndpoint(ep: unknown): ep is RouteHistoryEndpoint {
  if (!ep || typeof ep !== 'object') return false;
  const candidate = ep as Partial<RouteHistoryEndpoint>;
  return (
    typeof candidate.label === 'string' &&
    candidate.label.trim().length > 0 &&
    typeof candidate.lat === 'number' &&
    typeof candidate.lng === 'number' &&
    isValidLatLng({ lat: candidate.lat, lng: candidate.lng })
  );
}

function persistFavourites(entries: FavouriteRouteEntry[]): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.setItem(FAVOURITE_ROUTES_STORAGE_KEY, JSON.stringify(entries));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadFavouriteRoutes(): FavouriteRouteEntry[] {
  if (typeof window === 'undefined' || !window.localStorage) {
    return [];
  }

  try {
    const raw = window.localStorage.getItem(FAVOURITE_ROUTES_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];

    const seenFingerprints = new Set<string>();
    const valid: FavouriteRouteEntry[] = [];

    for (const item of parsed) {
      if (
        item &&
        typeof item.id === 'string' &&
        isValidEndpoint(item.origin) &&
        isValidEndpoint(item.destination) &&
        VALID_TRAVEL_MODES.includes(item.travelMode) &&
        typeof item.distanceText === 'string' &&
        typeof item.durationText === 'string' &&
        typeof item.savedAtIso === 'string'
      ) {
        const routeTitle =
          typeof item.routeTitle === 'string' && item.routeTitle.trim()
            ? item.routeTitle.trim()
            : 'Primary Route';
        const fingerprint = buildFavouriteFingerprint({
          origin: item.origin,
          destination: item.destination,
          travelMode: item.travelMode,
          routeTitle,
        });

        if (seenFingerprints.has(fingerprint)) {
          continue;
        }
        seenFingerprints.add(fingerprint);

        const riskCategory = VALID_RISK_CATEGORIES.includes(item.predictedRiskCategory)
          ? item.predictedRiskCategory
          : null;

        valid.push({
          id: item.id,
          fingerprint,
          origin: {
            label: item.origin.label,
            address: typeof item.origin.address === 'string' ? item.origin.address : undefined,
            lat: item.origin.lat,
            lng: item.origin.lng,
            placeId: typeof item.origin.placeId === 'string' ? item.origin.placeId : undefined,
          },
          destination: {
            label: item.destination.label,
            address:
              typeof item.destination.address === 'string' ? item.destination.address : undefined,
            lat: item.destination.lat,
            lng: item.destination.lng,
            placeId:
              typeof item.destination.placeId === 'string' ? item.destination.placeId : undefined,
          },
          travelMode: item.travelMode,
          travelModeLabel:
            typeof item.travelModeLabel === 'string' && item.travelModeLabel.trim()
              ? item.travelModeLabel
              : getTravelModeLabel(item.travelMode),
          routeTitle,
          corridorDescription:
            typeof item.corridorDescription === 'string' && item.corridorDescription.trim()
              ? item.corridorDescription.trim()
              : null,
          distanceText: item.distanceText,
          distanceMeters:
            typeof item.distanceMeters === 'number' && Number.isFinite(item.distanceMeters)
              ? item.distanceMeters
              : null,
          durationText: item.durationText,
          durationMillis:
            typeof item.durationMillis === 'number' && Number.isFinite(item.durationMillis)
              ? item.durationMillis
              : null,
          predictedRiskCategory: riskCategory,
          riskProbability:
            typeof item.riskProbability === 'number' && Number.isFinite(item.riskProbability)
              ? item.riskProbability
              : null,
          savedAtIso: item.savedAtIso,
        });
      }
    }

    return valid;
  } catch {
    return [];
  }
}

export function isRouteInFavourites(params: {
  favourites: FavouriteRouteEntry[];
  origin: { lat: number; lng: number } | null;
  destination: { lat: number; lng: number } | null;
  travelMode: SupportedTravelMode | null;
  routeTitle: string | null;
}): FavouriteRouteEntry | null {
  const { favourites, origin, destination, travelMode, routeTitle } = params;
  if (!origin || !destination || !travelMode || !routeTitle) return null;
  if (!isValidLatLng(origin) || !isValidLatLng(destination)) return null;

  const targetFp = buildFavouriteFingerprint({
    origin,
    destination,
    travelMode,
    routeTitle,
  });

  return favourites.find((item) => item.fingerprint === targetFp) ?? null;
}

export function addFavouriteRoute(params: {
  startLocation: SelectedLocation;
  destinationLocation: SelectedLocation;
  routeOption: ComputedRouteOption;
  predictedRiskCategory?: SafetyRiskCategory | null;
  riskProbability?: number | null;
}): {
  entries: FavouriteRouteEntry[];
  added: FavouriteRouteEntry | null;
  isDuplicate: boolean;
  message: string;
} {
  const { startLocation, destinationLocation, routeOption } = params;

  if (!isValidLatLng(startLocation.position) || !isValidLatLng(destinationLocation.position)) {
    return {
      entries: loadFavouriteRoutes(),
      added: null,
      isDuplicate: false,
      message: 'Cannot save favourite route because location coordinates are invalid.',
    };
  }

  const existing = loadFavouriteRoutes();
  const travelMode = routeOption.structuredData.travelMode;
  const fingerprint = buildFavouriteFingerprint({
    origin: startLocation.position,
    destination: destinationLocation.position,
    travelMode,
    routeTitle: routeOption.title,
  });

  const duplicate = existing.find((item) => item.fingerprint === fingerprint);
  if (duplicate) {
    return {
      entries: existing,
      added: null,
      isDuplicate: true,
      message: `"${routeOption.title}" (${getTravelModeLabel(
        travelMode
      )}) is already saved in your Favourite Routes.`,
    };
  }

  const entry: FavouriteRouteEntry = {
    id: generateFavouriteId(),
    fingerprint,
    origin: {
      label: startLocation.label,
      address: startLocation.address,
      lat: startLocation.position.lat,
      lng: startLocation.position.lng,
      placeId: startLocation.placeId,
    },
    destination: {
      label: destinationLocation.label,
      address: destinationLocation.address,
      lat: destinationLocation.position.lat,
      lng: destinationLocation.position.lng,
      placeId: destinationLocation.placeId,
    },
    travelMode,
    travelModeLabel: getTravelModeLabel(travelMode),
    routeTitle: routeOption.title,
    corridorDescription: routeOption.description,
    distanceText: routeOption.distanceText,
    distanceMeters: routeOption.distanceMeters,
    durationText: routeOption.durationText,
    durationMillis: routeOption.durationMillis,
    predictedRiskCategory: params.predictedRiskCategory ?? null,
    riskProbability: params.riskProbability ?? null,
    savedAtIso: new Date().toISOString(),
  };

  const next = [entry, ...existing].slice(0, MAX_FAVOURITE_ROUTES);
  persistFavourites(next);

  return {
    entries: next,
    added: entry,
    isDuplicate: false,
    message: `Saved "${entry.origin.label} to ${entry.destination.label}" (${entry.routeTitle}) to Favourite Routes (browser-local storage).`,
  };
}

export function addFavouriteFromHistoryEntry(historyEntry: RouteHistoryEntry): {
  entries: FavouriteRouteEntry[];
  added: FavouriteRouteEntry | null;
  isDuplicate: boolean;
  message: string;
} {
  if (
    !isValidLatLng({ lat: historyEntry.origin.lat, lng: historyEntry.origin.lng }) ||
    !isValidLatLng({ lat: historyEntry.destination.lat, lng: historyEntry.destination.lng })
  ) {
    return {
      entries: loadFavouriteRoutes(),
      added: null,
      isDuplicate: false,
      message: 'Cannot save favourite route because route coordinates are invalid.',
    };
  }

  const existing = loadFavouriteRoutes();
  const fingerprint = buildFavouriteFingerprint({
    origin: historyEntry.origin,
    destination: historyEntry.destination,
    travelMode: historyEntry.travelMode,
    routeTitle: historyEntry.routeTitle,
  });

  const duplicate = existing.find((item) => item.fingerprint === fingerprint);
  if (duplicate) {
    return {
      entries: existing,
      added: null,
      isDuplicate: true,
      message: `"${historyEntry.routeTitle}" is already saved in your Favourite Routes.`,
    };
  }

  const added: FavouriteRouteEntry = {
    id: generateFavouriteId(),
    fingerprint,
    origin: { ...historyEntry.origin },
    destination: { ...historyEntry.destination },
    travelMode: historyEntry.travelMode,
    travelModeLabel: historyEntry.travelModeLabel,
    routeTitle: historyEntry.routeTitle,
    corridorDescription: null,
    distanceText: historyEntry.distanceText,
    distanceMeters: historyEntry.distanceMeters,
    durationText: historyEntry.durationText,
    durationMillis: historyEntry.durationMillis,
    predictedRiskCategory: historyEntry.predictedRiskCategory,
    riskProbability: historyEntry.riskProbability,
    savedAtIso: new Date().toISOString(),
  };

  const next = [added, ...existing].slice(0, MAX_FAVOURITE_ROUTES);
  persistFavourites(next);

  return {
    entries: next,
    added,
    isDuplicate: false,
    message: `Saved "${added.origin.label} to ${added.destination.label}" to Favourite Routes (browser-local storage).`,
  };
}

export function removeFavouriteRoute(id: string): {
  entries: FavouriteRouteEntry[];
  removedEntry: FavouriteRouteEntry | null;
  message: string;
} {
  const existing = loadFavouriteRoutes();
  const target = existing.find((item) => item.id === id) ?? null;
  const next = existing.filter((item) => item.id !== id);
  persistFavourites(next);

  return {
    entries: next,
    removedEntry: target,
    message: target
      ? `Removed "${target.origin.label} to ${target.destination.label}" (${target.routeTitle}) from Favourite Routes.`
      : 'Favourite route entry removed.',
  };
}

export function clearAllFavouriteRoutes(): FavouriteRouteEntry[] {
  persistFavourites([]);
  return [];
}

export function buildOpenFavouriteRouteRequest(
  entry: FavouriteRouteEntry,
  nonce: number
): OpenRouteHistoryRequest | null {
  if (
    !isValidLatLng({ lat: entry.origin.lat, lng: entry.origin.lng }) ||
    !isValidLatLng({ lat: entry.destination.lat, lng: entry.destination.lng })
  ) {
    return null;
  }

  return {
    nonce,
    origin: {
      label: entry.origin.label,
      address: entry.origin.address ?? entry.origin.label,
      position: { lat: entry.origin.lat, lng: entry.origin.lng },
      placeId: entry.origin.placeId,
      source: 'search',
    },
    destination: {
      label: entry.destination.label,
      address: entry.destination.address ?? entry.destination.label,
      position: { lat: entry.destination.lat, lng: entry.destination.lng },
      placeId: entry.destination.placeId,
      source: 'search',
    },
    travelMode: entry.travelMode,
  };
}
