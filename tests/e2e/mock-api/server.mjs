import http from 'node:http';

const PORT = Number(process.env.MOCK_API_PORT ?? 4010);

/**
 * Deterministic mock API server for Playwright E2E tests.
 * Shapes match `../diano-server/openapi.json` and backend repository DTOs.
 * Supports runtime scenario switching via `POST /__mock/scenario`.
 */
let scenario = {
  mode: 'default', // 'default' | 'empty' | 'slow' | 'section-error' | 'flash-expired'
  delayMs: 0,
};

// Tiny valid 1x1 mint PNG data URI or SVG served from localhost:4010 for next/image
const TINY_PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64'
);

const SITE_CONFIG = {
  storeName: 'DIANO',
  tagline: 'Modern Bangladeshi lifestyle & essentials',
  phone: '+8801700000000',
  email: 'support@diano.com',
  address: 'Banani, Dhaka, Bangladesh',
  socialLinks: {
    facebook: 'https://facebook.com/diano',
    instagram: 'https://instagram.com/diano',
  },
  seoDefaults: {
    titleTemplate: '%s | DIANO',
    description: 'Curated Bangladeshi apparel and lifestyle essentials from DIANO.',
    ogImage: 'http://127.0.0.1:4010/mock-assets/og-diano.png',
  },
  contact: {
    supportPhone: '+8801700000000',
    supportEmail: 'support@diano.com',
    address: 'Banani, Dhaka, Bangladesh',
    supportHours: '10:00 AM - 8:00 PM (BST)',
  },
};

const CATEGORIES = [
  {
    id: 'cat-men',
    name: 'Men',
    slug: 'men',
    image: null,
    productCount: 12,
    children: [
      {
        id: 'cat-panjabi',
        name: 'Panjabi',
        slug: 'panjabi',
        image: null,
        children: [
          { id: 'cat-cotton', name: 'Cotton Panjabi', slug: 'cotton-panjabi', children: [] },
        ],
      },
    ],
  },
  { id: 'cat-women', name: 'Women', slug: 'women', image: null, productCount: 8, children: [] },
  { id: 'cat-kids', name: 'Kids', slug: 'kids', image: null, productCount: 5, children: [] },
  { id: 'cat-accessories', name: 'Accessories', slug: 'accessories', image: null, productCount: 6, children: [] },
];

const PAGES = [
  { slug: 'privacy-policy', title: 'Privacy Policy', type: 'POLICY' },
  { slug: 'about-us', title: 'About Us', type: 'ABOUT' },
];

const BANNERS = {
  ANNOUNCEMENT_BAR: [
    {
      id: 'ann-eid-2026',
      placement: 'ANNOUNCEMENT_BAR',
      title: 'Free delivery across Dhaka on orders over ৳2,000',
      subtitle: 'Limited time offer',
      desktopImage: 'http://127.0.0.1:4010/mock-assets/banner-1.png',
      linkUrl: '/search',
      ctaText: 'Shop now',
      isActive: true,
      sortOrder: 0,
    },
  ],
  HOME_HERO: [
    {
      id: 'hero-1',
      placement: 'HOME_HERO',
      title: 'Eid Collection 2026',
      subtitle: 'Handcrafted cotton & silk essentials',
      desktopImage: 'http://127.0.0.1:4010/mock-assets/hero-1.png',
      mobileImage: 'http://127.0.0.1:4010/mock-assets/hero-1-m.png',
      altText: 'DIANO Eid Collection 2026',
      linkUrl: '/sections/eid-collection',
      ctaText: 'Explore Collection',
      isActive: true,
      sortOrder: 0,
    },
    {
      id: 'hero-2',
      placement: 'HOME_HERO',
      title: 'Summer Linen Drop',
      subtitle: 'Breathable styles for Dhaka heat',
      desktopImage: 'http://127.0.0.1:4010/mock-assets/hero-2.png',
      altText: 'DIANO Summer Linen Drop',
      linkUrl: '/search?q=linen',
      ctaText: 'Shop Linen',
      isActive: true,
      sortOrder: 1,
    },
  ],
  HOME_SECONDARY: [
    {
      id: 'sec-banner-1',
      placement: 'HOME_SECONDARY',
      title: 'Festive Gift Bundles',
      subtitle: 'Curated sets ready for gifting',
      desktopImage: 'http://127.0.0.1:4010/mock-assets/secondary-1.png',
      altText: 'DIANO Festive Gift Bundles',
      linkUrl: '/search?q=gift',
      ctaText: 'View Bundles',
      isActive: true,
      sortOrder: 0,
    },
  ],
};

