import {
  type SupportedTravelMode,
  getTravelModeLabel,
  isValidLatLng,
} from '@/src/types/route';

export const INDIA_EMERGENCY_NUMBER = '112';
export const LEGACY_TRUSTED_CONTACT_STORAGE_KEY = 'saferoute_trusted_contact_v1';
export const EMERGENCY_CONTACTS_STORAGE_KEY = 'saferoute_emergency_contacts_v2';

export interface TrustedContact {
  id: string;
  name: string;
  relationship: string;
  phone: string;
  createdAt: string;
  updatedAt: string;
}

export interface LocationSharePayload {
  title: string;
  text: string;
  url: string;
}

export interface ShareableRouteInfo {
  routeTitle: string;
  origin: {
    label: string;
    lat: number;
    lng: number;
  };
  destination: {
    label: string;
    lat: number;
    lng: number;
  };
  travelMode: SupportedTravelMode;
  distanceText?: string;
  durationText?: string;
}

function generateContactId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `contact_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
}

/**
 * Sanitizes a phone string and returns a safe `tel:` URI for opening the device dialer.
 */
export function buildEmergencyDialUri(phoneNumber: string): string | null {
  const cleaned = phoneNumber.replace(/[^+\d]/g, '');
  const digitCount = cleaned.replace(/\D/g, '').length;
  if (digitCount < 3 || digitCount > 16) {
    return null;
  }
  return `tel:${cleaned}`;
}

/**
 * Generates an official Google Maps coordinate link strictly from validated live latitude & longitude.
 */
export function buildGoogleMapsLocationUrl(lat: number, lng: number): string | null {
  if (!isValidLatLng({ lat, lng })) {
    return null;
  }
  return `https://www.google.com/maps?q=${lat.toFixed(6)},${lng.toFixed(6)}`;
}

/**
 * Generates an official Google Maps directions URL using actual validated starting and destination coordinates.
 */
export function buildGoogleMapsDirectionsUrl(params: {
  origin: { lat: number; lng: number };
  destination: { lat: number; lng: number };
  travelMode?: SupportedTravelMode;
}): string | null {
  const { origin, destination, travelMode = 'DRIVING' } = params;

  if (!isValidLatLng(origin) || !isValidLatLng(destination)) {
    return null;
  }

  const samePoint =
    Math.abs(origin.lat - destination.lat) < 1e-6 &&
    Math.abs(origin.lng - destination.lng) < 1e-6;
  if (samePoint) {
    return null;
  }

  const googleTravelModeMap: Record<SupportedTravelMode, string> = {
    DRIVING: 'driving',
    WALKING: 'walking',
    BICYCLING: 'bicycling',
    TRANSIT: 'transit',
  };

  const url = new URL('https://www.google.com/maps/dir/');
  url.searchParams.set('api', '1');
  url.searchParams.set('origin', `${origin.lat.toFixed(6)},${origin.lng.toFixed(6)}`);
  url.searchParams.set(
    'destination',
    `${destination.lat.toFixed(6)},${destination.lng.toFixed(6)}`
  );
  url.searchParams.set('travelmode', googleTravelModeMap[travelMode] ?? 'driving');

  return url.toString();
}

/**
 * Builds privacy-safe share content containing only the verified Google Maps coordinates link
 * without exposing any stored personal contact phone numbers.
 */
export function buildLocationSharePayload(coords: {
  lat: number;
  lng: number;
}): LocationSharePayload | null {
  const mapsUrl = buildGoogleMapsLocationUrl(coords.lat, coords.lng);
  if (!mapsUrl) {
    return null;
  }

  return {
    title: 'My Live Location (SafeRoute AI)',
    text: `Here is my current location shared via SafeRoute AI: ${mapsUrl}`,
    url: mapsUrl,
  };
}

/**
 * Builds privacy-safe share content for a planned route using verified start/destination coordinates.
 * Never includes private saved emergency contacts.
 */
export function buildRouteSharePayload(route: ShareableRouteInfo): LocationSharePayload | null {
  const directionsUrl = buildGoogleMapsDirectionsUrl({
    origin: { lat: route.origin.lat, lng: route.origin.lng },
    destination: { lat: route.destination.lat, lng: route.destination.lng },
    travelMode: route.travelMode,
  });

  if (!directionsUrl) {
    return null;
  }

  const modeLabel = getTravelModeLabel(route.travelMode);
  const metrics =
    route.distanceText && route.durationText
      ? ` (${route.distanceText}, ${route.durationText})`
      : '';

  return {
    title: `My ${modeLabel} Route (${route.routeTitle}) - SafeRoute AI`,
    text: `Sharing my ${modeLabel.toLowerCase()} route from ${route.origin.label} to ${route.destination.label}${metrics}: ${directionsUrl}`,
    url: directionsUrl,
  };
}

