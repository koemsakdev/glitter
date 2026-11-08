'use client';

import { CircleF, GoogleMap, MarkerF } from '@react-google-maps/api';
import { createPortal } from 'react-dom';
import {
    Check,
    Layers,
    Loader2,
    LocateFixed,
    MapPin,
    Maximize2,
    Search,
    X,
} from 'lucide-react';
import * as React from 'react';
import { DEFAULT_CENTER, useGoogleMaps } from '@/lib/google-maps';
import {
    reverseGeocode,
    searchPlaces,
    type GeocodeResult,
} from '@/lib/geocode';

interface MapPickerProps {
    latitude: number | null;
    longitude: number | null;
    /**
     * Called when the location changes. `address`/`city` are only provided when
     * the change came from a search result or reverse-geocode (clicks/drags
     * also reverse-geocode when `reverseOnPick` is on).
     */
    onChange: (
        lat: number,
        lng: number,
        address?: string,
        city?: string,
    ) => void;
    zoom?: number;
    height?: number;
    /** Placeholder for the search box */
    searchPlaceholder?: string;
    /** Message shown when a search returns nothing */
    searchNoResultsText?: string;
    /** Show a "use my current location" button (browser geolocation). */
    showCurrentLocation?: boolean;
    /** Reverse-geocode pin drops / current location so `address` is filled. */
    reverseOnPick?: boolean;
    /** Auto-detect the current location once when the map loads. */
    autoLocate?: boolean;
    /** Label for the current-location button. */
    currentLocationText?: string;
    /** Allow tapping the map to open a full-screen picker. Default true. */
    expandable?: boolean;
    /** Resolved address text, shown in the full-screen confirm bar. */
    addressText?: string;
    /** Hint shown over the small map inviting the user to open full screen. */
    expandHint?: string;
    /** Label for the confirm button in full-screen mode. */
    confirmText?: string;
    /** Shown when the device location is rough; `{n}` = metres. */
    approxText?: string;
    /** Heading of the full-screen picker. */
    title?: string;
}

const containerStyle = { width: '100%', height: '100%' };

/**
 * Interactive Google Maps picker. Three ways to set the location:
 *  - Type a place/address in the search box and pick a suggestion
 *  - Click anywhere on the map
 *  - Drag the marker
 *
 * The small inline map can be expanded to a full-screen picker (easier to
 * search and pin on a phone). The full-screen view edits the same location and
 * closes when the user confirms.
 */
