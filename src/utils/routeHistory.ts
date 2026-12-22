import type { SelectedLocation } from '@/src/types/location';
import {
  type ComputedRouteOption,
  type SupportedTravelMode,
  getTravelModeLabel,
  isValidLatLng,
} from '@/src/types/route';
import type { SafetyRiskCategory } from '@/src/types/safetyPrediction';

export const ROUTE_HISTORY_STORAGE_KEY = 'saferoute_route_history_v1';
export const ROUTE_SEARCH_STATS_STORAGE_KEY = 'saferoute_route_stats_v1';
const MAX_HISTORY_ENTRIES = 40;

export interface RouteHistoryEndpoint {
  label: string;
  address?: string;
  lat: number;
  lng: number;
  placeId?: string;
}

export interface RouteHistoryEntry {
  id: string;
  origin: RouteHistoryEndpoint;
  destination: RouteHistoryEndpoint;
  travelMode: SupportedTravelMode;
  travelModeLabel: string;
  routeTitle: string;
  distanceText: string;
  distanceMeters: number | null;
  durationText: string;
  durationMillis: number | null;
  predictedRiskCategory: SafetyRiskCategory | null;
  riskProbability: number | null;
  searchedAtIso: string;
  isSaved: boolean;
}

export interface RouteSearchCounters {
  totalSearches: number;
  modeCounts: Record<SupportedTravelMode, number>;
}

export interface DashboardSummaryStats {
  totalRoutesSearched: number;
  routesSaved: number;
  recentRoutesCount: number;
  mostFrequentTravelMode: string | null;
}

export interface OpenRouteHistoryRequest {
  nonce: number;
  origin: SelectedLocation;
  destination: SelectedLocation;
  travelMode: SupportedTravelMode;
}

const VALID_TRAVEL_MODES: SupportedTravelMode[] = [
  'WALKING',
  'DRIVING',
  'BICYCLING',
  'TRANSIT',
];

const VALID_RISK_CATEGORIES: SafetyRiskCategory[] = ['Low', 'Moderate', 'High'];

