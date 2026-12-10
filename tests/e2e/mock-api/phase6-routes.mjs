/**
 * Stateful Phase 6 mock API routes (Cart, Checkout Sessions, Shipping Methods, Coupons,
 * Orders POST with Idempotency-Key replay, Payments initiate/status & mock gateway page).
 */

function createPhase6State() {
  return {
    seq: 1000,
    cartsByKey: new Map(), // guestToken or userId -> { id, isGuest, items: [{ variantId, quantity }] }
    sessionsById: new Map(), // sessionId -> session object
    ordersById: new Map(), // orderId -> order object
    idempotencyMap: new Map(), // idempotencyKey -> orderId
    paymentsByOrderId: new Map(), // orderId -> { status, orderStatus, payments: [...] }
  };
}

let p6 = createPhase6State();

export function resetPhase6State() {
  p6 = createPhase6State();
}

function getCookie(req, name) {
  const raw = req.headers.cookie ?? '';
  for (const part of raw.split(';')) {
    const [k, ...rest] = part.trim().split('=');
    if (k === name) return decodeURIComponent(rest.join('='));
  }
  return null;
}

async function readJson(req) {
  let body = '';
  for await (const chunk of req) body += chunk;
  if (!body) return {};
  try {
    return JSON.parse(body);
  } catch {
    return {};
  }
}

function sendJson(res, status, payload, headers = {}) {
  res.writeHead(status, { 'Content-Type': 'application/json', ...headers });
  res.end(JSON.stringify(payload));
}

function formatCents(cents) {
  const neg = cents < 0;
  const abs = Math.abs(cents);
  const whole = Math.floor(abs / 100);
  const frac = String(abs % 100).padStart(2, '0');
  return `${neg ? '-' : ''}${whole}.${frac}`;
}

function toCents(decStr) {
  const [w = '0', f = '00'] = String(decStr ?? '0').split('.');
  return Number(w) * 100 + Number(f.padEnd(2, '0').slice(0, 2));
}

function findVariantAndProduct(catalogProducts, variantId) {
  for (const prod of catalogProducts) {
    const variant = (prod.variants ?? []).find((v) => v.id === variantId);
    if (variant) return { prod, variant };
  }
  return null;
}

function buildCartDto(cartRec, catalogProducts) {
  let subtotalCents = 0;
  let totalItems = 0;
  const items = [];
  for (const entry of cartRec.items) {
    const found = findVariantAndProduct(catalogProducts, entry.variantId);
    if (!found) continue;
    const unitCents = toCents(found.variant.price);
    const lineCents = unitCents * entry.quantity;
    subtotalCents += lineCents;
    totalItems += entry.quantity;
    items.push({
      id: `ci-${entry.variantId}`,
      variantId: entry.variantId,
      productId: found.prod.id,
      name: `${found.prod.name} (${found.variant.name})`,
      sku: found.variant.sku,
      quantity: entry.quantity,
      price: formatCents(unitCents),
      lineTotal: formatCents(lineCents),
      compareAtPrice: found.variant.compareAtPrice ?? null,
      inventoryType: found.prod.inventoryType ?? 'READY_STOCK',
      thumbnailUrl: found.prod.images?.[0]?.url ?? null,
    });
  }
  return {
    id: cartRec.id,
    userId: cartRec.userId ?? null,
    isGuest: !cartRec.userId,
    items,
    totals: {
      subtotal: formatCents(subtotalCents),
      totalItems,
      distinctItems: items.length,
    },
  };
}

function getOrCreateCartRecord(req) {
  let guestToken = getCookie(req, 'diano_cart_token') || req.headers['x-cart-token'] || null;
  let createdToken = null;
  if (!guestToken) {
    p6.seq += 1;
    guestToken = `guest-cart-${p6.seq}`;
    createdToken = guestToken;
  }
  let rec = p6.cartsByKey.get(guestToken);
  if (!rec) {
    p6.seq += 1;
    rec = { id: `cart-${p6.seq}`, userId: null, guestToken, items: [] };
    p6.cartsByKey.set(guestToken, rec);
  }
  return { rec, guestToken, createdToken };
}

