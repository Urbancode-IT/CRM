const { prisma, masterPrisma } = require('../config/db');
const { studentWhere } = require('../utils/studentQuery');
const { notifyAbsentMany } = require('../services/absentNotifyService');
const { forEachActiveTenant } = require('./tenantJobRunner');
const { getTenantContext } = require('../tenancy/tenantContext');

function todayStart() {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d;
}

function ymd(d) {
  // Local date: toISOString() would give yesterday for local midnight in India.
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

async function autoMarkMissingAttendanceForCurrentTenant() {
  const date = todayStart();
  const today = ymd(date);
  const tenantId = getTenantContext()?.tenantId;
  const activeStudents = await prisma.student.findMany({
    where: studentWhere({ status: 'active', ...(tenantId ? { tenantId } : {}) }),
    select: {
      id: true,
      tenantId: true,
      name: true,
      phone: true,
      parentPhone: true,
      email: true,
      parentEmail: true,
    },
  });
  const marked = await prisma.attendance.findMany({
    where: { date, ...(tenantId ? { tenantId } : {}) },
    select: { studentId: true, tenantId: true, status: true },
  });
  const markedIds = new Set(marked.map((m) => m.studentId));

  // If a workspace already marked the day as holiday for anyone, skip auto-absent there.
  const holidayTenants = new Set(
    marked.filter((m) => m.status === 'holiday').map((m) => m.tenantId)
  );

  // Also honour System → Work calendar holidays when skipAttendanceOnHolidays is on.
  const tenantIds = [...new Set(activeStudents.map((s) => s.tenantId))];
  if (tenantIds.length) {
    const tenants = await masterPrisma.tenant.findMany({
      where: { id: { in: tenantIds } },
      select: { id: true, settings: true },
    });
    for (const t of tenants) {
      const wc = t.settings?.workCalendar || {};
      if (Array.isArray(wc.workingDays) && !wc.workingDays.includes(date.getDay())) {
        holidayTenants.add(t.id);
        continue;
      }
      if (wc.skipAttendanceOnHolidays === false) continue;
      const holidays = Array.isArray(wc.holidays) ? wc.holidays : [];
      const hit = holidays.some((h) => {
        const start = String(h.date || '');
        const end = String(h.endDate || h.date || '');
        return start && today >= start && today <= end;
      });
      if (hit) holidayTenants.add(t.id);
    }
  }

  const missing = activeStudents.filter(
    (s) => !markedIds.has(s.id) && !holidayTenants.has(s.tenantId)
  );
  if (!missing.length) return 0;

  await prisma.attendance.createMany({
    data: missing.map((s) => ({
      tenantId: s.tenantId,
      studentId: s.id,
      date,
      status: 'absent',
      autoMarked: true,
      markedBy: 'system',
      remarks: 'Auto-marked absent: no attendance recorded by end of day',
    })),
    skipDuplicates: true,
  });

  const notified = await notifyAbsentMany(
    missing.map((s) => ({
      student: s,
      date,
      reason: 'Auto-marked at end of day (no attendance recorded).',
    }))
  );

  console.log(
    `[attendanceJob] auto-marked ${missing.length} student(s) absent; notified ${notified} parent(s)`
  );
  return missing.length;
}

async function autoMarkMissingAttendance() {
  let total = 0;
  await forEachActiveTenant(async () => {
    total += (await autoMarkMissingAttendanceForCurrentTenant()) || 0;
  });
  return total;
}

module.exports = { autoMarkMissingAttendance };
