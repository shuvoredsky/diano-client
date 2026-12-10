/**
 * Stateful Phase 5 mock API routes (Auth, Account, Wishlist, Reviews POST, Orders, Track Order, Returns)
 * for deterministic Playwright E2E and Vitest contract tests.
 */

function createInitialState() {
  return {
    nextId: 100,
    users: [
      {
        id: 'user-1',
        email: 'customer@diano.com',
        password: 'Password@123',
        name: 'Ayesha Rahman',
        phone: '01712345678',
        role: 'CUSTOMER',
        emailVerified: true,
        marketingConsent: true,
        smsConsent: false,
        createdAt: '2026-10-01T06:00:00.000Z',
      },
    ],
    refreshSessions: new Map(), // refreshToken -> userId
    accessSessions: new Map(), // accessToken -> userId
    addresses: [
      {
        id: 'addr-1',
        type: 'SHIPPING',
        fullName: 'Ayesha Rahman',
        phone: '01712345678',
        addressLine: 'House 14, Road 7, Banani',
        area: 'Banani',
        city: 'Dhaka',
        district: 'Dhaka',
        postalCode: '1213',
        isDefault: true,
      },
    ],
    wishlistByUser: new Map([['user-1', []]]),
    reviewedByUserSlug: new Set(),
    orders: [
      {
        id: 'ord-1',
        orderNumber: 'DNO-2026-1001',
        userId: 'user-1',
        phone: '01712345678',
        status: 'PENDING',
        paymentMethod: 'COD',
        paymentStatus: 'UNPAID',
        subtotal: '1850.00',
        shippingCost: '80.00',
        shippingFee: '80.00',
        discount: '0.00',
        discountAmount: '0.00',
        total: '1930.00',
        totalAmount: '1930.00',
        createdAt: '2026-12-08T10:30:00.000Z',
        shippingAddress: {
          fullName: 'Ayesha Rahman',
          phone: '01712345678',
          addressLine: 'House 14, Road 7, Banani',
          city: 'Dhaka',
          district: 'Dhaka',
        },
        items: [
          {
            id: 'oi-1',
            productName: 'Emerald Cotton Panjabi',
            variantName: 'Emerald / M',
            sku: 'PNJ-EM-M',
            quantity: 1,
            unitPrice: '1850.00',
            totalPrice: '1850.00',
          },
        ],
        timeline: [
          {
            status: 'PENDING',
            note: 'Order placed via Cash on Delivery',
            createdAt: '2026-12-08T10:30:00.000Z',
            timestamp: '2026-12-08T10:30:00.000Z',
          },
        ],
      },
      {
        id: 'ord-2',
        orderNumber: 'DNO-2026-1002',
        userId: 'user-1',
        phone: '01712345678',
        status: 'DELIVERED',
        paymentMethod: 'SSLCOMMERZ',
        paymentStatus: 'PAID',
        subtotal: '3200.00',
        shippingCost: '0.00',
        shippingFee: '0.00',
        discount: '0.00',
        discountAmount: '0.00',
        total: '3200.00',
        totalAmount: '3200.00',
        createdAt: '2026-11-25T08:00:00.000Z',
        shippingAddress: {
          fullName: 'Ayesha Rahman',
          phone: '01712345678',
          addressLine: 'House 14, Road 7, Banani',
          city: 'Dhaka',
          district: 'Dhaka',
        },
        items: [
          {
            id: 'oi-2',
            productName: 'Ivory Silk Panjabi',
            variantName: 'Ivory / L',
            sku: 'PNJ-IV-L',
            quantity: 1,
            unitPrice: '3200.00',
            totalPrice: '3200.00',
          },
        ],
        timeline: [
          { status: 'PENDING', note: 'Order placed', createdAt: '2026-11-25T08:00:00.000Z', timestamp: '2026-11-25T08:00:00.000Z' },
          { status: 'CONFIRMED', note: 'Payment verified', createdAt: '2026-11-25T08:15:00.000Z', timestamp: '2026-11-25T08:15:00.000Z' },
          { status: 'DELIVERED', note: 'Delivered to customer', createdAt: '2026-11-27T14:20:00.000Z', timestamp: '2026-11-27T14:20:00.000Z' },
        ],
      },
    ],
    returns: [],
  };
}

let state = createInitialState();

export function resetPhase5State() {
  state = createInitialState();
}

