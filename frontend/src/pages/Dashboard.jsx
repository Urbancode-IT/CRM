import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../services/api';
import StatCard from '../components/StatCard';
import Skeleton from '../components/Skeleton';
import { useAuth } from '../context/AuthContext';
import { formatMoney, formatDate } from '../utils/format';
import PageHeader from '../components/PageHeader';
import { NameCell } from '../components/Avatar';
import { NavIcon } from '../components/icons';
import { ICON_BY_PATH } from '../constants/navigation';

function WorkflowStep({ title, to, done, urgent, icon, hint }) {
  return (
    <Link
      to={to}
      className="group flex min-w-0 items-center gap-3 rounded-xl p-3 transition-colors hover:bg-slate-50 xl:flex-col xl:items-start"
    >
      <span
        className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${
          done
            ? 'bg-emerald-50 text-emerald-700'
            : urgent
              ? 'bg-amber-50 text-amber-800'
              : 'bg-slate-100 text-slate-600'
        }`}
      >
        <NavIcon name={done ? 'check' : icon} className="h-5 w-5" />
      </span>
      <span className="min-w-0">
        <span className="block font-semibold text-slate-900 group-hover:underline">{title}</span>
        {hint ? <span className="block text-[13px] text-slate-500">{hint}</span> : null}
      </span>
    </Link>
  );
}

/** One count per area. Counts that need someone's attention are marked. */
function PulseRow({ to, label, meta, alert = false }) {
  return (
    <Link
      to={to}
      className="-mx-2 flex items-center gap-3 rounded-xl px-2 py-2.5 text-sm transition-colors hover:bg-slate-50"
    >
      <NavIcon name={ICON_BY_PATH[to] || 'page'} className="h-[18px] w-[18px] shrink-0 text-slate-400" />
      <span className="min-w-0 flex-1 text-slate-700">{label}</span>
      <span className={alert ? 'badge badge-warning' : 'font-semibold text-slate-900'}>{meta}</span>
    </Link>
  );
}

export default function Dashboard() {
  const { user } = useAuth();
  const [summary, setSummary] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api
      .get('/dashboard')
      .then((res) => setSummary(res.data))
      .catch((err) => setError(err.response?.data?.message || 'Failed to load dashboard'));
  }, []);

  if (error) return <div className="alert alert-error">{error}</div>;
  if (!summary) {
    return (
      <div className="flex flex-col gap-4">
        <Skeleton className="h-7 w-40" />
        <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-32 w-full rounded-2xl" />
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

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={user?.name ? `Hi ${user.name.split(' ')[0]}` : 'Today'}
        subtitle={<>Daily workflow · {monthLabel}</>}
      />

      {isNew ? (
        <section className="card flex flex-col gap-5 p-6 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h2 className="font-display text-xl font-bold text-slate-900">Get your workspace ready</h2>
            <p className="mt-1 max-w-xl text-sm text-slate-500">
              Add a batch, enroll students, then mark attendance and collect fees. Most centres finish setup
              in under 10 minutes.
            </p>
          </div>
          <div className="flex shrink-0 flex-wrap gap-2">
            <Link to="/app/batches" className="btn btn-primary">
              Create first batch
            </Link>
            <Link to="/app/students" className="btn btn-secondary">
              Add students
            </Link>
            <Link to="/app/payments" className="btn btn-secondary">
              Set up fees
            </Link>
          </div>
        </section>
      ) : (
        <section className="card p-6">
          <div className="mb-4 flex items-center justify-between gap-2">
            <h2 className="section-title">Today’s workflow</h2>
          </div>
          <div className="-mx-3 grid gap-1 sm:grid-cols-2 xl:grid-cols-5">
            <WorkflowStep
              title="Attendance"
              icon="check"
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
              title="Fees"
              icon="card"
              to="/app/payments?status=overdue"
              done={feesOk}
              urgent={!feesOk}
              hint={feesOk ? 'No overdue' : `${summary.overduePayments.length} overdue`}
            />
            <WorkflowStep
              title="Trials"
              icon="calendar"
              to="/app/centre-desk?tab=trials"
              done={trialsOk}
              urgent={!trialsOk}
              hint={trialsOk ? 'Inbox clear' : `${summary.newTrialCount} new`}
            />
            <WorkflowStep
              title="Staff leave"
              icon="clock"
              to="/app/centre-desk?tab=leaves"
              done={leaveOk}
              urgent={!leaveOk}
              hint={leaveOk ? 'No pending' : `${ops.pendingLeave} to review`}
            />
            <WorkflowStep
              title="Timetable"
              icon="calendar"
              to="/app/centre-desk?tab=timetable"
              done={ops.todayClasses > 0}
              hint={ops.todayClasses > 0 ? `${ops.todayClasses} class today` : 'Set today’s slots'}
            />
          </div>
        </section>
      )}

      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <StatCard
          icon="users"
          label="Active students"
          value={summary.activeStudents}
          sublabel={`${summary.totalStudents} total`}
        />
        <StatCard
          icon="card"
          label="Fee collected"
          value={formatMoney(summary.monthlyFee.collected, user?.currencyLocale)}
          sublabel={monthLabel}
          status="good"
        />
        <StatCard
          icon="clock"
          label="Fee pending"
          value={formatMoney(summary.monthlyFee.pending, user?.currencyLocale)}
          sublabel={`${summary.monthlyFee.recordCount} record(s)`}
          status={summary.monthlyFee.pending > 0 ? 'warning' : 'good'}
        />
        <StatCard
          icon="receipt"
          label="Overdue"
          value={summary.overduePayments.length}
          status={summary.overduePayments.length > 0 ? 'critical' : 'good'}
        />
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <section className="card p-6 lg:col-span-2">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="section-title">Around the centre</h2>
          </div>
          <div className="grid gap-x-10 sm:grid-cols-2">
            <PulseRow
              to="/app/centre-desk?tab=timetable"
              label="Timetable today"
              meta={ops.todayClasses || 0}
            />
            <PulseRow
              to="/app/centre-desk?tab=payroll"
              label="Unpaid payroll"
              meta={ops.unpaidPayroll || 0}
              alert={ops.unpaidPayroll > 0}
            />
            <PulseRow
              to="/app/centre-desk?tab=leaves"
              label="Leave requests"
              meta={ops.pendingLeave || 0}
              alert={ops.pendingLeave > 0}
            />
            <PulseRow
              to="/app/centre-desk?tab=expenses"
              label="Expenses this month"
              meta={formatMoney(ops.expenseTotal || 0, user?.currencyLocale)}
            />
            <PulseRow
              to="/app/centre-desk?tab=homework"
              label="Active homework"
              meta={ops.activeHomework || 0}
            />
            <PulseRow
              to="/app/centre-desk?tab=classes"
              label="Online classes"
              meta={ops.onlineClasses || 0}
            />
            <PulseRow
              to="/app/centre-desk?tab=referrals"
              label="Open referrals"
              meta={ops.openReferrals || 0}
            />
            <PulseRow
              to="/app/centre-desk?tab=announcements"
              label="Announcements"
              meta={(summary.latestAnnouncements || []).length}
            />
            <PulseRow
              to="/app/ops?tab=inventory"
              label="Low stock items"
              meta={ops.lowStock || 0}
              alert={ops.lowStock > 0}
            />
            <PulseRow to="/app/ops?tab=lost" label="Lost & found open" meta={ops.openLostFound || 0} />
            <PulseRow to="/app/ops?tab=consent" label="Consent forms" meta={ops.activeConsent || 0} />
            <PulseRow to="/app/ops?tab=transport" label="Transport routes" meta={ops.transportRoutes || 0} />
          </div>
        </section>

        <section className="card p-6">
          <h2 className="section-title mb-4">Attendance & tasks</h2>
          <div className="space-y-5">
            <div>
              <div className="flex items-end justify-between gap-3">
                <span className="text-sm text-slate-600">Today's attendance</span>
                <span className="text-2xl font-bold text-slate-900">
                  {summary.todayAttendance.rate !== null ? `${summary.todayAttendance.rate}%` : 'Not marked'}
                </span>
              </div>
              <div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-100">
                <div
                  className="h-full rounded-full bg-brand-600"
                  style={{ width: `${summary.todayAttendance.rate || 0}%` }}
                />
              </div>
              <p className="mt-2 flex items-center gap-2 text-[13px] text-slate-500">
                {summary.todayAttendance.present} of {summary.todayAttendance.marked} present
                {summary.todayAttendance.rate !== null && summary.todayAttendance.rate < 80 ? (
                  <span className="badge badge-warning">Needs attention</span>
                ) : null}
              </p>
            </div>
            <div className="flex items-end justify-between gap-3 border-t border-slate-100 pt-4">
              <Link to="/app/tasks" className="text-sm text-slate-600 hover:underline">
                Pending tasks
              </Link>
              <span className="text-2xl font-bold text-slate-900">{summary.pendingTasksCount}</span>
            </div>
            {summary.newTrialCount > 0 ? (
              <Link to="/app/centre-desk?tab=trials" className="btn btn-soft-sky">
                {summary.newTrialCount} new trial request{summary.newTrialCount === 1 ? '' : 's'} →
              </Link>
            ) : null}
          </div>
        </section>
      </div>

      {(summary.atRiskStudents || []).length > 0 ? (
        <section className="card p-6">
          <div className="mb-4 flex items-center justify-between gap-2">
            <h2 className="section-title">At-risk students</h2>
            <span className="text-xs text-slate-500">Absences + overdue fees</span>
          </div>
          <ul className="flex flex-col gap-2">
            {summary.atRiskStudents.map((s) => (
              <li
                key={s.id}
                className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 py-3 text-sm first:border-t-0"
              >
                <div>
                  <NameCell name={s.name} sub={(s.reasons || []).join(' · ')}>
                    <Link to={`/app/students/${s.id}`} className="hover:underline">
                      {s.name}
                    </Link>
                  </NameCell>
                </div>
                <div className="flex items-center gap-2">
                  {s.overdueAmount > 0 ? (
                    <span className="text-xs font-medium text-rose-700">
                      {formatMoney(s.overdueAmount, user?.currencyLocale)} overdue
                    </span>
                  ) : null}
                  <Link to={`/app/messages?student=${s.id}`} className="btn btn-secondary btn-sm">
                    Message
                  </Link>
                </div>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {(summary.inactiveStudents || []).length > 0 ? (
        <section className="card p-6">
          <div className="mb-4 flex items-center justify-between gap-2">
            <h2 className="section-title">Churn watch (21 days)</h2>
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
            <section className="card p-6">
              <h2 className="section-title mb-2">Upcoming holidays</h2>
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
            <section className="card p-6">
              <div className="mb-2 flex items-center justify-between">
                <h2 className="section-title">Announcements</h2>
                <Link to="/app/centre-desk?tab=announcements" className="link-action">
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
        <section className="card p-6">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="section-title">Overdue payments</h2>
            <Link to="/app/payments?status=overdue" className="link-action">
              Open payments
            </Link>
          </div>
          {summary.overduePayments.length === 0 ? (
            <p className="text-sm text-slate-500">No overdue payments.</p>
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
                    {formatMoney(p.amount, user?.currencyLocale)} due {formatDate(p.dueDate, user?.timeZone)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="card p-6">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="section-title">Upcoming tasks</h2>
            <Link to="/app/tasks" className="link-action">
              Open tasks
            </Link>
          </div>
          {summary.upcomingTasks.length === 0 ? (
            <p className="text-sm text-slate-500">No upcoming tasks.</p>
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
