import {
  Brain,
  Clock,
  Info,
  LampFloor,
  Moon,
  Sun,
  Sunrise,
  Sunset,
} from 'lucide-react';
import { useMemo } from 'react';
import type { StructuredRouteData } from '@/src/types/route';
import type { RouteWeatherSuccessResponse } from '@/src/types/weather';
import {
  type TravelLightingPeriod,
  analyzeLightingAndDayNight,
} from '@/src/utils/routeMapSignals';

interface LightingInformationSectionProps {
  routeData: StructuredRouteData;
  weatherData: RouteWeatherSuccessResponse | null;
}

function getPeriodBadgeMeta(period: TravelLightingPeriod): {
  badgeClass: string;
  dotClass: string;
  Icon: typeof Sun;
  description: string;
} {
  switch (period) {
    case 'Daytime':
      return {
        badgeClass: 'border-amber-200 bg-amber-50 text-amber-950',
        dotClass: 'bg-amber-500',
        Icon: Sun,
        description:
          'Active route falls in daylight hours between local sunrise and pre-sunset evening.',
      };
    case 'Evening':
      return {
        badgeClass: 'border-orange-200 bg-orange-50 text-orange-950',
        dotClass: 'bg-orange-500',
        Icon: Sunset,
        description:
          'Active route falls around sunset / dusk transition where ambient daylight fades quickly.',
      };
    case 'Nighttime':
      return {
        badgeClass: 'border-indigo-200 bg-indigo-50 text-indigo-950',
        dotClass: 'bg-indigo-600',
        Icon: Moon,
        description:
          'Active route falls after dusk or before sunrise, when natural visibility is lowest.',
      };
  }
}