function publicUser(u) {
  return {
    id: u.id,
    email: u.email,
    name: u.name,
    phone: u.phone,
    role: u.role,
    emailVerified: u.emailVerified,
    createdAt: u.createdAt,
  };
}

async function readJsonBody(req) {
  let body = '';
  for await (const chunk of req) body += chunk;
  if (!body) return {};
  try {
    return JSON.parse(body);
  } catch {
    return {};
  }
}

function getCookie(req, name) {
  const raw = req.headers.cookie ?? '';
  for (const part of raw.split(';')) {
    const [k, ...rest] = part.trim().split('=');
    if (k === name) return decodeURIComponent(rest.join('='));
  }
  return null;
}

function getAuthUser(req) {
  const auth = req.headers.authorization ?? '';
  if (!auth.startsWith('Bearer ')) return null;
  const token = auth.slice('Bearer '.length).trim();
  const userId = state.accessSessions.get(token);
  if (!userId) return null;
  return state.users.find((u) => u.id === userId) ?? null;
}

function issueTokens(user) {
  state.nextId += 1;
  const accessToken = `mock-access-${user.id}-${state.nextId}`;
  const refreshToken = `mock-refresh-${user.id}-${state.nextId}`;
  state.accessSessions.set(accessToken, user.id);
  state.refreshSessions.set(refreshToken, user.id);
  return { accessToken, refreshToken };
}

function sendJsonWithHeaders(res, statusCode, payload, extraHeaders = {}) {
  res.writeHead(statusCode, { 'Content-Type': 'application/json', ...extraHeaders });
  res.end(JSON.stringify(payload));
}

function normalizePhone(phone) {
  return String(phone ?? '').replace(/^\+88/, '').trim();
}

