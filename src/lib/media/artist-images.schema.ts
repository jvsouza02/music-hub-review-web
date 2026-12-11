import { z } from 'zod';

const MBID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const artistImageSchema = z.object({
  url: z.string().url(),
  sourceUrl: z.string().url(),
  creator: z.string().nullable(),
  credit: z.string().nullable(),
  licenseName: z.string().nullable(),
  licenseUrl: z.string().url().nullable(),
  attributionRequired: z.boolean(),
});

export const cachedArtistImageSchema = z.object({
  image: artistImageSchema.nullable(),
});

export const artistImagesRequestSchema = z
  .object({
    mbids: z
      .array(z.string().regex(MBID_PATTERN, 'Invalid MusicBrainz ID.'))
      .min(1)
      .max(40),
  })
  .transform(({ mbids }) => ({
    mbids: Array.from(new Set(mbids.map((mbid) => mbid.toLowerCase()))),
  }));

export const artistImagesResponseSchema = z.record(
  z.string().regex(MBID_PATTERN),
  artistImageSchema.nullable(),
);

export type ArtistImageInfo = z.infer<typeof artistImageSchema>;
export type ArtistImagesResponse = z.infer<typeof artistImagesResponseSchema>;