export function MapPicker(props: MapPickerProps) {
    const {
        height = 320,
        expandable = true,
        expandHint = 'Tap to open full map',
        confirmText = 'Confirm this location',
        addressText,
        searchPlaceholder,
        searchNoResultsText,
        currentLocationText,
    } = props;

    const { isLoaded, loadError } = useGoogleMaps();
    const [expanded, setExpanded] = React.useState(false);
    // Where to move the map after a search above it picked a place.
    const [focus, setFocus] = React.useState<{
        lat: number;
        lng: number;
        n: number;
    } | null>(null);
    const rootRef = React.useRef<HTMLDivElement>(null);
    const [inDialog, setInDialog] = React.useState(false);
    function openFullscreen() {
        setInDialog(!!rootRef.current?.closest('[role="dialog"]'));
        setExpanded(true);
    }

    // Close on Escape while full-screen is open.
    React.useEffect(() => {
        if (!expanded) return;
        const onKey = (e: KeyboardEvent) => {
            if (e.key === 'Escape') setExpanded(false);
        };
        document.addEventListener('keydown', onKey);
        return () => document.removeEventListener('keydown', onKey);
    }, [expanded]);

    // Inside a dialog the overlay must stay in it (a modal blocks clicks
    // elsewhere); otherwise it goes to <body>, so no transformed parent (page
    // transition) can shrink "full screen" or hide its close button.
    const fullscreen = expanded ? (
        <FullscreenPicker
            {...props}
            addressText={addressText}
            searchPlaceholder={searchPlaceholder}
            searchNoResultsText={searchNoResultsText}
            currentLocationText={currentLocationText}
            confirmText={confirmText}
            onClose={() => setExpanded(false)}
        />
    ) : null;

    return (
        <div ref={rootRef} className="space-y-2">
            {isLoaded && !loadError && (
                <PlaceSearchBox
                    variant="inline"
                    placeholder={
                        searchPlaceholder ?? 'Search for a place or address'
                    }
                    noResultsText={
                        searchNoResultsText ??
                        'No places found. Try a street, market, or area name.'
                    }
                    onSelect={(r) => {
                        props.onChange(r.lat, r.lng, r.address, r.city);
                        setFocus((f) => ({
                            lat: r.lat,
                            lng: r.lng,
                            n: (f?.n ?? 0) + 1,
                        }));
                    }}
                />
            )}
            <div
                className="relative overflow-hidden rounded-xl border border-zinc-200 bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-800"
                style={{ height }}
            >
                {loadError ? (
                    <div className="flex size-full items-center justify-center px-4 text-center text-sm text-zinc-500">
                        Map could not be loaded.
                    </div>
                ) : !isLoaded ? (
                    <div className="flex size-full items-center justify-center">
                        <Loader2 className="size-6 animate-spin text-zinc-400" />
                    </div>
                ) : (
                    <>
                        <MapSurface
                            {...props}
                            showSearch={false}
                            focus={focus}
                        />

                        {expandable && (
                            <button
                                type="button"
                                onClick={openFullscreen}
                                title={expandHint}
                                aria-label={expandHint}
                                className="absolute right-3 top-3 z-10 flex size-10 items-center justify-center rounded-full bg-white shadow-[0_2px_6px_rgba(0,0,0,0.3)] hover:bg-gray-50"
                            >
                                <Maximize2 className="size-5 text-gray-700" />
                            </button>
                        )}
                    </>
                )}
            </div>
            {fullscreen &&
                (inDialog
                    ? fullscreen
                    : createPortal(fullscreen, document.body))}
        </div>
    );
}

/**
 * The actual Google map plus its on-map controls (search, layers toggle,
 * current location). Rendered both inline and inside the full-screen picker.
 * Assumes the Maps JS API is already loaded.
 */
