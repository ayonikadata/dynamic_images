// Pure builder for the MEDDPICC scorecard image (no @vercel/og dependency here).
// Produces a Satori-compatible element tree via a tiny hyperscript helper so the same
// code runs in the Vercel Edge function and in the local Node preview script.

// --- Hyperscript ---------------------------------------------------------------
function h(type, props = {}, ...children) {
  const kids = children.flat().filter((c) => c !== null && c !== undefined && c !== false);
  return {
    type,
    props: {
      ...props,
      children: kids.length === 0 ? undefined : kids.length === 1 ? kids[0] : kids,
    },
  };
}

// --- Canvas / geometry ---------------------------------------------------------
const S = 3; // scale factor
export const WIDTH = 980;
export const HEIGHT = 170;

const DOT = 28 * S; // 84
const BORDER = 0; // filled states render as solid disks (no ring)
const GAP_BORDER = 2 * S; // 6 — dashed ring for empty circles (visible but clearly empty)
const LETTER_FONT = 35;
const DOT_GAP = 5 * S; // 15
const BADGE = 15 * S; // 45
const BADGE_OFFSET = -5 * S; // -15
const BADGE_ICON = 10 * S; // 30
const RING = 2 * S; // 6 (white halo)

const SCORE_COLOR = '#2B2722'; // dark, high-contrast count

// --- State tokens --------------------------------------------------------------
// Solid, high-emphasis fills so the field reads as important on a light deal board.
// Captured = rich dark green (keeps the green = confirmed semantic), white letter.
const STATE_STYLES = {
  captured: { bg: '#1E4D34', border: '#1E4D34', fg: '#FFFFFF', dashed: false, badge: null },
  suggested: { bg: '#6155C9', border: '#6155C9', fg: '#FFFFFF', dashed: false, badge: 'spark' },
  gap: { bg: 'transparent', border: '#A9A294', fg: '#8A857B', dashed: true, badge: null, borderWidth: GAP_BORDER },
  stale: { bg: '#9A6E15', border: '#9A6E15', fg: '#FFFFFF', dashed: false, badge: 'clock' },
};
const VALID_STATES = Object.keys(STATE_STYLES);

const BADGE_BG = { spark: '#6155C9', clock: '#9A6E15' };

// The 8 MEDDPICC elements, in canonical order (two D's, two C's).
export const FIELDS = [
  { key: 'm', letter: 'M' }, // Metrics
  { key: 'e', letter: 'E' }, // Economic Buyer
  { key: 'dc', letter: 'D' }, // Decision Criteria
  { key: 'dp', letter: 'D' }, // Decision Process
  { key: 'pp', letter: 'P' }, // Paper Process
  { key: 'ip', letter: 'I' }, // Identify Pain
  { key: 'ch', letter: 'C' }, // Champion
  { key: 'co', letter: 'C' }, // Competition
];

// --- Lucide icons (sparkles / clock), white stroke, as base64 SVG data URIs -----
const SPARKLES_SVG =
  '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#ffffff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9.937 15.5A2 2 0 0 0 8.5 14.063l-6.135-1.582a.5.5 0 0 1 0-.962L8.5 9.936A2 2 0 0 0 9.937 8.5l1.582-6.135a.5.5 0 0 1 .963 0L14.063 8.5A2 2 0 0 0 15.5 9.937l6.135 1.581a.5.5 0 0 1 0 .964L15.5 14.063a2 2 0 0 0-1.437 1.437l-1.582 6.135a.5.5 0 0 1-.963 0z"/><path d="M20 3v4"/><path d="M22 5h-4"/><path d="M4 17v2"/><path d="M5 18H3"/></svg>';
const CLOCK_SVG =
  '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#ffffff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>';

function toDataUri(svg) {
  const b64 = typeof btoa === 'function' ? btoa(svg) : Buffer.from(svg, 'utf-8').toString('base64');
  return `data:image/svg+xml;base64,${b64}`;
}
const ICON_URI = { spark: toDataUri(SPARKLES_SVG), clock: toDataUri(CLOCK_SVG) };

// --- Element builders ----------------------------------------------------------
function badge(kind) {
  return h(
    'div',
    {
      style: {
        position: 'absolute',
        top: BADGE_OFFSET,
        right: BADGE_OFFSET,
        width: BADGE,
        height: BADGE,
        borderRadius: 999,
        backgroundColor: BADGE_BG[kind],
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        boxShadow: `0 0 0 ${RING}px #FFFFFF`,
      },
    },
    h('img', {
      src: ICON_URI[kind],
      width: BADGE_ICON,
      height: BADGE_ICON,
      style: { width: BADGE_ICON, height: BADGE_ICON },
    })
  );
}

function dot(letter, state) {
  const s = STATE_STYLES[state] || STATE_STYLES.gap;
  return h(
    'div',
    {
      style: {
        position: 'relative',
        width: DOT,
        height: DOT,
        borderRadius: 999,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: s.bg,
        border: `${s.borderWidth ?? BORDER}px ${s.dashed ? 'dashed' : 'solid'} ${s.border}`,
        color: s.fg,
        fontSize: LETTER_FONT,
        fontWeight: 700,
        lineHeight: 1,
      },
    },
    letter,
    s.badge ? badge(s.badge) : null
  );
}

// --- Query parsing -------------------------------------------------------------
export function parseQuery(searchParams) {
  const states = {};
  let capturedCount = 0;
  for (const { key } of FIELDS) {
    const raw = (searchParams.get(key) || '').toLowerCase().trim();
    const state = VALID_STATES.includes(raw) ? raw : 'gap';
    states[key] = state;
    if (state === 'captured') capturedCount += 1;
  }
  const total = clampInt(searchParams.get('total'), 8, 1, 99);
  const score = searchParams.get('score') !== null
    ? clampInt(searchParams.get('score'), capturedCount, 0, total)
    : capturedCount;
  return { states, score, total, width: WIDTH, height: HEIGHT };
}

function clampInt(value, fallback, min, max) {
  const n = parseInt(value, 10);
  if (Number.isNaN(n)) return fallback;
  return Math.max(min, Math.min(max, n));
}

// --- Top-level scorecard -------------------------------------------------------
export function buildScorecard({ states, score, total }) {
  const dots = FIELDS.map((f) => dot(f.letter, states[f.key]));

  return h(
    'div',
    {
      style: {
        width: WIDTH,
        height: HEIGHT,
        display: 'flex',
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: 'transparent',
        paddingLeft: 24,
        paddingRight: 24,
        fontFamily: 'Geist, sans-serif',
      },
    },
    h(
      'div',
      { style: { display: 'flex', flexDirection: 'row', alignItems: 'center', gap: DOT_GAP } },
      ...dots
    ),
    h(
      'div',
      {
        style: {
          display: 'flex',
          color: SCORE_COLOR,
          fontSize: 42,
          fontWeight: 700,
          marginLeft: 40,
        },
      },
      `${score}/${total}`
    )
  );
}
