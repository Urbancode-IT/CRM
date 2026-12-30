const crypto = require('crypto');
const { masterPrisma: prisma } = require('../config/db');
const { toApi } = require('../utils/toApi');
const { publicTenant } = require('../utils/publicSettings');
const { studentWhere } = require('../utils/studentQuery');
const asyncHandler = require('../utils/asyncHandler');
const { readTenantSettings, writeTenantSettings } = require('../utils/tenantSettingsList');
const { writeAudit } = require('../utils/audit');
const {
  issueOwnerVaultToken,
  verifyOwnerVaultCredentials,
  isOwnerVaultConfigured,
} = require('../middleware/ownerVault');

function ymd(d = new Date()) {
  return new Date(d).toISOString().slice(0, 10);
}

function normalizeRent(raw = {}) {
  const payments = Array.isArray(raw.payments)
    ? raw.payments
        .map((p) => ({
          id: String(p.id || crypto.randomBytes(6).toString('hex')),
          amount: Number(p.amount) || 0,
          paidAt: p.paidAt ? String(p.paidAt) : ymd(),
          method: String(p.method || 'cash'),
          period: String(p.period || ''),
          note: String(p.note || '').slice(0, 300),
        }))
        .slice(0, 200)
    : [];

  const amount = Number(raw.amount) || 0;
  const nextDueDate = raw.nextDueDate ? String(raw.nextDueDate).slice(0, 10) : '';
  let status = String(raw.status || 'free');
  if (!['free', 'paid', 'due', 'overdue'].includes(status)) status = amount > 0 ? 'due' : 'free';

  if (amount > 0 && nextDueDate) {
    const today = ymd();
    if (status !== 'paid' && nextDueDate < today) status = 'overdue';
    else if (status === 'overdue' && nextDueDate >= today) status = 'due';
  }

  return {
    enabled: raw.enabled !== false && amount > 0,
    amount,
    currency: String(raw.currency || 'INR'),
    cycle: raw.cycle === 'yearly' ? 'yearly' : 'monthly',
    startDate: raw.startDate ? String(raw.startDate).slice(0, 10) : '',
    nextDueDate,
    status: amount > 0 ? status : 'free',
    notes: String(raw.notes || '').slice(0, 500),
    payments,
  };
}

function rentCollectedInMonth(rent, monthStartYmd) {
  return (rent.payments || [])
    .filter((p) => String(p.paidAt || '').slice(0, 7) === monthStartYmd.slice(0, 7))
    .reduce((sum, p) => sum + (Number(p.amount) || 0), 0);
}

function advanceDueDate(dueYmd, cycle) {
  if (!dueYmd) return ymd();
  const d = new Date(`${dueYmd}T00:00:00.000Z`);
  if (Number.isNaN(d.getTime())) return ymd();
  if (cycle === 'yearly') d.setUTCFullYear(d.getUTCFullYear() + 1);
  else d.setUTCMonth(d.getUTCMonth() + 1);
  return d.toISOString().slice(0, 10);
}

function buildRentSummary(tenants) {
  const month = ymd().slice(0, 7);
  let rentedCentres = 0;
  let dueCount = 0;
  let overdueCount = 0;
  let monthlyExpected = 0;
  let collectedThisMonth = 0;
  let overdueAmount = 0;

  for (const t of tenants) {
    const rent = t.rent || normalizeRent();
    if (!rent.enabled || !(rent.amount > 0)) continue;
    rentedCentres += 1;
    if (rent.cycle === 'monthly') monthlyExpected += rent.amount;
    else monthlyExpected += rent.amount / 12;
    collectedThisMonth += rentCollectedInMonth(rent, `${month}-01`);
    if (rent.status === 'overdue') {
      overdueCount += 1;
      overdueAmount += rent.amount;
    } else if (rent.status === 'due') {
      dueCount += 1;
    }
  }

  return {
    rentedCentres,
    dueCount,
    overdueCount,
    monthlyExpected: Math.round(monthlyExpected),
    collectedThisMonth,
    overdueAmount,
  };
}

async function listRentedTenants() {
  const tenants = await prisma.tenant.findMany({ orderBy: { createdAt: 'desc' } });
  return Promise.all(
    tenants.map(async (t) => {
      const [members, students, records, subscription, ownerMembership, paidInvoices] = await Promise.all([
        prisma.membership.count({ where: { tenantId: t.id, status: 'active' } }),
        prisma.student.count({ where: studentWhere({ tenantId: t.id }) }),
        prisma.record.count({ where: { tenantId: t.id } }),
        prisma.subscription.findUnique({
          where: { tenantId: t.id },
          include: { plan: true },
        }),
        prisma.membership.findFirst({
          where: { tenantId: t.id, role: 'owner', status: 'active' },
          include: { user: { select: { id: true, name: true, email: true, mobile: true, createdAt: true } } },
        }),
        prisma.invoice.aggregate({
          where: { tenantId: t.id, status: 'paid' },
          _sum: { amount: true },
          _count: { _all: true },
        }),
      ]);
      return {
        id: t.id,
        name: t.name,
        slug: t.slug,
        businessCategory: t.businessCategory,
        status: t.status,
        trialEndsAt: t.trialEndsAt,
        createdAt: t.createdAt,
        members,
        students,
        records,
        subscription: toApi(subscription),
        owner: ownerMembership?.user
          ? {
              id: ownerMembership.user.id,
              name: ownerMembership.user.name,
              email: ownerMembership.user.email,
              mobile: ownerMembership.user.mobile || '',
              createdAt: ownerMembership.user.createdAt,
            }
          : null,
        revenue: paidInvoices._sum?.amount || 0,
        paidInvoices: paidInvoices._count?._all || 0,
        rent: normalizeRent(t.settings?.rent || {}),
      };
    })
  );
}

