/**
 * Place search for the map picker, best source first:
 *
 *  1. Our own branches — "glitter" always finds the shop.
 *  2. Google Places (same key as the map). Needs "Places API (New)" and
 *     "Geocoding API" allowed on the key; until then Google answers
 *     PERMISSION/REQUEST_DENIED once and we stop asking for this visit.
 *  3. Mapbox Geocoding v6 when `NEXT_PUBLIC_MAPBOX_TOKEN` is set, otherwise
 *     Photon / OpenStreetMap (no key, weaker business coverage).
 */
import { API_URL } from '@/lib/api';

export interface GeocodeResult {
    lat: number;
    lng: number;
    /** Bold first line, e.g. a place/business name or street */
    primary: string;
    /** Muted second line, e.g. district / city / country */
    secondary: string;
    /** Best-effort full address to fill into a form */
    address: string;
    /** Best-effort city/province to fill into a form */
    city?: string;
    /**
     * Google suggestions carry no coordinates until picked — this looks them
     * up (one Place Details call) when the shopper chooses the result.
     */
    resolve?: () => Promise<GeocodeResult | null>;
}

const MAPBOX_TOKEN = process.env.NEXT_PUBLIC_MAPBOX_TOKEN;

// Phnom Penh — used to bias results toward the local area.
const PROXIMITY_LNG = 104.9282;
const PROXIMITY_LAT = 11.5564;

function joinParts(...parts: (string | undefined)[]): string {
    return parts.filter(Boolean).join(', ');
}

/**
 * Searches for places matching `query`. Pass an `AbortSignal` to cancel an
 * in-flight request when the query changes.
 */
export async function searchPlaces(
    query: string,
    signal?: AbortSignal,
): Promise<GeocodeResult[]> {
    const q = query.trim();
    if (q.length < 3) return [];
    const [branches, google] = await Promise.all([
        searchBranches(q),
        searchGoogle(q),
    ]);
    const rest =
        google ??
        (await (MAPBOX_TOKEN
            ? searchMapbox(q, MAPBOX_TOKEN, signal)
            : searchPhoton(q, signal)));
    return [...branches, ...rest];
}

// ---------------------------------------------------------------------------
// Our branches
// ---------------------------------------------------------------------------

interface BranchPlace {
    branchNameEn: string;
    branchNameKm: string;
    streetAddress: string;
    city: string;
    latitude?: number | null;
    longitude?: number | null;
}

let branchCache: Promise<BranchPlace[]> | null = null;

function loadBranches(): Promise<BranchPlace[]> {
    branchCache ??= fetch(`${API_URL}/api/branches/status/active`)
        .then((r) => (r.ok ? r.json() : { data: [] }))
        .then((d: { data?: BranchPlace[] }) => d.data ?? [])
        .catch(() => []);
    return branchCache;
}

/** Branches whose name contains every word typed ("glitter toul"). */
async function searchBranches(q: string): Promise<GeocodeResult[]> {
    const words = q.toLowerCase().split(/\s+/).filter(Boolean);
    const branches = await loadBranches();
    return branches
        .filter(
            (b) =>
                b.latitude != null &&
                b.longitude != null &&
                words.every((w) =>
                    `${b.branchNameEn} ${b.branchNameKm}`
                        .toLowerCase()
                        .includes(w),
                ),
        )
        .map((b) => ({
            lat: Number(b.latitude),
            lng: Number(b.longitude),
            primary: b.branchNameEn,
            secondary: joinParts(b.streetAddress, b.city),
            address: joinParts(b.branchNameEn, b.streetAddress, b.city),
            city: b.city,
        }));
}

// ---------------------------------------------------------------------------
// Google Places (New) + Geocoder — through the Maps JS API already loaded
// ---------------------------------------------------------------------------

/**
 * Google search/addresses are used only when switched on with
 * NEXT_PUBLIC_GOOGLE_PLACES=true (after enabling "Places API (New)" and
 * "Geocoding API" for the key) — otherwise every visit would hit a denied API.
 * Also off for the rest of the visit if Google still refuses.
 */
