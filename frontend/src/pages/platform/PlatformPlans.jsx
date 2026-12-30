import { useEffect, useState } from 'react';
import api from '../../services/api';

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
    if (!window.confirm(`${plan.isActive ? 'Disable' : 'Enable'} ${plan.name}?`)) return;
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
      <h1 className="text-xl font-semibold">Plans</h1>
      {error ? <p className="mt-2 text-sm text-rose-600">{error}</p> : null}
      <form onSubmit={createPlan} className="mt-4 grid gap-2 rounded-2xl border border-slate-200 bg-white p-4 md:grid-cols-5">
        <input name="code" required placeholder="code" className="rounded-lg border border-slate-200 px-3 py-2 text-sm" />
        <input name="name" required placeholder="name" className="rounded-lg border border-slate-200 px-3 py-2 text-sm" />
        <input name="priceMonthly" type="number" placeholder="monthly" className="rounded-lg border border-slate-200 px-3 py-2 text-sm" />
        <input name="priceYearly" type="number" placeholder="yearly" className="rounded-lg border border-slate-200 px-3 py-2 text-sm" />
        <button type="submit" className="rounded-lg bg-slate-900 px-3 py-2 text-sm text-white">
          Create plan
        </button>
      </form>
      <div className="mt-4 space-y-4">
        {plans.map((plan) => (
          <div key={plan.id} className="rounded-2xl border border-slate-200 bg-white p-4">
            <div className="flex items-center justify-between">
              <div>
                <div className="font-semibold">{plan.name}</div>
                <div className="mt-2 flex flex-wrap gap-2 text-xs text-slate-500">
                  <span>{plan.code}</span>
                  <label>
                    Monthly
                    <input
                      type="number"
                      defaultValue={plan.priceMonthly}
                      onBlur={(e) => savePricing(plan, 'priceMonthly', e.target.value)}
                      className="ml-1 w-20 rounded border border-slate-200 px-1 py-0.5"
                    />
                  </label>
                  <label>
                    Yearly
                    <input
                      type="number"
                      defaultValue={plan.priceYearly}
                      onBlur={(e) => savePricing(plan, 'priceYearly', e.target.value)}
                      className="ml-1 w-20 rounded border border-slate-200 px-1 py-0.5"
                    />
                  </label>
                </div>
              </div>
              <button type="button" className="text-xs underline" onClick={() => toggleActive(plan)}>
                {plan.isActive ? 'Disable' : 'Enable'}
              </button>
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              {modules.map((mod) => {
                const on = (plan.modules || []).includes(mod.key);
                return (
                  <button
                    key={mod.key}
                    type="button"
                    onClick={() => toggleModule(plan, mod.key)}
                    className={`rounded-full px-2.5 py-1 text-xs ${on ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-600'}`}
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