function MapSurface({
    latitude,
    longitude,
    onChange,
    zoom = 15,
    searchPlaceholder = 'Search for a place or address',
    searchNoResultsText = 'No places found. Try a street, market, or area name.',
    showCurrentLocation = true,
    reverseOnPick = true,
    autoLocate = false,
    currentLocationText = 'Use my current location',
    approxText = 'Approximate location (±{n} m) — drag the pin to your exact spot',
    showSearch = true,
    focus = null,
}: MapPickerProps & {
    showSearch?: boolean;
    focus?: { lat: number; lng: number; n: number } | null;
}) {
    const [locating, setLocating] = React.useState(false);
    // Accuracy (m) of the last device fix — shown as a circle + a hint.
    const [accuracy, setAccuracy] = React.useState<number | null>(null);
    const [mapType, setMapType] = React.useState<'roadmap' | 'hybrid'>(
        'roadmap',
    );

    // Initial viewport center — captured once so dropping pins doesn't recenter.
    const [center] = React.useState(() => ({
        lat: latitude != null ? latitude : DEFAULT_CENTER.lat,
        lng: longitude != null ? longitude : DEFAULT_CENTER.lng,
    }));

    const mapRef = React.useRef<google.maps.Map | null>(null);

    const toggleMapType = React.useCallback(() => {
        setMapType((t) => {
            const next = t === 'roadmap' ? 'hybrid' : 'roadmap';
            mapRef.current?.setMapTypeId(next);
            return next;
        });
    }, []);

    const markerPosition = {
        lat: latitude != null ? latitude : center.lat,
        lng: longitude != null ? longitude : center.lng,
    };

    const emitCoords = React.useCallback(
        (lat: number, lng: number) => {
            onChange(lat, lng);
            if (reverseOnPick) {
                void reverseGeocode(lat, lng).then((result) => {
                    if (result) onChange(lat, lng, result.address, result.city);
                });
            }
        },
        [onChange, reverseOnPick],
    );

    const emit = React.useCallback(
        (e: google.maps.MapMouseEvent) => {
            if (!e.latLng) return;
            setAccuracy(null); // placed by hand — exact
            emitCoords(e.latLng.lat(), e.latLng.lng());
        },
        [emitCoords],
    );

    // A search above the map picked a place: move there.
    React.useEffect(() => {
        if (!focus) return;
        mapRef.current?.panTo({ lat: focus.lat, lng: focus.lng });
        mapRef.current?.setZoom(17);
    }, [focus]);

    // The first device fix is often rough (Wi-Fi / cell). Listen for a few
    // seconds and keep the most accurate one, stopping early once it's good.
    const handleCurrentLocation = React.useCallback(() => {
        if (!navigator.geolocation) return;
        setLocating(true);
        let best: GeolocationPosition | null = null;
        let done = false;
        const finish = () => {
            if (done) return;
            done = true;
            navigator.geolocation.clearWatch(watchId);
            window.clearTimeout(timer);
            setLocating(false);
            if (!best) return;
            const {
                latitude: lat,
                longitude: lng,
                accuracy: acc,
            } = best.coords;
            mapRef.current?.panTo({ lat, lng });
            mapRef.current?.setZoom(acc > 150 ? 16 : 18);
            setAccuracy(Math.round(acc));
            emitCoords(lat, lng);
        };
        const watchId = navigator.geolocation.watchPosition(
            (pos) => {
                if (!best || pos.coords.accuracy < best.coords.accuracy) {
                    best = pos;
                }
                if (pos.coords.accuracy <= 20) finish();
            },
            finish,
            { enableHighAccuracy: true, maximumAge: 0, timeout: 15000 },
        );
        const timer = window.setTimeout(finish, 8000);
    }, [emitCoords]);

    // Auto-detect the current location once when the map is ready.
    const autoTriedRef = React.useRef(false);
    React.useEffect(() => {
        if (autoLocate && !autoTriedRef.current) {
            autoTriedRef.current = true;
            handleCurrentLocation();
        }
    }, [autoLocate, handleCurrentLocation]);

    const handleSearchSelect = React.useCallback(
        (result: GeocodeResult) => {
            onChange(result.lat, result.lng, result.address, result.city);
            setAccuracy(null);
            mapRef.current?.panTo({ lat: result.lat, lng: result.lng });
            mapRef.current?.setZoom(17);
        },
        [onChange],
    );

    return (
        <>
            <GoogleMap
                mapContainerStyle={containerStyle}
                center={center}
                zoom={zoom}
                onLoad={(map) => {
                    mapRef.current = map;
                }}
                onUnmount={() => {
                    mapRef.current = null;
                }}
                onClick={emit}
                mapTypeId={mapType}
                options={{
                    mapTypeControl: false,
                    streetViewControl: false,
                    fullscreenControl: false,
                    zoomControl: true,
                    gestureHandling: 'greedy',
                    clickableIcons: false,
                }}
            >
                <MarkerF position={markerPosition} draggable onDragEnd={emit} />
                {accuracy != null && accuracy > 20 && (
                    <CircleF
                        center={markerPosition}
                        radius={accuracy}
                        options={{
                            clickable: false,
                            strokeColor: '#1a73e8',
                            strokeOpacity: 0.5,
                            strokeWeight: 1,
                            fillColor: '#1a73e8',
                            fillOpacity: 0.12,
                        }}
                    />
                )}
            </GoogleMap>

            {/* Prominent search bar, like Google Maps (full-screen view) */}
            {showSearch && (
                <PlaceSearchBox
                    variant="overlay"
                    placeholder={searchPlaceholder}
                    noResultsText={searchNoResultsText}
                    onSelect={handleSearchSelect}
                />
            )}

            {/* Rough device location: ask for a nudge of the pin */}
            {accuracy != null && accuracy > 50 && (
                <p
                    className={`absolute inset-x-3 z-10 mx-auto max-w-sm rounded-xl bg-white/95 px-3 py-2 text-center text-xs font-medium text-gray-700 shadow-[0_2px_6px_rgba(0,0,0,0.25)] ${
                        showSearch ? 'top-[4.25rem]' : 'top-3 mr-16'
                    }`}
                >
                    {approxText.replace('{n}', String(accuracy))}
                </p>
            )}

            {/* Layers (map type) toggle — bottom-left */}
            <button
                type="button"
                onClick={toggleMapType}
                className="absolute bottom-3 left-3 z-10 flex items-center gap-2 rounded-xl bg-white p-1.5 pr-3 shadow-[0_2px_6px_rgba(0,0,0,0.3)] hover:bg-gray-50"
                aria-label="Toggle map layers"
            >
                <span className="flex size-8 items-center justify-center rounded-lg bg-linear-to-br from-emerald-500 to-blue-600 text-white">
                    <Layers className="size-4" />
                </span>
                <span className="text-xs font-medium text-gray-800">
                    {mapType === 'roadmap' ? 'Satellite' : 'Map'}
                </span>
            </button>

            {/* Current location — bottom-right (Google-style round button) */}
            {showCurrentLocation && (
                <button
                    type="button"
                    onClick={handleCurrentLocation}
                    disabled={locating}
                    title={currentLocationText}
                    className="absolute bottom-3 right-3 z-10 flex size-10 items-center justify-center rounded-full bg-white shadow-[0_2px_6px_rgba(0,0,0,0.3)] hover:bg-gray-50 disabled:opacity-60"
                >
                    {locating ? (
                        <Loader2 className="size-5 animate-spin text-gray-500" />
                    ) : (
                        <LocateFixed className="size-5 text-pink-500" />
                    )}
                </button>
            )}
        </>
    );
}

