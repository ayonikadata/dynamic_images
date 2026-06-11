import { ImageResponse } from '@vercel/og';
import { buildScorecard, parseQuery } from '../lib/scorecard.js';

export const config = { runtime: 'edge' };

// Dynamic MEDDPICC scorecard image for embedding in Sigma (image-from-URL column).
//
//   GET /api/meddpicc?m=captured&e=suggested&dc=gap&dp=gap&pp=gap&ip=captured
//                    &ch=captured&co=stale&score=3&total=8&label=MEDDPICC
//
// Each circle param (m,e,dc,dp,pp,ip,ch,co) accepts: captured | suggested | stale | gap.
// Omitted/unknown values fall back to `gap`. `score` defaults to the count of `captured`.
export default function handler(req) {
  const { searchParams } = new URL(req.url);
  const opts = parseQuery(searchParams);

  return new ImageResponse(buildScorecard(opts), {
    width: opts.width,
    height: opts.height,
    headers: {
      // Cache aggressively at the CDN; the image is a pure function of the URL.
      'Cache-Control': 'public, max-age=86400, s-maxage=86400, stale-while-revalidate=604800',
    },
  });
}
