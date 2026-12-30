import { useEffect, useState } from 'react';
import api from '../services/api';
import { formatMoney, formatDate } from '../utils/format';
import { useAuth } from '../context/AuthContext';
import ConfirmDialog from '../components/ConfirmDialog';
import { getApiErrorMessage } from '../utils/apiError';
import { openCashfreeCheckout, openRazorpayCheckout } from '../utils/paymentCheckout';
import PageHeader from '../components/PageHeader';
import StatusBadge from '../components/StatusBadge';

export default function BillingPage() {
  const { user } = useAuth();
  const [plans, setPlans] = useState([]);
  const [subscription, setSubscription] = useState(null);
  const [invoices, setInvoices] = useState([]);
  const [cycle, setCycle] = useState('monthly');
  const [providers, setProviders] = useState([]);
  const [provider, setProvider] = useState('dev');
  const [cashfreeMode, setCashfreeMode] = useState('sandbox');
  const [couponCode, setCouponCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [cancelOpen, setCancelOpen] = useState(false);

  async function load() {
    const [p, s, g] = await Promise.all([
      api.get('/billing/plans'),
      api.get('/billing/subscription'),
      api.get('/billing/providers'),
    ]);
    setPlans((p.data.plans || []).filter((x) => x.code !== 'trial'));
    setSubscription(s.data.subscription);
    setInvoices(s.data.invoices || []);
    const list = g.data.providers || [];
    setProviders(list);
    setCashfreeMode(g.data.cashfreeMode || 'sandbox');
    setProvider((prev) => {
      if (list.some((x) => x.id === prev)) return prev;
      return g.data.defaultProvider || 'dev';
    });
  }

  useEffect(() => {
    load().catch((err) => setError(err.response?.data?.message || 'Failed to load billing'));
  }, []);

  async function cancelSubscription() {
    setError('');
    setMessage('');
    setBusy(true);
    try {
      await api.post('/billing/cancel');
      setMessage('Subscription cancelled. It will not renew.');
      await load();
    } catch (err) {
      setError(getApiErrorMessage(err, 'Could not cancel the subscription'));
    } finally {
      setBusy(false);
      setCancelOpen(false);
    }
  }

  const periodEndText = subscription?.currentPeriodEnd
    ? formatDate(subscription.currentPeriodEnd, user?.timeZone)
    : 'the end of the current period';
  const cancelled = subscription?.status === 'active' && subscription.cancelAtPeriodEnd;
  const canCancel =
    user?.membershipRole === 'owner' && subscription?.status === 'active' && !subscription.cancelAtPeriodEnd;

  async function checkout(planCode) {
    setError('');
    setMessage('');
    setBusy(true);
    try {
      const res = await api.post('/billing/checkout', {
        planCode,
        billingCycle: cycle,
        provider,
        couponCode: couponCode || undefined,
      });
      const data = res.data;

      if (data.mode === 'free') {
        setMessage(`Upgraded to ${planCode}`);
        await load();
        return;
      }

      if (data.mode === 'dev' || data.provider === 'dev') {
        await api.post('/billing/confirm', {
          invoiceId: data.invoiceId,
          planCode,
          billingCycle: cycle,
          provider: 'dev',
        });
        setMessage(`Upgraded to ${planCode} (simulated payment)`);
        await load();
        return;
      }

      if (data.provider === 'razorpay' || data.mode === 'razorpay') {
        const payment = await openRazorpayCheckout({
          keyId: data.keyId,
          amount: data.amount,
          currency: data.currency,
          orderId: data.orderId,
          name: user?.tenant?.name || 'Subscription',
          description: `${planCode} · ${cycle}`,
          prefill: {
            name: user?.name || user?.displayName || '',
            email: user?.email || '',
            contact: user?.mobile || '',
          },
        });
        await api.post('/billing/confirm', {
          invoiceId: data.invoiceId,
          planCode,
          billingCycle: cycle,
          provider: 'razorpay',
          razorpay_order_id: payment.razorpay_order_id,
          razorpay_payment_id: payment.razorpay_payment_id,
          razorpay_signature: payment.razorpay_signature,
        });
        setMessage(`Upgraded to ${planCode} via Razorpay`);
        await load();
        return;
      }

      if (data.provider === 'cashfree' || data.mode === 'cashfree') {
        await openCashfreeCheckout({
          paymentSessionId: data.paymentSessionId,
          mode: data.cashfreeMode || cashfreeMode,
        });
        await api.post('/billing/confirm', {
          invoiceId: data.invoiceId,
          planCode,
          billingCycle: cycle,
          provider: 'cashfree',
          cashfree_order_id: data.orderId,
        });
        setMessage(`Upgraded to ${planCode} via Cashfree`);
        await load();
        return;
      }

      setMessage('Checkout started, but no supported payment provider response was returned.');
    } catch (err) {
      if (err?.message === 'Payment cancelled') {
        setError('Payment cancelled');
      } else {
        setError(err.response?.data?.message || err.message || 'Checkout failed');
      }
    } finally {
      setBusy(false);
    }
  }

  const isCurrent = (plan) => Boolean(plan.code) && plan.code === subscription?.plan?.code;

  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        title="Billing"
        subtitle={<>Manage your {user?.tenant?.name || 'workspace'} subscription.</>}
      />

      {error && <div className="alert alert-error">{error}</div>}
      {message && <div className="alert alert-success">{message}</div>}

      <section className="card p-4">
        <h2 className="section-title">Current plan</h2>
        <div className="mt-2 flex flex-wrap items-center gap-3">
          <span className="font-display text-2xl font-bold text-slate-900">
            {subscription?.plan?.name || 'Free Trial'}
          </span>
          <StatusBadge status={subscription?.status || 'trialing'} />
          <span className="text-sm text-slate-500">
            {subscription?.currentPeriodEnd
              ? `Renews or ends ${formatDate(subscription.currentPeriodEnd, user?.timeZone)}`
              : ''}
          </span>
        </div>
        {cancelled ? (
          <p className="mt-2 text-sm font-medium text-amber-800">
            Cancelled. You can use the workspace until {periodEndText}. To continue after that, choose a plan
            below.
          </p>
        ) : null}
        <div className="mt-5 grid gap-4 sm:grid-cols-3">
          <div>
            <label className="field-label">Billing cycle</label>
            <select value={cycle} onChange={(e) => setCycle(e.target.value)} className="input w-full">
              <option value="monthly">Monthly</option>
              <option value="yearly">Yearly</option>
            </select>
          </div>
          <div>
            <label className="field-label">Pay with</label>
            <select value={provider} onChange={(e) => setProvider(e.target.value)} className="input w-full">
              {providers.length === 0 && <option value="dev">Simulated (dev)</option>}
              {providers.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="field-label">Coupon</label>
            <input
              value={couponCode}
              onChange={(e) => setCouponCode(e.target.value.toUpperCase())}
              placeholder="WELCOME20"
              className="input w-full uppercase"
            />
          </div>
        </div>
        {providers.length === 0 && (
          <p className="mt-2 text-xs text-slate-400">
            Online payment is not set up yet. Contact UrbanCode support to change your plan.
          </p>
        )}
        {canCancel ? (
          <button
            type="button"
            disabled={busy}
            onClick={() => setCancelOpen(true)}
            className="btn btn-soft-red btn-sm mt-4"
          >
            Cancel subscription
          </button>
        ) : null}
      </section>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        {plans.map((plan) => (
          <div
            key={plan._id}
            className={`card flex flex-col p-6 ${isCurrent(plan) ? 'ring-2 ring-brand-600' : ''}`}
          >
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-base font-bold text-slate-900">{plan.name}</h3>
              {isCurrent(plan) ? <span className="badge badge-good">Current plan</span> : null}
            </div>
            <p className="mt-1 text-sm text-slate-500">{plan.description}</p>
            <p className="mt-4 text-3xl font-bold tracking-tight text-slate-900">
              {formatMoney(cycle === 'yearly' ? plan.priceYearly : plan.priceMonthly)}
              <span className="text-sm font-medium text-slate-500">/{cycle === 'yearly' ? 'yr' : 'mo'}</span>
            </p>
            <ul className="mb-5 mt-4 flex-1 space-y-2 text-sm text-slate-600">
              {[
                ['Users', plan.limits?.users],
                ['Modules', plan.limits?.modules],
                ['Records', plan.limits?.records],
                ['Workflows', plan.limits?.workflows],
              ].map(([label, limit]) => (
                <li key={label} className="flex justify-between gap-3">
                  <span>{label}</span>
                  <span className="font-semibold text-slate-900">{limit ?? '—'}</span>
                </li>
              ))}
            </ul>
            <button
              type="button"
              disabled={busy}
              onClick={() => checkout(plan.code)}
              className={`btn w-full ${isCurrent(plan) ? 'btn-secondary' : 'btn-primary'}`}
            >
              {busy ? 'Processing…' : `Choose ${plan.name}`}
            </button>
          </div>
        ))}
      </div>

      <section className="card overflow-x-auto">
        <div className="border-b border-slate-100 px-4 py-3 text-sm font-semibold">Payment history</div>
        <table className="w-full text-sm">
          <thead className="table-head">
            <tr>
              <th className="px-4 py-2">Description</th>
              <th className="px-4 py-2">Amount</th>
              <th className="px-4 py-2">Provider</th>
              <th className="px-4 py-2">Status</th>
              <th className="px-4 py-2">Date</th>
            </tr>
          </thead>
          <tbody>
            {invoices.map((inv) => (
              <tr key={inv._id} className="border-t border-slate-100">
                <td className="px-4 py-2">{inv.description}</td>
                <td className="px-4 py-2">{formatMoney(inv.amount)}</td>
                <td className="px-4 py-2 capitalize">{inv.provider || '—'}</td>
                <td className="px-4 py-2">
                  <StatusBadge status={inv.status} />
                </td>
                <td className="px-4 py-2">{formatDate(inv.paidAt || inv.createdAt, user?.timeZone)}</td>
              </tr>
            ))}
            {invoices.length === 0 && (
              <tr>
                <td colSpan={5} className="px-4 py-6 text-center text-slate-500">
                  No invoices yet
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </section>
      <ConfirmDialog
        open={cancelOpen}
        title="Cancel subscription?"
        message={`You can use the workspace until ${periodEndText}. After that it stops working until you choose a plan again. Your data is not deleted.`}
        confirmLabel="Cancel subscription"
        cancelLabel="Keep subscription"
        busy={busy}
        onClose={() => setCancelOpen(false)}
        onConfirm={cancelSubscription}
      />
    </div>
  );
}
