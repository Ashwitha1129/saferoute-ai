export interface SelectedLocation {
  label: string;
  address?: string;
  position: google.maps.LatLngLiteral;
  placeId?: string;
  source: 'autocomplete' | 'search' | 'geolocation';
}
