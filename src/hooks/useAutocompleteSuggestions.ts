import { useCallback, useEffect, useRef, useState } from 'react';
import { useMapsLibrary } from '@vis.gl/react-google-maps';
import type { SelectedLocation } from '@/src/types/location';

export function isQuotaError(error: unknown): boolean {
  const message =
    error instanceof Error
      ? error.message
      : typeof error === 'object' && error !== null
        ? JSON.stringify(error)
        : String(error);

  return (
    message.includes('RESOURCE_EXHAUSTED') ||
    message.includes('OVER_QUERY_LIMIT') ||
    message.includes('OverQuotaMapError') ||
    message.includes('QuotaExceededError') ||
    message.includes('429')
  );
}

export interface UseAutocompleteSuggestionsReturn {
  suggestions: google.maps.places.AutocompleteSuggestion[];
  isLoading: boolean;
  hasSearched: boolean;
  error: string | null;
  selectSuggestion: (
    suggestion: google.maps.places.AutocompleteSuggestion
  ) => Promise<SelectedLocation | null>;
  resetSession: () => void;
}

export function useAutocompleteSuggestions(
  inputString: string,
  enabled: boolean
): UseAutocompleteSuggestionsReturn {
  const placesLib = useMapsLibrary('places');
  const sessionTokenRef = useRef<google.maps.places.AutocompleteSessionToken | null>(null);

  const [suggestions, setSuggestions] = useState<google.maps.places.AutocompleteSuggestion[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const resetSession = useCallback(() => {
    sessionTokenRef.current = null;
    setSuggestions([]);
    setHasSearched(false);
    setError(null);
  }, []);

  useEffect(() => {
    if (!placesLib || !enabled) {
      setSuggestions([]);
      setIsLoading(false);
      setHasSearched(false);
      return;
    }

    const trimmed = inputString.trim();
    if (trimmed.length < 2) {
      setSuggestions([]);
      setIsLoading(false);
      setHasSearched(false);
      setError(null);
      return;
    }

    let cancelled = false;
    setHasSearched(false);
    const timer = window.setTimeout(async () => {
      const { AutocompleteSessionToken, AutocompleteSuggestion } = placesLib;

      if (!sessionTokenRef.current) {
        sessionTokenRef.current = new AutocompleteSessionToken();
      }

      setIsLoading(true);
      setError(null);

      try {
        const res = await AutocompleteSuggestion.fetchAutocompleteSuggestions({
          input: trimmed,
          sessionToken: sessionTokenRef.current,
        });

        if (!cancelled) {
          setSuggestions(res.suggestions ?? []);
          setHasSearched(true);
        }
      } catch (err) {
        if (!cancelled) {
          if (isQuotaError(err)) {
            window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
            setError('Location search quota reached. Please try again later.');
          } else {
            setError('Could not load location suggestions. Check your connection or API key.');
          }
          setSuggestions([]);
          setHasSearched(true);
        }
      } finally {
        if (!cancelled) {
          setIsLoading(false);
        }
      }
    }, 220);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [placesLib, inputString, enabled]);

  const selectSuggestion = useCallback(
    async (
      suggestion: google.maps.places.AutocompleteSuggestion
    ): Promise<SelectedLocation | null> => {
      if (!placesLib || !suggestion.placePrediction) return null;

      try {
        const place = suggestion.placePrediction.toPlace();
        await place.fetchFields({
          fields: ['id', 'displayName', 'formattedAddress', 'location'],
        });

        if (!place.location) {
          setError('Selected place does not include map coordinates.');
          return null;
        }

        const label =
          place.displayName ||
          place.formattedAddress ||
          suggestion.placePrediction.text.text ||
          'Selected location';

        const selected: SelectedLocation = {
          label,
          address: place.formattedAddress ?? undefined,
          position: {
            lat: place.location.lat(),
            lng: place.location.lng(),
          },
          placeId: place.id,
          source: 'autocomplete',
        };

        resetSession();
        return selected;
      } catch (err) {
        if (isQuotaError(err)) {
          window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
          setError('Location lookup quota reached. Please try again later.');
        } else {
          setError('Unable to load coordinates for the selected place.');
        }
        return null;
      }
    },
    [placesLib, resetSession]
  );

  return {
    suggestions,
    isLoading,
    hasSearched,
    error,
    selectSuggestion,
    resetSession,
  };
}

export async function searchPlaceByText(
  placesLib: google.maps.PlacesLibrary,
  textQuery: string
): Promise<SelectedLocation | null> {
  const { Place } = placesLib;
  const { places } = await Place.searchByText({
    textQuery,
    fields: ['id', 'displayName', 'formattedAddress', 'location'],
    maxResultCount: 1,
  });

  const match = places?.[0];
  if (!match || !match.location) {
    return null;
  }

  return {
    label: match.displayName || match.formattedAddress || textQuery,
    address: match.formattedAddress ?? undefined,
    position: {
      lat: match.location.lat(),
      lng: match.location.lng(),
    },
    placeId: match.id,
    source: 'search',
  };
}
