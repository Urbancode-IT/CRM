import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import api from '../services/api';
import { DoneMessage, PublicLayout } from '../components/AuthLayout';

export default function PublicFormPage() {
  const { token } = useParams();
  const [form, setForm] = useState(null);
  const [values, setValues] = useState({});
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);

  useEffect(() => {
    api
      .get(`/public/forms/${token}`)
      .then((res) => {
        setForm(res.data.form);
        const initial = {};
        (res.data.form.fields || []).forEach((f) => {
          initial[f.key] = f.defaultValue || '';
        });
        setValues(initial);
      })
      .catch((err) => setError(err.response?.data?.message || 'Form not found'));
  }, [token]);

  async function submit(e) {
    e.preventDefault();
    setError('');
    try {
      await api.post(`/public/forms/${token}/submit`, { values });
      setDone(true);
    } catch (err) {
      setError(err.response?.data?.message || 'Submit failed');
    }
  }

  if (done) {
    return (
      <PublicLayout title={form?.name || 'Form'} icon="page">
        <DoneMessage title="Thanks, response submitted" />
      </PublicLayout>
    );
  }

  return (
    <PublicLayout title={form?.name || 'Form'} subtitle={form?.description} icon="page">
      {error && <div className="alert alert-error mb-4">{error}</div>}
      {form && (
        <form onSubmit={submit}>
          <div className="space-y-4">
            {(form.fields || []).map((field) => (
              <label key={field.key} className="block text-sm">
                <span className="field-label">
                  {field.name}
                  {field.required ? ' *' : ''}
                </span>
                {field.type === 'textarea' ? (
                  <textarea
                    required={field.required}
                    value={values[field.key] || ''}
                    onChange={(e) => setValues({ ...values, [field.key]: e.target.value })}
                    className="input w-full"
                    rows={3}
                  />
                ) : field.type === 'select' || field.type === 'dropdown' ? (
                  <select
                    required={field.required}
                    value={values[field.key] || ''}
                    onChange={(e) => setValues({ ...values, [field.key]: e.target.value })}
                    className="input w-full"
                  >
                    <option value="">Select</option>
                    {(field.options || []).map((o) => (
                      <option key={o} value={o}>
                        {o}
                      </option>
                    ))}
                  </select>
                ) : (
                  <input
                    type={field.type === 'number' ? 'number' : field.type === 'email' ? 'email' : 'text'}
                    required={field.required}
                    value={values[field.key] || ''}
                    onChange={(e) => setValues({ ...values, [field.key]: e.target.value })}
                    className="input w-full"
                  />
                )}
              </label>
            ))}
          </div>
          <button type="submit" className="btn btn-primary mt-5 w-full">
            Submit
          </button>
        </form>
      )}
    </PublicLayout>
  );
}
