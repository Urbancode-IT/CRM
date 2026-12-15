import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../services/api';
import StatCard from '../components/StatCard';
import EmptyState from '../components/EmptyState';
import Skeleton from '../components/Skeleton';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { formatMoney, formatDate } from '../utils/format';

function WorkflowStep({ step, title, to, done, urgent, hint }) {
  return (
    <Link
      to={to}
      className={`group flex min-w-[140px] flex-1 flex-col gap-1 rounded-xl border px-3 py-3 transition ${
        urgent
          ? 'border-rose-200 bg-rose-50/80 hover:border-rose-300'
          : done
            ? 'border-emerald-100 bg-emerald-50/50 hover:border-emerald-200'
            : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50'
      }`}
    >
      <div className="flex items-center gap-2">
        <span
          className={`flex h-6 w-6 items-center justify-center rounded-full text-[11px] font-semibold ${
            done
              ? 'bg-emerald-600 text-white'
              : urgent
                ? 'bg-rose-600 text-white'
                : 'bg-slate-900 text-white'
          }`}
        >
          {done ? '✓' : step}
        </span>
        <span className="text-sm font-semibold text-slate-900">{title}</span>
      </div>
      {hint ? <p className="pl-8 text-xs text-slate-500">{hint}</p> : null}
    </Link>
  );
}

function QuickLink({ to, label, meta, tone = 'slate' }) {
  const tones = {
    slate: 'border-slate-200 hover:border-slate-300',
    amber: 'border-amber-200 bg-amber-50/40 hover:border-amber-300',
    sky: 'border-sky-200 bg-sky-50/40 hover:border-sky-300',
    rose: 'border-rose-200 bg-rose-50/40 hover:border-rose-300',
    emerald: 'border-emerald-200 bg-emerald-50/40 hover:border-emerald-300',
  };
  return (
    <Link
      to={to}
      className={`flex items-center justify-between rounded-xl border bg-white px-3 py-2.5 text-sm transition ${tones[tone] || tones.slate}`}
    >
      <span className="font-medium text-slate-800">{label}</span>
      {meta != null && meta !== '' ? (
        <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-700">{meta}</span>
      ) : (
        <span className="text-xs text-slate-400">Open</span>
      )}
    </Link>
  );
}

