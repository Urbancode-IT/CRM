import { useEffect, useState } from 'react';
import api from '../../services/api';
import StatusBadge from '../../components/StatusBadge';
import PageHeader from '../../components/PageHeader';
import AddDialog from '../../components/AddDialog';
import { confirmAction } from '../../components/confirmAction';

export default function PlatformPlans() {
  const [plans, setPlans] = useState([]);
  const [modules, setModules] = useState([]);
  const [error, setError] = useState('');

  async function load() {
    const [p, m] = await Promise.all([api.get('/platform/plans'), api.get('/platform/modules')]);
    setPlans(p.data.plans || []);
    setModules(m.data.modules || []);
  }

  useEffect(() => {
    load().catch((err) => setError(err.response?.data?.message || 'Failed to load plans'));
  }, []);

  async function toggleModule(plan, key) {
    const next = plan.modules.includes(key) ? plan.modules.filter((k) => k !== key) : [...plan.modules, key];
    await api.put(`/platform/plans/${plan.id}/modules`, { moduleKeys: next });
    await load();
  }

  async function toggleActive(plan) {
    const verb = plan.isActive ? 'Disable' : 'Enable';
    const ok = await confirmAction({
      title: `${verb} plan`,
      message: `${verb} ${plan.name}?`,
      confirmLabel: verb,
      danger: plan.isActive,
    });
    if (!ok) return;
    await api.patch(`/platform/plans/${plan.id}`, { isActive: !plan.isActive });
    await load();
  }

  async function savePricing(plan, field, value) {
    await api.patch(`/platform/plans/${plan.id}`, { [field]: Number(value) });
    await load();
  }

  async function createPlan(e) {
    e.preventDefault();
    const form = new FormData(e.target);
    await api.post('/platform/plans', {
      code: form.get('code'),
      name: form.get('name'),
      priceMonthly: Number(form.get('priceMonthly') || 0),
      priceYearly: Number(form.get('priceYearly') || 0),
    });
    e.target.reset();
    await load();
  }

  return (
    <div>
      <PageHeader
        title="Plans"
        subtitle="Set prices and choose which modules each plan includes. Prices save when you leave the field."
      />
      {error ? <p className="alert alert-error mt-2">{error}</p> : null}
      <AddDialog label="Create plan" submitLabel="Create plan" onSubmit={createPlan}>
        <label className="field-label mb-0">
          Plan code
          <input name="code" required placeholder="growth" className="input mt-1 w-full font-normal" />
        </label>
        <label className="field-label mb-0">
          Plan name
          <input name="name" required placeholder="Growth" className="input mt-1 w-full font-normal" />
        </label>
        <label className="field-label mb-0">
          Monthly price
          <input
            name="priceMonthly"
            type="number"
            placeholder="0"
            className="input mt-1 w-full font-normal"
          />
        </label>
        <label className="field-label mb-0">
          Yearly price
          <input name="priceYearly" type="number" placeholder="0" className="input mt-1 w-full font-normal" />
        </label>
      </AddDialog>
      <div className="mt-4 space-y-4">
        {plans.map((plan) => (
          <div key={plan.id} className="card p-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-display text-xl font-bold text-slate-900">{plan.name}</span>
                  <span className="badge badge-neutral">{plan.code}</span>
                  <StatusBadge status={plan.isActive ? 'active' : 'inactive'} />
                </div>
                <div className="mt-3 flex flex-wrap gap-4 text-xs font-semibold text-slate-600">
                  <label>
                    Monthly
                    <input
                      type="number"
                      defaultValue={plan.priceMonthly}
                      onBlur={(e) => savePricing(plan, 'priceMonthly', e.target.value)}
                      className="input input-sm ml-2 w-24 font-normal"
                    />
                  </label>
                  <label>
                    Yearly
                    <input
                      type="number"
                      defaultValue={plan.priceYearly}
                      onBlur={(e) => savePricing(plan, 'priceYearly', e.target.value)}
                      className="input input-sm ml-2 w-24 font-normal"
                    />
                  </label>
                </div>
              </div>
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => toggleActive(plan)}>
                {plan.isActive ? 'Disable' : 'Enable'}
              </button>
            </div>
            <div className="mt-4 flex flex-wrap gap-2 border-t border-slate-100 pt-4">
              {modules.map((mod) => {
                const on = (plan.modules || []).includes(mod.key);
                return (
                  <button
                    key={mod.key}
                    type="button"
                    onClick={() => toggleModule(plan, mod.key)}
                    aria-pressed={on}
                    className={`rounded-full border px-2.5 py-1 text-xs font-semibold transition ${
                      on
                        ? 'border-brand-600 bg-brand-600 text-white'
                        : 'border-slate-200 bg-white text-slate-500 hover:bg-slate-50'
                    }`}
                  >
                    {mod.name}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
