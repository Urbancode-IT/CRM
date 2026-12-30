const { masterPrisma: prisma } = require('../config/db');
const { toApi, toApiList } = require('../utils/toApi');
const asyncHandler = require('../utils/asyncHandler');
const { ensurePlans } = require('../services/tenantBootstrap');
const { applyPlanModulesToTenant } = require('../services/platformBootstrap');
const { writeAudit } = require('../utils/audit');
const {
  listProviders,
  resolveProvider,
  createRazorpayOrder,
  createCashfreeOrder,
  verifyRazorpaySignature,
  verifyRazorpayWebhook,
  verifyCashfreeWebhook,
  verifyCashfreePaid,
  devBillingAllowed,
} = require('../services/paymentProviders');

const INVOICE_WRITABLE_FIELDS = [
  'amount',
  'currency',
  'status',
  'description',
  'provider',
  'razorpayOrderId',
  'razorpayPaymentId',
  'cashfreeOrderId',
  'cashfreePaymentId',
  'cashfreePaymentSessionId',
  'couponCode',
  'discountAmount',
  'paidAt',
  'subscriptionId',
];

/** Persist the in-memory invoice (plain Prisma row) back to the database. */
async function saveInvoice(invoice) {
  const data = {};
  INVOICE_WRITABLE_FIELDS.forEach((key) => {
    if (invoice[key] !== undefined) data[key] = invoice[key];
  });
  const saved = await prisma.invoice.update({ where: { id: invoice.id }, data });
  Object.assign(invoice, saved);
  return invoice;
}

function userIdOf(user) {
  return user?.id ?? user?._id ?? null;
}

async function applyCoupon(plan, amount, couponCode) {
  if (!couponCode) return { amount, discountAmount: 0, couponCode: '' };
  const coupon = await prisma.coupon.findFirst({
    where: {
      code: String(couponCode).toUpperCase().trim(),
      isActive: true,
    },
  });
  if (!coupon) {
    const err = new Error('Invalid coupon code');
    err.statusCode = 400;
    throw err;
  }
  const now = new Date();
  if (coupon.validFrom && coupon.validFrom > now) {
    const err = new Error('Coupon not yet valid');
    err.statusCode = 400;
    throw err;
  }
  if (coupon.validUntil && coupon.validUntil < now) {
    const err = new Error('Coupon expired');
    err.statusCode = 400;
    throw err;
  }
  if (coupon.maxRedemptions && coupon.redeemedCount >= coupon.maxRedemptions) {
    const err = new Error('Coupon redemption limit reached');
    err.statusCode = 400;
    throw err;
  }
  if (coupon.planCodes?.length && !coupon.planCodes.includes(plan.code)) {
    const err = new Error('Coupon not valid for this plan');
    err.statusCode = 400;
    throw err;
  }
  let discountAmount = Number(coupon.discountAmount || 0);
  if (coupon.discountPercent) {
    discountAmount += (amount * Number(coupon.discountPercent)) / 100;
  }
  discountAmount = Math.min(amount, Math.round(discountAmount * 100) / 100);
  return {
    amount: Math.max(0, amount - discountAmount),
    discountAmount,
    couponCode: coupon.code,
    coupon,
  };
}

const getPaymentProviders = asyncHandler(async (_req, res) => {
  res.json(listProviders());
});

const listPlans = asyncHandler(async (req, res) => {
  await ensurePlans();
  const plans = await prisma.plan.findMany({
    where: { isActive: true },
    orderBy: { sortOrder: 'asc' },
  });
  // Zero-price plans (Custom) are assigned by the platform, not bought here.
  const sellable = plans.filter((p) => p.code === 'trial' || p.priceMonthly > 0 || p.priceYearly > 0);
  res.json({ plans: toApiList(sellable) });
});

const getSubscription = asyncHandler(async (req, res) => {
  const subscription = await prisma.subscription.findUnique({
    where: { tenantId: req.tenantId },
    include: { plan: true },
  });
  const invoices = await prisma.invoice.findMany({
    where: { tenantId: req.tenantId },
    orderBy: { createdAt: 'desc' },
    take: 20,
  });
  res.json({ subscription: toApi(subscription), invoices: toApiList(invoices) });
});

