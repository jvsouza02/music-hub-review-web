/**
 * Prefixes same-origin application routes with the configured Next.js basePath.
 * Next.js applies basePath to Link/navigation APIs, but browser fetch() calls
 * must include it explicitly.
 */
export function withBasePath(path: string): string {
  if (!path.startsWith('/') || path.startsWith('//')) {
    throw new Error('Application paths must be absolute same-origin paths.');
  }

  const basePath = (process.env.NEXT_PUBLIC_BASE_PATH ?? '').replace(/\/$/, '');

  if (!basePath || path === basePath || path.startsWith(`${basePath}/`)) {
    return path;
  }

  return `${basePath}${path}`;
}