const GOOGLE_PLACES = process.env.NEXT_PUBLIC_GOOGLE_PLACES === 'true';
const googleOff = { places: !GOOGLE_PLACES, geocoder: !GOOGLE_PLACES };

function googleReady(): boolean {
    return (
        typeof window !== 'undefined' &&
        typeof window.google?.maps?.importLibrary === 'function'
    );
}

async function searchGoogle(q: string): Promise<GeocodeResult[] | null> {
    if (googleOff.places || !googleReady()) return null;
    try {
        const { AutocompleteSuggestion } = (await google.maps.importLibrary(
            'places',
        )) as google.maps.PlacesLibrary;
        const { suggestions } =
            await AutocompleteSuggestion.fetchAutocompleteSuggestions({
                input: q,
                locationBias: {
                    center: { lat: PROXIMITY_LAT, lng: PROXIMITY_LNG },
                    radius: 50000,
                },
                region: 'kh',
            });
        return suggestions.flatMap((s) => {
            const p = s.placePrediction;
            if (!p) return [];
            const primary = p.mainText?.text ?? p.text.text;
            const secondary = p.secondaryText?.text ?? '';
            return [
                {
                    lat: NaN,
                    lng: NaN,
                    primary,
                    secondary,
                    address: p.text.text,
                    resolve: async () => {
                        const place = p.toPlace();
                        await place.fetchFields({
                            fields: ['location', 'formattedAddress'],
                        });
                        if (!place.location) return null;
                        return {
                            lat: place.location.lat(),
                            lng: place.location.lng(),
                            primary,
                            secondary,
                            address: place.formattedAddress ?? p.text.text,
                        };
                    },
                },
            ];
        });
    } catch {
        googleOff.places = true;
        return null;
    }
}

async function reverseGoogle(
    lat: number,
    lng: number,
): Promise<GeocodeResult | null | undefined> {
    if (googleOff.geocoder || !googleReady()) return undefined;
    try {
        const { Geocoder } = (await google.maps.importLibrary(
            'geocoding',
        )) as google.maps.GeocodingLibrary;
        const { results } = await new Geocoder().geocode({
            location: { lat, lng },
        });
        const best = results[0];
        if (!best) return null;
        const city = best.address_components.find((c) =>
            c.types.includes('administrative_area_level_1'),
        )?.long_name;
        return {
            lat,
            lng,
            primary: best.formatted_address.split(',')[0] ?? '',
            secondary: city ?? '',
            address: best.formatted_address,
            city,
        };
    } catch {
        googleOff.geocoder = true;
        return undefined;
    }
}

/** True when a Mapbox token is configured (used to surface setup hints). */
export const hasMapboxToken = Boolean(MAPBOX_TOKEN);

/**
 * Reverse-geocode a coordinate into a readable address. Used when the user
 * drops a pin or taps "use my current location".
 */
export async function reverseGeocode(
    lat: number,
    lng: number,
    signal?: AbortSignal,
): Promise<GeocodeResult | null> {
    try {
        const google = await reverseGoogle(lat, lng);
        if (google !== undefined) return google;
        if (MAPBOX_TOKEN) {
            const params = new URLSearchParams({
                longitude: String(lng),
                latitude: String(lat),
                access_token: MAPBOX_TOKEN,
                language: 'en',
                limit: '1',
            });
            const res = await fetch(
                `https://api.mapbox.com/search/geocode/v6/reverse?${params}`,
                { signal },
            );
            if (!res.ok) return null;
            const data = (await res.json()) as { features?: MapboxFeature[] };
            const feature = data.features?.[0];
            return feature ? mapMapboxFeature(feature) : null;
        }

        const params = new URLSearchParams({
            lat: String(lat),
            lon: String(lng),
            lang: 'en',
        });
        const res = await fetch(`https://photon.komoot.io/reverse?${params}`, {
            signal,
        });
        if (!res.ok) return null;
        const data = (await res.json()) as { features?: PhotonFeature[] };
        const feature = data.features?.[0];
        return feature ? mapPhotonFeature(feature) : null;
    } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') throw err;
        return null;
    }
}

