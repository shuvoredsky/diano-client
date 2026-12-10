// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { z } from 'zod';

const LIVE_API = (process.env.LIVE_API_BASE_URL ?? '').trim().replace(/\/$/, '');

const envelope = <T extends z.ZodTypeAny>(data: T) =>
  z.object({
    success: z.literal(true),
    data,
  });

const describeLive = LIVE_API ? describe : describe.skip;

if (!LIVE_API) {
  console.warn('[test:live] skipped (no LIVE_API_BASE_URL env set).');
}

describeLive('Live Backend Read-Only Contract Smoke (GET only)', () => {
  async function getJson(apiPath: string): Promise<unknown> {
    const res = await fetch(`${LIVE_API}/api/v1${apiPath}`, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      signal: AbortSignal.timeout(10_000),
    });
    expect(res.status, `GET ${apiPath}`).toBe(200);
    return res.json();
  }

  it('validates site-config, categories, pages, banners, flash-sales, shipping/methods, featured', async () => {
    const driftWarnings: string[] = [];

    const siteConfig = envelope(
      z.object({
        storeName: z.string().optional(),
        logoUrl: z.string().nullable().optional(),
      })
    ).parse(await getJson('/public/site-config'));

    if (siteConfig.data.logoUrl && siteConfig.data.logoUrl.startsWith('/uploads/')) {
      driftWarnings.push(`GAP-C13: site-config.logoUrl is relative (${siteConfig.data.logoUrl})`);
    }

    envelope(z.array(z.object({ id: z.string(), slug: z.string(), name: z.string() }))).parse(
      await getJson('/categories')
    );

    envelope(z.array(z.object({ slug: z.string(), title: z.string() }))).parse(
      await getJson('/public/pages')
    );

    for (const placement of ['ANNOUNCEMENT_BAR', 'HOME_HERO', 'HOME_SECONDARY', 'CATEGORY_TOP']) {
      envelope(z.array(z.object({ id: z.string(), placement: z.string() }))).parse(
        await getJson(`/public/banners?placement=${placement}`)
      );
    }

    envelope(z.array(z.object({ id: z.string(), endsAt: z.string() }))).parse(
      await getJson('/flash-sales')
    );

    envelope(z.array(z.object({ code: z.string(), name: z.string() }))).parse(
      await getJson('/shipping/methods?district=Dhaka&subtotal=1500.00')
    );

    envelope(z.array(z.object({ id: z.string(), slug: z.string() }))).parse(
      await getJson('/products/featured')
    );

    if (driftWarnings.length > 0) {
      console.warn('[test:live] Drift notices:\n' + driftWarnings.join('\n'));
    }
  });

  it('validates products list, product detail, related, reviews, and sections + section products', async () => {
    const productsJson = envelope(
      z.array(
        z.object({
          id: z.string(),
          slug: z.string(),
          name: z.string(),
        })
      )
    ).parse(await getJson('/products?page=1&limit=5'));

    const first = productsJson.data[0];
    if (first) {
      const detail = envelope(
        z.object({
          id: z.string(),
          slug: z.string(),
          variants: z.array(z.object({ id: z.string(), price: z.union([z.string(), z.number()]) })),
        })
      ).parse(await getJson(`/products/${encodeURIComponent(first.slug)}`));

      for (const v of detail.data.variants) {
        if (typeof v.price !== 'string') {
          console.warn(`[test:live] Drift: variant ${v.id} price is ${typeof v.price}, expected Decimal string`);
        }
      }

      envelope(z.array(z.unknown())).parse(
        await getJson(`/products/${encodeURIComponent(first.slug)}/related`)
      );
      envelope(z.object({ summary: z.unknown(), items: z.array(z.unknown()) })).parse(
        await getJson(`/products/${encodeURIComponent(first.slug)}/reviews?page=1&limit=5`)
      );
    }

    const sectionsJson = envelope(
      z.array(z.object({ slug: z.string(), displayOrder: z.number() }))
    ).parse(await getJson('/public/sections'));

    const firstSection = sectionsJson.data[0];
    if (firstSection) {
      envelope(z.object({ items: z.array(z.unknown()) })).parse(
        await getJson(`/public/sections/${encodeURIComponent(firstSection.slug)}/products`)
      );
    }
  });
});
