const { prisma, masterPrisma } = require('../config/db');
const asyncHandler = require('../utils/asyncHandler');
const { studentWhere } = require('../utils/studentQuery');
const {
  newId,
  readTenantSettings,
  writeTenantSettings,
  asArray,
} = require('../utils/tenantSettingsList');

const listConsentForms = asyncHandler(async (req, res) => {
  const data = await readTenantSettings(prisma, req.tenantId);
  const clientBase = String(process.env.CLIENT_URL || 'http://localhost:5173').replace(/\/$/, '');
  const forms = asArray(data.settings.consentForms).map((f) => ({
    ...f,
    publicUrl: `${clientBase}/consent/${data.tenant.slug}/${f.id}`,
    signatureCount: asArray(data.settings.consentSignatures).filter((s) => s.formId === f.id).length,
  }));
  res.json({ forms, slug: data.tenant.slug });
});

const createConsentForm = asyncHandler(async (req, res) => {
  const title = String(req.body.title || '').trim();
  const body = String(req.body.body || '').trim();
  if (!title || !body) {
    res.status(400);
    throw new Error('Title and body required');
  }
  const data = await readTenantSettings(prisma, req.tenantId);
  const list = asArray(data.settings.consentForms);
  const item = {
    id: newId(),
    title,
    body,
    active: true,
    createdAt: new Date().toISOString(),
  };
  list.unshift(item);
  data.settings.consentForms = list.slice(0, 50);
  await writeTenantSettings(prisma, req.tenantId, data.settings);
  res.status(201).json(item);
});

const deleteConsentForm = asyncHandler(async (req, res) => {
  const data = await readTenantSettings(prisma, req.tenantId);
  data.settings.consentForms = asArray(data.settings.consentForms).filter((f) => f.id !== req.params.id);
  await writeTenantSettings(prisma, req.tenantId, data.settings);
  res.json({ ok: true });
});

const listConsentSignatures = asyncHandler(async (req, res) => {
  const data = await readTenantSettings(prisma, req.tenantId);
  let list = asArray(data.settings.consentSignatures);
  if (req.query.formId) list = list.filter((s) => s.formId === req.query.formId);
  list.sort((a, b) => new Date(b.signedAt || 0) - new Date(a.signedAt || 0));
  res.json({ signatures: list.slice(0, 200) });
});

const publicConsentMeta = asyncHandler(async (req, res) => {
  const slug = String(req.params.slug || '').toLowerCase();
  const formId = String(req.params.formId || '');
  const tenant = await masterPrisma.tenant.findFirst({
    where: { slug, status: { not: 'suspended' } },
    select: { id: true, name: true, settings: true },
  });
  if (!tenant) {
    res.status(404);
    throw new Error('Centre not found');
  }
  const form = asArray(tenant.settings?.consentForms).find((f) => f.id === formId && f.active !== false);
  if (!form) {
    res.status(404);
    throw new Error('Consent form not found');
  }
  res.json({ centre: tenant.name, form: { id: form.id, title: form.title, body: form.body } });
});

const publicConsentSign = asyncHandler(async (req, res) => {
  const slug = String(req.params.slug || '').toLowerCase();
  const formId = String(req.params.formId || '');
  const signerName = String(req.body.signerName || '').trim();
  const phone = String(req.body.phone || '').trim();
  if (!signerName) {
    res.status(400);
    throw new Error('Signer name required');
  }
  const tenant = await masterPrisma.tenant.findFirst({
    where: { slug, status: { not: 'suspended' } },
    select: { id: true, name: true, settings: true },
  });
  if (!tenant) {
    res.status(404);
    throw new Error('Centre not found');
  }
  const settings = tenant.settings && typeof tenant.settings === 'object' ? { ...tenant.settings } : {};
  const form = asArray(settings.consentForms).find((f) => f.id === formId && f.active !== false);
  if (!form) {
    res.status(404);
    throw new Error('Consent form not found');
  }
  const list = asArray(settings.consentSignatures);
  list.unshift({
    id: newId(),
    formId,
    formTitle: form.title,
    signerName,
    phone,
    studentName: String(req.body.studentName || '').trim(),
    signedAt: new Date().toISOString(),
  });
  settings.consentSignatures = list.slice(0, 1000);
  await writeTenantSettings(prisma, tenant.id, settings);
  res.status(201).json({ ok: true, message: 'Consent recorded' });
});