// ---------------------------------------------------------------------------
// Mapbox Geocoding v6
// ---------------------------------------------------------------------------

interface MapboxContextItem {
    name?: string;
}

interface MapboxFeature {
    geometry: { coordinates: [number, number] }; // [lng, lat]
    properties: {
        name?: string;
        name_preferred?: string;
        place_formatted?: string;
        full_address?: string;
        coordinates?: { longitude: number; latitude: number };
        context?: {
            street?: MapboxContextItem;
            neighborhood?: MapboxContextItem;
            locality?: MapboxContextItem;
            place?: MapboxContextItem;
            region?: MapboxContextItem;
            country?: MapboxContextItem;
        };
    };
}

function mapMapboxFeature(feature: MapboxFeature): GeocodeResult {
    const p = feature.properties;
    const [geomLng, geomLat] = feature.geometry.coordinates;
    const lat = p.coordinates?.latitude ?? geomLat;
    const lng = p.coordinates?.longitude ?? geomLng;

    const primary = p.name || p.name_preferred || 'Unnamed location';
    const secondary = p.place_formatted ?? '';
    const address = p.full_address || joinParts(primary, secondary);
    const city =
        p.context?.place?.name ??
        p.context?.locality?.name ??
        p.context?.region?.name;

    return { lat, lng, primary, secondary, address, city };
}

async function searchMapbox(
    q: string,
    token: string,
    signal?: AbortSignal,
): Promise<GeocodeResult[]> {
    const params = new URLSearchParams({
        q,
        access_token: token,
        limit: '8',
        language: 'en',
        autocomplete: 'true',
        country: 'kh',
        proximity: `${PROXIMITY_LNG},${PROXIMITY_LAT}`,
    });

    const res = await fetch(
        `https://api.mapbox.com/search/geocode/v6/forward?${params}`,
        { signal },
    );
    if (!res.ok) throw new Error(`Mapbox responded ${res.status}`);

    const data = (await res.json()) as { features?: MapboxFeature[] };
    return (data.features ?? []).map(mapMapboxFeature);
}

// ---------------------------------------------------------------------------
// Photon / OpenStreetMap fallback
// ---------------------------------------------------------------------------

interface PhotonProperties {
    name?: string;
    housenumber?: string;
    street?: string;
    city?: string;
    district?: string;
    county?: string;
    state?: string;
    country?: string;
}

interface PhotonFeature {
    geometry: { coordinates: [number, number] }; // [lng, lat]
    properties: PhotonProperties;
}

function mapPhotonFeature(feature: PhotonFeature): GeocodeResult {
    const [lng, lat] = feature.geometry.coordinates;
    const p = feature.properties;

    const street = [p.housenumber, p.street].filter(Boolean).join(' ');
    const primary = p.name || street || p.city || 'Unnamed location';
    const secondary = joinParts(
        p.name ? street : undefined,
        p.district,
        p.city,
        p.state,
        p.country,
    );
    const address =
        p.name && street ? `${p.name}, ${street}` : street || p.name || primary;
    const city = p.city || p.county || p.state;

    return { lat, lng, primary, secondary, address, city };
}

async function searchPhoton(
    q: string,
    signal?: AbortSignal,
): Promise<GeocodeResult[]> {
    const params = new URLSearchParams({
        q,
        limit: '8',
        lang: 'en',
        lat: String(PROXIMITY_LAT),
        lon: String(PROXIMITY_LNG),
        // Cambodia only — no "Glitter, Rome" for a shop in Phnom Penh.
        bbox: '102.3,10.4,107.7,14.7',
    });

    const res = await fetch(`https://photon.komoot.io/api/?${params}`, {
        signal,
    });
    if (!res.ok) throw new Error(`Geocoder responded ${res.status}`);

    const data = (await res.json()) as { features?: PhotonFeature[] };
    return (data.features ?? []).map(mapPhotonFeature);
}
