import 'server-only';

/** Returns the validated origin used by the server-side FastAPI client. */
export function getApiBaseUrl(): string {
  const configuredUrl = process.env.API_BASE_URL?.trim();

  if (!configuredUrl) {
    throw new Error('API_BASE_URL is not configured.');
  }

  let parsedUrl: URL;

  try {
    parsedUrl = new URL(configuredUrl);
  } catch {
    throw new Error('API_BASE_URL must be a valid absolute URL.');
  }

  if (!['http:', 'https:'].includes(parsedUrl.protocol)) {
    throw new Error('API_BASE_URL must use HTTP or HTTPS.');
  }

  if (parsedUrl.username || parsedUrl.password) {
    throw new Error('API_BASE_URL must not contain credentials.');
  }

  if (parsedUrl.pathname !== '/' || parsedUrl.search || parsedUrl.hash) {
    throw new Error('API_BASE_URL must contain only the backend origin.');
  }

  return parsedUrl.origin;
}

/** Builds an absolute FastAPI URL from the single server-side API setting. */
export function getApiUrl(path: string): string {
  if (!path.startsWith('/') || path.startsWith('//')) {
    throw new Error('API paths must be absolute paths on the configured backend origin.');
  }

  return new URL(path.slice(1), `${getApiBaseUrl()}/`).toString();
}
