import { expect, test } from '@playwright/test';

import type { Page } from '@playwright/test';

const ALBUM_MBID = '5fc127b1-7033-462a-aacd-b76cc3f3a6f3';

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
): Promise<void> {
  await installPerformanceObservers(page);

  const response = await page.goto(route, {
    waitUntil: 'load',
  });

  expect(response?.ok()).toBe(true);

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
    lcpMs: Number(state.lcp.startTime.toFixed(2)),
    cls: Number(cls.toFixed(4)),
    lcpElement: state.lcp.elementTag,
    lcpElementId: state.lcp.elementId,
    layoutShiftCount: state.layoutShifts.length,
  };

  console.log(
    `\n[PERFORMANCE] ${JSON.stringify(metrics, null, 2)}`,
  );

  expect(metrics.lcpMs).toBeGreaterThan(0);
  expect(metrics.cls).toBeGreaterThanOrEqual(0);
}

test.describe('Production performance', () => {
  test('measures the homepage', async ({ page }) => {
    await measurePage(page, '/');
  });

  test('measures the explore page', async ({ page }) => {
    await measurePage(page, '/explore');
  });

  test('measures the album details page', async ({ page }) => {
    await measurePage(
      page,
      `/albums/${ALBUM_MBID}`,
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

    console.log(
      `\n[INTERACTION] ${JSON.stringify(result, null, 2)}`,
    );

    if (result.longestInteractionMs === null) {
      console.log(
        '[INTERACTION] Nenhuma interação ultrapassou o limite de observação de 16 ms.',
      );
    }
  });
});