const { masterPrisma: prisma } = require('../config/db');
const { toApi } = require('../utils/toApi');
const { publicTenant } = require('../utils/publicSettings');
const { studentWhere } = require('../utils/studentQuery');
const asyncHandler = require('../utils/asyncHandler');

const listTenants = asyncHandler(async (req, res) => {
  const q = String(req.query.q || '').trim().toLowerCase();
  const status = String(req.query.status || '').trim();
  const tenants = await prisma.tenant.findMany({ orderBy: { createdAt: 'desc' } });
  const enriched = await Promise.all(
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
      };
    })
  );

  let filtered = enriched;
  if (status) filtered = filtered.filter((t) => t.status === status);
  if (q) {
    filtered = filtered.filter((t) => {
      const hay = [
        t.name,
        t.slug,
        t.businessCategory,
        t.owner?.name,
        t.owner?.email,
        t.owner?.mobile,
        t.subscription?.plan?.name,
        t.subscription?.status,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return hay.includes(q);
    });
  }

  res.json({ tenants: filtered });
});

const updateTenantStatus = asyncHandler(async (req, res) => {
  const existing = await prisma.tenant.findUnique({ where: { id: req.params.id } });
  if (!existing) {
    res.status(404);
    throw new Error('Tenant not found');
  }
  const tenant = req.body.status
    ? await prisma.tenant.update({
        where: { id: existing.id },
        data: { status: req.body.status },
      })
    : existing;
  res.json({ tenant: publicTenant(tenant) });
});

const platformStats = asyncHandler(async (req, res) => {
  const now = new Date();
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
  const weekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
  const in7Days = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);

  const [
    tenants,
    users,
    activeTenants,
    suspendedTenants,
    invoicesPaid,
    invoicesPending,
    revenueMonth,
    auditCount,
    students,
    paymentsCollected,
    newTenantsWeek,
    newUsersWeek,
    subscriptions,
  ] = await Promise.all([
    prisma.tenant.count(),
    prisma.user.count(),
    prisma.tenant.count({ where: { status: 'active' } }),
    prisma.tenant.count({ where: { status: 'suspended' } }),
    prisma.invoice.aggregate({
      where: { status: 'paid' },
      _sum: { amount: true },
      _count: { _all: true },
    }),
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
    prisma.auditLog.count(),
    prisma.student.count({ where: { deletedAt: null } }),
    prisma.payment.aggregate({
      where: { status: 'paid' },
      _sum: { amount: true },
      _count: { _all: true },
    }),
    prisma.tenant.count({ where: { createdAt: { gte: weekAgo } } }),
    prisma.user.count({ where: { createdAt: { gte: weekAgo } } }),
    prisma.subscription.findMany({ include: { plan: true } }),
  ]);

  const byPlan = {};
  const byStatus = {};
  for (const s of subscriptions) {
    const planName = s.plan?.name || s.plan?.code || 'Unknown';
    byPlan[planName] = (byPlan[planName] || 0) + 1;
    byStatus[s.status] = (byStatus[s.status] || 0) + 1;
  }

  const trialsExpiring = await prisma.tenant.findMany({
    where: {
      trialEndsAt: { gte: now, lte: in7Days },
      status: 'active',
    },
    orderBy: { trialEndsAt: 'asc' },
    take: 20,
    select: { id: true, name: true, slug: true, trialEndsAt: true, status: true },
  });

  res.json({
    tenants,
    users,
    activeTenants,
    suspendedTenants,
    paidInvoiceCount: invoicesPaid._count?._all || 0,
    revenue: invoicesPaid._sum?.amount || 0,
    pendingInvoiceCount: invoicesPending._count?._all || 0,
    pendingAmount: invoicesPending._sum?.amount || 0,
    revenueThisMonth: revenueMonth._sum?.amount || 0,
    paidThisMonth: revenueMonth._count?._all || 0,
    auditCount,
    students,
    centreFeeCollected: paymentsCollected._sum?.amount || 0,
    centreFeePaidCount: paymentsCollected._count?._all || 0,
    newTenantsWeek,
    newUsersWeek,
    byPlan,
    byStatus,
    trialsExpiring: toApi(trialsExpiring),
  });
});

const platformOverview = asyncHandler(async (req, res) => {
  const now = new Date();
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
  const weekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
  const in7Days = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);

  const [
    tenantsRes,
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
    paymentsCollected,
    newTenantsWeek,
    newUsersWeek,
    subscriptions,
    trialsExpiring,
  ] = await Promise.all([
    listTenantsData(),
    prisma.invoice.findMany({
      orderBy: { createdAt: 'desc' },
      take: 40,
      include: {
        tenant: { select: { id: true, name: true, slug: true } },
      },
    }),
    prisma.user.findMany({
      orderBy: { createdAt: 'desc' },
      take: 30,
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
    prisma.auditLog.findMany({
      orderBy: { createdAt: 'desc' },
      take: 40,
    }),
    prisma.tenant.count(),
    prisma.user.count(),
    prisma.tenant.count({ where: { status: 'active' } }),
    prisma.tenant.count({ where: { status: 'suspended' } }),
    prisma.invoice.aggregate({
      where: { status: 'paid' },
      _sum: { amount: true },
      _count: { _all: true },
    }),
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
    prisma.payment.aggregate({
      where: { status: 'paid' },
      _sum: { amount: true },
      _count: { _all: true },
    }),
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
      centreFeeCollected: paymentsCollected._sum?.amount || 0,
      centreFeePaidCount: paymentsCollected._count?._all || 0,
      newTenantsWeek,
      newUsersWeek,
      byPlan,
      byStatus,
      trialsExpiring: toApi(trialsExpiring),
    },
    tenants: tenantsRes,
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

async function listTenantsData() {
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
      };
    })
  );
}

const listAuditLogs = asyncHandler(async (req, res) => {
  const where = {};
  if (req.query.tenantId) where.tenantId = String(req.query.tenantId);
  const logs = await prisma.auditLog.findMany({
    where,
    orderBy: { createdAt: 'desc' },
    take: 100,
  });
  res.json({ logs: toApi(logs) });
});

module.exports = {
  listTenants,
  updateTenantStatus,
  platformStats,
  platformOverview,
  listAuditLogs,
};