// Intentionally shuffled displayOrder to prove client-side displayOrder ASC sorting!
const SECTIONS = [
  {
    id: 'sec-2',
    name: 'New Arrivals',
    slug: 'new-arrivals',
    description: 'Fresh weekly drops',
    displayOrder: 2,
    isActive: true,
    parentId: null,
    depth: 1,
    productCount: 2,
    children: [],
  },
  {
    id: 'sec-1',
    name: 'Eid Collection',
    slug: 'eid-collection',
    description: 'Signature festive pieces',
    displayOrder: 1,
    isActive: true,
    parentId: null,
    depth: 1,
    productCount: 2,
    children: [],
  },
  {
    id: 'sec-empty',
    name: 'Empty Hidden Section',
    slug: 'empty-section',
    description: 'Should not render',
    displayOrder: 3,
    isActive: true,
    parentId: null,
    depth: 1,
    productCount: 0,
    children: [],
  },
];

const SECTION_PRODUCTS = {
  'eid-collection': {
    section: SECTIONS[1],
    items: [
      {
        id: 'prod-1',
        name: 'Emerald Cotton Panjabi',
        slug: 'emerald-cotton-panjabi',
        primaryImage: 'http://127.0.0.1:4010/mock-assets/p1.png',
        images: ['http://127.0.0.1:4010/mock-assets/p1.png'],
        price: 1850,
        mrp: 2200,
        discountType: 'FIXED',
        discountValue: 350,
        freeShipping: true,
        isFeatured: true,
        averageRating: 4.8,
        reviewCount: 24,
        variantsCount: 3,
      },
      {
        id: 'prod-2',
        name: 'Ivory Silk Panjabi',
        slug: 'ivory-silk-panjabi',
        primaryImage: 'http://127.0.0.1:4010/mock-assets/p2.png',
        images: ['http://127.0.0.1:4010/mock-assets/p2.png'],
        price: 3200,
        mrp: 3200,
        discountType: 'NONE',
        discountValue: 0,
        freeShipping: false,
        isFeatured: false,
        averageRating: 4.5,
        reviewCount: 9,
        variantsCount: 2,
      },
    ],
    total: 2,
    page: 1,
    limit: 10,
  },
  'new-arrivals': {
    section: SECTIONS[0],
    items: [
      {
        id: 'prod-3',
        name: 'Mint Linen Kurta',
        slug: 'mint-linen-kurta',
        primaryImage: 'http://127.0.0.1:4010/mock-assets/p3.png',
        images: ['http://127.0.0.1:4010/mock-assets/p3.png'],
        price: 1450,
        mrp: 1750,
        discountType: 'FIXED',
        discountValue: 300,
        freeShipping: false,
        isFeatured: true,
        averageRating: 4.6,
        reviewCount: 11,
        variantsCount: 4,
      },
    ],
    total: 1,
    page: 1,
    limit: 10,
  },
  'empty-section': {
    section: SECTIONS[2],
    items: [],
    total: 0,
    page: 1,
    limit: 10,
  },
};

const FEATURED_PRODUCTS = [
  {
    id: 'prod-feat-1',
    name: 'Signature Forest Tote',
    slug: 'signature-forest-tote',
    shortDescription: 'Everyday canvas tote',
    isFeatured: true,
    freeShipping: false,
    specialOffer: true,
    pricing: {
      mrp: '1200.00',
      sellingPrice: '950.00',
      discountType: 'FIXED',
      discountValue: '250.00',
      discountAmount: '250.00',
    },
    variants: [
      { id: 'v-1', name: 'Standard', sku: 'TOT-1', price: '950.00', compareAtPrice: '1200.00', isActive: true, attributes: {} },
    ],
    images: [
      { id: 'img-1', slot: 'THUMBNAIL', url: 'http://127.0.0.1:4010/mock-assets/p4.png', altText: 'Signature Forest Tote', isPrimary: true, sortOrder: 0, variantId: null },
    ],
    tags: [],
  },
];

