# Image loading and attribution

## Artist photographs

Artist photographs are resolved through Wikidata (MusicBrainz Artist ID property) and Wikimedia Commons. The browser requests images in a bounded batch from `/api/media/artist-images`; it does not call Wikidata or Commons directly. The catalog is rendered before this request completes, so a slow image provider must not block the page. TanStack Query caches each normalized MBID batch for six hours in the browser, while the server-side resolver uses Redis positive and negative cache entries.

Configure `WIKIMEDIA_USER_AGENT` in the server environment with an identifiable application name and a real contact method, for example:

```dotenv
WIKIMEDIA_USER_AGENT=MusicHubReview/1.0 (contact: team@example.com)
```

Replace the example contact with an address monitored by the project maintainers. If this setting is missing or Wikimedia is unavailable, artist cards keep their initials fallback and the catalog remains usable.

The resolver keeps source URL, creator, credit, license name, license URL, and attribution requirements from Commons metadata. Users can open the Commons source from the image. Do not remove the source/credit metadata when changing the image component.

## Album artwork

Album and track artwork is loaded through Next.js image optimization. Only Cover Art Archive and Wikimedia thumbnail hosts are allow-listed in `next.config.ts`. The image optimizer cache has a one-day minimum TTL to reduce repeated requests to external image providers. Missing artwork is a valid catalog state and must display the existing fallback instead of breaking the page.

## Failure behavior

Image services are optional enhancements. Redis cache failures, missing artist photographs, unavailable artwork, or upstream timeouts must not prevent catalog text, links, reviews, or pagination from rendering.
