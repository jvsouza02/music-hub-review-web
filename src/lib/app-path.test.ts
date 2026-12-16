import { afterEach, describe, expect, it, vi } from 'vitest';

import { withBasePath } from './app-path';

describe('withBasePath', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('keeps application paths unchanged when no base path is configured', () => {
    vi.stubEnv('NEXT_PUBLIC_BASE_PATH', '');

    expect(withBasePath('/api/reviews')).toBe('/api/reviews');
  });

  it('prefixes application paths when deployed under a subpath', () => {
    vi.stubEnv('NEXT_PUBLIC_BASE_PATH', '/musichubreview');

    expect(withBasePath('/api/reviews')).toBe('/musichubreview/api/reviews');
  });

  it('does not add the base path twice', () => {
    vi.stubEnv('NEXT_PUBLIC_BASE_PATH', '/musichubreview/');

    expect(withBasePath('/musichubreview/api/reviews')).toBe(
      '/musichubreview/api/reviews',
    );
  });

  it('rejects external and protocol-relative URLs', () => {
    expect(() => withBasePath('https://example.com/api')).toThrow();
    expect(() => withBasePath('//example.com/api')).toThrow();
  });
});