function getFlashSales() {
  if (scenario.mode === 'empty') return [];
  const now = Date.now();
  const endsAt =
    scenario.mode === 'flash-expired'
      ? new Date(now + 1500).toISOString()
      : new Date(now + 2 * 60 * 60 * 1000).toISOString();

  return [
    {
      id: 'fs-1',
      title: 'Midnight Flash Deals',
      description: 'Up to 30% off selected Eid styles before midnight',
      startsAt: new Date(now - 60 * 60 * 1000).toISOString(),
      endsAt,
      isActive: true,
      items: [
        { id: 'fsi-1', flashSaleId: 'fs-1', variantId: 'v-1', discountPrice: '1499.00', stockLimit: 50, soldCount: 18 },
      ],
    },
  ];
}

function sendJson(res, statusCode, payload) {
  res.writeHead(statusCode, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify(payload));
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url ?? '/', `http://127.0.0.1:${PORT}`);

  if (req.method === 'POST' && url.pathname === '/__mock/scenario') {
    let body = '';
    for await (const chunk of req) body += chunk;
    try {
      const next = JSON.parse(body || '{}');
      scenario = {
        mode: next.mode ?? 'default',
        delayMs: Number(next.delayMs ?? 0),
      };
      sendJson(res, 200, { ok: true, scenario });
    } catch {
      sendJson(res, 400, { ok: false });
    }
    return;
  }

  if (url.pathname === '/health') {
    sendJson(res, 200, { status: 'UP' });
    return;
  }

  if (url.pathname.startsWith('/mock-assets/')) {
    res.writeHead(200, {
      'Content-Type': 'image/png',
      'Cache-Control': 'public, max-age=3600',
    });
    res.end(TINY_PNG);
    return;
  }

  if (scenario.delayMs > 0 && url.pathname.startsWith('/api/v1/public/sections/')) {
    await new Promise((resolve) => setTimeout(resolve, scenario.delayMs));
  }

  const p = url.pathname;

  if (p === '/api/v1/public/site-config') {
    return sendJson(res, 200, { success: true, data: SITE_CONFIG });
  }
  if (p === '/api/v1/categories') {
    return sendJson(res, 200, { success: true, data: scenario.mode === 'empty' ? [] : CATEGORIES });
  }
  if (p === '/api/v1/public/pages') {
    return sendJson(res, 200, { success: true, data: PAGES });
  }
  if (p === '/api/v1/public/banners') {
    const placement = url.searchParams.get('placement') ?? 'HOME_HERO';
    const data = scenario.mode === 'empty' ? [] : (BANNERS[placement] ?? []);
    return sendJson(res, 200, { success: true, data });
  }
  if (p === '/api/v1/public/sections') {
    return sendJson(res, 200, { success: true, data: scenario.mode === 'empty' ? [] : SECTIONS });
  }
  if (p.startsWith('/api/v1/public/sections/') && p.endsWith('/products')) {
    const slug = decodeURIComponent(p.slice('/api/v1/public/sections/'.length, -'/products'.length));
    if (scenario.mode === 'section-error' && slug === 'new-arrivals') {
      return sendJson(res, 500, { success: false, message: 'Simulated section failure' });
    }
    const payload = SECTION_PRODUCTS[slug];
    if (!payload) {
      return sendJson(res, 404, { success: false, message: 'Section not found' });
    }
    return sendJson(res, 200, { success: true, data: payload });
  }
  if (p === '/api/v1/flash-sales') {
    return sendJson(res, 200, { success: true, data: getFlashSales() });
  }
  if (p === '/api/v1/products/featured') {
    return sendJson(res, 200, {
      success: true,
      data: scenario.mode === 'empty' ? [] : FEATURED_PRODUCTS,
    });
  }

  return sendJson(res, 404, { success: false, message: `Unmocked endpoint: ${p}` });
});

server.listen(PORT, '127.0.0.1', () => {
  console.log(`[mock-api] listening on http://127.0.0.1:${PORT}`);
});