function periodEnd(cycle, from = new Date()) {
  const end = new Date(from);
  const day = end.getDate();
  if (cycle === 'yearly') end.setFullYear(end.getFullYear() + 1);
  else end.setMonth(end.getMonth() + 1);
  // 31 Jan + 1 month must be the end of February, not March.
  if (end.getDate() !== day) end.setDate(0);
  return end;
}

function normalizeCycle(cycle) {
  return cycle === 'yearly' ? 'yearly' : 'monthly';
}

function httpError(statusCode, message) {
  const err = new Error(message);
  err.statusCode = statusCode;
  return err;
}

async function priceFor(plan, billingCycle, couponCode) {
  const baseAmount = billingCycle === 'yearly' ? plan.priceYearly : plan.priceMonthly;
  if (!(baseAmount > 0)) throw httpError(400, 'Contact support to move to this plan');
  return { baseAmount, ...(await applyCoupon(plan, baseAmount, couponCode)) };
}

/** What was bought is fixed on the invoice at checkout: "Basic (monthly) [basic]". */
function invoiceDescription(plan, billingCycle, couponCode) {
  return `${plan.name} (${billingCycle}) [${plan.code}]${couponCode ? ` · ${couponCode}` : ''}`;
}

async function purchasedPlan(invoice) {
  const tagged = /^.*\((monthly|yearly)\) \[([^\]]+)\]/.exec(invoice.description);
  if (tagged) {
    const plan = await prisma.plan.findUnique({ where: { code: tagged[2] } });
    if (plan) return { plan, billingCycle: tagged[1] };
  }
  // Invoices opened before the tag existed carry only the plan name.
  const legacy = /^(.*) \((monthly|yearly)\)/.exec(invoice.description);
  const plan = legacy ? await prisma.plan.findFirst({ where: { name: legacy[1] } }) : null;
  if (!plan) throw httpError(400, 'This invoice does not match a plan. Start checkout again.');
  return { plan, billingCycle: legacy[2] };
}

/**
 * Mark a verified invoice as paid and activate what it was opened for.
 * Browser confirm and gateway webhook can both arrive; only the first one counts.
 */
async function settleInvoice(invoice, { provider, paymentId, userId = null }) {
  const { tenantId } = invoice;
  const { plan, billingCycle } = await purchasedPlan(invoice);
  const now = new Date();

  const result = await prisma.$transaction(async (tx) => {
    const claimed = await tx.invoice.updateMany({
      where: { id: invoice.id, status: { not: 'paid' } },
      data: {
        status: 'paid',
        paidAt: now,
        provider,
        ...(provider === 'razorpay' && paymentId ? { razorpayPaymentId: paymentId } : {}),
        ...(provider === 'cashfree' && paymentId ? { cashfreePaymentId: paymentId } : {}),
      },
    });
    if (!claimed.count) return null;

    if (invoice.couponCode) {
      await tx.coupon.updateMany({
        where: { code: invoice.couponCode },
        data: { redeemedCount: { increment: 1 } },
      });
    }

    const previous = await tx.subscription.findUnique({ where: { tenantId } });
    // Renewing the same plan early keeps the days that are already paid for.
    const renewal =
      previous?.status === 'active' &&
      previous.planId === plan.id &&
      previous.currentPeriodEnd > now;
    const data = {
      planId: plan.id,
      status: 'active',
      billingCycle,
      currentPeriodStart: renewal ? previous.currentPeriodStart : now,
      currentPeriodEnd: periodEnd(billingCycle, renewal ? previous.currentPeriodEnd : now),
      cancelAtPeriodEnd: false,
    };
    const subscription = await tx.subscription.upsert({
      where: { tenantId },
      create: { tenantId, ...data },
      update: data,
    });
    await tx.invoice.update({
      where: { id: invoice.id },
      data: { subscriptionId: subscription.id },
    });
    return { subscription, planChanged: previous?.planId !== plan.id };
  });
  if (!result) return;

  await applyPlanModulesToTenant(tenantId, plan.id, {
    keepOverrides: true,
    disableOthers: result.planChanged,
  });
  await writeAudit({
    tenantId,
    userId,
    action: 'billing.confirm',
    entityType: 'Subscription',
    entityId: result.subscription.id,
    meta: { planCode: plan.code, billingCycle, provider, invoiceId: invoice.id },
  });
}

async function billingState(tenantId, invoiceId) {
  const [subscription, invoice] = await Promise.all([
    prisma.subscription.findUnique({ where: { tenantId }, include: { plan: true } }),
    prisma.invoice.findUnique({ where: { id: invoiceId } }),
  ]);
  return { subscription: toApi(subscription), invoice: toApi(invoice) };
}