function cartCookieHeaders(createdToken) {
  if (!createdToken) return {};
  return {
    'Set-Cookie': `diano_cart_token=${createdToken}; HttpOnly; Path=/; SameSite=Lax`,
    'x-cart-token': createdToken,
  };
}

function recomputeSessionTotals(session) {
  const subtotalCents = session.items.reduce((s, i) => s + toCents(i.lineTotal), 0);
  const shippingCents = session.deliveryMethod ? toCents(session.shippingCharge) : 0;
  let discountCents = 0;
  if (session.couponCode === 'SAVE10') {
    discountCents = Math.round(subtotalCents * 0.1);
  } else if (session.couponCode === 'FLAT200') {
    discountCents = Math.min(20000, subtotalCents);
  }
  const grandCents = Math.max(0, subtotalCents + shippingCents - discountCents);
  session.shippingCharge = formatCents(shippingCents);
  session.discount = formatCents(discountCents);
  session.totals = {
    subtotal: formatCents(subtotalCents),
    shippingCharge: formatCents(shippingCents),
    discount: formatCents(discountCents),
    tax: '0.00',
    grandTotal: formatCents(grandCents),
  };
}

function serializeSession(s) {
  return {
    sessionId: s.sessionId,
    status: s.status,
    isGuest: s.isGuest,
    expiresAt: s.expiresAt,
    lastActivityAt: new Date().toISOString(),
    lastCompletedStep: s.lastCompletedStep,
    items: s.items,
    customerInfo: s.customerInfo,
    shippingAddress: s.shippingAddress,
    deliveryMethod: s.deliveryMethod,
    couponCode: s.couponCode ?? null,
    paymentMethod: {
      selected: s.paymentMethod,
      availableProviders: ['COD', 'SSLCOMMERZ'],
    },
    totals: s.totals,
  };
}

