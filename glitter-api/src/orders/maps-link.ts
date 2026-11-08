import { Controller, Get, Query } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { Public } from '../auth/decorators/public.decorator';
import { coordsFromMapsUrl } from '../common/helpers/contact.helper';

/** Hosts a shared Google Maps link may point to (and redirect through). */
const GOOGLE_HOSTS =
  /^(maps\.app\.goo\.gl|goo\.gl|g\.co|(www\.)?google\.[a-z.]+|maps\.google\.[a-z.]+)$/i;

function googleUrl(raw: string): URL | null {
  try {
    const url = new URL(raw.trim());
    return url.protocol === 'https:' && GOOGLE_HOSTS.test(url.hostname)
      ? url
      : null;
  } catch {
    return null;
  }
}

/**
 * Coordinates from a Google Maps link. Long links are parsed directly; short
 * links are followed one redirect at a time (Google hosts only, max 5 hops).
 */
export async function resolveMapsLink(
  raw: string,
): Promise<{ lat: number; lng: number } | null> {
  let url = googleUrl(raw);
  for (let hop = 0; url && hop < 5; hop++) {
    const coords = coordsFromMapsUrl(decodeURIComponent(url.href));
    if (coords) return coords;
    let res: Response;
    try {
      res = await fetch(url, {
        redirect: 'manual',
        signal: AbortSignal.timeout(5000),
      });
    } catch {
      return null;
    }
    const next = res.headers.get('location');
    if (!next) return null;
    url = googleUrl(new URL(next, url).href);
  }
  return null;
}

/**
 * GET /api/geo/maps-link?url=… — a shopper pastes their Google Maps location
 * (incl. maps.app.goo.gl short links) and gets the coordinates back.
 */
@ApiTags('Geo')
@Controller('geo')
export class MapsLinkController {
  @Public()
  @Get('maps-link')
  @ApiOperation({ summary: 'Coordinates from a Google Maps link' })
  async mapsLink(
    @Query('url') url?: string,
  ): Promise<{ data: { lat: number; lng: number } | null }> {
    return { data: await resolveMapsLink(url ?? '') };
  }
}
