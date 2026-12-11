import { describe, expect, it } from 'vitest';

import {
  artistImagesRequestSchema,
  artistImagesResponseSchema,
} from './artist-images.schema';

const firstMbid = 'd1f3e5a7-9b2c-4d6e-8f10-123456789abc';
const secondMbid = '0e9f6c37-90b9-4e3e-9262-98f92b7745d0';

const image = {
  url: 'https://upload.wikimedia.org/wikipedia/commons/thumb/a/ab/Artist.jpg/512px-Artist.jpg',
  sourceUrl: 'https://commons.wikimedia.org/wiki/File:Artist.jpg',
  creator: 'Photographer',
  credit: null,
  licenseName: 'CC BY-SA 4.0',
  licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0/',
  attributionRequired: true,
};

describe('artist image API schemas', () => {
  it('normalizes and deduplicates requested MBIDs', () => {
    expect(
      artistImagesRequestSchema.parse({
        mbids: [firstMbid.toUpperCase(), secondMbid, firstMbid],
      }),
    ).toEqual({ mbids: [firstMbid, secondMbid] });
  });

  it('rejects invalid MBIDs and oversized batches', () => {
    expect(
      artistImagesRequestSchema.safeParse({ mbids: ['not-a-mbid'] }).success,
    ).toBe(false);

    expect(
      artistImagesRequestSchema.safeParse({
        mbids: Array.from({ length: 41 }, (_, index) =>
          index % 2 === 0 ? firstMbid : secondMbid,
        ),
      }).success,
    ).toBe(false);
  });

  it('validates resolved image metadata and nullable entries', () => {
    expect(
      artistImagesResponseSchema.parse({
        [firstMbid]: image,
        [secondMbid]: null,
      }),
    ).toEqual({
      [firstMbid]: image,
      [secondMbid]: null,
    });
  });
});
