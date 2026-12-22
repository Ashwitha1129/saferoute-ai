import {
  AlertCircle,
  Check,
  CheckCircle2,
  Copy,
  Edit3,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  MapPin,
  PhoneCall,
  Plus,
  Route as RouteIcon,
  Share2,
  ShieldAlert,
  Trash2,
  UserCheck,
  X,
} from 'lucide-react';
import { type FormEvent, useEffect, useState } from 'react';
import { ShareRouteControl } from '@/src/components/map/ShareRouteControl';
import { getTravelModeLabel, isValidLatLng } from '@/src/types/route';
import {
  INDIA_EMERGENCY_NUMBER,
  type ShareableRouteInfo,
  type TrustedContact,
  addEmergencyContact,
  buildEmergencyDialUri,
  buildGoogleMapsLocationUrl,
  buildLocationSharePayload,
  deleteEmergencyContact,
  loadEmergencyContacts,
  maskPhoneNumber,
  updateEmergencyContact,
} from '@/src/utils/emergencySupport';

interface CapturedLiveLocation {
  lat: number;
  lng: number;
  accuracyMeters: number | null;
  capturedAtIso: string;
  mapsUrl: string;
}

interface EmergencySupportSectionProps {
  activeShareableRoute?: ShareableRouteInfo | null;
  onJumpToPlanner?: () => void;
}