export async function handlePhase5Route(req, res, url, scenario, catalogProducts) {
  const p = url.pathname;
  const method = req.method ?? 'GET';

  // --- AUTH ---
  if (p === '/api/v1/auth/register' && method === 'POST') {
    const body = await readJsonBody(req);
    const email = String(body.email ?? '').trim().toLowerCase();
    if (!email || !body.password || !body.name) {
      return sendJsonWithHeaders(res, 422, {
        success: false,
        message: 'Validation failed',
        errors: [{ field: 'email', message: 'Valid email is required' }],
      });
    }
    if (state.users.some((u) => u.email.toLowerCase() === email)) {
      return sendJsonWithHeaders(res, 409, {
        success: false,
        message: 'An account with this email already exists.',
      });
    }
    state.nextId += 1;
    const newUser = {
      id: `user-${state.nextId}`,
      email,
      password: String(body.password),
      name: String(body.name).trim(),
      phone: body.phone ? String(body.phone).trim() : null,
      role: 'CUSTOMER',
      emailVerified: false,
      marketingConsent: Boolean(body.marketingConsent),
      smsConsent: false,
      createdAt: new Date().toISOString(),
    };
    state.users.push(newUser);
    state.wishlistByUser.set(newUser.id, []);
    const { accessToken, refreshToken } = issueTokens(newUser);
    return sendJsonWithHeaders(
      res,
      201,
      { success: true, data: { accessToken, refreshToken, user: publicUser(newUser) } },
      { 'Set-Cookie': `diano_refresh_token=${refreshToken}; HttpOnly; Path=/api/v1/auth; SameSite=Lax` }
    );
  }

  if (p === '/api/v1/auth/login' && method === 'POST') {
    if (scenario.mode === 'rate-limit') {
      return sendJsonWithHeaders(res, 429, {
        success: false,
        message: 'Too many login attempts. Please try again later.',
      });
    }
    const body = await readJsonBody(req);
    const email = String(body.email ?? '').trim().toLowerCase();
    const password = String(body.password ?? '');
    if (email === 'field-error@diano.com') {
      return sendJsonWithHeaders(res, 422, {
        success: false,
        message: 'Validation failed',
        errors: [{ field: 'email', message: 'Email domain is not allowed' }],
      });
    }
    const user = state.users.find((u) => u.email.toLowerCase() === email && u.password === password);
    if (!user) {
      return sendJsonWithHeaders(res, 401, {
        success: false,
        message: 'Invalid email or password.',
      });
    }
    const { accessToken, refreshToken } = issueTokens(user);
    return sendJsonWithHeaders(
      res,
      200,
      { success: true, data: { accessToken, refreshToken, user: publicUser(user) } },
      { 'Set-Cookie': `diano_refresh_token=${refreshToken}; HttpOnly; Path=/api/v1/auth; SameSite=Lax` }
    );
  }

  if (p === '/api/v1/auth/refresh' && method === 'POST') {
    const cookieToken = getCookie(req, 'diano_refresh_token');
    const userId = cookieToken ? state.refreshSessions.get(cookieToken) : null;
    const user = userId ? state.users.find((u) => u.id === userId) : null;
    if (!user) {
      return sendJsonWithHeaders(res, 401, { success: false, message: 'Session expired.' });
    }
    state.refreshSessions.delete(cookieToken);
    const { accessToken, refreshToken } = issueTokens(user);
    return sendJsonWithHeaders(
      res,
      200,
      { success: true, data: { accessToken, refreshToken, user: publicUser(user) } },
      { 'Set-Cookie': `diano_refresh_token=${refreshToken}; HttpOnly; Path=/api/v1/auth; SameSite=Lax` }
    );
  }

  if ((p === '/api/v1/auth/logout' || p === '/api/v1/auth/logout-all') && method === 'POST') {
    const cookieToken = getCookie(req, 'diano_refresh_token');
    if (cookieToken) state.refreshSessions.delete(cookieToken);
    return sendJsonWithHeaders(
      res,
      200,
      { success: true, data: { message: 'Logged out' } },
      { 'Set-Cookie': 'diano_refresh_token=; HttpOnly; Path=/api/v1/auth; Max-Age=0; SameSite=Lax' }
    );
  }

  if (p === '/api/v1/auth/me' && method === 'GET') {
    const user = getAuthUser(req);
    if (!user) return sendJsonWithHeaders(res, 401, { success: false, message: 'Unauthorized' });
    return sendJsonWithHeaders(res, 200, { success: true, data: publicUser(user) });
  }

  if (p === '/api/v1/auth/forgot-password' && method === 'POST') {
    return sendJsonWithHeaders(res, 200, {
      success: true,
      data: { message: 'If an account with that email exists, a reset link has been sent.' },
    });
  }

  if (p === '/api/v1/auth/reset-password' && method === 'POST') {
    const body = await readJsonBody(req);
    if (!body.token || body.token === 'invalid') {
      return sendJsonWithHeaders(res, 400, { success: false, message: 'Invalid or expired reset token.' });
    }
    return sendJsonWithHeaders(res, 200, {
      success: true,
      data: { message: 'Your password has been reset.' },
    });
  }

  if (p === '/api/v1/auth/verify-email' && method === 'POST') {
    const body = await readJsonBody(req);
    if (!body.token || body.token === 'invalid') {
      return sendJsonWithHeaders(res, 400, { success: false, message: 'Invalid verification token.' });
    }
    return sendJsonWithHeaders(res, 200, { success: true, data: { message: 'Email verified.' } });
  }

  if (p === '/api/v1/auth/change-password' && method === 'POST') {
    const user = getAuthUser(req);
    if (!user) return sendJsonWithHeaders(res, 401, { success: false, message: 'Unauthorized' });
    return sendJsonWithHeaders(res, 200, { success: true, data: { message: 'Password updated.' } });
  }

  if (p === '/api/v1/auth/login-history' && method === 'GET') {
    const user = getAuthUser(req);
    if (!user) return sendJsonWithHeaders(res, 401, { success: false, message: 'Unauthorized' });
    return sendJsonWithHeaders(res, 200, {
      success: true,
      data: [
        {
          id: 'lh-1',
          ipAddress: '127.0.0.1',
          userAgent: 'Chromium Test Browser',
          createdAt: '2026-12-08T10:00:00.000Z',
        },
      ],
    });
  }

  // --- CUSTOMER PROFILE & ADDRESSES ---
  if (p === '/api/v1/customers/me/profile') {
    const user = getAuthUser(req);
    if (!user) return sendJsonWithHeaders(res, 401, { success: false, message: 'Unauthorized' });
    if (method === 'GET') {
      return sendJsonWithHeaders(res, 200, { success: true, data: publicUser(user) });
    }
    if (method === 'PATCH') {
      const body = await readJsonBody(req);
      if (body.name) user.name = String(body.name).trim();
      if (body.phone !== undefined) user.phone = body.phone ? String(body.phone).trim() : null;
      return sendJsonWithHeaders(res, 200, { success: true, data: publicUser(user) });
    }
  }

  if (p === '/api/v1/customers/me/consents') {
    const user = getAuthUser(req);
    if (!user) return sendJsonWithHeaders(res, 401, { success: false, message: 'Unauthorized' });
    if (method === 'GET') {
      return sendJsonWithHeaders(res, 200, {
        success: true,
        data: { marketingEmail: user.marketingConsent, smsUpdates: user.smsConsent },
      });
    }
    if (method === 'PATCH') {
      const body = await readJsonBody(req);
      if (body.marketingEmail !== undefined) user.marketingConsent = Boolean(body.marketingEmail);
      if (body.smsUpdates !== undefined) user.smsConsent = Boolean(body.smsUpdates);
      return sendJsonWithHeaders(res, 200, {
        success: true,
        data: { marketingEmail: user.marketingConsent, smsUpdates: user.smsConsent },
      });
    }
  }

  if (p === '/api/v1/customers/me/data-export' && method === 'GET') {
    const user = getAuthUser(req);
    if (!user) return sendJsonWithHeaders(res, 401, { success: false, message: 'Unauthorized' });
    return sendJsonWithHeaders(res, 200, {
      success: true,
      data: { user: publicUser(user), addresses: state.addresses, exportedAt: new Date().toISOString() },
    });
  }

  if (p === '/api/v1/customers/me' && method === 'DELETE') {
    const user = getAuthUser(req);
    if (!user) return sendJsonWithHeaders(res, 401, { success: false, message: 'Unauthorized' });
    return sendJsonWithHeaders(res, 200, { success: true, data: { message: 'Account deleted' } });
  }

  if (p === '/api/v1/customers/me/addresses') {
    const user = getAuthUser(req);
    if (!user) return sendJsonWithHeaders(res, 401, { success: false, message: 'Unauthorized' });
    if (method === 'GET') {
      return sendJsonWithHeaders(res, 200, { success: true, data: state.addresses });
    }
    if (method === 'POST') {
      const body = await readJsonBody(req);
      state.nextId += 1;
      const addr = {
        id: `addr-${state.nextId}`,
        type: String(body.type ?? 'SHIPPING'),
        fullName: String(body.fullName ?? user.name),
        phone: String(body.phone ?? '01712345678'),
        addressLine: String(body.addressLine ?? body.addressLine1 ?? ''),
        area: String(body.area ?? 'Gulshan'),
        city: String(body.city ?? 'Dhaka'),
        district: String(body.district ?? 'Dhaka'),
        postalCode: String(body.postalCode ?? '1212'),
        isDefault: Boolean(body.isDefault),
      };
      if (addr.isDefault) state.addresses.forEach((a) => (a.isDefault = false));
      state.addresses.push(addr);
      return sendJsonWithHeaders(res, 201, { success: true, data: addr });
    }
  }

  if (p.startsWith('/api/v1/customers/me/addresses/')) {
    const user = getAuthUser(req);
    if (!user) return sendJsonWithHeaders(res, 401, { success: false, message: 'Unauthorized' });
    const id = decodeURIComponent(p.slice('/api/v1/customers/me/addresses/'.length));
    const idx = state.addresses.findIndex((a) => a.id === id);
    if (idx === -1) return sendJsonWithHeaders(res, 404, { success: false, message: 'Address not found' });
    if (method === 'PATCH') {
      const body = await readJsonBody(req);
      if (body.isDefault) state.addresses.forEach((a) => (a.isDefault = false));
      state.addresses[idx] = { ...state.addresses[idx], ...body };
      return sendJsonWithHeaders(res, 200, { success: true, data: state.addresses[idx] });
    }
    if (method === 'DELETE') {
      state.addresses.splice(idx, 1);
      return sendJsonWithHeaders(res, 200, { success: true, data: { deleted: true } });
    }
  }

  // --- WISHLIST ---
  if (p === '/api/v1/wishlist' && method === 'GET') {
    const user = getAuthUser(req);
    if (!user) return sendJsonWithHeaders(res, 401, { success: false, message: 'Unauthorized' });
    const items = state.wishlistByUser.get(user.id) ?? [];
    return sendJsonWithHeaders(res, 200, {
      success: true,
      data: { wishlist: { id: `wl-${user.id}`, userId: user.id, totalItems: items.length, items } },
    });
  }

  if (p === '/api/v1/wishlist/items' && method === 'POST') {
    const user = getAuthUser(req);
    if (!user) return sendJsonWithHeaders(res, 401, { success: false, message: 'Unauthorized' });
    const body = await readJsonBody(req);
    const variantId = String(body.variantId ?? '');
    const items = state.wishlistByUser.get(user.id) ?? [];
    if (!items.some((i) => i.variantId === variantId)) {
      const prod = catalogProducts.find((pr) => pr.variants?.some((v) => v.id === variantId)) ?? catalogProducts[0];
      const variant = prod.variants.find((v) => v.id === variantId) ?? prod.variants[0];
      items.push({
        id: `wli-${variantId}`,
        productId: prod.id,
        variantId,
        productName: prod.name,
        variantName: variant.name,
        sku: variant.sku,
        price: variant.price,
        compareAtPrice: variant.compareAtPrice,
        thumbnailUrl: prod.images?.[0]?.url ?? null,
        inventoryType: 'READY_STOCK',
        isAvailable: true,
        createdAt: new Date().toISOString(),
      });
      state.wishlistByUser.set(user.id, items);
    }
    return sendJsonWithHeaders(res, 201, {
      success: true,
      data: { wishlist: { id: `wl-${user.id}`, userId: user.id, totalItems: items.length, items } },
    });
  }

  if (p.startsWith('/api/v1/wishlist/items/') && method === 'DELETE') {
    const user = getAuthUser(req);
    if (!user) return sendJsonWithHeaders(res, 401, { success: false, message: 'Unauthorized' });
    const variantId = decodeURIComponent(p.slice('/api/v1/wishlist/items/'.length));
    const items = (state.wishlistByUser.get(user.id) ?? []).filter((i) => i.variantId !== variantId);
    state.wishlistByUser.set(user.id, items);
    return sendJsonWithHeaders(res, 200, {
      success: true,
      data: { wishlist: { id: `wl-${user.id}`, userId: user.id, totalItems: items.length, items } },
    });
  }

  // --- REVIEWS POST ---
  if (p.startsWith('/api/v1/products/') && p.endsWith('/reviews') && method === 'POST') {
    const user = getAuthUser(req);
    if (!user) return sendJsonWithHeaders(res, 401, { success: false, message: 'Unauthorized' });
    if (scenario.mode === 'review-forbidden') {
      return sendJsonWithHeaders(res, 403, {
        success: false,
        message: 'Only verified purchasers of this product can submit a review.',
      });
    }
    const slug = decodeURIComponent(p.slice('/api/v1/products/'.length, -'/reviews'.length));
    const key = `${user.id}:${slug}`;
    if (state.reviewedByUserSlug.has(key)) {
      return sendJsonWithHeaders(res, 409, {
        success: false,
        message: 'You have already reviewed this product.',
      });
    }
    const body = await readJsonBody(req);
    state.reviewedByUserSlug.add(key);
    return sendJsonWithHeaders(res, 201, {
      success: true,
      data: {
        id: `rev-new-${Date.now()}`,
        rating: Number(body.rating ?? 5),
        title: body.title ?? null,
        comment: String(body.comment ?? ''),
        status: 'PENDING',
        createdAt: new Date().toISOString(),
      },
    });
  }

  // --- PUBLIC TRACK ORDER ---
  if (p === '/api/v1/orders/track' && method === 'POST') {
    if (scenario.mode === 'rate-limit') {
      return sendJsonWithHeaders(res, 429, {
        success: false,
        message: 'Too many tracking requests. Please wait a minute.',
      });
    }
    const body = await readJsonBody(req);
    const orderNumber = String(body.orderNumber ?? '').trim().toUpperCase();
    const phone = normalizePhone(body.phone);
    const found = state.orders.find(
      (o) => o.orderNumber.toUpperCase() === orderNumber && normalizePhone(o.phone) === phone
    );
    if (!found) {
      return sendJsonWithHeaders(res, 404, {
        success: false,
        message: 'We could not find an order matching that Order ID and phone number.',
      });
    }
    return sendJsonWithHeaders(res, 200, {
      success: true,
      data: {
        orderNumber: found.orderNumber,
        status: found.status,
        paymentMethod: found.paymentMethod,
        paymentStatus: found.paymentStatus,
        subtotal: found.subtotal,
        shippingCost: found.shippingCost,
        discount: found.discount,
        total: found.total,
        totalAmount: found.total,
        createdAt: found.createdAt,
        items: found.items,
        timeline: found.timeline.map((t) => ({ ...t, createdAt: t.timestamp })),
      },
    });
  }

  // --- RETURNS & REASONS ---
  if (p === '/api/v1/reasons' && method === 'GET') {
    return sendJsonWithHeaders(res, 200, {
      success: true,
      data: [
        { code: 'WRONG_SIZE', label: 'Wrong size received' },
        { code: 'DEFECTIVE', label: 'Item damaged or defective' },
      ],
    });
  }

  if (p === '/api/v1/orders/returns/my' && method === 'GET') {
    const user = getAuthUser(req);
    if (!user) return sendJsonWithHeaders(res, 401, { success: false, message: 'Unauthorized' });
    return sendJsonWithHeaders(res, 200, { success: true, data: state.returns });
  }

  // --- ORDERS ---
  if (p === '/api/v1/orders' && method === 'GET') {
    const user = getAuthUser(req);
    if (!user) return sendJsonWithHeaders(res, 401, { success: false, message: 'Unauthorized' });
    const list = scenario.mode === 'empty' ? [] : state.orders;
    return sendJsonWithHeaders(res, 200, {
      success: true,
      data: list,
      meta: {
        pagination: { page: 1, limit: 10, total: list.length, totalPages: 1 },
      },
    });
  }

  if (p.startsWith('/api/v1/orders/') && p.endsWith('/cancel') && method === 'POST') {
    const user = getAuthUser(req);
    if (!user) return sendJsonWithHeaders(res, 401, { success: false, message: 'Unauthorized' });
    const id = decodeURIComponent(p.slice('/api/v1/orders/'.length, -'/cancel'.length));
    const order = state.orders.find((o) => o.id === id);
    if (!order) return sendJsonWithHeaders(res, 404, { success: false, message: 'Order not found' });
    if (order.status !== 'PENDING' || order.paymentMethod !== 'COD') {
      return sendJsonWithHeaders(res, 400, {
        success: false,
        message: 'Only pending Cash on Delivery orders can be cancelled.',
      });
    }
    order.status = 'CANCELLED';
    order.timeline.push({
      status: 'CANCELLED',
      note: 'Cancelled by customer',
      timestamp: new Date().toISOString(),
    });
    return sendJsonWithHeaders(res, 200, { success: true, data: order });
  }

  if (p.startsWith('/api/v1/orders/') && p.endsWith('/returns') && method === 'POST') {
    const user = getAuthUser(req);
    if (!user) return sendJsonWithHeaders(res, 401, { success: false, message: 'Unauthorized' });
    const id = decodeURIComponent(p.slice('/api/v1/orders/'.length, -'/returns'.length));
    const body = await readJsonBody(req);
    state.nextId += 1;
    const ret = {
      id: `ret-${state.nextId}`,
      orderId: id,
      reason: String(body.reason ?? 'WRONG_SIZE'),
      details: String(body.details ?? ''),
      status: 'REQUESTED',
      createdAt: new Date().toISOString(),
    };
    state.returns.push(ret);
    return sendJsonWithHeaders(res, 201, { success: true, data: ret });
  }

  if (p.startsWith('/api/v1/orders/') && p.endsWith('/invoice') && method === 'GET') {
    const user = getAuthUser(req);
    if (!user) return sendJsonWithHeaders(res, 401, { success: false, message: 'Unauthorized' });
    res.writeHead(200, {
      'Content-Type': 'application/pdf',
      'Content-Disposition': 'attachment; filename="invoice.pdf"',
    });
    res.end(Buffer.from('%PDF-1.4\n%DIANO Mock Invoice\n%%EOF'));
    return true;
  }

  if (p.startsWith('/api/v1/orders/') && method === 'GET') {
    const user = getAuthUser(req);
    if (!user) return sendJsonWithHeaders(res, 401, { success: false, message: 'Unauthorized' });
    const id = decodeURIComponent(p.slice('/api/v1/orders/'.length));
    const order = state.orders.find((o) => o.id === id);
    if (!order) return sendJsonWithHeaders(res, 404, { success: false, message: 'Order not found' });
    return sendJsonWithHeaders(res, 200, { success: true, data: order });
  }

  return false;
}
