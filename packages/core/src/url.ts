const ALLOWED_SCHEMES = new Set(['http', 'https', 'mailto', 'tel']);

// Characters browsers ignore or strip when they read a URL scheme (`java\tscript:`).
// eslint-disable-next-line no-control-regex
const IGNORED_IN_SCHEME = /[\u0000- \u007f-\u009f]/g;
// eslint-disable-next-line no-control-regex
const CONTROL_CHARS = /[\u0000-\u001f\u007f-\u009f]/g;

/**
 * Returns a URL that is safe to put in an `href`, or `null` when it is not.
 *
 * Only http(s), mailto and tel are allowed, plus scheme-less (relative, `#fragment`,
 * `?query`, `//host`) URLs. Everything else, including `javascript:`, `data:` and
 * `vbscript:`, is rejected.
 */
export function sanitizeUrl(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const url = raw.trim().replace(CONTROL_CHARS, '');
  if (!url) return null;

  const compact = url.replace(IGNORED_IN_SCHEME, '');
  const scheme = /^([a-z][a-z0-9+.-]*):/i.exec(compact);
  if (scheme) {
    return ALLOWED_SCHEMES.has(scheme[1]!.toLowerCase()) ? url : null;
  }
  // No valid scheme. A colon before the first path/query/fragment separator would still
  // be read as (part of) a scheme by some parsers, so reject that.
  const colon = compact.indexOf(':');
  if (colon !== -1) {
    const separator = compact.search(/[/?#]/);
    if (separator === -1 || colon < separator) return null;
  }
  return url;
}

/**
 * Turns what a user typed into a link dialog into a URL: adds `https://` to bare
 * domains and `mailto:` to e-mail addresses. Returns `null` when the result is unsafe
 * or clearly not a URL.
 */
export function normalizeUserUrl(input: string): string | null {
  let url = input.trim();
  if (!url) return null;
  const hasScheme = /^[a-z][a-z0-9+.-]*:/i.test(url);
  const isRelative = /^([/?#.]|\/\/)/.test(url);
  if (!hasScheme && !isRelative) {
    if (/^[^\s@/]+@[^\s@/]+\.[^\s@/]+$/.test(url)) url = `mailto:${url}`;
    else if (/^[^\s/]+\.[^\s/]+/.test(url)) url = `https://${url}`;
    else return null;
  }
  const safe = sanitizeUrl(url);
  if (!safe) return null;
  if (/^https?:/i.test(safe)) {
    try {
      if (!new URL(safe).hostname) return null;
    } catch {
      return null;
    }
  }
  return safe;
}

const DATA_IMAGE = /^data:image\/(png|gif|jpe?g|webp|avif|bmp);base64,[a-z0-9+/=\s]+$/i;

/**
 * Like {@link sanitizeUrl} for image sources: http(s) and scheme-less URLs.
 * Base64 raster `data:image/*` URLs only with `allowDataUrls`; SVG data URLs,
 * `mailto:` and `tel:` are always rejected.
 */
export function sanitizeImageUrl(raw: unknown, { allowDataUrls = false } = {}): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (/^data:/i.test(trimmed.replace(IGNORED_IN_SCHEME, ''))) {
    return allowDataUrls && DATA_IMAGE.test(trimmed) ? trimmed : null;
  }
  const url = sanitizeUrl(trimmed);
  if (!url || /^(mailto|tel):/i.test(url.replace(IGNORED_IN_SCHEME, ''))) return null;
  return url;
}
