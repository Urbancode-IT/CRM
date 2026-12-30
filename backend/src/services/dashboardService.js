const { prisma, masterPrisma } = require('../config/db');
const { studentWhere } = require('../utils/studentQuery');

function startOfDay(date) {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  return d;
}

function endOfDay(date) {
  const d = new Date(date);
  d.setHours(23, 59, 59, 999);
  return d;
}

/** Related student is treated as missing when soft-deleted. */
function liveStudent(student) {
  return student && !student.deletedAt ? student : null;
}

/** Old paid rows can have paidAmount 0, so a paid fee always counts in full. */
function paidPart(payment) {
  return payment.status === 'paid' ? Number(payment.amount || 0) : Number(payment.paidAmount || 0);
}

async function getDashboardSummary(tenantId) {
  const now = new Date();
  const month = now.getMonth() + 1;
  const year = now.getFullYear();
  const t = { tenantId };
  const since = startOfDay(new Date(now.getTime() - 14 * 24 * 60 * 60 * 1000));

  const [
    totalStudents,
    activeStudents,
    monthPayments,
    todayAttendance,
    overduePaymentRows,
    upcomingTaskRows,
    pendingTasks,
    customModules,
    customRecords,
    recentAttendance,
    batchesCount,
  ] = await Promise.all([
    prisma.student.count({ where: studentWhere(t) }),
    prisma.student.count({ where: studentWhere({ ...t, status: 'active' }) }),
    prisma.payment.findMany({ where: { ...t, month, year } }),
    prisma.attendance.findMany({
      where: { ...t, date: { gte: startOfDay(now), lte: endOfDay(now) } },
    }),
    prisma.payment.findMany({
      where: { ...t, status: 'overdue' },
      include: {
        student: {
          select: {
            id: true,
            name: true,
            email: true,
            parentEmail: true,
            parentPhone: true,
            deletedAt: true,
          },
        },
      },
    }),
    prisma.task.findMany({
      where: {
        ...t,
        status: { not: 'completed' },
        dueDate: { gte: startOfDay(now) },
      },
      orderBy: { dueDate: 'asc' },
      take: 10,
      include: { relatedStudent: { select: { id: true, name: true, deletedAt: true } } },
    }),
    prisma.task.count({ where: { ...t, status: 'pending' } }),
    prisma.customModule.count({ where: { ...t, isSystem: false } }),
    prisma.record.count({ where: t }),
    prisma.attendance.findMany({
      where: { ...t, date: { gte: since }, status: { in: ['absent', 'late'] } },
      select: { studentId: true, status: true, date: true },
    }),
    prisma.batch.count({ where: { ...t, isActive: true } }),
  ]);

  const feeCollected = monthPayments.reduce((sum, p) => sum + paidPart(p), 0);
  const feePending = monthPayments
    .filter((p) => p.status !== 'paid')
    .reduce((sum, p) => sum + p.amount - paidPart(p), 0);

  const countedToday = todayAttendance.filter((a) => a.status !== 'holiday');
  const presentToday = countedToday.filter((a) => a.status === 'present' || a.status === 'late').length;
  const isHolidayToday =
    todayAttendance.length > 0 && todayAttendance.every((a) => a.status === 'holiday');
  const attendanceRateToday = isHolidayToday
    ? null
    : countedToday.length
      ? Math.round((presentToday / countedToday.length) * 100)
      : null;

  const absenceByStudent = new Map();
  for (const row of recentAttendance) {
    if (!row.studentId) continue;
    const cur = absenceByStudent.get(row.studentId) || { absent: 0, late: 0 };
    if (row.status === 'absent') cur.absent += 1;
    if (row.status === 'late') cur.late += 1;
    absenceByStudent.set(row.studentId, cur);
  }

  const overdueByStudent = new Map();
  for (const p of overduePaymentRows) {
    const sid = p.studentId || p.student?.id;
    if (!sid) continue;
    const cur = overdueByStudent.get(sid) || { count: 0, amount: 0 };
    cur.count += 1;
    cur.amount += Number(p.amount || 0) - paidPart(p);
    overdueByStudent.set(sid, cur);
  }

  const riskIds = new Set([...absenceByStudent.keys(), ...overdueByStudent.keys()]);
  const riskStudents =
    riskIds.size === 0
      ? []
      : await prisma.student.findMany({
          where: studentWhere({ tenantId, id: { in: [...riskIds] }, status: 'active' }),
          select: { id: true, name: true, batch: true, grade: true, parentPhone: true, parentEmail: true },
        });

  const atRiskStudents = riskStudents
    .map((s) => {
      const abs = absenceByStudent.get(s.id) || { absent: 0, late: 0 };
      const overdue = overdueByStudent.get(s.id) || { count: 0, amount: 0 };
      const score = abs.absent * 3 + abs.late + overdue.count * 4;
      if (score < 3 && overdue.count === 0 && abs.absent < 2) return null;
      const reasons = [];
      if (abs.absent >= 2) reasons.push(`${abs.absent} absences in 14 days`);
      if (overdue.count > 0) reasons.push(`${overdue.count} overdue fee(s)`);
      if (abs.late >= 3) reasons.push(`${abs.late} late marks`);
      return {
        id: s.id,
        name: s.name,
        batch: s.batch,
        grade: s.grade,
        parentPhone: s.parentPhone,
        score,
        reasons,
        overdueAmount: overdue.amount,
      };
    })
    .filter(Boolean)
    .sort((a, b) => b.score - a.score)
    .slice(0, 8);

  const attendancePending =
    activeStudents > 0 && todayAttendance.length === 0 && !isHolidayToday;

  const tenant = await masterPrisma.tenant.findUnique({
    where: { id: tenantId },
    select: { settings: true },
  });
  const settings = tenant?.settings && typeof tenant.settings === 'object' ? tenant.settings : {};
  const holidays = Array.isArray(settings.workCalendar?.holidays) ? settings.workCalendar.holidays : [];
  const todayIso = now.toISOString().slice(0, 10);
  const upcomingHolidays = holidays
    .map((h) => ({
      name: h.name || 'Holiday',
      date: String(h.date || '').slice(0, 10),
      endDate: h.endDate ? String(h.endDate).slice(0, 10) : null,
    }))
    .filter((h) => h.date && h.date >= todayIso)
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(0, 5);

  const asArr = (v) => (Array.isArray(v) ? v : []);
  const trialBookings = asArr(settings.trialBookings);
  const newTrials = trialBookings.filter((t) => t.status === 'new' || !t.status).length;
  const announcements = asArr(settings.announcements)
    .filter((a) => a.active !== false)
    .slice(0, 3);

  const weekdayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const todayWeekday = weekdayNames[now.getDay()];
  const todaySlots = asArr(settings.timetable).filter((s) => s.day === todayWeekday);
  const pendingLeave = asArr(settings.staffLeaves).filter((l) => l.status === 'pending').length;
  const unpaidPayroll = asArr(settings.payrollRuns).filter(
    (p) => Number(p.month) === month && Number(p.year) === year && p.status !== 'paid'
  ).length;
  const monthExpenses = asArr(settings.expenses).filter((e) => {
    const d = String(e.date || '').slice(0, 7);
    const key = `${year}-${String(month).padStart(2, '0')}`;
    return d === key || (Number(e.month) === month && Number(e.year) === year);
  });
  const expenseTotal = monthExpenses.reduce((sum, e) => sum + Number(e.amount || 0), 0);
  const activeHomework = asArr(settings.homework).filter((h) => h.active !== false).length;
  const onlineClasses = asArr(settings.onlineClasses).filter((c) => c.active !== false).length;
  const openReferrals = asArr(settings.referrals).filter(
    (r) => r.status === 'open' || r.status === 'new' || !r.status
  ).length;
  const lowStock = asArr(settings.inventory).filter((i) => {
    const qty = Number(i.qty ?? i.quantity ?? 0);
    const reorder = Number(i.reorderAt ?? i.reorderLevel ?? 0);
    return reorder > 0 ? qty <= reorder : qty <= 0;
  }).length;
  const openLostFound = asArr(settings.lostFound).filter((i) => i.status === 'open' || !i.status).length;
  const activeConsent = asArr(settings.consentForms).filter((f) => f.active !== false).length;
  const transportRoutes = asArr(settings.transportRoutes).length;

  // Inactive: no attendance mark in last 21 days among active students
  const recentAnyAttendance = await prisma.attendance.findMany({
    where: {
      tenantId,
      date: { gte: startOfDay(new Date(now.getTime() - 21 * 24 * 60 * 60 * 1000)) },
    },
    select: { studentId: true },
    distinct: ['studentId'],
  });
  const seenIds = new Set(recentAnyAttendance.map((r) => r.studentId));
  const inactiveStudents =
    activeStudents === 0
      ? []
      : (
          await prisma.student.findMany({
            where: studentWhere({ tenantId, status: 'active' }),
            select: { id: true, name: true, batch: true, parentPhone: true },
            take: 400,
          })
        )
          .filter((s) => !seenIds.has(s.id))
          .slice(0, 8)
          .map((s) => ({
            id: s.id,
            name: s.name,
            batch: s.batch,
            parentPhone: s.parentPhone,
            reason: 'No attendance in 21 days',
          }));

  return {
    totalStudents,
    activeStudents,
    batchesCount,
    customModules,
    customRecords,
    monthlyFee: {
      month,
      year,
      collected: feeCollected,
      pending: feePending,
      recordCount: monthPayments.length,
    },
    todayAttendance: {
      marked: todayAttendance.length,
      present: presentToday,
      rate: attendanceRateToday,
      pending: attendancePending,
    },
    overduePayments: overduePaymentRows.map((p) => {
      const student = liveStudent(p.student);
      return {
        id: p.id,
        student: student
          ? {
              id: student.id,
              name: student.name,
              parentPhone: student.parentPhone || null,
              parentEmail: student.parentEmail || null,
            }
          : null,
        amount: p.amount,
        month: p.month,
        year: p.year,
        dueDate: p.dueDate,
        reminderCount: p.reminderCount,
      };
    }),
    pendingTasksCount: pendingTasks,
    upcomingTasks: upcomingTaskRows.map((task) => {
      const student = liveStudent(task.relatedStudent);
      return {
        id: task.id,
        title: task.title,
        dueDate: task.dueDate,
        priority: task.priority,
        status: task.status,
        student: student ? student.name : null,
      };
    }),
    atRiskStudents,
    inactiveStudents,
    upcomingHolidays,
    newTrialCount: newTrials,
    latestAnnouncements: announcements,
    ops: {
      todayClasses: todaySlots.length,
      pendingLeave,
      unpaidPayroll,
      expenseTotal,
      expenseCount: monthExpenses.length,
      activeHomework,
      onlineClasses,
      openReferrals,
      lowStock,
      openLostFound,
      activeConsent,
      transportRoutes,
    },
    setup: {
      needsStudents: totalStudents === 0,
      needsBatches: batchesCount === 0,
      needsAttendance: attendancePending,
      needsFeeFollowUp: overduePaymentRows.length > 0,
      needsTrialFollowUp: newTrials > 0,
      needsLeaveReview: pendingLeave > 0,
      needsPayroll: unpaidPayroll > 0,
      needsStock: lowStock > 0,
    },
  };
}

module.exports = { getDashboardSummary };