const unlock = asyncHandler(async (req, res) => {
  if (!isOwnerVaultConfigured()) {
    res.status(503);
    throw new Error('Set OWNER_VAULT_EMAIL and OWNER_VAULT_PASSWORD in backend .env first');
  }

  const email = String(req.body?.email || '');
  const password = String(req.body?.password || '');
  const check = verifyOwnerVaultCredentials(email, password);
  if (!check.ok) {
    res.status(401);
    throw new Error('Wrong email or password');
  }

  const token = issueOwnerVaultToken(email);
  res.json({ token, expiresIn: process.env.OWNER_VAULT_TOKEN_EXPIRES_IN || '12h' });
});

const overview = asyncHandler(async (req, res) => {
  const now = new Date();
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
  const weekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
  const in7Days = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);

  const [
    tenants,
    invoices,
    recentUsers,
    recentLogs,
    tenantsCount,
    usersCount,
    activeTenants,
    suspendedTenants,
    invoicesPaid,
    invoicesPending,
    revenueMonth,
    students,
    newTenantsWeek,
    newUsersWeek,
    subscriptions,
    trialsExpiring,
  ] = await Promise.all([
    listRentedTenants(),
    prisma.invoice.findMany({
      orderBy: { createdAt: 'desc' },
      take: 40,
      include: { tenant: { select: { id: true, name: true, slug: true } } },
    }),
    prisma.user.findMany({
      orderBy: { createdAt: 'desc' },
      take: 40,
      select: {
        id: true,
        name: true,
        email: true,
        mobile: true,
        role: true,
        isSuperAdmin: true,
        createdAt: true,
        instituteName: true,
        memberships: {
          where: { status: 'active' },
          take: 3,
          select: {
            role: true,
            tenant: { select: { id: true, name: true, slug: true, status: true } },
          },
        },
      },
    }),
    prisma.auditLog.findMany({ orderBy: { createdAt: 'desc' }, take: 40 }),
    prisma.tenant.count(),
    prisma.user.count(),
    prisma.tenant.count({ where: { status: 'active' } }),
    prisma.tenant.count({ where: { status: 'suspended' } }),
    prisma.invoice.aggregate({ where: { status: 'paid' }, _sum: { amount: true }, _count: { _all: true } }),
    prisma.invoice.aggregate({
      where: { status: { in: ['pending', 'open', 'due'] } },
      _sum: { amount: true },
      _count: { _all: true },
    }),
    prisma.invoice.aggregate({
      where: { status: 'paid', paidAt: { gte: monthStart } },
      _sum: { amount: true },
      _count: { _all: true },
    }),
    prisma.student.count({ where: { deletedAt: null } }),
    prisma.tenant.count({ where: { createdAt: { gte: weekAgo } } }),
    prisma.user.count({ where: { createdAt: { gte: weekAgo } } }),
    prisma.subscription.findMany({ include: { plan: true } }),
    prisma.tenant.findMany({
      where: { trialEndsAt: { gte: now, lte: in7Days }, status: 'active' },
      orderBy: { trialEndsAt: 'asc' },
      take: 20,
      select: { id: true, name: true, slug: true, trialEndsAt: true, status: true },
    }),
  ]);

  const byPlan = {};
  const byStatus = {};
  for (const s of subscriptions) {
    const planName = s.plan?.name || s.plan?.code || 'Unknown';
    byPlan[planName] = (byPlan[planName] || 0) + 1;
    byStatus[s.status] = (byStatus[s.status] || 0) + 1;
  }

  const rent = buildRentSummary(tenants);

  res.json({
    stats: {
      tenants: tenantsCount,
      users: usersCount,
      activeTenants,
      suspendedTenants,
      paidInvoiceCount: invoicesPaid._count?._all || 0,
      revenue: invoicesPaid._sum?.amount || 0,
      pendingInvoiceCount: invoicesPending._count?._all || 0,
      pendingAmount: invoicesPending._sum?.amount || 0,
      revenueThisMonth: revenueMonth._sum?.amount || 0,
      paidThisMonth: revenueMonth._count?._all || 0,
      students,
      newTenantsWeek,
      newUsersWeek,
      byPlan,
      byStatus,
      trialsExpiring: toApi(trialsExpiring),
      rent,
    },
    tenants,
    invoices: invoices.map((inv) => ({
      id: inv.id,
      amount: inv.amount,
      currency: inv.currency,
      status: inv.status,
      description: inv.description,
      provider: inv.provider,
      paidAt: inv.paidAt,
      createdAt: inv.createdAt,
      tenant: inv.tenant,
    })),
    users: recentUsers.map((u) => ({
      id: u.id,
      name: u.name,
      email: u.email,
      mobile: u.mobile || '',
      role: u.role,
      isSuperAdmin: u.isSuperAdmin,
      createdAt: u.createdAt,
      instituteName: u.instituteName || '',
      workspaces: (u.memberships || []).map((m) => ({
        role: m.role,
        tenantId: m.tenant?.id,
        tenantName: m.tenant?.name,
        tenantSlug: m.tenant?.slug,
        tenantStatus: m.tenant?.status,
      })),
    })),
    logs: toApi(recentLogs),
  });
});

