import { expect, test } from '@playwright/test';

const ARTIST_MBID = 'f59c5520-5f46-4d2c-b2c4-822eabf53419';
const ALBUM_RELEASE_GROUP_MBID = '20292abb-7023-495b-8081-4b7be106a3b1';

test('navigates from catalog search to an artist, album and track', async ({ page }) => {
  test.setTimeout(60_000);
  // Temporary diagnostics for navigation and network failures.
  page.on('pageerror', (error) => {
    console.error(`[PAGE ERROR] ${error.stack ?? error.message}`);
  });

  page.on('console', (message) => {
    if (message.type() === 'error') {
      console.error(`[BROWSER CONSOLE] ${message.text()}`);
    }
  });

  page.on('requestfailed', (request) => {
    console.error(
      `[REQUEST FAILED] ${request.method()} ${request.url()} | ${request.failure()?.errorText}`,
    );
  });

  page.on('response', (response) => {
    if (response.status() >= 400) {
      console.error(
        `[HTTP ERROR] ${response.status()} ${response.url()}`,
      );
    }
  });

  page.on('framenavigated', (frame) => {
    if (frame === page.mainFrame()) {
      console.log(`[MAIN FRAME NAVIGATION] ${frame.url()}`);
    }
  });

  const albumPrefetchRequests: string[] = [];
  const trackPrefetchRequests: string[] = [];

  // Temporary diagnostics for Next.js navigation requests.
  page.on('request', (request) => {
    const url = new URL(request.url());

    const isNavigationRequest =
      url.searchParams.has('_rsc') ||
      /^\/artists\/[^/]+\/?$/.test(url.pathname) ||
      url.pathname.includes('/api/media/artist-images');

    if (isNavigationRequest) {
      console.log(
        `[NAV REQUEST] ${request.method()} ${url.pathname}${url.search}`,
      );
    }
  });

  page.on('response', (response) => {
    const url = new URL(response.url());

    const isNavigationResponse =
      url.searchParams.has('_rsc') ||
      /^\/artists\/[^/]+\/?$/.test(url.pathname) ||
      url.pathname.includes('/api/media/artist-images');

    if (isNavigationResponse) {
      console.log(
        `[NAV RESPONSE] ${response.status()} ${response.request().method()} ${url.pathname}${url.search}`,
      );
    }
  });

  page.on('request', (request) => {
    const requestUrl = new URL(request.url());

    if (!requestUrl.searchParams.has('_rsc')) {
      return;
    }

    if (requestUrl.pathname.includes('/albums/release-group/')) {
      albumPrefetchRequests.push(request.url());
    }

    if (/\/tracks\/[^/]+\/?$/.test(requestUrl.pathname)) {
      trackPrefetchRequests.push(request.url());
    }
  });

  // Keep this E2E deterministic when MusicBrainz is unavailable.
  // Local catalog search endpoints (/search/local) remain real.
  await page.route('**/api/catalog/**/search?*', async (route) => {
    console.log(`[MOCK CATALOG SEARCH] ${route.request().url()}`);

    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: '[]',
    });
  });

  await page.goto('/explore');

  const searchInput = page.getByRole('searchbox', {
    name: /artista, álbum ou faixa/i,
  });
  await expect(searchInput).toBeVisible();
  await searchInput.fill('Linkin Park');

  // Select the canonical artist by MBID; the catalog can contain
  // multiple artists with the same display name.
  const artistLink = page.locator(
    `a[href="/artists/${ARTIST_MBID}"]`,
  );
  await expect(artistLink).toBeVisible({ timeout: 20_000 });

  const artistLinkDetails = await artistLink.evaluate((element) => {
    const anchor = element as HTMLAnchorElement;

    anchor.ownerDocument.addEventListener(
      'click',
      (event) => {
        const target = event.target;

        if (!(target instanceof Element) || target.closest('a') !== anchor) {
          return;
        }

        window.setTimeout(() => {
          console.info(
            `[ARTIST CLICK] defaultPrevented=${event.defaultPrevented}; href=${anchor.href}`,
          );
        }, 0);
      },
      { once: true },
    );

    return {
      outerHTML: anchor.outerHTML,
      href: anchor.href,
      target: anchor.target || null,
      ariaDisabled: anchor.getAttribute('aria-disabled'),
    };
  });

  console.log(`[ARTIST LINK] ${JSON.stringify(artistLinkDetails)}`);

  await artistLink.click();

  await expect(page).toHaveURL(
    new RegExp(`/artists/${ARTIST_MBID}$`),
    { timeout: 20_000 },
  );
  await expect(
    page.getByRole('heading', { level: 1, name: 'Linkin Park' }),
  ).toBeVisible();

  const albumLink = page.locator(
    `a[href$="/albums/release-group/${ALBUM_RELEASE_GROUP_MBID}"]`,
  );
  await expect(albumLink).toBeVisible({ timeout: 20_000 });

  const albumAccessibleName = await albumLink.getAttribute('aria-label');
  expect(albumAccessibleName).toMatch(/^Ver detalhes do álbum .+/);
  const albumTitle = albumAccessibleName!.replace('Ver detalhes do álbum ', '');

  await albumLink.scrollIntoViewIfNeeded();
  await page.waitForTimeout(500);
  expect(albumPrefetchRequests).toEqual([]);

  await albumLink.click();
  await expect(page).toHaveURL(
    new RegExp(`/albums/release-group/${ALBUM_RELEASE_GROUP_MBID}$`),
    { timeout: 20_000 },
  );
  await expect(
    page.getByRole('heading', { level: 1, name: albumTitle }),
  ).toBeVisible();
  await expect(
    page.getByRole('heading', { name: 'Faixas do álbum' }),
  ).toBeVisible();

  const firstTrackLink = page.getByRole('link', {
    name: /^Ver detalhes e avaliações de .+$/,
  }).first();
  await expect(firstTrackLink).toBeVisible({ timeout: 20_000 });

  const trackAccessibleName = await firstTrackLink.getAttribute('aria-label');
  expect(trackAccessibleName).toMatch(/^Ver detalhes e avaliações de .+/);
  const trackTitle = trackAccessibleName!.replace(
    'Ver detalhes e avaliações de ',
    '',
  );
  const trackHref = await firstTrackLink.getAttribute('href');
  expect(trackHref).toMatch(/^\/tracks\/[0-9a-f-]{36}$/i);

  const trackMbid = trackHref!.split('/').at(-1)!;
  await firstTrackLink.scrollIntoViewIfNeeded();
  await page.waitForTimeout(500);
  expect(trackPrefetchRequests).toEqual([]);

  await firstTrackLink.click();

  await expect(page).toHaveURL(
    new RegExp(`/tracks/${trackMbid}$`),
    { timeout: 20_000 },
  );
  await expect(
    page.getByRole('heading', { level: 1, name: trackTitle }),
  ).toBeVisible();
});
