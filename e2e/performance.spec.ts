import { expect, test } from '@playwright/test';

import type { Page } from '@playwright/test';

const ALBUM_MBID = '5fc127b1-7033-462a-aacd-b76cc3f3a6f3';
const RELEASE_GROUP_MBID = '20292abb-7023-495b-8081-4b7be106a3b1';

const LCP_BUDGET_MS = 2_500;
const CLS_BUDGET = 0.1;
const INTERACTION_BUDGET_MS = 200;

type PerformanceState = {
  lcp: {
    startTime: number;
    elementTag: string | null;
    elementId: string | null;
  } | null;

  layoutShifts: Array<{
    startTime: number;
    value: number;
  }>;

  interactions: Array<{
    interactionId: number;
    duration: number;
    name: string;
  }>;

  eventTimingSupported: boolean;
};

declare global {
  interface Window {
    __musicHubPerformance?: PerformanceState;
  }
}

async function installPerformanceObservers(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const state: PerformanceState = {
      lcp: null,
      layoutShifts: [],
      interactions: [],
      eventTimingSupported: false,
    };

    window.__musicHubPerformance = state;

    if (!('PerformanceObserver' in window)) {
      return;
    }

    if (
      PerformanceObserver.supportedEntryTypes.includes(
        'largest-contentful-paint',
      )
    ) {
      const observer = new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) {
          const candidate = entry as PerformanceEntry & {
            element?: Element | null;
          };

          state.lcp = {
            startTime: candidate.startTime,
            elementTag: candidate.element?.tagName ?? null,
            elementId: candidate.element?.id ?? null,
          };
        }
      });

      observer.observe({
        type: 'largest-contentful-paint',
        buffered: true,
      });
    }

    if (
      PerformanceObserver.supportedEntryTypes.includes('layout-shift')
    ) {
      const observer = new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) {
          const shift = entry as PerformanceEntry & {
            value: number;
            hadRecentInput: boolean;
          };

          if (!shift.hadRecentInput) {
            state.layoutShifts.push({
              startTime: shift.startTime,
              value: shift.value,
            });
          }
        }
      });

      observer.observe({
        type: 'layout-shift',
        buffered: true,
      });
    }

    state.eventTimingSupported =
      PerformanceObserver.supportedEntryTypes.includes('event');

    if (state.eventTimingSupported) {
      const observer = new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) {
          const event = entry as PerformanceEntry & {
            interactionId?: number;
          };

          if (event.interactionId) {
            state.interactions.push({
              interactionId: event.interactionId,
              duration: event.duration,
              name: event.name,
            });
          }
        }
      });

      observer.observe({
        type: 'event',
        buffered: true,
        durationThreshold: 16,
      } as PerformanceObserverInit);
    }
  });
}

function calculateCLS(
  shifts: PerformanceState['layoutShifts'],
): number {
  let sessionValue = 0;
  let sessionStart = 0;
  let lastShiftTime = 0;
  let maxSessionValue = 0;

  for (const shift of shifts) {
    const startsNewSession =
      sessionStart === 0 ||
      shift.startTime - lastShiftTime >= 1000 ||
      shift.startTime - sessionStart >= 5000;

    if (startsNewSession) {
      sessionValue = shift.value;
      sessionStart = shift.startTime;
    } else {
      sessionValue += shift.value;
    }

    lastShiftTime = shift.startTime;

    maxSessionValue = Math.max(
      maxSessionValue,
      sessionValue,
    );
  }

  return maxSessionValue;
}

