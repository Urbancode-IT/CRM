const cron = require('node-cron');
const { runPaymentAutomation } = require('./reminderJob');
const { autoMarkMissingAttendance } = require('./attendanceJob');
const { generateRecurringTasks } = require('./taskJob');
const { cleanupExpiredOtps } = require('./otpCleanupJob');

const locks = new Set();

function runExclusive(name, fn) {
  if (locks.has(name)) {
    console.warn(`[scheduler] skipped overlapping ${name}`);
    return Promise.resolve();
  }
  locks.add(name);
  return Promise.resolve()
    .then(fn)
    .catch((err) => console.error(`[scheduler] ${name} failed`, err))
    .finally(() => locks.delete(name));
}

function startScheduler() {
  const paymentCron = process.env.PAYMENT_REMINDER_CRON || '0 8 * * *';
  const attendanceCron = process.env.ATTENDANCE_AUTOMARK_CRON || '0 20 * * *';
  const taskCron = process.env.TASK_AUTOMATION_CRON || '0 6 * * *';
  const otpCleanupCron = process.env.OTP_CLEANUP_CRON || '0 * * * *';

  cron.schedule(paymentCron, () => runExclusive('payment automation', runPaymentAutomation));
  cron.schedule(attendanceCron, () => runExclusive('attendance automation', autoMarkMissingAttendance));
  cron.schedule(taskCron, () => runExclusive('task automation', generateRecurringTasks));
  cron.schedule(otpCleanupCron, () => runExclusive('otp cleanup', cleanupExpiredOtps));

  console.log(
    `[scheduler] jobs scheduled - payments: "${paymentCron}", attendance: "${attendanceCron}", tasks: "${taskCron}", otp: "${otpCleanupCron}"`
  );
}

module.exports = { startScheduler };