export function EmergencySupportSection({
  activeShareableRoute = null,
  onJumpToPlanner,
}: EmergencySupportSectionProps) {
  // Location sharing workflow state
  const [isRequestingLocation, setIsRequestingLocation] = useState(false);
  const [capturedLocation, setCapturedLocation] = useState<CapturedLiveLocation | null>(null);
  const [locationError, setLocationError] = useState<string | null>(null);
  const [shareStatusMessage, setShareStatusMessage] = useState<string | null>(null);
  const [shareErrorMessage, setShareErrorMessage] = useState<string | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);

  // Multi-contact local-only manager state
  const [contacts, setContacts] = useState<TrustedContact[]>([]);
  const [formOpen, setFormOpen] = useState(false);
  const [editingContactId, setEditingContactId] = useState<string | null>(null);
  const [contactName, setContactName] = useState('');
  const [contactRelationship, setContactRelationship] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [contactError, setContactError] = useState<string | null>(null);
  const [contactNotice, setContactNotice] = useState<string | null>(null);
  const [revealedContactIds, setRevealedContactIds] = useState<Record<string, boolean>>({});
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);

  useEffect(() => {
    const loaded = loadEmergencyContacts();
    setContacts(loaded);
    if (loaded.length === 0) {
      setFormOpen(true);
    }
  }, []);

  const emergencyDialUri = buildEmergencyDialUri(INDIA_EMERGENCY_NUMBER) ?? 'tel:112';
  const canUseNativeShare =
    typeof navigator !== 'undefined' && typeof navigator.share === 'function';

  const handleRequestLiveLocation = () => {
    setLocationError(null);
    setShareStatusMessage(null);
    setShareErrorMessage(null);
    setCopiedLink(false);

    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setLocationError(
        'Geolocation is not supported by this browser. Unable to retrieve your current coordinates.'
      );
      return;
    }

    setIsRequestingLocation(true);

    navigator.geolocation.getCurrentPosition(
      (position) => {
        const lat = position.coords.latitude;
        const lng = position.coords.longitude;

        if (!isValidLatLng({ lat, lng })) {
          setIsRequestingLocation(false);
          setLocationError('Retrieved coordinates were invalid. Please try again.');
          return;
        }

        const mapsUrl = buildGoogleMapsLocationUrl(lat, lng);
        if (!mapsUrl) {
          setIsRequestingLocation(false);
          setLocationError('Unable to generate a Google Maps link from the retrieved location.');
          return;
        }

        setCapturedLocation({
          lat,
          lng,
          accuracyMeters:
            typeof position.coords.accuracy === 'number' &&
            Number.isFinite(position.coords.accuracy)
              ? Math.round(position.coords.accuracy)
              : null,
          capturedAtIso: new Date().toISOString(),
          mapsUrl,
        });
        setIsRequestingLocation(false);
      },
      (geoErr) => {
        setIsRequestingLocation(false);
        setCapturedLocation(null);

        if (geoErr.code === geoErr.PERMISSION_DENIED) {
          setLocationError(
            'Location permission denied. SafeRoute AI never accesses your location without permission. Enable location access in your browser settings if you wish to share.'
          );
        } else if (geoErr.code === geoErr.POSITION_UNAVAILABLE) {
          setLocationError(
            'Current location is unavailable right now. Please check device GPS or network connectivity and try again.'
          );
        } else if (geoErr.code === geoErr.TIMEOUT) {
          setLocationError(
            'Location request timed out. Please move to an area with clearer signal or try again.'
          );
        } else {
          setLocationError('Unable to retrieve your current location right now.');
        }
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
    );
  };

  const handleConfirmNativeShare = async () => {
    if (!capturedLocation) return;
    setShareStatusMessage(null);
    setShareErrorMessage(null);

    const payload = buildLocationSharePayload({
      lat: capturedLocation.lat,
      lng: capturedLocation.lng,
    });
    if (!payload) {
      setShareErrorMessage('Invalid location coordinates. Please re-capture your live location.');
      return;
    }

    if (!canUseNativeShare) {
      setShareErrorMessage(
        'Native device sharing is unavailable in this browser. Use the Copy Location Link option below.'
      );
      return;
    }

    try {
      await navigator.share(payload);
      setShareStatusMessage(
        'Device share sheet opened with your location link. Please verify sending in your chosen app — SafeRoute AI does not automatically confirm message delivery.'
      );
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') {
        setShareErrorMessage('Location sharing was cancelled before sending.');
      } else {
        setShareErrorMessage(
          'Unable to complete native device sharing. Please use Confirm & Copy Link instead.'
        );
      }
    }
  };

  const handleConfirmCopyLink = async () => {
    if (!capturedLocation) return;
    setShareStatusMessage(null);
    setShareErrorMessage(null);

    if (typeof navigator === 'undefined' || !navigator.clipboard?.writeText) {
      setShareErrorMessage(
        'Automatic clipboard copying is not supported in this browser. Select and copy the Google Maps link shown above manually.'
      );
      return;
    }

    try {
      await navigator.clipboard.writeText(capturedLocation.mapsUrl);
      setCopiedLink(true);
      setShareStatusMessage(
        'Google Maps location link copied to clipboard. Paste and send it manually — SafeRoute AI does not automatically transmit SMS or confirm delivery.'
      );
      window.setTimeout(() => setCopiedLink(false), 3000);
    } catch {
      setShareErrorMessage(
        'Unable to copy link to clipboard due to browser permissions. Copy the link displayed above manually.'
      );
    }
  };

  const handleClearCapturedLocation = () => {
    setCapturedLocation(null);
    setLocationError(null);
    setShareStatusMessage(null);
    setShareErrorMessage(null);
    setCopiedLink(false);
  };

  const resetContactForm = () => {
    setEditingContactId(null);
    setContactName('');
    setContactRelationship('');
    setContactPhone('');
    setContactError(null);
  };

  const handleOpenAddForm = () => {
    resetContactForm();
    setContactNotice(null);
    setPendingDeleteId(null);
    setFormOpen(true);
  };

  const handleStartEditContact = (contact: TrustedContact) => {
    setContactError(null);
    setContactNotice(null);
    setPendingDeleteId(null);
    setEditingContactId(contact.id);
    setContactName(contact.name);
    setContactRelationship(contact.relationship);
    setContactPhone(contact.phone);
    setFormOpen(true);
  };

  const handleSubmitContactForm = (event: FormEvent) => {
    event.preventDefault();
    setContactError(null);
    setContactNotice(null);

    if (editingContactId) {
      const result = updateEmergencyContact(editingContactId, {
        name: contactName,
        relationship: contactRelationship,
        phone: contactPhone,
      });
      if (!result.ok) {
        setContactError(result.error);
        return;
      }
      setContacts(result.contacts);
      setFormOpen(false);
      resetContactForm();
      setContactNotice(`Updated "${result.updated.name}" in browser-local emergency contacts.`);
    } else {
      const result = addEmergencyContact({
        name: contactName,
        relationship: contactRelationship,
        phone: contactPhone,
      });
      if (!result.ok) {
        setContactError(result.error);
        return;
      }
      setContacts(result.contacts);
      setFormOpen(false);
      resetContactForm();
      setContactNotice(`Saved "${result.added.name}" privately in this browser.`);
    }
  };

  const handleConfirmDeleteContact = (id: string) => {
    const deletedName = contacts.find((c) => c.id === id)?.name ?? 'Contact';
    const next = deleteEmergencyContact(id);
    setContacts(next);
    setPendingDeleteId(null);
    if (editingContactId === id) {
      resetContactForm();
      setFormOpen(next.length === 0);
    } else if (next.length === 0) {
      setFormOpen(true);
    }
    setContactError(null);
    setContactNotice(`Removed "${deletedName}" from saved emergency contacts.`);
  };

  return (
    <section
      id="emergency-support"
      aria-labelledby="emergency-support-heading"
      className="border-t border-rose-200/70 bg-gradient-to-b from-rose-50/45 via-white to-[#F4F8FF]/45 py-16 sm:py-20 scroll-mt-16"
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        {/* Section Header */}
        <div className="max-w-2xl">
          <p className="inline-flex items-center gap-1.5 text-sm font-semibold text-rose-700">
            <ShieldAlert className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Emergency Support System</span>
          </p>
          <h2
            id="emergency-support-heading"
            className="mt-2 font-display text-2xl font-bold tracking-tight text-navy-950 sm:text-3xl text-balance"
          >
            Emergency Support, Contacts &amp; Route Sharing
          </h2>
          <p className="mt-3 text-base leading-relaxed text-slate-600">
            Quickly open your phone dialer for emergency help, share your live coordinates or
            planned Google Maps route with explicit confirmation, and manage trusted emergency
            contacts privately on this device.
          </p>
        </div>

        {/* Official Emergency Services Disclaimer */}
        <div
          role="note"
          className="mt-6 flex items-start gap-3 rounded-2xl border border-rose-200 bg-rose-50/90 px-5 py-4 text-xs leading-relaxed text-rose-950 sm:text-sm"
        >
          <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-rose-700" aria-hidden="true" />
          <div>
            <p className="font-bold text-rose-950">
              SafeRoute AI does not replace official emergency services.
            </p>
            <p className="mt-1 text-rose-900">
              Calling opens your device phone dialer and never calls automatically. Sharing your
              location or route always requires explicit confirmation, never sends automated SMS
              messages, and never exposes saved contacts publicly.
            </p>
          </div>
        </div>

        {/* Top Grid: 112 Call, Live GPS Location, Share My Route */}
        <div className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* 1. Prominent Emergency Call Card */}
          <article className="flex flex-col justify-between rounded-2xl border-2 border-rose-300 bg-white p-5 sm:p-6 shadow-sm lg:col-span-4">
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1 text-xs font-bold text-rose-800">
                  India National Helpline
                </span>
                <span className="font-display text-2xl font-extrabold text-rose-700 tabular-nums">
                  {INDIA_EMERGENCY_NUMBER}
                </span>
              </div>

              <h3 className="mt-4 font-display text-xl font-bold text-navy-950">
                Emergency Call (India — 112)
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">
                Opens your device phone dialer with India&apos;s unified emergency number{' '}
                <strong className="font-semibold text-navy-950">112</strong> (Police, Fire,
                Ambulance). SafeRoute AI never initiates a phone call automatically.
              </p>
            </div>

            <div className="mt-6 space-y-3">
              <a
                href={emergencyDialUri}
                className="flex min-h-[54px] w-full items-center justify-center gap-2.5 rounded-xl bg-rose-600 px-5 py-3.5 text-center text-base font-bold text-white shadow-sm transition-colors duration-150 hover:bg-rose-700 active:bg-rose-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-600"
              >
                <PhoneCall className="h-5 w-5 shrink-0" aria-hidden="true" />
                <span>Call Emergency Services ({INDIA_EMERGENCY_NUMBER})</span>
              </a>

              <p className="text-[11px] leading-relaxed text-slate-500">
                Outside India? Dial your local official emergency number (such as 911 in the US /
                Canada or 999 in the UK).
              </p>
            </div>
          </article>

          {/* 2. Share My Live Location Card */}
          <article className="flex min-w-0 flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 shadow-xs lg:col-span-4">
            <div>
              <div className="flex items-center gap-2 text-xs font-semibold text-blue-700">
                <MapPin className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Permission-First GPS Link</span>
              </div>

              <h3 className="mt-2 font-display text-xl font-bold text-navy-950">
                Share My Live Location
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">
                Requests browser location permission only when clicked, creates a Google Maps
                coordinate link, and asks you to confirm before sharing.
              </p>

              <div className="mt-5">
                <button
                  type="button"
                  onClick={handleRequestLiveLocation}
                  disabled={isRequestingLocation}
                  className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-navy-900 px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition-colors duration-150 hover:bg-navy-800 disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy-900 cursor-pointer"
                >
                  {isRequestingLocation ? (
                    <Loader2 className="h-4 w-4 animate-spin shrink-0" aria-hidden="true" />
                  ) : (
                    <MapPin className="h-4 w-4 shrink-0" aria-hidden="true" />
                  )}
                  <span>
                    {isRequestingLocation
                      ? 'Requesting Location Permission...'
                      : capturedLocation
                        ? 'Refresh My Live Location'
                        : 'Share My Live Location'}
                  </span>
                </button>
              </div>

              {locationError && (
                <div
                  role="alert"
                  className="mt-4 flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-xs leading-relaxed text-rose-900"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" aria-hidden="true" />
                  <span>{locationError}</span>
                </div>
              )}

              {capturedLocation && (
                <div className="mt-4 rounded-xl border border-blue-200 bg-[#F4F8FF] p-4 text-xs">
                  <div className="flex items-start justify-between gap-2">
                    <p className="font-bold text-navy-950">
                      Confirm Before Sharing Your Location
                    </p>
                    <button
                      type="button"
                      onClick={handleClearCapturedLocation}
                      className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-500 hover:text-navy-950 cursor-pointer"
                      aria-label="Discard retrieved location"
                    >
                      <X className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Clear</span>
                    </button>
                  </div>

                  <p className="mt-1.5 text-slate-600 tabular-nums">
                    Coordinates: {capturedLocation.lat.toFixed(6)},{' '}
                    {capturedLocation.lng.toFixed(6)}
                    {capturedLocation.accuracyMeters !== null
                      ? ` (±${capturedLocation.accuracyMeters} m)`
                      : ''}
                  </p>

                  <p className="mt-1.5 break-all rounded-lg border border-blue-200/80 bg-white px-2.5 py-2 font-mono text-[11px] text-blue-900">
                    {capturedLocation.mapsUrl}
                  </p>

                  <div className="mt-3 flex flex-col gap-2 sm:flex-row">
                    {canUseNativeShare && (
                      <button
                        type="button"
                        onClick={() => {
                          void handleConfirmNativeShare();
                        }}
                        className="inline-flex flex-1 min-h-[40px] items-center justify-center gap-1.5 rounded-xl bg-blue-700 px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-blue-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 cursor-pointer"
                      >
                        <Share2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        <span>Confirm &amp; Share</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => {
                        void handleConfirmCopyLink();
                      }}
                      className={`inline-flex flex-1 min-h-[40px] items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 cursor-pointer ${
                        canUseNativeShare
                          ? 'border border-slate-300 bg-white text-navy-950 hover:bg-slate-50'
                          : 'bg-blue-700 text-white hover:bg-blue-800'
                      }`}
                    >
                      {copiedLink ? (
                        <Check className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      ) : (
                        <Copy className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      )}
                      <span>{copiedLink ? 'Link Copied' : 'Confirm & Copy Link'}</span>
                    </button>
                  </div>
                </div>
              )}

              {shareStatusMessage && (
                <div
                  role="status"
                  className="mt-3 flex items-start gap-2 rounded-xl border border-green-200 bg-green-50 p-3 text-xs leading-relaxed text-green-900"
                >
                  <CheckCircle2
                    className="mt-0.5 h-4 w-4 shrink-0 text-green-700"
                    aria-hidden="true"
                  />
                  <span>{shareStatusMessage}</span>
                </div>
              )}

              {shareErrorMessage && (
                <div
                  role="alert"
                  className="mt-3 flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs leading-relaxed text-amber-950"
                >
                  <AlertCircle
                    className="mt-0.5 h-4 w-4 shrink-0 text-amber-700"
                    aria-hidden="true"
                  />
                  <span>{shareErrorMessage}</span>
                </div>
              )}
            </div>

            <p className="mt-5 text-[11px] leading-relaxed text-slate-500">
              Coordinates remain private in your browser until you confirm Share or Copy Link.
            </p>
          </article>

          {/* 3. Share My Route Card */}
          <article className="flex min-w-0 flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 shadow-xs lg:col-span-4">
            <div>
              <div className="flex items-center gap-2 text-xs font-semibold text-blue-700">
                <RouteIcon className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Google Maps Directions Link</span>
              </div>

              <h3 className="mt-2 font-display text-xl font-bold text-navy-950">Share My Route</h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">
                Generates an official Google Maps directions link using your actual selected
                starting point and destination coordinates, with confirmation before sharing.
              </p>

              {activeShareableRoute ? (
                <div className="mt-4 rounded-xl border border-slate-200/80 bg-slate-50/75 p-3.5 text-xs">
                  <p className="font-semibold text-navy-950">
                    {activeShareableRoute.routeTitle} &middot;{' '}
                    {getTravelModeLabel(activeShareableRoute.travelMode)}
                  </p>
                  <p className="mt-1 break-words text-slate-600">
                    {activeShareableRoute.origin.label} &rarr;{' '}
                    {activeShareableRoute.destination.label}
                  </p>
                  {activeShareableRoute.distanceText && activeShareableRoute.durationText && (
                    <p className="mt-1 text-[11px] font-medium text-blue-800 tabular-nums">
                      {activeShareableRoute.durationText} &middot;{' '}
                      {activeShareableRoute.distanceText}
                    </p>
                  )}
                </div>
              ) : (
                <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50/75 p-3.5 text-xs text-slate-600">
                  No active route generated yet. Plan a route in the Route Planner to unlock
                  coordinate-based route sharing.
                </div>
              )}

              <div className="mt-5">
                <ShareRouteControl
                  route={activeShareableRoute}
                  onJumpToPlanner={onJumpToPlanner}
                />
              </div>
            </div>

            <p className="mt-5 text-[11px] leading-relaxed text-slate-500">
              Uses verified Google Maps route coordinates only. Never creates fake endpoints.
            </p>
          </article>
        </div>

        {/* Dedicated Emergency Contacts Section */}
        <section
          aria-labelledby="emergency-contacts-heading"
          className="mt-8 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:p-8"
        >
          <div className="flex flex-col gap-4 border-b border-slate-200/80 pb-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-700">
                  <UserCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>Emergency Contacts</span>
                </span>
                <span className="inline-flex items-center gap-1 rounded-md border border-amber-200 bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-900">
                  <Lock className="h-3 w-3 shrink-0" aria-hidden="true" />
                  <span>Temporary Browser Storage (No DB Connected)</span>
                </span>
              </div>
              <h3
                id="emergency-contacts-heading"
                className="mt-1.5 font-display text-xl font-bold text-navy-950"
              >
                Trusted Emergency Contacts ({contacts.length})
              </h3>
              <p className="mt-1 text-sm text-slate-600">
                Add, edit, or delete trusted contacts for one-tap dialer access. Phone numbers stay
                masked by default and are never shared publicly or sent automatic SMS messages.
              </p>
            </div>

            {!formOpen && (
              <button
                type="button"
                onClick={handleOpenAddForm}
                className="inline-flex min-h-[44px] w-full sm:w-auto items-center justify-center gap-1.5 rounded-xl bg-navy-900 px-4 py-2 text-xs font-semibold text-white whitespace-nowrap shrink-0 shadow-xs transition-colors hover:bg-navy-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy-900 cursor-pointer"
              >
                <Plus className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Add Emergency Contact</span>
              </button>
            )}
          </div>

          {/* Storage Availability Explanation */}
          <div className="mt-5 rounded-xl border border-slate-200/80 bg-slate-50/80 px-4 py-3 text-xs leading-relaxed text-slate-600">
            <strong className="font-semibold text-navy-950">Storage Status Notice:</strong>{' '}
            SafeRoute AI currently has no backend database or user-account authentication connected,
            so contacts are saved temporarily in this browser&apos;s{' '}
            <code className="rounded bg-slate-200/70 px-1 py-0.5 text-[11px]">localStorage</code>{' '}
            only (not synced across devices). To persist encrypted contacts per user account in
            production, connect a backend database such as{' '}
            <strong className="font-semibold text-navy-950">
              Cloud SQL (PostgreSQL) or Firebase Firestore with authentication
            </strong>
            .
          </div>

          {contactNotice && (
            <div
              role="status"
              className="mt-4 flex items-center gap-2 rounded-xl border border-green-200 bg-green-50 px-4 py-3 text-xs font-medium text-green-900"
            >
              <CheckCircle2 className="h-4 w-4 shrink-0 text-green-700" aria-hidden="true" />
              <span>{contactNotice}</span>
            </div>
          )}

          {/* Add / Edit Contact Form */}
          {formOpen && (
            <form
              onSubmit={handleSubmitContactForm}
              noValidate
              className="mt-5 rounded-xl border border-blue-200 bg-[#F4F8FF]/65 p-5"
            >
              <div className="flex items-center justify-between gap-2">
                <h4 className="font-display text-base font-bold text-navy-950">
                  {editingContactId ? 'Edit Emergency Contact' : 'Add Trusted Emergency Contact'}
                </h4>
                {contacts.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setFormOpen(false);
                      resetContactForm();
                    }}
                    className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-slate-600 hover:bg-white hover:text-navy-950 cursor-pointer"
                  >
                    <X className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Close</span>
                  </button>
                )}
              </div>

              <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div>
                  <label
                    htmlFor="emergency-contact-name"
                    className="block text-xs font-semibold text-navy-950"
                  >
                    Contact Name
                  </label>
                  <input
                    id="emergency-contact-name"
                    type="text"
                    value={contactName}
                    onChange={(e) => setContactName(e.target.value)}
                    placeholder="e.g., Asha Sharma"
                    maxLength={80}
                    className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-navy-950 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
                  />
                </div>

                <div>
                  <label
                    htmlFor="emergency-contact-phone"
                    className="block text-xs font-semibold text-navy-950"
                  >
                    Phone Number
                  </label>
                  <input
                    id="emergency-contact-phone"
                    type="tel"
                    value={contactPhone}
                    onChange={(e) => setContactPhone(e.target.value)}
                    placeholder="+91 98765 43210"
                    maxLength={20}
                    className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-navy-950 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
                  />
                </div>

                <div>
                  <label
                    htmlFor="emergency-contact-relationship"
                    className="block text-xs font-semibold text-navy-950"
                  >
                    Relationship
                  </label>
                  <input
                    id="emergency-contact-relationship"
                    type="text"
                    value={contactRelationship}
                    onChange={(e) => setContactRelationship(e.target.value)}
                    placeholder="e.g., Parent, Spouse, Friend"
                    maxLength={50}
                    className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-navy-950 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
                  />
                </div>
              </div>

              {contactError && (
                <div
                  role="alert"
                  className="mt-3 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-900"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" aria-hidden="true" />
                  <span>{contactError}</span>
                </div>
              )}

              <div className="mt-4 flex flex-wrap items-center gap-3">
                <button
                  type="submit"
                  className="inline-flex min-h-[42px] items-center justify-center rounded-xl bg-navy-900 px-5 py-2 text-xs font-semibold text-white transition-colors hover:bg-navy-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy-900 cursor-pointer"
                >
                  {editingContactId ? 'Save Changes' : 'Save Emergency Contact'}
                </button>

                {(contacts.length > 0 || editingContactId) && (
                  <button
                    type="button"
                    onClick={() => {
                      setFormOpen(false);
                      resetContactForm();
                    }}
                    className="inline-flex min-h-[42px] items-center justify-center rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                  >
                    Cancel
                  </button>
                )}
              </div>
            </form>
          )}

          {/* Saved Emergency Contacts List */}
          {contacts.length > 0 ? (
            <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
              {contacts.map((contact) => {
                const isRevealed = Boolean(revealedContactIds[contact.id]);
                const dialUri = buildEmergencyDialUri(contact.phone);
                const confirmingDelete = pendingDeleteId === contact.id;

                return (
                  <article
                    key={contact.id}
                    className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-4 shadow-xs"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <h4 className="text-sm font-bold text-navy-950">{contact.name}</h4>
                          <p className="mt-0.5 text-xs font-medium text-blue-700">
                            {contact.relationship}
                          </p>
                        </div>

                        <button
                          type="button"
                          onClick={() =>
                            setRevealedContactIds((prev) => ({
                              ...prev,
                              [contact.id]: !prev[contact.id],
                            }))
                          }
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-100 cursor-pointer"
                          aria-label={isRevealed ? 'Mask phone number' : 'Reveal phone number'}
                        >
                          {isRevealed ? (
                            <>
                              <EyeOff className="h-3 w-3" aria-hidden="true" />
                              <span>Hide</span>
                            </>
                          ) : (
                            <>
                              <Eye className="h-3 w-3" aria-hidden="true" />
                              <span>Show</span>
                            </>
                          )}
                        </button>
                      </div>

                      <p className="mt-3 rounded-lg border border-slate-200/80 bg-[#F4F8FF]/60 px-3 py-2 font-mono text-xs font-semibold text-navy-900 tabular-nums">
                        {isRevealed ? contact.phone : maskPhoneNumber(contact.phone)}
                      </p>
                    </div>

                    <div className="mt-4 border-t border-slate-100 pt-3">
                      {confirmingDelete ? (
                        <div className="space-y-2">
                          <p className="text-[11px] font-medium text-rose-900">
                            Delete {contact.name}?
                          </p>
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => handleConfirmDeleteContact(contact.id)}
                              className="inline-flex flex-1 min-h-[36px] items-center justify-center rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-700 cursor-pointer"
                            >
                              Confirm Delete
                            </button>
                            <button
                              type="button"
                              onClick={() => setPendingDeleteId(null)}
                              className="inline-flex min-h-[36px] items-center justify-center rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                            >
                              Cancel
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div className="flex flex-wrap items-center gap-2">
                          {dialUri && (
                            <a
                              href={dialUri}
                              className="inline-flex flex-1 min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-navy-900 px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-navy-800"
                            >
                              <PhoneCall className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                              <span>Dial</span>
                            </a>
                          )}

                          <button
                            type="button"
                            onClick={() => handleStartEditContact(contact)}
                            className="inline-flex min-h-[44px] items-center justify-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-navy-900 hover:bg-slate-50 cursor-pointer"
                          >
                            <Edit3 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                            <span>Edit</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => setPendingDeleteId(contact.id)}
                            className="inline-flex min-h-[44px] items-center justify-center gap-1 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-800 hover:bg-rose-100 cursor-pointer"
                            aria-label={`Delete ${contact.name}`}
                          >
                            <Trash2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                            <span>Delete</span>
                          </button>
                        </div>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          ) : (
            !formOpen && (
              <div className="mt-6 rounded-xl border border-dashed border-slate-300 bg-slate-50/70 p-6 text-center">
                <p className="text-sm font-semibold text-navy-950">No emergency contacts saved</p>
                <p className="mt-1 text-xs text-slate-600">
                  Add a family member or trusted friend for quick access during travel.
                </p>
              </div>
            )
          )}
        </section>
      </div>
    </section>
  );
}