/** Ask Cashfree itself; the browser and the webhook body are only hints. */
async function checkCashfreeInvoice(invoice) {
  const { paid, order, paymentId } = await verifyCashfreePaid(invoice.cashfreeOrderId);
  if (!paid) {
    throw httpError(400, `Cashfree payment not completed (status: ${order?.order_status || 'unknown'})`);
  }
  if (
    Math.abs(Number(order.order_amount) - invoice.amount) > 0.01 ||
    String(order.order_currency || 'INR') !== invoice.currency
  ) {
    throw httpError(400, 'Cashfree payment does not match this invoice');
  }
  return paymentId;
}

const createCheckout = asyncHandler(async (req, res) => {
  const {
    planCode,
    provider: requestedProvider,
    couponCode,
  } = req.body;
  const billingCycle = normalizeCycle(req.body.billingCycle);
  const plan = await prisma.plan.findFirst({ where: { code: planCode, isActive: true } });
  if (!plan || plan.code === 'trial') {
    res.status(400);
    throw new Error('Invalid plan');
  }

  const priced = await priceFor(plan, billingCycle, couponCode);
  const amount = Math.round(priced.amount * 100) / 100;
  // A coupon that covers the whole price leaves nothing for a gateway to charge.
  const provider = amount > 0 ? resolveProvider(requestedProvider) : 'coupon';

  const invoice = await prisma.invoice.create({
    data: {
      tenantId: req.tenantId,
      amount,
      currency: plan.currency || 'INR',
      status: 'pending',
      description: invoiceDescription(plan, billingCycle, priced.couponCode),
      provider,
      couponCode: priced.couponCode,
      discountAmount: priced.discountAmount,
    },
  });

  if (provider === 'coupon') {
    await settleInvoice(invoice, { provider, userId: userIdOf(req.user) });
    return res.json({
      mode: 'free',
      provider,
      invoiceId: invoice.id,
      amount,
      ...(await billingState(req.tenantId, invoice.id)),
    });
  }

  if (provider === 'dev') {
    invoice.razorpayOrderId = `dev_order_${invoice.id}`;
    await saveInvoice(invoice);
    return res.json({
      mode: 'dev',
      provider: 'dev',
      invoiceId: invoice.id,
      orderId: invoice.razorpayOrderId,
      amount,
      currency: invoice.currency,
      message: 'No payment gateway configured — use confirm to simulate payment',
    });
  }

  if (provider === 'razorpay') {
    try {
      const order = await createRazorpayOrder({
        amount,
        currency: invoice.currency,
        receipt: String(invoice.id),
        notes: { tenantId: String(req.tenantId), planCode, billingCycle },
      });
      invoice.razorpayOrderId = order.orderId;
      await saveInvoice(invoice);
      return res.json({
        ...order,
        provider: 'razorpay',
        invoiceId: invoice.id,
        planCode,
        billingCycle,
      });
    } catch (err) {
      res.status(err.statusCode || 502);
      throw err;
    }
  }

  // Cashfree
  const clientUrl = (process.env.CLIENT_URL || 'http://localhost:5173').replace(/\/$/, '');
  const orderId = `inv_${invoice.id}`;
  try {
    const order = await createCashfreeOrder({
      orderId,
      amount,
      currency: invoice.currency,
      customer: {
        id: userIdOf(req.user),
        name: req.user.name || req.user.displayName || 'Customer',
        email: req.user.email,
        phone: req.user.mobile,
      },
      returnUrl: `${clientUrl}/app/billing?cf_order_id={order_id}`,
      notes: {
        tenantId: req.tenantId,
        planCode,
        billingCycle,
        invoiceId: invoice.id,
        description: invoice.description,
      },
    });
    invoice.cashfreeOrderId = order.orderId;
    invoice.cashfreePaymentSessionId = order.paymentSessionId || '';
    await saveInvoice(invoice);
    return res.json({
      ...order,
      provider: 'cashfree',
      invoiceId: invoice.id,
      planCode,
      billingCycle,
    });
  } catch (err) {
    res.status(err.statusCode || 502);
    throw err;
  }
});