/**
 * Full-screen location picker. Fills the viewport so searching and pinning are
 * easy on a phone; edits the same location live and closes on confirm.
 */
function FullscreenPicker({
    onClose,
    confirmText = 'Confirm this location',
    addressText,
    searchPlaceholder,
    ...rest
}: MapPickerProps & { onClose: () => void }) {
    // Mirror the latest resolved address so the confirm bar updates as the user
    // searches / drops a pin, without forcing the parent to round-trip.
    const [resolved, setResolved] = React.useState<string | undefined>(
        addressText,
    );

    const handleChange = React.useCallback(
        (lat: number, lng: number, address?: string, city?: string) => {
            if (address) setResolved(address);
            rest.onChange(lat, lng, address, city);
        },
        [rest],
    );

    return (
        <div
            className="fixed inset-0 z-[300] flex bg-black/50 backdrop-blur-sm md:items-center md:justify-center md:p-6"
            onMouseDown={(e) => {
                // Desktop: clicking the dimmed area closes the window.
                if (e.target === e.currentTarget) onClose();
            }}
        >
            <div className="flex size-full flex-col overflow-hidden bg-white md:h-[min(88vh,820px)] md:max-w-5xl md:rounded-3xl md:shadow-2xl dark:bg-zinc-950">
                {/* Header */}
                <div className="flex shrink-0 items-center gap-3 border-b border-zinc-100 px-4 pb-3 pt-[calc(env(safe-area-inset-top)+0.75rem)] md:pt-3 dark:border-zinc-800">
                    <p className="min-w-0 flex-1 truncate text-base font-semibold text-zinc-900 dark:text-zinc-100">
                        {rest.title ?? 'Choose location'}
                    </p>
                    <button
                        type="button"
                        onClick={onClose}
                        className="flex size-10 shrink-0 items-center justify-center rounded-full bg-zinc-100 text-zinc-700 transition-colors hover:bg-zinc-200 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700"
                        aria-label="Close"
                    >
                        <X className="size-5" />
                    </button>
                </div>

                {/* Map fills the space */}
                <div className="relative min-h-0 flex-1">
                    <MapSurface
                        {...rest}
                        searchPlaceholder={searchPlaceholder}
                        onChange={handleChange}
                    />
                </div>

                {/* Confirm bar */}
                <div className="shrink-0 border-t border-zinc-100 bg-white p-4 pb-[calc(env(safe-area-inset-bottom)+1rem)] md:flex md:items-center md:gap-4 md:pb-4 dark:border-zinc-800 dark:bg-zinc-900">
                    <p className="flex min-w-0 flex-1 items-start gap-2 text-sm text-zinc-700 dark:text-zinc-200">
                        <MapPin className="mt-0.5 size-4 shrink-0 text-red-500" />
                        <span className="min-w-0">
                            {resolved?.trim() ||
                                rest.title ||
                                'Choose location'}
                        </span>
                    </p>
                    <button
                        type="button"
                        onClick={onClose}
                        className="mt-3 flex w-full shrink-0 items-center justify-center gap-2 rounded-full bg-(--brand) px-6 py-3.5 text-sm font-semibold text-white shadow-lg shadow-(--brand)/25 transition-[background-color] hover:bg-[color-mix(in_oklab,var(--brand),black_12%)] md:mt-0 md:w-auto"
                    >
                        <Check className="size-4" />
                        {confirmText}
                    </button>
                </div>
            </div>
        </div>
    );
}

