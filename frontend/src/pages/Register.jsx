import { useCallback, useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { postAuthPath } from '../utils/postAuthPath';
import BrandMark from '../components/BrandMark';
import GoogleSignInButton from '../components/GoogleSignInButton';
import { BRAND_NAME } from '../constants/brand';
import { getApiErrorMessage } from '../utils/apiError';

const CATEGORIES = [
  { value: 'tuition', label: 'Tuition / Coaching' },
  { value: 'swimming', label: 'Swimming class' },
  { value: 'dance', label: 'Dance class' },
  { value: 'music', label: 'Music / Instrument class' },
  { value: 'sports', label: 'Sports / Fitness class' },
  { value: 'school', label: 'School / Education' },
  { value: 'training', label: 'Training Institute' },
  { value: 'service', label: 'Service Business' },
  { value: 'other', label: 'Other' },
];

export default function Register() {
  const { register, loginWithGoogle, user, loading } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({
    name: '',
    email: '',
    password: '',
    businessName: '',
    businessCategory: 'tuition',
  });
  const [error, setError] = useState('');
  const [emailTaken, setEmailTaken] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const handleGoogleCredential = useCallback(
    async (credential) => {
      setError('');
      const created = await loginWithGoogle(credential);
      navigate(postAuthPath(created));
    },
    [loginWithGoogle, navigate]
  );

  const handleGoogleError = useCallback((message) => {
    setError(message || 'Google Sign-In failed');
  }, []);

  if (!loading && user) {
    return <Navigate to={postAuthPath(user)} replace />;
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setEmailTaken(false);
    setSubmitting(true);
    try {
      const created = await register(form);
      navigate(postAuthPath(created));
    } catch (err) {
      const message = getApiErrorMessage(err, 'Registration failed');
      const taken =
        err?.response?.status === 409 || /already registered/i.test(message);
      setEmailTaken(taken);
      setError(
        taken
          ? 'This email is already registered. Please log in instead.'
          : message
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="flex min-h-screen flex-col bg-[#f7f9fc]">
      <header className="mx-auto flex w-full max-w-5xl items-center justify-between px-6 py-5">
        <Link to="/" className="flex items-center gap-2.5">
          <BrandMark className="h-8 w-8" />
          <span className="font-display text-lg font-semibold text-slate-900">{BRAND_NAME}</span>
        </Link>
        <Link
          to="/login"
          className="btn btn-secondary btn-sm"
        >
          Login
        </Link>
      </header>

      <div className="flex flex-1 items-center justify-center px-4 pb-12">
        <form
          onSubmit={handleSubmit}
          className="w-full max-w-md rounded-2xl border border-slate-200/80 bg-white p-8 shadow-[0_20px_50px_-24px_rgba(15,23,42,0.25)]"
        >
          <h1 className="page-title mb-1">Create your workspace</h1>
          <p className="mb-6 text-sm text-slate-500">Start a 14-day free trial on {BRAND_NAME}.</p>

          {error && (
            <div className="alert alert-error mb-4">
              <p>{error}</p>
              {emailTaken && (
                <Link to="/login" className="mt-2 inline-block font-medium underline">
                  Go to login
                </Link>
              )}
            </div>
          )}

          <GoogleSignInButton
            onCredential={handleGoogleCredential}
            onError={handleGoogleError}
            label="Continue with Google"
          />

          <div className="my-5 flex items-center gap-3">
            <div className="h-px flex-1 bg-slate-200" />
            <span className="text-xs font-semibold text-slate-500">
              or email
            </span>
            <div className="h-px flex-1 bg-slate-200" />
          </div>

          {[
            ['name', 'Your name', 'text'],
            ['email', 'Email', 'email'],
            ['password', 'Password (min 8 characters)', 'password'],
            ['businessName', 'Business / institute name', 'text'],
          ].map(([key, label, type]) => (
            <div key={key} className="mb-4">
              <label className="mb-1 block text-xs font-medium text-slate-600">{label}</label>
              <input
                type={type}
                required
                minLength={key === 'password' ? 8 : undefined}
                value={form[key]}
                onChange={(e) => setForm({ ...form, [key]: e.target.value })}
                className="input w-full"
              />
            </div>
          ))}

          <label className="mb-1 block text-xs font-medium text-slate-600">Business category</label>
          <select
            value={form.businessCategory}
            onChange={(e) => setForm({ ...form, businessCategory: e.target.value })}
            className="input mb-6 w-full"
          >
            {CATEGORIES.map((c) => (
              <option key={c.value} value={c.value}>
                {c.label}
              </option>
            ))}
          </select>

          <button
            type="submit"
            disabled={submitting}
            className="btn btn-primary w-full"
          >
            {submitting ? 'Creating...' : 'Start free trial'}
          </button>
        </form>
      </div>
    </div>
  );
}
