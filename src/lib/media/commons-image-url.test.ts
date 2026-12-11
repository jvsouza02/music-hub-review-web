import { describe, expect, it } from 'vitest';

import {
  isAllowedCommonsPage,
  isAllowedCommonsThumbnail,
} from './commons-image-url';

describe('Wikimedia Commons URL validation', () => {
  it.each([
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/d/d8/Artist.jpg/960px-Artist.jpg',
    'https://upload.wikimedia.org/wikipedia/commons/thumb/d/d8/Artist.jpg/512px-Artist.jpg',
  ])('accepts trusted thumbnail host: %s', (url) => {
    expect(isAllowedCommonsThumbnail(url)).toBe(true);
  });

  it.each([
    'http://thumb.wikimedia.org/wikipedia/commons/thumb/d/d8/Artist.jpg/960px-Artist.jpg',
    'https://example.com/wikipedia/commons/thumb/d/d8/Artist.jpg/960px-Artist.jpg',
    'https://thumb.wikimedia.org/not-a-thumbnail/Artist.jpg',
    'not a URL',
  ])('rejects an untrusted thumbnail URL: %s', (url) => {
    expect(isAllowedCommonsThumbnail(url)).toBe(false);
  });

  it('accepts a Commons file description page', () => {
    expect(
      isAllowedCommonsPage(
        'https://commons.wikimedia.org/wiki/File:Artist.jpg',
      ),
    ).toBe(true);
  });

  it('rejects a non-Commons file description page', () => {
    expect(
      isAllowedCommonsPage('https://example.com/wiki/File:Artist.jpg'),
    ).toBe(false);
  });
});
