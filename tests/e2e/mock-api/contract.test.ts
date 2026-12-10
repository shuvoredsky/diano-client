// @vitest-environment node
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { z } from 'zod';
import { spawn, type ChildProcess } from 'node:child_process';
import path from 'node:path';

const CONTRACT_PORT = 4019;
const BASE = `http://127.0.0.1:${CONTRACT_PORT}`;

const apiEnvelope = <T extends z.ZodTypeAny>(dataSchema: T) =>
  z.object({
    success: z.literal(true),
    data: dataSchema,
  });

const siteConfigSchema = z.object({
  storeName: z.string().min(1),
  tagline: z.string().optional(),
  phone: z.string().optional(),
  email: z.string().optional(),
  address: z.string().optional(),
  socialLinks: z.record(z.string(), z.string()).optional(),
  seoDefaults: z
    .object({
      titleTemplate: z.string(),
      description: z.string(),
      ogImage: z.string().optional(),
    })
    .optional(),
  contact: z.object({
    supportPhone: z.string(),
    supportEmail: z.string(),
    address: z.string(),
    supportHours: z.string(),
  }),
});

type CategoryContract = {
  id: string;
  name: string;
  slug: string;
  image?: string | null;
  productCount?: number;
  children?: CategoryContract[];
};

const categorySchema: z.ZodType<CategoryContract> = z.lazy(() =>
  z.object({
    id: z.string().min(1),
    name: z.string().min(1),
    slug: z.string().min(1),
    image: z.string().nullable().optional(),
    productCount: z.number().int().nonnegative().optional(),
    children: z.array(categorySchema).optional(),
  })
);

const pageNavSchema = z.object({
  slug: z.string().min(1),
  title: z.string().min(1),
  type: z.enum(['POLICY', 'ABOUT', 'FAQ', 'CUSTOM']),
});

const bannerSchema = z.object({
  id: z.string().min(1),
  placement: z.enum(['HOME_HERO', 'HOME_SECONDARY', 'CATEGORY_TOP', 'ANNOUNCEMENT_BAR', 'POPUP']),
  title: z.string().min(1),
  subtitle: z.string().nullable().optional(),
  desktopImage: z.string().min(1),
  mobileImage: z.string().nullable().optional(),
  altText: z.string().nullable().optional(),
  linkUrl: z.string().nullable().optional(),
  ctaText: z.string().nullable().optional(),
  isActive: z.boolean(),
  sortOrder: z.number().int(),
});

const sectionNodeSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  slug: z.string().min(1),
  description: z.string().nullable().optional(),
  displayOrder: z.number().int(),
  isActive: z.boolean(),
  parentId: z.string().nullable(),
  depth: z.number().int().positive(),
  productCount: z.number().int().nonnegative(),
  children: z.array(z.unknown()),
});

const sectionProductsSchema = z.object({
  section: sectionNodeSchema,
  items: z.array(
    z.object({
      id: z.string().min(1),
      name: z.string().min(1),
      slug: z.string().min(1),
      primaryImage: z.string().nullable(),
      images: z.array(z.string()),
      price: z.union([z.number(), z.string()]),
      mrp: z.union([z.number(), z.string()]).nullable(),
      freeShipping: z.boolean(),
      isFeatured: z.boolean(),
      averageRating: z.number(),
      reviewCount: z.number().int().nonnegative(),
      variantsCount: z.number().int().nonnegative(),
    })
  ),
  total: z.number().int().nonnegative(),
  page: z.number().int().positive(),
  limit: z.number().int().positive(),
});

const flashSaleSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  description: z.string().nullable().optional(),
  startsAt: z.string().min(1),
  endsAt: z.string().min(1),
  isActive: z.boolean(),
  items: z.array(
    z.object({
      id: z.string().min(1),
      flashSaleId: z.string().min(1),
      variantId: z.string().min(1),
      discountPrice: z.string().min(1),
      stockLimit: z.number().int().positive(),
      soldCount: z.number().int().nonnegative(),
    })
  ),
});

const featuredProductSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  slug: z.string().min(1),
  isFeatured: z.boolean(),
  pricing: z
    .object({
      mrp: z.string(),
      sellingPrice: z.string(),
      discountType: z.enum(['NONE', 'PERCENTAGE', 'FIXED']),
      discountValue: z.string(),
      discountAmount: z.string(),
    })
    .optional(),
  variants: z.array(
    z.object({
      id: z.string().min(1),
      name: z.string().min(1),
      sku: z.string().min(1),
      price: z.string().min(1),
      compareAtPrice: z.string().nullable(),
      isActive: z.boolean(),
      attributes: z.record(z.string(), z.unknown()),
    })
  ),
  images: z.array(
    z.object({
      id: z.string().min(1),
      slot: z.enum(['THUMBNAIL', 'BACKVIEW', 'GALLERY']),
      url: z.string().min(1),
      isPrimary: z.boolean(),
      sortOrder: z.number().int(),
    })
  ),
});

describe('Mock API Contract Guard (OpenAPI / Backend DTO Parity)', () => {
  let proc: ChildProcess | null = null;

  beforeAll(async () => {
    const serverScript = path.resolve(process.cwd(), 'tests/e2e/mock-api/server.mjs');
    proc = spawn(process.execPath, [serverScript], {
      env: { ...process.env, MOCK_API_PORT: String(CONTRACT_PORT) },
      stdio: 'ignore',
    });

    for (let i = 0; i < 30; i++) {
      try {
        const res = await fetch(`${BASE}/health`);
        if (res.ok) return;
      } catch {
        // retry
      }
      await new Promise((r) => setTimeout(r, 100));
    }
    throw new Error('Mock API server failed to start for contract tests');
  });

  afterAll(() => {
    proc?.kill();
  });

  it('validates all mock API endpoints against backend DTO contracts', async () => {
    const checks: Array<{ path: string; schema: z.ZodTypeAny }> = [
      { path: '/api/v1/public/site-config', schema: apiEnvelope(siteConfigSchema) },
      { path: '/api/v1/categories', schema: apiEnvelope(z.array(categorySchema).min(1)) },
      { path: '/api/v1/public/pages', schema: apiEnvelope(z.array(pageNavSchema).min(1)) },
      {
        path: '/api/v1/public/banners?placement=ANNOUNCEMENT_BAR',
        schema: apiEnvelope(z.array(bannerSchema).min(1)),
      },
      {
        path: '/api/v1/public/banners?placement=HOME_HERO',
        schema: apiEnvelope(z.array(bannerSchema).min(1)),
      },
      {
        path: '/api/v1/public/banners?placement=HOME_SECONDARY',
        schema: apiEnvelope(z.array(bannerSchema).min(1)),
      },
      { path: '/api/v1/public/sections', schema: apiEnvelope(z.array(sectionNodeSchema).min(1)) },
      {
        path: '/api/v1/public/sections/eid-collection/products',
        schema: apiEnvelope(sectionProductsSchema),
      },
      { path: '/api/v1/flash-sales', schema: apiEnvelope(z.array(flashSaleSchema).min(1)) },
      {
        path: '/api/v1/products/featured',
        schema: apiEnvelope(z.array(featuredProductSchema).min(1)),
      },
      {
        path: '/api/v1/products?page=1&limit=12',
        schema: z.object({
          success: z.literal(true),
          data: z.array(featuredProductSchema).min(1),
          meta: z.object({
            page: z.number().int().positive(),
            limit: z.number().int().positive(),
            total: z.number().int().nonnegative(),
            totalPages: z.number().int().positive(),
          }),
        }),
      },
      {
        path: '/api/v1/products/emerald-cotton-panjabi',
        schema: apiEnvelope(featuredProductSchema),
      },
      {
        path: '/api/v1/products/emerald-cotton-panjabi/related',
        schema: apiEnvelope(z.array(featuredProductSchema).min(1)),
      },
      {
        path: '/api/v1/products/emerald-cotton-panjabi/reviews?page=1&limit=5',
        schema: apiEnvelope(
          z.object({
            summary: z.object({
              averageRating: z.number(),
              totalReviews: z.number().int().nonnegative(),
            }),
            items: z.array(
              z.object({
                id: z.string().min(1),
                rating: z.number().int().min(1).max(5),
                comment: z.string().min(1),
                user: z.object({ id: z.string().min(1), name: z.string().min(1) }),
              })
            ),
            meta: z.object({
              page: z.number().int().positive(),
              totalPages: z.number().int().positive(),
            }),
          })
        ),
      },
      {
        path: '/api/v1/public/banners?placement=CATEGORY_TOP',
        schema: apiEnvelope(z.array(bannerSchema).min(1)),
      },
    ];

    for (const check of checks) {
      const res = await fetch(`${BASE}${check.path}`);
      expect(res.status, check.path).toBe(200);
      const json: unknown = await res.json();
      const parsed = check.schema.safeParse(json);
      expect(parsed.success, `${check.path}: ${parsed.success ? '' : parsed.error.message}`).toBe(
        true
      );
    }
  });

  it('validates Phase 5 auth, account, wishlist, reviews POST, orders, and track-order contracts', async () => {
    // 1. Login -> sets HttpOnly cookie & returns accessToken + user
    const loginRes = await fetch(`${BASE}/api/v1/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'customer@diano.com', password: 'Password@123' }),
    });
    expect(loginRes.status).toBe(200);
    const setCookie = loginRes.headers.get('set-cookie') ?? '';
    expect(setCookie).toContain('diano_refresh_token=');
    const loginJson = (await loginRes.json()) as {
      success: boolean;
      data: { accessToken: string; user: { id: string; email: string; role: string } };
    };
    expect(loginJson.success).toBe(true);
    expect(loginJson.data.accessToken).toBeTruthy();
    const authHeaders = { Authorization: `Bearer ${loginJson.data.accessToken}` };

    // 2. /auth/me, /customers/me/profile, /addresses, /wishlist, /orders, /reasons
    const authedEndpoints = [
      '/api/v1/auth/me',
      '/api/v1/customers/me/profile',
      '/api/v1/customers/me/addresses',
      '/api/v1/wishlist',
      '/api/v1/orders',
      '/api/v1/orders/ord-1',
      '/api/v1/orders/returns/my',
      '/api/v1/reasons',
    ];
    for (const ep of authedEndpoints) {
      const res = await fetch(`${BASE}${ep}`, { headers: authHeaders });
      expect(res.status, ep).toBe(200);
      const body = (await res.json()) as { success: boolean; data: unknown };
      expect(body.success, ep).toBe(true);
      expect(body.data, ep).toBeDefined();
    }

    // 3. Public POST /orders/track
    const trackRes = await fetch(`${BASE}/api/v1/orders/track`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ orderNumber: 'DNO-2026-1001', phone: '01712345678' }),
    });
    expect(trackRes.status).toBe(200);
    const trackJson = (await trackRes.json()) as {
      success: boolean;
      data: { orderNumber: string; total: string; timeline: unknown[] };
    };
    expect(trackJson.data.orderNumber).toBe('DNO-2026-1001');
    expect(trackJson.data.total).toBe('1930.00');
    expect(trackJson.data.timeline.length).toBeGreaterThan(0);

    // 4. POST /products/:slug/reviews -> 201 PENDING then 409 duplicate
    const rev1 = await fetch(`${BASE}/api/v1/products/emerald-cotton-panjabi/reviews`, {
      method: 'POST',
      headers: { ...authHeaders, 'Content-Type': 'application/json' },
      body: JSON.stringify({ rating: 5, title: 'Lovely', comment: 'Great cotton quality!' }),
    });
    expect(rev1.status).toBe(201);
    const rev2 = await fetch(`${BASE}/api/v1/products/emerald-cotton-panjabi/reviews`, {
      method: 'POST',
      headers: { ...authHeaders, 'Content-Type': 'application/json' },
      body: JSON.stringify({ rating: 5, title: 'Again', comment: 'Duplicate review test.' }),
    });
    expect(rev2.status).toBe(409);
  });

  it('validates Phase 6 cart, checkout, shipping, coupon, idempotent order, and payment contracts', async () => {
    // 1. Add item to guest cart
    const addRes = await fetch(`${BASE}/api/v1/cart/items`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ variantId: 'v-em-m', quantity: 2 }),
    });
    expect(addRes.status).toBe(200);
    const cartToken = addRes.headers.get('x-cart-token') ?? '';
    expect(cartToken).toBeTruthy();
    const guestHeaders = { 'Content-Type': 'application/json', 'x-cart-token': cartToken };

    // 2. Validate cart
    const valRes = await fetch(`${BASE}/api/v1/cart/validate`, { method: 'POST', headers: guestHeaders });
    expect(valRes.status).toBe(200);
    const valJson = (await valRes.json()) as { data: { isValid: boolean } };
    expect(valJson.data.isValid).toBe(true);

    // 3. Create checkout session
    const sessRes = await fetch(`${BASE}/api/v1/checkout/sessions`, {
      method: 'POST',
      headers: guestHeaders,
    });
    expect(sessRes.status).toBe(201);
    const sessJson = (await sessRes.json()) as {
      data: { sessionId: string; totals: { subtotal: string; grandTotal: string } };
    };
    const sid = sessJson.data.sessionId;
    expect(sessJson.data.totals.subtotal).toBe('3700.00');

    // 4. Shipping methods + delivery + coupon
    const shipRes = await fetch(`${BASE}/api/v1/shipping/methods?district=Dhaka&subtotal=3700.00`);
    expect(shipRes.status).toBe(200);

    const delivRes = await fetch(`${BASE}/api/v1/checkout/sessions/${sid}/delivery-method`, {
      method: 'PATCH',
      headers: guestHeaders,
      body: JSON.stringify({ code: 'INSIDE_DHAKA_STD' }),
    });
    expect(delivRes.status).toBe(200);

    const coupRes = await fetch(`${BASE}/api/v1/checkout/sessions/${sid}/coupon`, {
      method: 'POST',
      headers: guestHeaders,
      body: JSON.stringify({ code: 'SAVE10' }),
    });
    expect(coupRes.status).toBe(200);

    // 5. Idempotent POST /orders (same Idempotency-Key replays same order with 200)
    const idempHeaders = { ...guestHeaders, 'Idempotency-Key': 'contract-idemp-1' };
    const ord1 = await fetch(`${BASE}/api/v1/orders`, {
      method: 'POST',
      headers: idempHeaders,
      body: JSON.stringify({ checkoutSessionId: sid }),
    });
    expect(ord1.status).toBe(201);
    const ord1Json = (await ord1.json()) as { data: { id: string; orderNumber: string } };

    const ord2 = await fetch(`${BASE}/api/v1/orders`, {
      method: 'POST',
      headers: idempHeaders,
      body: JSON.stringify({ checkoutSessionId: sid }),
    });
    expect(ord2.status).toBe(200);
    const ord2Json = (await ord2.json()) as { data: { id: string } };
    expect(ord2Json.data.id).toBe(ord1Json.data.id);

    // 6. Payment initiate + status
    const initRes = await fetch(`${BASE}/api/v1/payments/initiate`, {
      method: 'POST',
      headers: guestHeaders,
      body: JSON.stringify({ orderId: ord1Json.data.id }),
    });
    expect(initRes.status).toBe(200);
    const initJson = (await initRes.json()) as { data: { gatewayUrl: string } };
    expect(initJson.data.gatewayUrl).toContain('/mock-gateway/sslcommerz');

    const statRes = await fetch(`${BASE}/api/v1/payments/${ord1Json.data.id}/status`);
    expect(statRes.status).toBe(200);
    const statJson = (await statRes.json()) as { data: { paymentStatus: string } };
    expect(statJson.data.paymentStatus).toBe('PAID');
  });
});