const confirmPayment = asyncHandler(async (req, res) => {
  const { invoiceId, razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body;

  const invoice = invoiceId
    ? await prisma.invoice.findFirst({
        where: { id: String(invoiceId), tenantId: req.tenantId },
      })
    : null;
  if (!invoice) throw httpError(404, 'Invoice not found');

  // Plan, cycle, amount and gateway all come from the invoice; the request only proves payment.
  if (invoice.status !== 'paid') {
    const { provider } = invoice;
    let paymentId = '';
    if (provider === 'razorpay') {
      if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
        throw httpError(400, 'Razorpay payment verification details required');
      }
      const valid =
        razorpay_order_id === invoice.razorpayOrderId &&
        verifyRazorpaySignature({
          orderId: invoice.razorpayOrderId,
          paymentId: razorpay_payment_id,
          signature: razorpay_signature,
        });
      if (!valid) throw httpError(400, 'Invalid Razorpay payment signature');
      paymentId = String(razorpay_payment_id);
    } else if (provider === 'cashfree') {
      if (!invoice.cashfreeOrderId) throw httpError(400, 'Cashfree order id required');
      paymentId = await checkCashfreeInvoice(invoice);
    } else if (provider !== 'dev' || !devBillingAllowed()) {
      throw httpError(400, 'Payment verification details required');
    }
    await settleInvoice(invoice, { provider, paymentId, userId: userIdOf(req.user) });
  }

  res.json(await billingState(req.tenantId, invoice.id));
});

/**
 * Gateway callbacks: activate the plan even when the customer closes the browser after paying.
 * Unknown orders and other events are acknowledged so the gateway stops retrying them.
 */
const razorpayWebhook = asyncHandler(async (req, res) => {
  if (!verifyRazorpayWebhook(req.rawBody, req.get('x-razorpay-signature'))) {
    throw httpError(400, 'Invalid webhook signature');
  }
  const payment = req.body?.payload?.payment?.entity;
  if (['payment.captured', 'order.paid'].includes(req.body?.event) && payment?.order_id) {
    const invoice = await prisma.invoice.findFirst({
      where: { razorpayOrderId: String(payment.order_id), provider: 'razorpay' },
    });
    const matches =
      invoice &&
      Number(payment.amount) === Math.round(invoice.amount * 100) &&
      payment.currency === invoice.currency;
    if (matches) await settleInvoice(invoice, { provider: 'razorpay', paymentId: String(payment.id) });
  }
  res.json({ ok: true });
});

const cashfreeWebhook = asyncHandler(async (req, res) => {
  const signed = verifyCashfreeWebhook(
    req.rawBody,
    req.get('x-webhook-timestamp'),
    req.get('x-webhook-signature')
  );
  if (!signed) throw httpError(400, 'Invalid webhook signature');
  const orderId = req.body?.data?.order?.order_id;
  if (req.body?.type === 'PAYMENT_SUCCESS_WEBHOOK' && orderId) {
    const invoice = await prisma.invoice.findFirst({
      where: { cashfreeOrderId: String(orderId), provider: 'cashfree' },
    });
    if (invoice && invoice.status !== 'paid') {
      const paymentId = await checkCashfreeInvoice(invoice);
      await settleInvoice(invoice, { provider: 'cashfree', paymentId });
    }
  }
  res.json({ ok: true });
});

const cancelSubscription = asyncHandler(async (req, res) => {
  const existing = await prisma.subscription.findUnique({ where: { tenantId: req.tenantId } });
  if (!existing) {
    res.status(404);
    throw new Error('Subscription not found');
  }
  const subscription = await prisma.subscription.update({
    where: { id: existing.id },
    data: { cancelAtPeriodEnd: true },
  });
  res.json({ subscription: toApi(subscription) });
});

const validateCoupon = asyncHandler(async (req, res) => {
  const plan = await prisma.plan.findFirst({
    where: { code: req.body.planCode, isActive: true },
  });
  if (!plan || plan.code === 'trial') {
    res.status(400);
    throw new Error('Invalid plan');
  }
  const priced = await priceFor(plan, normalizeCycle(req.body.billingCycle), req.body.couponCode);
  res.json({
    couponCode: priced.couponCode,
    discountAmount: priced.discountAmount,
    originalAmount: priced.baseAmount,
    amount: priced.amount,
  });
});

module.exports = {
  getPaymentProviders,
  listPlans,
  getSubscription,
  createCheckout,
  confirmPayment,
  razorpayWebhook,
  cashfreeWebhook,
  periodEnd,
  cancelSubscription,
  validateCoupon,
};
