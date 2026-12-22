import { InfoWindow, useMap } from '@vis.gl/react-google-maps';
import { useEffect, useState } from 'react';
import type { ComputedRouteOption, SupportedTravelMode } from '@/src/types/route';
import {
  RISK_VISUAL_STYLES,
  type SafetyPredictionSuccessResponse,
  getRoutePredictionKey,
} from '@/src/types/safetyPrediction';

interface RoutePolylinesOverlayProps {
  routes: ComputedRouteOption[];
  selectedRouteIndex: number;
  travelMode: SupportedTravelMode;
  predictionsByRouteId: Record<string, SafetyPredictionSuccessResponse>;
  onSelectRoute: (index: number) => void;
}

interface RoutePopupState {
  routeIndex: number;
  position: google.maps.LatLngLiteral;
}

function getFallbackPopupPosition(option: ComputedRouteOption): google.maps.LatLngLiteral | null {
  const coords = option.structuredData.polylineCoordinates;
  if (coords.length > 0) {
    return coords[Math.floor(coords.length / 2)] ?? coords[0];
  }
  return option.structuredData.startingLocation.coordinates;
}

export function RoutePolylinesOverlay({
  routes,
  selectedRouteIndex,
  travelMode,
  predictionsByRouteId,
  onSelectRoute,
}: RoutePolylinesOverlayProps) {
  const map = useMap();
  const [popupState, setPopupState] = useState<RoutePopupState | null>(null);

  useEffect(() => {
    setPopupState(null);
  }, [routes]);

  useEffect(() => {
    if (!map || routes.length === 0) return;

    const createdPolylines: google.maps.Polyline[] = [];
    const clickListeners: google.maps.MapsEventListener[] = [];

    // Draw unselected routes first so the highlighted selected route renders cleanly on top
    const orderedRoutes = [
      ...routes.filter((option) => option.index !== selectedRouteIndex),
      ...routes.filter((option) => option.index === selectedRouteIndex),
    ];

    for (const option of orderedRoutes) {
      const isSelected = option.index === selectedRouteIndex;
      const prediction = predictionsByRouteId[getRoutePredictionKey(option)] ?? null;
      const riskColor = prediction ? RISK_VISUAL_STYLES[prediction.riskCategory].strokeHex : null;

      // Subtle dark halo behind the selected route so it stands out cleanly on the map
      if (isSelected) {
        const casingPolylines = option.route.createPolylines({
          polylineOptions: (defaultOptions) => ({
            ...defaultOptions,
            strokeColor: '#0F2547',
            strokeOpacity: 0.3,
            strokeWeight: 11,
            zIndex: 25,
            clickable: false,
          }),
        });

        for (const casing of casingPolylines) {
          casing.setMap(map);
          createdPolylines.push(casing);
        }
      }

      const polylines = option.route.createPolylines({
        polylineOptions: (defaultOptions, details) => {
          // Only assign risk colors after a valid ML prediction is returned for this route
          if (riskColor) {
            return {
              ...defaultOptions,
              strokeColor: riskColor,
              strokeOpacity: isSelected ? 0.96 : 0.62,
              strokeWeight: isSelected ? 7 : 5,
              zIndex: isSelected ? 30 : 12,
              clickable: true,
            };
          }

          if (!isSelected) {
            return {
              ...defaultOptions,
              strokeColor: '#64748B',
              strokeOpacity: 0.55,
              strokeWeight: 5,
              zIndex: 10,
              clickable: true,
            };
          }

          if (travelMode === 'TRANSIT') {
            const isWalkSegment = details.travelMode === 'WALKING';
            return {
              ...defaultOptions,
              strokeColor: isWalkSegment ? '#2563EB' : defaultOptions.strokeColor || '#0F2547',
              strokeOpacity: isWalkSegment ? 0.85 : 0.95,
              strokeWeight: isWalkSegment ? 5 : 6.5,
              zIndex: 30,
              clickable: true,
            };
          }

          return {
            ...defaultOptions,
            strokeColor: '#1D4ED8',
            strokeOpacity: 0.95,
            strokeWeight: 6.5,
            zIndex: 30,
            clickable: true,
          };
        },
      });

      for (const polyline of polylines) {
        polyline.setMap(map);
        createdPolylines.push(polyline);

        const listener = polyline.addListener(
          'click',
          (event: google.maps.PolyMouseEvent) => {
            onSelectRoute(option.index);
            const clickedPos = event.latLng
              ? { lat: event.latLng.lat(), lng: event.latLng.lng() }
              : getFallbackPopupPosition(option);

            if (clickedPos) {
              setPopupState({
                routeIndex: option.index,
                position: clickedPos,
              });
            }
          }
        );
        clickListeners.push(listener);
      }
    }

    return () => {
      for (const listener of clickListeners) {
        listener.remove();
      }
      for (const polyline of createdPolylines) {
        polyline.setMap(null);
      }
    };
  }, [map, routes, selectedRouteIndex, travelMode, predictionsByRouteId, onSelectRoute]);

  useEffect(() => {
    if (!map || routes.length === 0) return;

    const activeRoute = routes[selectedRouteIndex] ?? routes[0];
    if (!activeRoute) return;

    if (activeRoute.route.viewport) {
      map.fitBounds(activeRoute.route.viewport, {
        top: 64,
        right: 64,
        bottom: 64,
        left: 64,
      });
      return;
    }

    if (activeRoute.route.path && activeRoute.route.path.length > 0) {
      const bounds = new google.maps.LatLngBounds();
      for (const point of activeRoute.route.path) {
        bounds.extend({ lat: point.lat, lng: point.lng });
      }
      map.fitBounds(bounds, { top: 64, right: 64, bottom: 64, left: 64 });
    }
  }, [map, routes, selectedRouteIndex]);

  const popupRoute =
    popupState !== null
      ? routes.find((option) => option.index === popupState.routeIndex) ?? null
      : null;

  const popupPrediction = popupRoute
    ? predictionsByRouteId[getRoutePredictionKey(popupRoute)] ?? null
    : null;

  const popupRiskStyle = popupPrediction
    ? RISK_VISUAL_STYLES[popupPrediction.riskCategory]
    : null;

  return popupState && popupRoute ? (
    <InfoWindow
      position={popupState.position}
      onCloseClick={() => setPopupState(null)}
      maxWidth={290}
    >
      <div className="p-1.5 text-slate-900">
        <p className="text-sm font-bold text-navy-950">{popupRoute.title}</p>
        {popupRoute.description && (
          <p className="mt-0.5 text-xs text-slate-600">via {popupRoute.description}</p>
        )}

        <dl className="mt-2.5 space-y-1 text-xs">
          <div className="flex items-center justify-between gap-4">
            <dt className="text-slate-500">Distance:</dt>
            <dd className="font-semibold text-navy-950 tabular-nums">{popupRoute.distanceText}</dd>
          </div>
          <div className="flex items-center justify-between gap-4">
            <dt className="text-slate-500">Travel Time:</dt>
            <dd className="font-semibold text-navy-950 tabular-nums">{popupRoute.durationText}</dd>
          </div>
          <div className="flex items-center justify-between gap-4">
            <dt className="text-slate-500">Predicted Risk:</dt>
            <dd
              className={`font-bold ${
                popupRiskStyle ? popupRiskStyle.textClass : 'text-slate-600'
              }`}
            >
              {popupRiskStyle ? popupRiskStyle.label : 'Not predicted yet'}
            </dd>
          </div>
          <div className="flex items-center justify-between gap-4">
            <dt className="text-slate-500">Risk Probability:</dt>
            <dd className="font-semibold text-navy-950 tabular-nums">
              {popupPrediction
                ? `${(popupPrediction.riskProbability * 100).toFixed(1)}%`
                : 'Unavailable'}
            </dd>
          </div>
        </dl>
      </div>
    </InfoWindow>
  ) : null;
}