const updateTenantStatus = asyncHandler(async (req, res) => {
  const existing = await prisma.tenant.findUnique({ where: { id: req.params.id } });
  if (!existing) {
    res.status(404);
    throw new Error('Centre not found');
  }
  const status = String(req.body?.status || '').trim();
  if (!['active', 'suspended', 'pending_delete'].includes(status)) {
    res.status(400);
    throw new Error('Invalid status');
  }
  const tenant = await prisma.tenant.update({
    where: { id: existing.id },
    data: { status },
  });
  await writeAudit({
    tenantId: tenant.id,
    userId: null,
    action: 'owner_vault.tenant.status',
    entityType: 'Tenant',
    entityId: tenant.id,
    meta: { status },
  });
  res.json({ tenant: publicTenant(tenant) });
});

const updateTenantRent = asyncHandler(async (req, res) => {
  const tenant = await prisma.tenant.findUnique({ where: { id: req.params.id } });
  if (!tenant) {
    res.status(404);
    throw new Error('Centre not found');
  }

  const current = normalizeRent(tenant.settings?.rent || {});
  const body = req.body || {};
  const next = normalizeRent({
    ...current,
    enabled: body.enabled !== undefined ? Boolean(body.enabled) : current.enabled,
    amount: body.amount !== undefined ? body.amount : current.amount,
    currency: body.currency !== undefined ? body.currency : current.currency,
    cycle: body.cycle !== undefined ? body.cycle : current.cycle,
    startDate: body.startDate !== undefined ? body.startDate : current.startDate,
    nextDueDate: body.nextDueDate !== undefined ? body.nextDueDate : current.nextDueDate,
    status: body.status !== undefined ? body.status : current.status,
    notes: body.notes !== undefined ? body.notes : current.notes,
    payments: current.payments,
  });

  const { settings } = await readTenantSettings(prisma, tenant.id);
  settings.rent = next;
  const updated = await writeTenantSettings(prisma, tenant.id, settings);

  await writeAudit({
    tenantId: tenant.id,
    userId: null,
    action: 'owner_vault.rent.update',
    entityType: 'Tenant',
    entityId: tenant.id,
    meta: { amount: next.amount, cycle: next.cycle, status: next.status, nextDueDate: next.nextDueDate },
  });

  res.json({ rent: next, tenant: publicTenant(updated) });
});

const recordTenantRentPayment = asyncHandler(async (req, res) => {
  const tenant = await prisma.tenant.findUnique({ where: { id: req.params.id } });
  if (!tenant) {
    res.status(404);
    throw new Error('Centre not found');
  }

  const current = normalizeRent(tenant.settings?.rent || {});
  if (!(current.amount > 0)) {
    res.status(400);
    throw new Error('Set rent amount first');
  }

  const amount = Number(req.body.amount != null ? req.body.amount : current.amount) || current.amount;
  const paidAt = req.body.paidAt ? String(req.body.paidAt).slice(0, 10) : ymd();
  const method = String(req.body.method || 'upi');
  const note = String(req.body.note || '').slice(0, 300);
  const period = String(req.body.period || current.nextDueDate || paidAt);

  const payment = {
    id: crypto.randomBytes(6).toString('hex'),
    amount,
    paidAt,
    method,
    period,
    note,
  };

  const nextDueDate =
    req.body.advanceDue === false
      ? current.nextDueDate
      : advanceDueDate(current.nextDueDate || paidAt, current.cycle);

  const next = normalizeRent({
    ...current,
    status: 'paid',
    nextDueDate,
    payments: [payment, ...current.payments],
  });

  const { settings } = await readTenantSettings(prisma, tenant.id);
  settings.rent = next;
  await writeTenantSettings(prisma, tenant.id, settings);

  await writeAudit({
    tenantId: tenant.id,
    userId: null,
    action: 'owner_vault.rent.payment',
    entityType: 'Tenant',
    entityId: tenant.id,
    meta: { amount, paidAt, method, nextDueDate },
  });

  res.json({ rent: next, payment, message: 'Rent payment recorded' });
});

module.exports = {
  unlock,
  overview,
  updateTenantStatus,
  updateTenantRent,
  recordTenantRentPayment,
};