const listProgressNotes = asyncHandler(async (req, res) => {
  const data = await readTenantSettings(prisma, req.tenantId);
  let list = asArray(data.settings.progressNotes);
  if (req.query.studentId) list = list.filter((n) => n.studentId === req.query.studentId);
  list.sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));
  res.json({ notes: list.slice(0, 200) });
});

const createProgressNote = asyncHandler(async (req, res) => {
  const studentId = String(req.body.studentId || '').trim();
  const body = String(req.body.body || '').trim();
  if (!studentId || !body) {
    res.status(400);
    throw new Error('studentId and body required');
  }
  const student = await prisma.student.findFirst({
    where: studentWhere({ id: studentId, tenantId: req.tenantId }),
    select: { id: true, name: true },
  });
  if (!student) {
    res.status(404);
    throw new Error('Student not found');
  }
  const data = await readTenantSettings(prisma, req.tenantId);
  const list = asArray(data.settings.progressNotes);
  const item = {
    id: newId(),
    studentId: student.id,
    studentName: student.name,
    body,
    visibility: req.body.visibility === 'staff' ? 'staff' : 'parent',
    createdAt: new Date().toISOString(),
    createdBy: req.user?.name || '',
  };
  list.unshift(item);
  data.settings.progressNotes = list.slice(0, 500);
  await writeTenantSettings(prisma, req.tenantId, data.settings);
  res.status(201).json(item);
});

const deleteProgressNote = asyncHandler(async (req, res) => {
  const data = await readTenantSettings(prisma, req.tenantId);
  data.settings.progressNotes = asArray(data.settings.progressNotes).filter((n) => n.id !== req.params.id);
  await writeTenantSettings(prisma, req.tenantId, data.settings);
  res.json({ ok: true });
});

const listTransport = asyncHandler(async (req, res) => {
  const data = await readTenantSettings(prisma, req.tenantId);
  res.json({ routes: asArray(data.settings.transportRoutes) });
});

const saveTransportRoute = asyncHandler(async (req, res) => {
  const name = String(req.body.name || '').trim();
  if (!name) {
    res.status(400);
    throw new Error('Route name required');
  }
  const data = await readTenantSettings(prisma, req.tenantId);
  const list = asArray(data.settings.transportRoutes);
  let item;
  if (req.body.id) {
    const idx = list.findIndex((r) => r.id === req.body.id);
    if (idx < 0) {
      res.status(404);
      throw new Error('Route not found');
    }
    item = {
      ...list[idx],
      name,
      vehicle: String(req.body.vehicle || '').trim(),
      driverName: String(req.body.driverName || '').trim(),
      driverPhone: String(req.body.driverPhone || '').trim(),
      stops: String(req.body.stops || '').trim(),
      fee: Number(req.body.fee) || 0,
      updatedAt: new Date().toISOString(),
    };
    list[idx] = item;
  } else {
    item = {
      id: newId(),
      name,
      vehicle: String(req.body.vehicle || '').trim(),
      driverName: String(req.body.driverName || '').trim(),
      driverPhone: String(req.body.driverPhone || '').trim(),
      stops: String(req.body.stops || '').trim(),
      fee: Number(req.body.fee) || 0,
      createdAt: new Date().toISOString(),
    };
    list.unshift(item);
  }
  data.settings.transportRoutes = list.slice(0, 50);
  await writeTenantSettings(prisma, req.tenantId, data.settings);
  res.status(req.body.id ? 200 : 201).json(item);
});

const deleteTransportRoute = asyncHandler(async (req, res) => {
  const data = await readTenantSettings(prisma, req.tenantId);
  data.settings.transportRoutes = asArray(data.settings.transportRoutes).filter((r) => r.id !== req.params.id);
  await writeTenantSettings(prisma, req.tenantId, data.settings);
  res.json({ ok: true });
});

