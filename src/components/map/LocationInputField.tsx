import { Loader2, MapPin, X } from 'lucide-react';
import { type KeyboardEvent, useId, useState } from 'react';
import { useAutocompleteSuggestions } from '@/src/hooks/useAutocompleteSuggestions';
import type { SelectedLocation } from '@/src/types/location';

interface LocationInputFieldProps {
  label: string;
  placeholder: string;
  value: string;
  selectedLocation: SelectedLocation | null;
  onChangeText: (text: string) => void;
  onSelectLocation: (location: SelectedLocation) => void;
  onClear: () => void;
  disabled?: boolean;
  inputRef?: React.RefObject<HTMLInputElement | null>;
  accentColor?: 'navy' | 'blue';
}

export function LocationInputField({
  label,
  placeholder,
  value,
  selectedLocation,
  onChangeText,
  onSelectLocation,
  onClear,
  disabled = false,
  inputRef,
  accentColor = 'navy',
}: LocationInputFieldProps) {
  const inputId = useId();
  const listboxId = useId();
  const [isFocused, setIsFocused] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const [selectingIndex, setSelectingIndex] = useState<number | null>(null);

  const shouldFetch = isFocused && !selectedLocation && !disabled;
  const { suggestions, isLoading, hasSearched, error, selectSuggestion, resetSession } =
    useAutocompleteSuggestions(value, shouldFetch);

  const hasMinQuery = value.trim().length >= 2;
  const showDropdown =
    isFocused &&
    !selectedLocation &&
    hasMinQuery &&
    (suggestions.length > 0 || isLoading || Boolean(error) || hasSearched);

  const handlePickSuggestion = async (
    suggestion: google.maps.places.AutocompleteSuggestion,
    index: number
  ) => {
    setSelectingIndex(index);
    const resolved = await selectSuggestion(suggestion);
    setSelectingIndex(null);

    if (resolved) {
      onSelectLocation(resolved);
      setIsFocused(false);
      setActiveIndex(-1);
    }
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (!showDropdown || suggestions.length === 0) return;

    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setActiveIndex((prev) => (prev < suggestions.length - 1 ? prev + 1 : 0));
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setActiveIndex((prev) => (prev > 0 ? prev - 1 : suggestions.length - 1));
    } else if (event.key === 'Enter' && activeIndex >= 0) {
      event.preventDefault();
      const target = suggestions[activeIndex];
      if (target) {
        void handlePickSuggestion(target, activeIndex);
      }
    } else if (event.key === 'Escape') {
      setIsFocused(false);
      setActiveIndex(-1);
    }
  };

  const handleClearClick = () => {
    resetSession();
    setActiveIndex(-1);
    onClear();
  };

  const iconColorClass = accentColor === 'navy' ? 'text-navy-900' : 'text-blue-700';

  return (
    <div className="relative">
      <label htmlFor={inputId} className="block text-sm font-semibold text-navy-950">
        {label}
      </label>

      <div className="relative mt-1.5">
        <MapPin
          className={`pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 ${iconColorClass}`}
          aria-hidden="true"
        />

        <input
          ref={inputRef}
          id={inputId}
          type="text"
          value={value}
          disabled={disabled}
          onChange={(e) => {
            onChangeText(e.target.value);
            setActiveIndex(-1);
            setIsFocused(true);
          }}
          onFocus={() => setIsFocused(true)}
          onBlur={() => {
            // Delay closing slightly so suggestion clicks/taps register cleanly
            window.setTimeout(() => {
              setIsFocused(false);
              setActiveIndex(-1);
            }, 180);
          }}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          autoComplete="off"
          role="combobox"
          aria-expanded={showDropdown}
          aria-controls={listboxId}
          aria-autocomplete="list"
          className="w-full min-h-[46px] rounded-xl border border-slate-300 bg-white py-2.5 pl-10 pr-10 text-sm text-slate-900 placeholder:text-slate-400 transition-colors duration-150 focus:border-blue-600 focus:outline-2 focus:outline-offset-0 focus:outline-blue-600/20 disabled:cursor-not-allowed disabled:bg-slate-100"
        />

        {(isLoading || selectingIndex !== null) && (
          <Loader2
            className="absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 animate-spin text-blue-600"
            aria-hidden="true"
          />
        )}

        {!isLoading && selectingIndex === null && value.length > 0 && !disabled && (
          <button
            type="button"
            onClick={handleClearClick}
            className="absolute right-2 top-1/2 inline-flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-slate-400 transition-colors duration-150 hover:bg-slate-100 hover:text-slate-700 focus-visible:outline-2 focus-visible:outline-blue-700 cursor-pointer"
            aria-label={`Clear ${label}`}
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        )}
      </div>

      {showDropdown && (
        <div
          id={listboxId}
          role="listbox"
          className="absolute z-30 mt-1.5 w-full overflow-hidden rounded-xl border border-slate-200 bg-white shadow-lg"
        >
          {error ? (
            <p className="px-4 py-3 text-xs text-rose-700">{error}</p>
          ) : isLoading && suggestions.length === 0 ? (
            <p className="px-4 py-3 text-xs text-slate-500">Searching places...</p>
          ) : suggestions.length === 0 ? (
            <p className="px-4 py-3 text-xs text-slate-500">
              No matching places found. Try a street name, city, or landmark.
            </p>
          ) : (
            <ul className="max-h-60 divide-y divide-slate-100 overflow-y-auto">
              {suggestions.map((suggestion, index) => {
                const text = suggestion.placePrediction?.text.text ?? '';
                const isActive = index === activeIndex;

                return (
                  <li key={suggestion.placePrediction?.placeId ?? `${text}-${index}`}>
                    <button
                      type="button"
                      role="option"
                      aria-selected={isActive}
                      onMouseDown={(e) => {
                        e.preventDefault();
                        void handlePickSuggestion(suggestion, index);
                      }}
                      className={`flex min-h-[44px] w-full items-center gap-2.5 px-4 py-2.5 text-left text-sm transition-colors duration-100 cursor-pointer ${
                        isActive
                          ? 'bg-blue-50 text-navy-950'
                          : 'text-slate-700 hover:bg-slate-50 hover:text-navy-950'
                      }`}
                    >
                      <MapPin
                        className="h-4 w-4 shrink-0 text-blue-600"
                        aria-hidden="true"
                      />
                      <span className="leading-snug">{text}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