export function normalizePhoneDigits(phone: string): string {
  return phone.replace(/[\s\-().]/g, '').replace(/^\+/, '');
}

export function validateTrustedContactInput(input: {
  name: string;
  relationship?: string;
  phone: string;
}):
  | {
      ok: true;
      contact: {
        name: string;
        relationship: string;
        phone: string;
      };
    }
  | { ok: false; error: string } {
  const name = input.name.trim();
  const relationship = (input.relationship ?? '').trim();
  const phone = input.phone.trim();

  if (name.length < 2 || name.length > 80) {
    return {
      ok: false,
      error: 'Please enter a trusted contact name between 2 and 80 characters.',
    };
  }

  if (relationship.length < 2 || relationship.length > 50) {
    return {
      ok: false,
      error: 'Please enter a relationship (between 2 and 50 characters, e.g., Parent or Friend).',
    };
  }

  const normalizedPhone = phone.replace(/[\s\-().]/g, '');
  const digitsOnly = normalizedPhone.replace(/^\+/, '');
  if (!/^\+?\d{7,15}$/.test(normalizedPhone) || digitsOnly.length < 7) {
    return {
      ok: false,
      error: 'Please enter a valid phone number (7 to 15 digits, optional + country code).',
    };
  }

  return {
    ok: true,
    contact: {
      name,
      relationship,
      phone,
    },
  };
}

export function maskPhoneNumber(phone: string): string {
  const trimmed = phone.trim();
  if (trimmed.length <= 4) {
    return '••••';
  }
  const visibleTail = trimmed.slice(-4);
  const maskedPrefix = '•'.repeat(Math.max(4, trimmed.length - 4));
  return `${maskedPrefix}${visibleTail}`;
}

function persistContactsList(contacts: TrustedContact[]): void {
  if (typeof window === 'undefined' || !window.localStorage) {
    return;
  }
  try {
    window.localStorage.setItem(EMERGENCY_CONTACTS_STORAGE_KEY, JSON.stringify(contacts));
  } catch {
    // Ignore storage quota errors cleanly
  }
}

export function loadEmergencyContacts(): TrustedContact[] {
  if (typeof window === 'undefined' || !window.localStorage) {
    return [];
  }

  try {
    const rawList = window.localStorage.getItem(EMERGENCY_CONTACTS_STORAGE_KEY);
    if (rawList) {
      const parsed = JSON.parse(rawList);
      if (Array.isArray(parsed)) {
        const validList: TrustedContact[] = [];
        for (const item of parsed) {
          if (
            item &&
            typeof item.name === 'string' &&
            typeof item.phone === 'string'
          ) {
            const rel =
              typeof item.relationship === 'string' && item.relationship.trim().length >= 2
                ? item.relationship
                : 'Trusted Contact';
            const check = validateTrustedContactInput({
              name: item.name,
              relationship: rel,
              phone: item.phone,
            });
            if (check.ok) {
              const nowIso = new Date().toISOString();
              validList.push({
                id: typeof item.id === 'string' && item.id.trim() ? item.id : generateContactId(),
                ...check.contact,
                createdAt: typeof item.createdAt === 'string' ? item.createdAt : nowIso,
                updatedAt: typeof item.updatedAt === 'string' ? item.updatedAt : nowIso,
              });
            }
          }
        }
        return validList;
      }
    }

    // One-time migration from legacy single-contact storage if present
    const legacyRaw = window.localStorage.getItem(LEGACY_TRUSTED_CONTACT_STORAGE_KEY);
    if (legacyRaw) {
      const legacyParsed = JSON.parse(legacyRaw) as Partial<TrustedContact>;
      if (typeof legacyParsed?.name === 'string' && typeof legacyParsed?.phone === 'string') {
        const rel =
          typeof legacyParsed.relationship === 'string' && legacyParsed.relationship.trim().length >= 2
            ? legacyParsed.relationship
            : 'Trusted Contact';
        const check = validateTrustedContactInput({
          name: legacyParsed.name,
          relationship: rel,
          phone: legacyParsed.phone,
        });
        if (check.ok) {
          const migrated: TrustedContact = {
            id: generateContactId(),
            ...check.contact,
            createdAt:
              typeof legacyParsed.updatedAt === 'string'
                ? legacyParsed.updatedAt
                : new Date().toISOString(),
            updatedAt:
              typeof legacyParsed.updatedAt === 'string'
                ? legacyParsed.updatedAt
                : new Date().toISOString(),
          };
          persistContactsList([migrated]);
          window.localStorage.removeItem(LEGACY_TRUSTED_CONTACT_STORAGE_KEY);
          return [migrated];
        }
      }
    }
  } catch {
    return [];
  }

  return [];
}