export function LightingInformationSection({
  routeData,
  weatherData,
}: LightingInformationSectionProps) {
  const lighting = useMemo(
    () => analyzeLightingAndDayNight(weatherData),
    [weatherData, routeData.routeId, routeData.extractedAtIso]
  );
  const periodMeta = getPeriodBadgeMeta(lighting.period);
  const PeriodIcon = periodMeta.Icon;

  const formattedUpdatedTime = new Date(lighting.lastUpdatedIso).toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });

  return (
    <section
      aria-label="Lighting Information"
      className="mt-6 border-t border-slate-200/80 pt-6"
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-700">
              <PeriodIcon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Data Source: {lighting.sourceLabel}</span>
            </span>
            <span className="inline-flex items-center gap-1 rounded-md border border-teal-200 bg-teal-50 px-2 py-0.5 text-[11px] font-semibold text-teal-900">
              Route Local Time &amp; Solar Cycle
            </span>
          </div>

          <h4 className="mt-1 font-display text-lg font-bold text-navy-950">
            Lighting Information
          </h4>
          <p className="mt-0.5 text-xs leading-relaxed text-slate-600">
            Daytime, evening, and nighttime conditions for{' '}
            <span className="font-semibold text-navy-950">
              {routeData.routeTitle} ({routeData.travelModeLabel})
            </span>
            .{' '}
            <span className="text-slate-500 tabular-nums">
              Last updated at {formattedUpdatedTime}.
            </span>
          </p>
        </div>

        <span
          className={`inline-flex shrink-0 items-center self-start gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold ${periodMeta.badgeClass}`}
        >
          <span className={`h-2 w-2 rounded-full ${periodMeta.dotClass}`} aria-hidden="true" />
          <span>{lighting.period} Travel Window</span>
        </span>
      </div>

      {/* 4 Clean Lighting Cards */}
      <dl className="mt-4 grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
        {/* 1. Route Local Time & Travel Period */}
        <div className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-4">
          <div>
            <dt className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500">
              <Clock className="h-3.5 w-3.5 text-blue-700 shrink-0" aria-hidden="true" />
              <span>Route Local Period</span>
            </dt>
            <dd className="mt-2 flex flex-wrap items-center gap-2">
              <span className="text-sm font-bold text-navy-950">{lighting.period}</span>
              <span className="text-xs font-semibold text-blue-800 tabular-nums">
                {lighting.localTimeFormatted}
              </span>
            </dd>
            {lighting.timezoneLabel && (
              <p className="mt-1 text-[11px] text-slate-500">Timezone: {lighting.timezoneLabel}</p>
            )}
          </div>
          <p className="mt-2.5 text-[11px] leading-relaxed text-slate-600">
            {periodMeta.description}
          </p>
        </div>

        {/* 2. Sunrise Time */}
        <div className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-4">
          <div>
            <dt className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500">
              <Sunrise className="h-3.5 w-3.5 text-amber-600 shrink-0" aria-hidden="true" />
              <span>Sunrise Time</span>
            </dt>
            <dd
              className={`mt-2 text-sm font-bold tabular-nums ${
                lighting.sunriseAvailable ? 'text-navy-950' : 'text-slate-600'
              }`}
            >
              {lighting.sunriseFormatted ?? 'Data unavailable'}
            </dd>
          </div>
          <p className="mt-2.5 text-[11px] leading-relaxed text-slate-600">
            {lighting.sunriseAvailable
              ? 'Retrieved from Open-Meteo solar astronomy for the route coordinates.'
              : 'Sunrise time could not be retrieved from Open-Meteo right now.'}
          </p>
        </div>

        {/* 3. Sunset Time */}
        <div className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-4">
          <div>
            <dt className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500">
              <Sunset className="h-3.5 w-3.5 text-orange-600 shrink-0" aria-hidden="true" />
              <span>Sunset Time</span>
            </dt>
            <dd
              className={`mt-2 text-sm font-bold tabular-nums ${
                lighting.sunsetAvailable ? 'text-navy-950' : 'text-slate-600'
              }`}
            >
              {lighting.sunsetFormatted ?? 'Data unavailable'}
            </dd>
          </div>
          <p className="mt-2.5 text-[11px] leading-relaxed text-slate-600">
            {lighting.sunsetAvailable
              ? 'Evening twilight window begins near local sunset and transitions into nighttime.'
              : 'Sunset time could not be retrieved from Open-Meteo right now.'}
          </p>
        </div>

        {/* 4. Physical Street-Light Availability */}
        <div className="flex flex-col justify-between rounded-xl border border-slate-200 bg-slate-50/75 p-4">
          <div>
            <dt className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600">
              <LampFloor className="h-3.5 w-3.5 text-slate-600 shrink-0" aria-hidden="true" />
              <span>Street-Light Availability</span>
            </dt>
            <dd className="mt-2 text-sm font-bold text-slate-800">
              {lighting.physicalLightingDisplay}
            </dd>
          </div>
          <p className="mt-2.5 text-[11px] leading-relaxed text-slate-600">
            No verified municipal streetlight-coverage feed is connected. Daytime travel never
            assumes that streetlamps exist or are working after dark.
          </p>
        </div>
      </dl>

      {/* Honest Separation Notice: Real Local-Time & Sunrise/Sunset vs Synthetic ML Baseline */}
      <div className="mt-4 space-y-2 rounded-xl border border-slate-200/80 bg-slate-50/80 px-4 py-3 text-xs leading-relaxed text-slate-600">
        <p className="flex items-start gap-2">
          <Brain className="mt-0.5 h-4 w-4 shrink-0 text-indigo-700" aria-hidden="true" />
          <span>
            <strong className="font-semibold text-navy-950">ML Model Time &amp; Lighting Input:</strong>{' '}
            Only valid local-time signals ({lighting.period}, hour{' '}
            <span className="tabular-nums font-medium text-navy-950">
              {String(lighting.hourOfDay).padStart(2, '0')}:00
            </span>
            , {lighting.isNight ? 'nighttime risk indicator' : 'non-nighttime indicator'}) are sent
            to the trained Random Forest model. Physical{' '}
            <code className="rounded bg-slate-200/70 px-1 py-0.5 text-[11px]">
              lighting_condition
            </code>{' '}
            stays unavailable (synthetic training-pipeline baseline imputation only — never shown as
            observed street-light brightness).
          </span>
        </p>
        <p className="flex items-start gap-2 text-[11px] text-slate-500">
          <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-blue-700" aria-hidden="true" />
          <span>
            Source: {lighting.sourceLabel} &middot; Updated {formattedUpdatedTime}.
          </span>
        </p>
      </div>
    </section>
  );
}
