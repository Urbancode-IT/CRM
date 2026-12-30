const { hasPermission } = require('../middleware/permissions');
const asyncHandler = require('../utils/asyncHandler');
const { getDashboardSummary } = require('../services/dashboardService');

const getDashboard = asyncHandler(async (req, res) => {
  const summary = await getDashboardSummary(req.tenantId);
  if (!hasPermission(req, 'fees.view')) {
    // Same shape, without money: the page keeps working for instructors.
    summary.monthlyFee = { ...summary.monthlyFee, collected: 0, pending: 0, recordCount: 0 };
    summary.overduePayments = [];
    summary.atRiskStudents = summary.atRiskStudents
      .map((s) => ({ ...s, overdueAmount: 0, reasons: s.reasons.filter((r) => !/fee/.test(r)) }))
      .filter((s) => s.reasons.length);
    Object.assign(summary.ops, { unpaidPayroll: 0, expenseTotal: 0, expenseCount: 0 });
  }
  res.json(summary);
});

module.exports = { getDashboard };