async function measurePage(
  page: Page,
  route: string,
  assertContent: (page: Page) => Promise<void>,
): Promise<void> {
  await installPerformanceObservers(page);

  const navigationStartedAt = Date.now();
  const response = await page.goto(route, {
    waitUntil: 'domcontentloaded',
  });

  expect(response?.ok()).toBe(true);

  // A successful document response is not sufficient: wait for the
  // route's meaningful content before recording the readiness time.
  await assertContent(page);
  const contentReadyMs = Date.now() - navigationStartedAt;

  await page.evaluate(async () => {
    await document.fonts.ready;
  });

  await page.waitForTimeout(1500);

  const state = await page.evaluate(() => {
    return window.__musicHubPerformance;
  });

  expect(state).toBeDefined();

  if (!state?.lcp) {
    throw new Error(
      `Não foi possível capturar o LCP da rota ${route}.`,
    );
  }

  const cls = calculateCLS(state.layoutShifts);

  const metrics = {
    route,
    contentReadyMs: Number(contentReadyMs.toFixed(2)),
    lcpMs: Number(state.lcp.startTime.toFixed(2)),
    cls: Number(cls.toFixed(4)),
    lcpElement: state.lcp.elementTag,
    lcpElementId: state.lcp.elementId,
    layoutShiftCount: state.layoutShifts.length,
  };

  await test.info().attach('performance-metrics', {
    body: JSON.stringify(metrics, null, 2),
    contentType: 'application/json',
  });

  expect(metrics.contentReadyMs).toBeGreaterThan(0);
  expect(metrics.lcpMs).toBeGreaterThan(0);
  expect(metrics.lcpMs).toBeLessThanOrEqual(LCP_BUDGET_MS);
  expect(metrics.cls).toBeGreaterThanOrEqual(0);
  expect(metrics.cls).toBeLessThanOrEqual(CLS_BUDGET);
}

test.describe('Production performance', () => {
  test('measures the homepage', async ({ page }) => {
    await measurePage(page, '/', async (currentPage) => {
      await expect(
        currentPage.getByRole('heading', {
          name: 'Cada álbum tem uma história.',
        }),
      ).toBeVisible();
    });
  });

  test('measures the explore page', async ({ page }) => {
    await measurePage(page, '/explore', async (currentPage) => {
      await expect(
        currentPage.getByRole('searchbox', {
          name: /artista, álbum ou faixa/i,
        }),
      ).toBeVisible();
    });
  });

  test('measures the album details page', async ({ page }) => {
    await measurePage(
      page,
      `/albums/${ALBUM_MBID}`,
      async (currentPage) => {
        await expect(
          currentPage.getByRole('heading', { name: 'Faixas do álbum' }),
        ).toBeVisible({ timeout: 15_000 });
        await expect(currentPage.locator('ol li a').first()).toBeVisible({
          timeout: 15_000,
        });
      },
    );
  });

  test('measures the album release-group details page', async ({ page }) => {
    await measurePage(
      page,
      `/albums/release-group/${RELEASE_GROUP_MBID}`,
      async (currentPage) => {
        await expect(
          currentPage.getByRole('heading', { name: 'Faixas do álbum' }),
        ).toBeVisible({ timeout: 15_000 });
        await expect(currentPage.locator('ol li a').first()).toBeVisible({
          timeout: 15_000,
        });
      },
    );
  });

  test('measures catalog search interaction responsiveness', async ({
    page,
  }) => {
    await installPerformanceObservers(page);

    await page.route(
      '**/api/catalog/**/search**',
      async (route) => {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: '[]',
        });
      },
    );

    const response = await page.goto('/explore');

    expect(response?.ok()).toBe(true);

    const searchInput = page.getByRole('searchbox', {
      name: /artista, álbum ou faixa/i,
    });

    await searchInput.click();

    await searchInput.pressSequentially('U2', {
      delay: 80,
    });

    await expect(
      page.getByText('Nenhum resultado encontrado.').first(),
    ).toBeVisible({
      timeout: 10_000,
    });

    await page.waitForTimeout(250);

    const state = await page.evaluate(() => {
      return window.__musicHubPerformance;
    });

    expect(state?.eventTimingSupported).toBe(true);

    const interactionGroups = new Map<number, number>();

    for (const interaction of state?.interactions ?? []) {
      const currentDuration =
        interactionGroups.get(interaction.interactionId) ?? 0;

      interactionGroups.set(
        interaction.interactionId,
        Math.max(
          currentDuration,
          interaction.duration,
        ),
      );
    }

    const longestInteraction = Math.max(
      0,
      ...interactionGroups.values(),
    );

    const result = {
      interactionCount: interactionGroups.size,
      observedEventCount: state?.interactions.length ?? 0,
      longestInteractionMs:
        longestInteraction > 0
          ? Number(longestInteraction.toFixed(2))
          : null,
      observationThresholdMs: 16,
    };

    expect(result.interactionCount).toBeGreaterThan(0);
    if (result.longestInteractionMs === null) {
      throw new Error('Nenhuma interação mensurável foi capturada.');
    }
    expect(result.longestInteractionMs).toBeLessThanOrEqual(
      INTERACTION_BUDGET_MS,
    );

    await test.info().attach('interaction-metrics', {
      body: JSON.stringify(result, null, 2),
      contentType: 'application/json',
    });
  });
});