/** Place search box overlaid on the top-left of the map. */
function PlaceSearchBox({
    variant,
    placeholder,
    noResultsText,
    onSelect,
}: {
    /** On top of the map (full screen) or a normal field above it. */
    variant: 'overlay' | 'inline';
    placeholder: string;
    noResultsText: string;
    onSelect: (result: GeocodeResult) => void;
}) {
    const [query, setQuery] = React.useState('');
    const [results, setResults] = React.useState<GeocodeResult[]>([]);
    const [open, setOpen] = React.useState(false);
    const [loading, setLoading] = React.useState(false);
    const boxRef = React.useRef<HTMLDivElement>(null);
    const abortRef = React.useRef<AbortController | null>(null);
    // A pick fills the box with its name — don't search that again.
    const pickedRef = React.useRef(false);

    // Debounced search as the user types
    React.useEffect(() => {
        const q = query.trim();
        if (pickedRef.current) {
            pickedRef.current = false;
            return;
        }
        const handle = window.setTimeout(async () => {
            if (q.length < 3) {
                setResults([]);
                setLoading(false);
                return;
            }
            abortRef.current?.abort();
            const controller = new AbortController();
            abortRef.current = controller;
            setLoading(true);
            try {
                const found = await searchPlaces(q, controller.signal);
                setResults(found);
                setOpen(true);
            } catch (err) {
                if (!(
                    err instanceof DOMException && err.name === 'AbortError'
                )) {
                    setResults([]);
                    setOpen(true);
                }
            } finally {
                setLoading(false);
            }
        }, 300);
        return () => window.clearTimeout(handle);
    }, [query]);

    // Close the dropdown when clicking outside
    React.useEffect(() => {
        function onDocPointerDown(e: MouseEvent) {
            if (boxRef.current && !boxRef.current.contains(e.target as Node)) {
                setOpen(false);
            }
        }
        document.addEventListener('mousedown', onDocPointerDown);
        return () =>
            document.removeEventListener('mousedown', onDocPointerDown);
    }, []);

    async function handlePick(result: GeocodeResult) {
        pickedRef.current = true;
        abortRef.current?.abort();
        setQuery(result.primary);
        setResults([]);
        setOpen(false);
        // Google suggestions get their coordinates only now.
        if (result.resolve) {
            setLoading(true);
            const full = await result.resolve().catch(() => null);
            setLoading(false);
            if (full) onSelect(full);
            return;
        }
        onSelect(result);
    }

    const showDropdown = open && query.trim().length >= 3;

    return (
        <div
            ref={boxRef}
            className={
                variant === 'overlay'
                    ? 'absolute left-3 right-3 top-3 z-10 max-w-md md:right-auto md:w-full'
                    : 'relative z-20'
            }
        >
            {/* Rounded search bar, like the Google Maps app */}
            <div
                className={
                    variant === 'overlay'
                        ? 'relative flex items-center rounded-full bg-white shadow-[0_2px_8px_rgba(0,0,0,0.25)]'
                        : 'relative flex items-center rounded-xl border border-zinc-200 bg-white transition-colors focus-within:border-(--brand) focus-within:ring-4 focus-within:ring-(--brand)/10 dark:border-zinc-700 dark:bg-zinc-900'
                }
            >
                <Search className="pointer-events-none absolute left-4 size-5 text-gray-500" />
                <input
                    type="text"
                    value={query}
                    placeholder={placeholder}
                    onChange={(e) => {
                        pickedRef.current = false;
                        setQuery(e.target.value);
                    }}
                    onFocus={() => query.trim().length >= 3 && setOpen(true)}
                    // Prevent Enter from submitting the surrounding form
                    onKeyDown={(e) => {
                        if (e.key === 'Enter') e.preventDefault();
                        if (e.key === 'Escape') setOpen(false);
                    }}
                    className={
                        variant === 'overlay'
                            ? 'h-12 w-full rounded-full border-0 bg-transparent pl-12 pr-10 text-sm text-gray-900 placeholder:text-gray-500 outline-none'
                            : 'h-11 w-full rounded-xl border-0 bg-transparent pl-12 pr-10 text-sm text-zinc-900 placeholder:text-zinc-400 outline-none dark:text-zinc-100'
                    }
                />
                {loading && (
                    <Loader2 className="absolute right-4 size-4 animate-spin text-gray-500" />
                )}
            </div>

            {showDropdown && (
                <div
                    className={
                        variant === 'overlay'
                            ? 'mt-2 overflow-hidden rounded-2xl bg-white shadow-[0_2px_8px_rgba(0,0,0,0.25)]'
                            : 'absolute inset-x-0 top-full mt-1.5 overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-xl dark:border-zinc-700 dark:bg-zinc-900'
                    }
                >
                    {results.length > 0 ? (
                        <ul className="max-h-64 overflow-y-auto py-1">
                            {results.map((result, i) => (
                                <li key={`${result.lat},${result.lng},${i}`}>
                                    <button
                                        type="button"
                                        onClick={() => void handlePick(result)}
                                        className="flex w-full items-start gap-2.5 px-3 py-2.5 text-left hover:bg-gray-100 dark:hover:bg-zinc-800"
                                    >
                                        <MapPin className="mt-0.5 size-4 shrink-0 text-gray-500" />
                                        <span className="min-w-0">
                                            <span className="block truncate text-sm font-medium text-gray-900 dark:text-zinc-100">
                                                {result.primary}
                                            </span>
                                            {result.secondary && (
                                                <span className="block truncate text-xs text-gray-500">
                                                    {result.secondary}
                                                </span>
                                            )}
                                        </span>
                                    </button>
                                </li>
                            ))}
                        </ul>
                    ) : (
                        !loading && (
                            <p className="px-3 py-3 text-sm text-gray-500">
                                {noResultsText}
                            </p>
                        )
                    )}
                </div>
            )}
        </div>
    );
}