export async function handlePhase6Route(req, res, url, scenario, catalogProducts) {
  const p = url.pathname;
  const method = req.method ?? 'GET';

  // --- MOCK SSLCOMMERZ GATEWAY PAGE (for Playwright E2E) ---
  if (p === '/mock-gateway/sslcommerz' && method === 'GET') {
    const orderId = url.searchParams.get('orderId') ?? '';
    const tranId = url.searchParams.get('tranId') ?? 'MOCK-TRAN-1';
    const frontendOrigin = url.searchParams.get('returnOrigin') ?? 'http://127.0.0.1:3005';
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(`<!doctype html>
      <html><body>
        <h1>Mock SSLCOMMERZ Gateway</h1>
        <p data-testid="gateway-order">${orderId}</p>
        <a data-testid="gateway-pay-success" href="${frontendOrigin}/payment/result?orderId=${encodeURIComponent(orderId)}&status=success&tranId=${encodeURIComponent(tranId)}">Simulate Success</a>
        <a data-testid="gateway-pay-fail" href="${frontendOrigin}/payment/result?orderId=${encodeURIComponent(orderId)}&status=fail&tranId=${encodeURIComponent(tranId)}">Simulate Fail</a>
        <a data-testid="gateway-pay-cancel" href="${frontendOrigin}/payment/result?orderId=${encodeURIComponent(orderId)}&status=cancel&tranId=${encodeURIComponent(tranId)}">Simulate Cancel</a>
      </body></html>`);
    return true;
  }

  // --- CART ---
  if (p === '/api/v1/cart' && method === 'GET') {
    const { rec, createdToken } = getOrCreateCartRecord(req);
    return sendJson(
      res,
      200,
      { success: true, data: { cart: buildCartDto(rec, catalogProducts) } },
      cartCookieHeaders(createdToken)
    );
  }

  if (p === '/api/v1/cart' && method === 'DELETE') {
    const { rec, createdToken } = getOrCreateCartRecord(req);
    rec.items = [];
    return sendJson(
      res,
      200,
      { success: true, data: { cart: buildCartDto(rec, catalogProducts) } },
      cartCookieHeaders(createdToken)
    );
  }

  if (p === '/api/v1/cart/items' && method === 'POST') {
    const { rec, createdToken } = getOrCreateCartRecord(req);
    const body = await readJson(req);
    const variantId = String(body.variantId ?? '');
    const quantity = Math.max(1, Number(body.quantity ?? 1));
    const found = findVariantAndProduct(catalogProducts, variantId);
    if (!found || !found.variant.isActive) {
      return sendJson(res, 400, { success: false, message: 'Selected variant is out of stock.' });
    }
    const existing = rec.items.find((i) => i.variantId === variantId);
    if (existing) existing.quantity += quantity;
    else rec.items.push({ variantId, quantity });
    return sendJson(
      res,
      200,
      { success: true, data: { cart: buildCartDto(rec, catalogProducts) } },
      cartCookieHeaders(createdToken)
    );
  }

  if (p === '/api/v1/cart/validate' && method === 'POST') {
    const { rec } = getOrCreateCartRecord(req);
    const dto = buildCartDto(rec, catalogProducts);
    if (scenario.mode === 'cart-stock-issue' && dto.items.length > 0) {
      return sendJson(res, 200, {
        success: true,
        data: {
          isValid: false,
          issues: [
            {
              variantId: dto.items[0].variantId,
              issue: 'INSUFFICIENT_STOCK',
              message: 'Only 1 unit left in stock for this item.',
              availableQuantity: 1,
              requestedQuantity: dto.items[0].quantity,
            },
          ],
          updatedTotals: dto.totals,
        },
      });
    }
    return sendJson(res, 200, {
      success: true,
      data: { isValid: true, issues: [], updatedTotals: dto.totals },
    });
  }

  if (p === '/api/v1/cart/merge' && method === 'POST') {
    const { rec } = getOrCreateCartRecord(req);
    return sendJson(res, 200, {
      success: true,
      data: { mergedCartId: rec.id, itemsCount: rec.items.length, clampedItems: [] },
    });
  }

  if (p.startsWith('/api/v1/cart/items/')) {
    const { rec, createdToken } = getOrCreateCartRecord(req);
    const variantId = decodeURIComponent(p.slice('/api/v1/cart/items/'.length));
    if (method === 'PATCH') {
      const body = await readJson(req);
      const qty = Number(body.quantity ?? 0);
      if (qty <= 0) rec.items = rec.items.filter((i) => i.variantId !== variantId);
      else {
        const target = rec.items.find((i) => i.variantId === variantId);
        if (target) target.quantity = qty;
      }
      return sendJson(
        res,
        200,
        { success: true, data: { cart: buildCartDto(rec, catalogProducts) } },
        cartCookieHeaders(createdToken)
      );
    }
    if (method === 'DELETE') {
      rec.items = rec.items.filter((i) => i.variantId !== variantId);
      return sendJson(
        res,
        200,
        { success: true, data: { cart: buildCartDto(rec, catalogProducts) } },
        cartCookieHeaders(createdToken)
      );
    }
  }

  // --- WISHLIST MOVE TO CART ---
  if (p.startsWith('/api/v1/wishlist/items/') && p.endsWith('/move-to-cart') && method === 'POST') {
    const variantId = decodeURIComponent(
      p.slice('/api/v1/wishlist/items/'.length, -'/move-to-cart'.length)
    );
    const { rec, createdToken } = getOrCreateCartRecord(req);
    const existing = rec.items.find((i) => i.variantId === variantId);
    if (existing) existing.quantity += 1;
    else rec.items.push({ variantId, quantity: 1 });
    return sendJson(
      res,
      200,
      { success: true, data: { moved: true, cart: buildCartDto(rec, catalogProducts) } },
      cartCookieHeaders(createdToken)
    );
  }

  // --- SHIPPING METHODS ---
  if (p === '/api/v1/shipping/methods' && method === 'GET') {
    const district = (url.searchParams.get('district') ?? 'Dhaka').trim().toLowerCase();
    const isDhaka = district.includes('dhaka');
    return sendJson(res, 200, {
      success: true,
      data: isDhaka
        ? [
            { code: 'INSIDE_DHAKA_STD', name: 'Inside Dhaka Standard', charge: '80.00', estimatedDays: '1-2 business days', isFree: false },
            { code: 'INSIDE_DHAKA_EXP', name: 'Inside Dhaka Express', charge: '150.00', estimatedDays: 'Same day / Next day', isFree: false },
          ]
        : [
            { code: 'OUTSIDE_DHAKA_STD', name: 'Outside Dhaka Standard', charge: '150.00', estimatedDays: '3-5 business days', isFree: false },
          ],
    });
  }

  // --- CHECKOUT SESSIONS ---
  if (p === '/api/v1/checkout/sessions' && method === 'POST') {
    const { rec } = getOrCreateCartRecord(req);
    const cartDto = buildCartDto(rec, catalogProducts);
    if (cartDto.items.length === 0) {
      return sendJson(res, 400, { success: false, message: 'Cart is empty.' });
    }
    for (const existing of p6.sessionsById.values()) {
      if (existing.cartKey === rec.guestToken && existing.status !== 'CONVERTED') {
        return sendJson(res, 200, { success: true, data: serializeSession(existing) }, {
          'Set-Cookie': `diano_checkout_secret=${existing.guestSecret}; HttpOnly; Path=/; SameSite=Lax`,
          'x-checkout-secret': existing.guestSecret,
        });
      }
    }
    p6.seq += 1;
    const sessionId = `chk-${p6.seq}`;
    const secret = `chk-secret-${p6.seq}`;
    const session = {
      sessionId,
      guestSecret: secret,
      cartKey: rec.guestToken,
      status: 'ACTIVE',
      isGuest: !req.headers.authorization,
      expiresAt: new Date(Date.now() + 2 * 60 * 60 * 1000).toISOString(),
      lastCompletedStep: null,
      items: cartDto.items.map((i) => ({
        variantId: i.variantId,
        name: i.name,
        sku: i.sku,
        price: i.price,
        quantity: i.quantity,
        lineTotal: i.lineTotal,
        thumbnailUrl: i.thumbnailUrl,
      })),
      customerInfo: null,
      shippingAddress: null,
      deliveryMethod: null,
      paymentMethod: 'COD',
      couponCode: null,
      shippingCharge: '0.00',
      discount: '0.00',
      totals: {
        subtotal: cartDto.totals.subtotal,
        shippingCharge: '0.00',
        discount: '0.00',
        tax: '0.00',
        grandTotal: cartDto.totals.subtotal,
      },
    };
    p6.sessionsById.set(sessionId, session);
    return sendJson(res, 201, { success: true, data: serializeSession(session) }, {
      'Set-Cookie': `diano_checkout_secret=${secret}; HttpOnly; Path=/; SameSite=Lax`,
      'x-checkout-secret': secret,
    });
  }

  if (p.startsWith('/api/v1/checkout/sessions/')) {
    const rest = p.slice('/api/v1/checkout/sessions/'.length);
    const [sessionId, sub] = rest.split('/');
    const session = p6.sessionsById.get(sessionId);
    if (!session) {
      return sendJson(res, 404, { success: false, message: 'Checkout session not found.' });
    }
    if (scenario.mode === 'session-expired') {
      return sendJson(res, 410, { success: false, message: 'Checkout session has expired.' });
    }
    if (!sub && method === 'GET') {
      return sendJson(res, 200, { success: true, data: serializeSession(session) });
    }
    if (sub === 'customer-info' && method === 'PATCH') {
      const body = await readJson(req);
      session.customerInfo = {
        name: String(body.name ?? ''),
        phone: String(body.phone ?? ''),
        email: body.email ? String(body.email) : undefined,
        consentForRecovery: Boolean(body.consentForRecovery),
      };
      session.lastCompletedStep = 'customer_info';
      return sendJson(res, 200, { success: true, data: serializeSession(session) });
    }
    if (sub === 'shipping-info' && method === 'PATCH') {
      const body = await readJson(req);
      session.shippingAddress = {
        address: String(body.address ?? ''),
        district: String(body.district ?? ''),
        area: String(body.area ?? ''),
      };
      session.lastCompletedStep = 'shipping_info';
      return sendJson(res, 200, { success: true, data: serializeSession(session) });
    }
    if (sub === 'delivery-method' && method === 'PATCH') {
      const body = await readJson(req);
      const code = String(body.code ?? 'INSIDE_DHAKA_STD');
      const charge = code.includes('EXP') || code.includes('OUTSIDE') ? '150.00' : '80.00';
      session.deliveryMethod = {
        code,
        name: code.includes('OUTSIDE')
          ? 'Outside Dhaka Standard'
          : code.includes('EXP')
            ? 'Inside Dhaka Express'
            : 'Inside Dhaka Standard',
        estimatedDays: code.includes('OUTSIDE') ? '3-5 business days' : '1-2 business days',
      };
      session.shippingCharge = charge;
      recomputeSessionTotals(session);
      session.lastCompletedStep = 'delivery_method';
      return sendJson(res, 200, { success: true, data: serializeSession(session) });
    }
    if (sub === 'payment-method' && method === 'PATCH') {
      const body = await readJson(req);
      session.paymentMethod = body.provider === 'SSLCOMMERZ' ? 'SSLCOMMERZ' : 'COD';
      session.lastCompletedStep = 'payment_method';
      return sendJson(res, 200, { success: true, data: serializeSession(session) });
    }
    if (sub === 'coupon' && method === 'POST') {
      const body = await readJson(req);
      const code = String(body.code ?? '').trim().toUpperCase();
      if (code === 'EXPIRED') {
        return sendJson(res, 400, { success: false, message: 'This coupon has expired.' });
      }
      if (code !== 'SAVE10' && code !== 'FLAT200') {
        return sendJson(res, 404, { success: false, message: 'Invalid coupon code.' });
      }
      session.couponCode = code;
      recomputeSessionTotals(session);
      return sendJson(res, 200, {
        success: true,
        data: { couponCode: code, discountAmount: session.totals.discount, session: serializeSession(session) },
      });
    }
    if (sub === 'coupon' && method === 'DELETE') {
      session.couponCode = null;
      recomputeSessionTotals(session);
      return sendJson(res, 200, { success: true, data: { session: serializeSession(session) } });
    }
    if (sub === 'events' && method === 'POST') {
      return sendJson(res, 201, { success: true, data: { recorded: true } });
    }
  }

  // --- PLACE ORDER (POST /api/v1/orders with Idempotency-Key) ---
  if (p === '/api/v1/orders' && method === 'POST') {
    const idempKey = String(req.headers['idempotency-key'] ?? '').trim();
    if (!idempKey) {
      return sendJson(res, 400, { success: false, message: 'Idempotency-Key header is required' });
    }
    if (scenario.mode === 'order-stock-conflict') {
      return sendJson(res, 409, {
        success: false,
        message: 'One or more items went out of stock. Please review your cart.',
      });
    }
    if (scenario.mode === 'order-validation-error') {
      return sendJson(res, 422, {
        success: false,
        message: 'Order validation failed',
        errors: [{ field: 'customerNotes', message: 'Notes contain unsupported characters' }],
      });
    }

    const existingOrderId = p6.idempotencyMap.get(idempKey);
    if (existingOrderId && p6.ordersById.has(existingOrderId)) {
      return sendJson(res, 200, {
        success: true,
        message: 'Order retrieved successfully (idempotent)',
        data: p6.ordersById.get(existingOrderId),
      });
    }

    const body = await readJson(req);
    const session = p6.sessionsById.get(String(body.checkoutSessionId ?? ''));
    if (!session) {
      return sendJson(res, 404, { success: false, message: 'Checkout session not found.' });
    }
    if (session.status === 'CONVERTED') {
      return sendJson(res, 409, {
        success: false,
        message: 'Checkout session has already been converted to an order.',
      });
    }

    p6.seq += 1;
    const orderId = `ord-live-${p6.seq}`;
    const orderNumber = `DNO-2026-${p6.seq}`;
    const order = {
      id: orderId,
      orderNumber,
      status: 'PENDING',
      paymentMethod: session.paymentMethod ?? 'COD',
      paymentStatus: 'PENDING',
      subtotal: session.totals.subtotal,
      shippingFee: session.totals.shippingCharge,
      discountAmount: session.totals.discount,
      totalAmount: session.totals.grandTotal,
      grandTotal: session.totals.grandTotal,
      items: session.items,
      createdAt: new Date().toISOString(),
    };
    p6.ordersById.set(orderId, order);
    p6.idempotencyMap.set(idempKey, orderId);
    session.status = 'CONVERTED';
    p6.paymentsByOrderId.set(orderId, {
      orderId,
      orderNumber,
      orderStatus: 'PENDING',
      paymentStatus: 'PENDING',
      payments: [],
    });

    // Clear cart after order placed
    const cartRec = p6.cartsByKey.get(session.cartKey);
    if (cartRec) cartRec.items = [];

    return sendJson(res, 201, { success: true, data: order });
  }

  // --- PAYMENTS ---
  if (p === '/api/v1/payments/initiate' && method === 'POST') {
    const body = await readJson(req);
    const orderId = String(body.orderId ?? '');
    const order = p6.ordersById.get(orderId);
    if (!order) {
      return sendJson(res, 404, { success: false, message: 'Order not found' });
    }
    const tranId = `${order.orderNumber}-P1-MOCK`;
    const origin = req.headers.origin || 'http://127.0.0.1:3005';
    return sendJson(res, 200, {
      success: true,
      data: {
        paymentId: `pay-${orderId}`,
        transactionId: tranId,
        gatewayUrl: `http://127.0.0.1:4010/mock-gateway/sslcommerz?orderId=${encodeURIComponent(orderId)}&tranId=${encodeURIComponent(tranId)}&returnOrigin=${encodeURIComponent(origin)}`,
      },
    });
  }

  if (p.startsWith('/api/v1/payments/') && p.endsWith('/status') && method === 'GET') {
    const orderId = decodeURIComponent(
      p.slice('/api/v1/payments/'.length, -'/status'.length)
    );
    const mode = scenario.mode;
    const base = p6.paymentsByOrderId.get(orderId) ?? {
      orderId,
      orderNumber: `DNO-2026-MOCK`,
      orderStatus: 'PENDING',
      paymentStatus: 'PAID',
      payments: [],
    };
    if (mode === 'payment-failed') {
      return sendJson(res, 200, {
        success: true,
        data: { ...base, orderStatus: 'PENDING', paymentStatus: 'FAILED' },
      });
    }
    if (mode === 'payment-cancelled') {
      return sendJson(res, 200, {
        success: true,
        data: { ...base, orderStatus: 'PENDING', paymentStatus: 'CANCELLED' },
      });
    }
    if (mode === 'payment-pending') {
      return sendJson(res, 200, {
        success: true,
        data: { ...base, orderStatus: 'PENDING', paymentStatus: 'PENDING' },
      });
    }
    return sendJson(res, 200, {
      success: true,
      data: { ...base, orderStatus: 'CONFIRMED', paymentStatus: 'PAID' },
    });
  }

  return false;
}