export function addEmergencyContact(input: {
  name: string;
  relationship: string;
  phone: string;
}):
  | { ok: true; contacts: TrustedContact[]; added: TrustedContact }
  | { ok: false; error: string } {
  const validation = validateTrustedContactInput(input);
  if (!validation.ok) {
    return validation;
  }

  const existing = loadEmergencyContacts();
  const newDigits = normalizePhoneDigits(validation.contact.phone);
  const duplicate = existing.some((c) => normalizePhoneDigits(c.phone) === newDigits);
  if (duplicate) {
    return {
      ok: false,
      error: 'A contact with this phone number is already saved.',
    };
  }

  if (existing.length >= 10) {
    return {
      ok: false,
      error: 'You can save up to 10 trusted emergency contacts in this browser.',
    };
  }

  const nowIso = new Date().toISOString();
  const added: TrustedContact = {
    id: generateContactId(),
    ...validation.contact,
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  const next = [added, ...existing];
  persistContactsList(next);
  return { ok: true, contacts: next, added };
}

export function updateEmergencyContact(
  id: string,
  input: {
    name: string;
    relationship: string;
    phone: string;
  }
):
  | { ok: true; contacts: TrustedContact[]; updated: TrustedContact }
  | { ok: false; error: string } {
  const validation = validateTrustedContactInput(input);
  if (!validation.ok) {
    return validation;
  }

  const existing = loadEmergencyContacts();
  const targetIndex = existing.findIndex((c) => c.id === id);
  if (targetIndex === -1) {
    return {
      ok: false,
      error: 'The selected emergency contact could not be found.',
    };
  }

  const newDigits = normalizePhoneDigits(validation.contact.phone);
  const duplicate = existing.some(
    (c) => c.id !== id && normalizePhoneDigits(c.phone) === newDigits
  );
  if (duplicate) {
    return {
      ok: false,
      error: 'Another saved contact already uses this phone number.',
    };
  }

  const updated: TrustedContact = {
    ...existing[targetIndex],
    ...validation.contact,
    updatedAt: new Date().toISOString(),
  };

  const next = existing.map((c) => (c.id === id ? updated : c));
  persistContactsList(next);
  return { ok: true, contacts: next, updated };
}

export function deleteEmergencyContact(id: string): TrustedContact[] {
  const existing = loadEmergencyContacts();
  const next = existing.filter((c) => c.id !== id);
  persistContactsList(next);
  return next;
}

export function clearAllEmergencyContactsStorage(): void {
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      window.localStorage.removeItem(EMERGENCY_CONTACTS_STORAGE_KEY);
      window.localStorage.removeItem(LEGACY_TRUSTED_CONTACT_STORAGE_KEY);
    } catch {
      // Ignore cleanup errors
    }
  }
}

// Backward-compatible single-contact helpers
export function loadTrustedContact(): TrustedContact | null {
  const contacts = loadEmergencyContacts();
  return contacts[0] ?? null;
}

export function saveTrustedContact(input: {
  name: string;
  relationship: string;
  phone: string;
}): TrustedContact {
  const existing = loadEmergencyContacts();
  if (existing.length > 0) {
    const res = updateEmergencyContact(existing[0].id, input);
    if (res.ok) return res.updated;
  }
  const added = addEmergencyContact(input);
  if (added.ok) return added.added;

  const nowIso = new Date().toISOString();
  return {
    id: generateContactId(),
    ...input,
    createdAt: nowIso,
    updatedAt: nowIso,
  };
}

export function clearTrustedContactStorage(): void {
  clearAllEmergencyContactsStorage();
}
