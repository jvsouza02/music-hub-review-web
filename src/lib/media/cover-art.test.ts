import { describe, expect, it } from 'vitest';

import {
  getReleaseCoverUrl,
  getReleaseGroupCoverUrl,
} from './cover-art';

describe('cover art URLs', () => {
  const validMbid = 'b5b4bb4b-8ba5-3acf-88cb-4cae2699d8da';

  it('generates release cover URLs', () => {
    expect(getReleaseCoverUrl(validMbid)).toBe(
      `https://coverartarchive.org/release/${validMbid}/front-250`,
    );
  });

  it('generates release group cover URLs', () => {
    expect(getReleaseGroupCoverUrl(validMbid)).toBe(
      `https://coverartarchive.org/release-group/${validMbid}/front-250`,
    );
  });

  it('rejects invalid release MBIDs', () => {
    expect(getReleaseCoverUrl('invalid-mbid')).toBeNull();
  });

  it('rejects invalid release group MBIDs', () => {
    expect(getReleaseGroupCoverUrl('invalid-mbid')).toBeNull();
  });

  it('returns null for missing MBIDs', () => {
    expect(getReleaseCoverUrl(null)).toBeNull();
    expect(getReleaseGroupCoverUrl(undefined)).toBeNull();
  });

  it('normalizes whitespace around MBIDs', () => {
    expect(getReleaseGroupCoverUrl(` ${validMbid} `)).toBe(
      `https://coverartarchive.org/release-group/${validMbid}/front-250`,
    );
  });
});