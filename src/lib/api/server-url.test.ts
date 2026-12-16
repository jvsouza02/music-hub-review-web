import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));

import { getApiBaseUrl, getApiUrl } from './server-url';

describe('server API URL configuration', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('uses the configured backend origin', () => {
    vi.stubEnv('API_BASE_URL', 'http://127.0.0.1:8000/');

    expect(getApiBaseUrl()).toBe('http://127.0.0.1:8000');
    expect(getApiUrl('/api/v1/reviews/recent')).toBe(
      'http://127.0.0.1:8000/api/v1/reviews/recent',
    );
  });

  it('rejects a missing or malformed backend URL', () => {
    vi.stubEnv('API_BASE_URL', '');
    expect(() => getApiBaseUrl()).toThrow('API_BASE_URL is not configured.');

    vi.stubEnv('API_BASE_URL', 'not-a-url');
    expect(() => getApiBaseUrl()).toThrow('valid absolute URL');
  });

  it('rejects credentials and non-origin URL components', () => {
    vi.stubEnv('API_BASE_URL', 'http://user:password@localhost:8000');
    expect(() => getApiBaseUrl()).toThrow('must not contain credentials');

    vi.stubEnv('API_BASE_URL', 'http://localhost:8000/api');
    expect(() => getApiBaseUrl()).toThrow('only the backend origin');
  });

  it('rejects paths that could change the backend origin', () => {
    vi.stubEnv('API_BASE_URL', 'http://127.0.0.1:8000');

    expect(() => getApiUrl('https://example.com/api')).toThrow();
    expect(() => getApiUrl('//example.com/api')).toThrow();
  });
});
