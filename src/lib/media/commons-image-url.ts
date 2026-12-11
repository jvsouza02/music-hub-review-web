const COMMONS_THUMBNAIL_HOSTS = new Set([
  'upload.wikimedia.org',
  'thumb.wikimedia.org',
]);

export function isAllowedCommonsThumbnail(value: string): boolean {
  try {
    const url = new URL(value);

    return (
      url.protocol === 'https:' &&
      COMMONS_THUMBNAIL_HOSTS.has(url.hostname) &&
      url.pathname.startsWith('/wikipedia/commons/thumb/')
    );
  } catch {
    return false;
  }
}

export function isAllowedCommonsPage(value: string): boolean {
  try {
    const url = new URL(value);

    return (
      url.protocol === 'https:' &&
      url.hostname === 'commons.wikimedia.org' &&
      url.pathname.startsWith('/wiki/File:')
    );
  } catch {
    return false;
  }
}
