const ALLOWED_PROTOCOLS = new Set(['http:', 'https:']);

/**
 * Rejects non-web protocols (e.g. javascript:, file:, data:) before opening or saving URLs.
 */
export function isSafeExternalUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl.trim());
    return ALLOWED_PROTOCOLS.has(parsed.protocol);
  } catch {
    return false;
  }
}

/**
 * Normalizes a web URL for duplicate detection and safe storage.
 * Throws if the URL is invalid or uses a disallowed protocol.
 */
export function normalizeWebUrl(rawUrl: string): string {
  const trimmed = rawUrl.trim();
  const parsed = new URL(trimmed);
  if (!ALLOWED_PROTOCOLS.has(parsed.protocol)) {
    throw new Error(`Unsupported URL protocol: ${parsed.protocol}`);
  }

  parsed.hash = '';
  if (parsed.pathname.length > 1) {
    parsed.pathname = parsed.pathname.replace(/\/+$/, '');
  }

  const paramsToStrip: string[] = [];
  for (const key of parsed.searchParams.keys()) {
    if (key.toLowerCase().startsWith('utm_') || key === 'fbclid' || key === 'gclid') {
      paramsToStrip.push(key);
    }
  }
  for (const key of paramsToStrip) {
    parsed.searchParams.delete(key);
  }
  parsed.searchParams.sort();

  return parsed.toString();
}

export function extractDomain(rawUrl: string): string {
  const parsed = new URL(rawUrl.trim());
  return parsed.hostname.replace(/^www\./i, '').toLowerCase();
}