export default function Dashboard() {
  const { user } = useAuth();
  const { colors, resolvedMode } = useTheme();
  const night = resolvedMode === 'night';
  const [summary, setSummary] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api
      .get('/dashboard')
      .then((res) => setSummary(res.data))
      .catch((err) => setError(err.response?.data?.message || 'Failed to load dashboard'));
  }, []);

  if (error) return <div className="text-sm text-[#d03b3b]">{error}</div>;
  if (!summary) {
    return (
      <div className="flex flex-col gap-4">
        <Skeleton className="h-7 w-40" />
        <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-24 w-full rounded-xl" />
          ))}
        </div>
      </div>
    );
  }

  const monthLabel = new Date(summary.monthlyFee.year, summary.monthlyFee.month - 1, 1).toLocaleString(
    'default',
    { month: 'long', year: 'numeric' }
  );
  const setup = summary.setup || {};
  const ops = summary.ops || {};
  const isNew = setup.needsStudents || setup.needsBatches;
  const attendanceDone = !summary.todayAttendance?.pending;
  const feesOk = !(summary.overduePayments?.length > 0);
  const trialsOk = !(summary.newTrialCount > 0);
  const leaveOk = !(ops.pendingLeave > 0);

  const panel = {
    backgroundColor: night ? '#0f172a' : '#ffffff',
    borderColor: colors?.[100] || '#dce8ff',
  };

  return (
    <div className="flex flex-col gap-6">
      <div
        className="rounded-2xl border p-5 shadow-sm"
        style={{
          ...panel,
          borderLeftWidth: 4,
          borderLeftColor: colors?.[600] || '#2549d1',
        }}
      >
        <p className={`text-xs font-semibold uppercase tracking-[0.14em] ${night ? 'text-slate-400' : 'text-slate-500'}`}>
          Operations
        </p>
        <h1 className={`mt-1 font-display text-2xl font-semibold ${night ? 'text-slate-100' : 'text-slate-900'}`}>
          {user?.name ? `Hi ${user.name.split(' ')[0]}` : 'Today'}
        </h1>
        <p className={`mt-1 text-sm ${night ? 'text-slate-400' : 'text-slate-500'}`}>
          Daily workflow · {monthLabel}
        </p>
      </div>

      {isNew ? (
        <EmptyState
          title="Get your workspace ready"
          description="Add a batch, enroll students, then mark attendance and collect fees. Most centres finish setup in under 10 minutes."
        >
          <div className="mt-4 flex flex-wrap justify-center gap-2">
            <Link to="/app/batches" className="rounded-lg bg-slate-900 px-3 py-2 text-sm font-medium text-white">
              Create first batch
            </Link>
            <Link
              to="/app/students"
              className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-800"
            >
              Add / import students
            </Link>
            <Link
              to="/app/payments"
              className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-800"
            >
              Set up fees
            </Link>
          </div>
        </EmptyState>
      ) : (
        <section className="rounded-xl border p-4 shadow-sm" style={panel}>
          <div className="mb-3 flex items-center justify-between gap-2">
            <h2 className={`text-sm font-semibold ${night ? 'text-slate-100' : 'text-slate-800'}`}>
              Today’s workflow
            </h2>
            <span className="text-xs text-slate-500">Follow the steps in order</span>
          </div>
          <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
            <WorkflowStep
              step={1}
              title="Attendance"
              to="/app/attendance"
              done={attendanceDone}
              urgent={!attendanceDone}
              hint={
                attendanceDone
                  ? summary.todayAttendance.rate != null
                    ? `${summary.todayAttendance.rate}% present`
                    : 'Done'
                  : 'Mark today’s class'
              }
            />
            <WorkflowStep
              step={2}
              title="Fees"
              to="/app/payments?status=overdue"
              done={feesOk}
              urgent={!feesOk}
              hint={feesOk ? 'No overdue' : `${summary.overduePayments.length} overdue`}
            />
            <WorkflowStep
              step={3}
              title="Trials"
              to="/app/centre-desk?tab=trials"
              done={trialsOk}
              urgent={!trialsOk}
              hint={trialsOk ? 'Inbox clear' : `${summary.newTrialCount} new`}
            />
            <WorkflowStep
              step={4}
              title="Staff leave"
              to="/app/centre-desk?tab=leaves"
              done={leaveOk}
              urgent={!leaveOk}
              hint={leaveOk ? 'No pending' : `${ops.pendingLeave} to review`}
            />
            <WorkflowStep
              step={5}
              title="Timetable"
              to="/app/centre-desk?tab=timetable"
              done={ops.todayClasses > 0}
              hint={ops.todayClasses > 0 ? `${ops.todayClasses} class today` : 'Set today’s slots'}
            />
          </div>
        </section>
      )}

      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
        <StatCard label="Active students" value={summary.activeStudents} sublabel={`${summary.totalStudents} total`} />
        <StatCard
          label="Fee collected"
          value={formatMoney(summary.monthlyFee.collected, user?.currencyLocale)}
          sublabel={monthLabel}
          status="good"
        />
        <StatCard
          label="Fee pending"
          value={formatMoney(summary.monthlyFee.pending, user?.currencyLocale)}
          sublabel={`${summary.monthlyFee.recordCount} record(s)`}
          status={summary.monthlyFee.pending > 0 ? 'warning' : 'good'}
        />
        <StatCard
          label="Overdue"
          value={summary.overduePayments.length}
          status={summary.overduePayments.length > 0 ? 'critical' : 'good'}
        />
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <section className="rounded-xl border p-4 shadow-sm lg:col-span-2" style={panel}>
          <div className="mb-3 flex items-center justify-between">
            <h2 className={`text-sm font-semibold ${night ? 'text-slate-100' : 'text-slate-800'}`}>
              Centre pulse
            </h2>
            <span className="text-xs text-slate-500">Live counts from new modules</span>
          </div>
          <div className="grid gap-2 sm:grid-cols-2">
            <QuickLink
              to="/app/centre-desk?tab=timetable"
              label="Timetable today"
              meta={ops.todayClasses || 0}
              tone={ops.todayClasses ? 'emerald' : 'slate'}
            />
            <QuickLink
              to="/app/centre-desk?tab=payroll"
              label="Unpaid payroll"
              meta={ops.unpaidPayroll || 0}
              tone={ops.unpaidPayroll ? 'amber' : 'slate'}
            />
            <QuickLink
              to="/app/centre-desk?tab=leaves"
              label="Leave requests"
              meta={ops.pendingLeave || 0}
              tone={ops.pendingLeave ? 'rose' : 'slate'}
            />
            <QuickLink
              to="/app/centre-desk?tab=expenses"
              label="Expenses this month"
              meta={formatMoney(ops.expenseTotal || 0, user?.currencyLocale)}
              tone="slate"
            />
            <QuickLink
              to="/app/centre-desk?tab=homework"
              label="Active homework"
              meta={ops.activeHomework || 0}
            />
            <QuickLink
              to="/app/centre-desk?tab=classes"
              label="Online classes"
              meta={ops.onlineClasses || 0}
              tone="sky"
            />
            <QuickLink
              to="/app/centre-desk?tab=referrals"
              label="Open referrals"
              meta={ops.openReferrals || 0}
            />
            <QuickLink
              to="/app/centre-desk?tab=announcements"
              label="Announcements"
              meta={(summary.latestAnnouncements || []).length}
            />
            <QuickLink
              to="/app/ops?tab=inventory"
              label="Low stock items"
              meta={ops.lowStock || 0}
              tone={ops.lowStock ? 'amber' : 'slate'}
            />
            <QuickLink
              to="/app/ops?tab=lost"
              label="Lost & found open"
              meta={ops.openLostFound || 0}
            />
            <QuickLink to="/app/ops?tab=consent" label="Consent forms" meta={ops.activeConsent || 0} />
            <QuickLink to="/app/ops?tab=transport" label="Transport routes" meta={ops.transportRoutes || 0} />
          </div>
        </section>

        <section className="rounded-xl border p-4 shadow-sm" style={panel}>
          <h2 className={`mb-3 text-sm font-semibold ${night ? 'text-slate-100' : 'text-slate-800'}`}>
            Attendance & tasks
          </h2>
          <div className="space-y-3">
            <StatCard
              label="Today's attendance"
              value={
                summary.todayAttendance.rate !== null ? `${summary.todayAttendance.rate}%` : 'Not marked'
              }
              sublabel={`${summary.todayAttendance.present}/${summary.todayAttendance.marked} present`}
              status={
                summary.todayAttendance.rate === null || summary.todayAttendance.rate >= 80
                  ? 'good'
                  : 'warning'
              }
            />
            <StatCard label="Pending tasks" value={summary.pendingTasksCount} />
            {summary.newTrialCount > 0 ? (
              <Link
                to="/app/centre-desk?tab=trials"
                className="block rounded-xl border border-sky-200 bg-sky-50 px-3 py-3 text-sm font-medium text-sky-900"
              >
                {summary.newTrialCount} new trial request{summary.newTrialCount === 1 ? '' : 's'} →
              </Link>
            ) : null}
          </div>
        </section>
      </div>

      {(summary.atRiskStudents || []).length > 0 ? (
        <section className="rounded-xl border border-amber-100 bg-amber-50/40 p-4">
          <div className="mb-3 flex items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-slate-800">At-risk students</h2>
            <span className="text-xs text-slate-500">Absences + overdue fees</span>
          </div>
          <ul className="flex flex-col gap-2">
            {summary.atRiskStudents.map((s) => (
              <li
                key={s.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-white px-3 py-2 text-sm"
              >
                <div>
                  <Link to={`/app/students/${s.id}`} className="font-medium text-slate-900 hover:underline">
                    {s.name}
                  </Link>
                  <p className="text-xs text-slate-500">{(s.reasons || []).join(' · ')}</p>
                </div>
                <div className="flex items-center gap-2">
                  {s.overdueAmount > 0 ? (
                    <span className="text-xs font-medium text-rose-700">
                      {formatMoney(s.overdueAmount, user?.currencyLocale)} overdue
                    </span>
                  ) : null}
                  <Link
                    to={`/app/messages?student=${s.id}`}
                    className="rounded-md border border-slate-200 px-2 py-1 text-xs text-slate-700 hover:bg-slate-50"
                  >
                    Message
                  </Link>
                </div>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {(summary.inactiveStudents || []).length > 0 ? (
        <section className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="mb-3 flex items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-slate-800">Churn watch (21 days)</h2>
            <span className="text-xs text-slate-500">No attendance lately</span>
          </div>
          <ul className="flex flex-col gap-2">
            {summary.inactiveStudents.map((s) => (
              <li key={s.id} className="flex items-center justify-between text-sm">
                <Link to={`/app/students/${s.id}`} className="font-medium text-slate-900 hover:underline">
                  {s.name}
                </Link>
                <span className="text-xs text-slate-500">{s.batch || s.parentPhone || '—'}</span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {(summary.upcomingHolidays || []).length > 0 || (summary.latestAnnouncements || []).length > 0 ? (
        <div className="grid gap-4 md:grid-cols-2">
          {(summary.upcomingHolidays || []).length > 0 ? (
            <section className="rounded-xl border border-slate-200 bg-white p-4">
              <h2 className="mb-2 text-sm font-semibold text-slate-800">Upcoming holidays</h2>
              <ul className="space-y-1 text-sm">
                {summary.upcomingHolidays.map((h, i) => (
                  <li key={`${h.date}-${i}`} className="flex justify-between">
                    <span>{h.name}</span>
                    <span className="text-slate-500">{h.date}</span>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
          {(summary.latestAnnouncements || []).length > 0 ? (
            <section className="rounded-xl border border-slate-200 bg-white p-4">
              <div className="mb-2 flex items-center justify-between">
                <h2 className="text-sm font-semibold text-slate-800">Announcements</h2>
                <Link
                  to="/app/centre-desk?tab=announcements"
                  className="text-xs font-medium text-slate-600 underline"
                >
                  View all
                </Link>
              </div>
              <ul className="space-y-2 text-sm">
                {summary.latestAnnouncements.map((a) => (
                  <li key={a.id}>
                    <p className="font-medium">{a.title}</p>
                    <p className="line-clamp-2 text-xs text-slate-500">{a.body}</p>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
        </div>
      ) : null}

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <section className="rounded-xl border p-4 shadow-sm" style={panel}>
          <div className="mb-3 flex items-center justify-between">
            <h2 className={`text-sm font-semibold ${night ? 'text-slate-100' : 'text-slate-800'}`}>
              Overdue payments
            </h2>
            <Link
              to="/app/payments?status=overdue"
              className="text-xs font-medium hover:underline"
              style={{ color: colors?.[700] }}
            >
              Open payments
            </Link>
          </div>
          {summary.overduePayments.length === 0 ? (
            <p className="text-sm text-slate-400">No overdue payments.</p>
          ) : (
            <ul className="flex flex-col gap-2">
              {summary.overduePayments.map((p) => (
                <li key={p.id} className="flex items-center justify-between text-sm">
                  <Link
                    to={`/app/students/${p.student?.id}`}
                    className="font-medium text-slate-900 hover:underline"
                  >
                    {p.student?.name || 'Unknown student'}
                  </Link>
                  <span className="text-slate-700">
                    {formatMoney(p.amount, user?.currencyLocale)} due{' '}
                    {formatDate(p.dueDate, user?.timeZone)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="rounded-xl border p-4 shadow-sm" style={panel}>
          <div className="mb-3 flex items-center justify-between">
            <h2 className={`text-sm font-semibold ${night ? 'text-slate-100' : 'text-slate-800'}`}>
              Upcoming tasks
            </h2>
            <Link
              to="/app/tasks"
              className="text-xs font-medium hover:underline"
              style={{ color: colors?.[700] }}
            >
              Open tasks
            </Link>
          </div>
          {summary.upcomingTasks.length === 0 ? (
            <p className="text-sm text-slate-400">No upcoming tasks.</p>
          ) : (
            <ul className="flex flex-col gap-2">
              {summary.upcomingTasks.map((t) => (
                <li key={t.id} className="flex items-center justify-between text-sm">
                  <span className="text-slate-800">
                    {t.title} {t.student ? `(${t.student})` : ''}
                  </span>
                  <span className="text-slate-400">
                    {t.dueDate ? new Date(t.dueDate).toLocaleDateString() : ''}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