const listInventory = asyncHandler(async (req, res) => {
  const data = await readTenantSettings(prisma, req.tenantId);
  res.json({ items: asArray(data.settings.inventory) });
});

const saveInventoryItem = asyncHandler(async (req, res) => {
  const name = String(req.body.name || '').trim();
  if (!name) {
    res.status(400);
    throw new Error('Item name required');
  }
  const data = await readTenantSettings(prisma, req.tenantId);
  const list = asArray(data.settings.inventory);
  let item;
  if (req.body.id) {
    const idx = list.findIndex((i) => i.id === req.body.id);
    if (idx < 0) {
      res.status(404);
      throw new Error('Item not found');
    }
    item = {
      ...list[idx],
      name,
      sku: String(req.body.sku || '').trim(),
      qty: Number(req.body.qty) || 0,
      unit: String(req.body.unit || 'pcs').trim(),
      reorderAt: Number(req.body.reorderAt) || 0,
      updatedAt: new Date().toISOString(),
    };
    list[idx] = item;
  } else {
    item = {
      id: newId(),
      name,
      sku: String(req.body.sku || '').trim(),
      qty: Number(req.body.qty) || 0,
      unit: String(req.body.unit || 'pcs').trim(),
      reorderAt: Number(req.body.reorderAt) || 0,
      createdAt: new Date().toISOString(),
    };
    list.unshift(item);
  }
  data.settings.inventory = list.slice(0, 300);
  await writeTenantSettings(prisma, req.tenantId, data.settings);
  res.status(req.body.id ? 200 : 201).json(item);
});

const deleteInventoryItem = asyncHandler(async (req, res) => {
  const data = await readTenantSettings(prisma, req.tenantId);
  data.settings.inventory = asArray(data.settings.inventory).filter((i) => i.id !== req.params.id);
  await writeTenantSettings(prisma, req.tenantId, data.settings);
  res.json({ ok: true });
});

const listLostFound = asyncHandler(async (req, res) => {
  const data = await readTenantSettings(prisma, req.tenantId);
  const list = asArray(data.settings.lostFound).sort(
    (a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0)
  );
  res.json({ items: list });
});

const createLostFound = asyncHandler(async (req, res) => {
  const title = String(req.body.title || '').trim();
  if (!title) {
    res.status(400);
    throw new Error('Title required');
  }
  const data = await readTenantSettings(prisma, req.tenantId);
  const list = asArray(data.settings.lostFound);
  const item = {
    id: newId(),
    title,
    kind: req.body.kind === 'lost' ? 'lost' : 'found',
    location: String(req.body.location || '').trim(),
    note: String(req.body.note || '').trim(),
    status: 'open',
    createdAt: new Date().toISOString(),
  };
  list.unshift(item);
  data.settings.lostFound = list.slice(0, 200);
  await writeTenantSettings(prisma, req.tenantId, data.settings);
  res.status(201).json(item);
});

const updateLostFound = asyncHandler(async (req, res) => {
  const data = await readTenantSettings(prisma, req.tenantId);
  const list = asArray(data.settings.lostFound);
  const idx = list.findIndex((i) => i.id === req.params.id);
  if (idx < 0) {
    res.status(404);
    throw new Error('Item not found');
  }
  list[idx] = {
    ...list[idx],
    status: req.body.status || list[idx].status,
    note: req.body.note !== undefined ? String(req.body.note) : list[idx].note,
    updatedAt: new Date().toISOString(),
  };
  data.settings.lostFound = list;
  await writeTenantSettings(prisma, req.tenantId, data.settings);
  res.json(list[idx]);
});

module.exports = {
  listConsentForms,
  createConsentForm,
  deleteConsentForm,
  listConsentSignatures,
  publicConsentMeta,
  publicConsentSign,
  listProgressNotes,
  createProgressNote,
  deleteProgressNote,
  listTransport,
  saveTransportRoute,
  deleteTransportRoute,
  listInventory,
  saveInventoryItem,
  deleteInventoryItem,
  listLostFound,
  createLostFound,
  updateLostFound,
};