function generateHistoryId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `route_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
}

function emptyCounters(): RouteSearchCounters {
  return {
    totalSearches: 0,
    modeCounts: {
      WALKING: 0,
      DRIVING: 0,
      BICYCLING: 0,
      TRANSIT: 0,
    },
  };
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

function persistHistory(entries: RouteHistoryEntry[]): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.setItem(ROUTE_HISTORY_STORAGE_KEY, JSON.stringify(entries));
  } catch {
    // Ignore localStorage quota errors
  }
}

function persistCounters(counters: RouteSearchCounters): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.setItem(ROUTE_SEARCH_STATS_STORAGE_KEY, JSON.stringify(counters));
  } catch {
    // Ignore localStorage quota errors
  }
}

export function loadRouteHistory(): RouteHistoryEntry[] {
  if (typeof window === 'undefined' || !window.localStorage) {
    return [];
  }
  try {
    const raw = window.localStorage.getItem(ROUTE_HISTORY_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];

    const sanitized: RouteHistoryEntry[] = [];
    for (const item of parsed) {
      if (
        item &&
        typeof item.id === 'string' &&
        isValidEndpoint(item.origin) &&
        isValidEndpoint(item.destination) &&
        VALID_TRAVEL_MODES.includes(item.travelMode) &&
        typeof item.distanceText === 'string' &&
        typeof item.durationText === 'string' &&
        typeof item.searchedAtIso === 'string'
      ) {
        const riskCategory = VALID_RISK_CATEGORIES.includes(item.predictedRiskCategory)
          ? item.predictedRiskCategory
          : null;
        sanitized.push({
          id: item.id,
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
          routeTitle:
            typeof item.routeTitle === 'string' && item.routeTitle.trim()
              ? item.routeTitle
              : 'Primary Route',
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
          searchedAtIso: item.searchedAtIso,
          isSaved: Boolean(item.isSaved),
        });
      }
    }

    return sanitized;
  } catch {
    return [];
  }
}

export function loadRouteSearchCounters(): RouteSearchCounters {
  if (typeof window === 'undefined' || !window.localStorage) {
    return emptyCounters();
  }
  try {
    const raw = window.localStorage.getItem(ROUTE_SEARCH_STATS_STORAGE_KEY);
    if (!raw) return emptyCounters();
    const parsed = JSON.parse(raw) as Partial<RouteSearchCounters>;
    const base = emptyCounters();
    const totalSearches =
      typeof parsed?.totalSearches === 'number' &&
      Number.isFinite(parsed.totalSearches) &&
      parsed.totalSearches >= 0
        ? Math.floor(parsed.totalSearches)
        : 0;

    if (parsed?.modeCounts && typeof parsed.modeCounts === 'object') {
      for (const mode of VALID_TRAVEL_MODES) {
        const count = parsed.modeCounts[mode];
        if (typeof count === 'number' && Number.isFinite(count) && count >= 0) {
          base.modeCounts[mode] = Math.floor(count);
        }
      }
    }

    return {
      totalSearches,
      modeCounts: base.modeCounts,
    };
  } catch {
    return emptyCounters();
  }
}

function buildEntrySignature(params: {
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
    params.routeTitle,
  ].join('|');
}

export function recordSearchedRoute(params: {
  startLocation: SelectedLocation;
  destinationLocation: SelectedLocation;
  routeOption: ComputedRouteOption;
  predictedRiskCategory?: SafetyRiskCategory | null;
  riskProbability?: number | null;
}): {
  entries: RouteHistoryEntry[];
  counters: RouteSearchCounters;
  recordedEntry: RouteHistoryEntry;
} | null {
  const { startLocation, destinationLocation, routeOption } = params;
  if (!isValidLatLng(startLocation.position) || !isValidLatLng(destinationLocation.position)) {
    return null;
  }

  const existingEntries = loadRouteHistory();
  const counters = loadRouteSearchCounters();

  const travelMode = routeOption.structuredData.travelMode;
  counters.totalSearches += 1;
  counters.modeCounts[travelMode] = (counters.modeCounts[travelMode] ?? 0) + 1;
  persistCounters(counters);

  const signature = buildEntrySignature({
    origin: startLocation.position,
    destination: destinationLocation.position,
    travelMode,
    routeTitle: routeOption.title,
  });

  const existingMatch = existingEntries.find(
    (item) =>
      buildEntrySignature({
        origin: item.origin,
        destination: item.destination,
        travelMode: item.travelMode,
        routeTitle: item.routeTitle,
      }) === signature
  );

  const nowIso = new Date().toISOString();
  const recordedEntry: RouteHistoryEntry = {
    id: existingMatch?.id ?? generateHistoryId(),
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
    distanceText: routeOption.distanceText,
    distanceMeters: routeOption.distanceMeters,
    durationText: routeOption.durationText,
    durationMillis: routeOption.durationMillis,
    predictedRiskCategory: params.predictedRiskCategory ?? null,
    riskProbability: params.riskProbability ?? null,
    searchedAtIso: nowIso,
    isSaved: existingMatch ? existingMatch.isSaved : false,
  };

  const remaining = existingEntries.filter((item) => item.id !== recordedEntry.id);
  const nextEntries = [recordedEntry, ...remaining].slice(0, MAX_HISTORY_ENTRIES);
  persistHistory(nextEntries);

  return {
    entries: nextEntries,
    counters,
    recordedEntry,
  };
}

export function updateHistoryEntryPrediction(params: {
  entryId: string;
  riskCategory: SafetyRiskCategory;
  riskProbability: number;
}): RouteHistoryEntry[] {
  const existing = loadRouteHistory();
  const next = existing.map((item) =>
    item.id === params.entryId
      ? {
          ...item,
          predictedRiskCategory: params.riskCategory,
          riskProbability: params.riskProbability,
        }
      : item
  );
  persistHistory(next);
  return next;
}

export function saveExplicitRouteToHistory(params: {
  startLocation: SelectedLocation;
  destinationLocation: SelectedLocation;
  routeOption: ComputedRouteOption;
  predictedRiskCategory?: SafetyRiskCategory | null;
  riskProbability?: number | null;
}): {
  entries: RouteHistoryEntry[];
  entry: RouteHistoryEntry;
  nextSavedState: boolean;
} | null {
  const { startLocation, destinationLocation, routeOption } = params;
  if (!isValidLatLng(startLocation.position) || !isValidLatLng(destinationLocation.position)) {
    return null;
  }

  const existing = loadRouteHistory();
  const travelMode = routeOption.structuredData.travelMode;
  const signature = buildEntrySignature({
    origin: startLocation.position,
    destination: destinationLocation.position,
    travelMode,
    routeTitle: routeOption.title,
  });

  const existingMatch = existing.find(
    (item) =>
      buildEntrySignature({
        origin: item.origin,
        destination: item.destination,
        travelMode: item.travelMode,
        routeTitle: item.routeTitle,
      }) === signature
  );

  const nextSavedState = existingMatch ? !existingMatch.isSaved : true;
  const entry: RouteHistoryEntry = existingMatch
    ? {
        ...existingMatch,
        distanceText: routeOption.distanceText,
        distanceMeters: routeOption.distanceMeters,
        durationText: routeOption.durationText,
        durationMillis: routeOption.durationMillis,
        predictedRiskCategory:
          params.predictedRiskCategory ?? existingMatch.predictedRiskCategory,
        riskProbability: params.riskProbability ?? existingMatch.riskProbability,
        isSaved: nextSavedState,
      }
    : {
        id: generateHistoryId(),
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
        distanceText: routeOption.distanceText,
        distanceMeters: routeOption.distanceMeters,
        durationText: routeOption.durationText,
        durationMillis: routeOption.durationMillis,
        predictedRiskCategory: params.predictedRiskCategory ?? null,
        riskProbability: params.riskProbability ?? null,
        searchedAtIso: new Date().toISOString(),
        isSaved: true,
      };

  const nextEntries = [entry, ...existing.filter((item) => item.id !== entry.id)].slice(
    0,
    MAX_HISTORY_ENTRIES
  );
  persistHistory(nextEntries);

  return {
    entries: nextEntries,
    entry,
    nextSavedState,
  };
}

export function isRouteSavedInHistory(params: {
  entries: RouteHistoryEntry[];
  startLocation: SelectedLocation | null;
  destinationLocation: SelectedLocation | null;
  routeOption: ComputedRouteOption | null;
}): boolean {
  const { entries, startLocation, destinationLocation, routeOption } = params;
  if (!startLocation || !destinationLocation || !routeOption) return false;
  const targetSig = buildEntrySignature({
    origin: startLocation.position,
    destination: destinationLocation.position,
    travelMode: routeOption.structuredData.travelMode,
    routeTitle: routeOption.title,
  });

  return entries.some(
    (item) =>
      item.isSaved &&
      buildEntrySignature({
        origin: item.origin,
        destination: item.destination,
        travelMode: item.travelMode,
        routeTitle: item.routeTitle,
      }) === targetSig
  );
}

export function toggleSaveRouteHistoryEntry(id: string): RouteHistoryEntry[] {
  const existing = loadRouteHistory();
  const next = existing.map((item) =>
    item.id === id ? { ...item, isSaved: !item.isSaved } : item
  );
  persistHistory(next);
  return next;
}

export function removeRouteHistoryEntry(id: string): RouteHistoryEntry[] {
  const existing = loadRouteHistory();
  const next = existing.filter((item) => item.id !== id);
  persistHistory(next);
  return next;
}

export function clearAllRouteHistory(): {
  entries: RouteHistoryEntry[];
  counters: RouteSearchCounters;
} {
  const clearedCounters = emptyCounters();
  persistHistory([]);
  persistCounters(clearedCounters);
  return {
    entries: [],
    counters: clearedCounters,
  };
}

export function computeDashboardStats(
  entries: RouteHistoryEntry[],
  counters: RouteSearchCounters
): DashboardSummaryStats {
  const routesSaved = entries.filter((item) => item.isSaved).length;
  const totalRoutesSearched = Math.max(counters.totalSearches, entries.length);

  // Derive most frequent travel mode from genuine recorded counts (or entries fallback)
  const counts: Record<SupportedTravelMode, number> = { ...counters.modeCounts };
  const totalCounted = Object.values(counts).reduce((acc, n) => acc + n, 0);

  if (totalCounted === 0 && entries.length > 0) {
    for (const entry of entries) {
      counts[entry.travelMode] = (counts[entry.travelMode] ?? 0) + 1;
    }
  }

  let maxCount = 0;
  let topModes: SupportedTravelMode[] = [];
  for (const mode of VALID_TRAVEL_MODES) {
    const c = counts[mode] ?? 0;
    if (c > maxCount) {
      maxCount = c;
      topModes = [mode];
    } else if (c > 0 && c === maxCount) {
      topModes.push(mode);
    }
  }

  const mostFrequentTravelMode =
    maxCount > 0
      ? topModes.map((m) => getTravelModeLabel(m)).join(' / ')
      : null;

  return {
    totalRoutesSearched,
    routesSaved,
    recentRoutesCount: entries.length,
    mostFrequentTravelMode,
  };
}

export function buildOpenRouteRequest(
  entry: RouteHistoryEntry,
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
