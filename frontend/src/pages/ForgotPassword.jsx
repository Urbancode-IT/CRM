import { useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../services/api';
import BrandMark from '../components/BrandMark';
import { BRAND_NAME } from '../constants/brand';
import { useTheme } from '../context/ThemeContext';
import { getApiErrorMessage } from '../utils/apiError';

export default function ForgotPassword() {
  const { colors } = useTheme();
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [step, setStep] = useState('request'); // request | reset | done
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);

  async function requestCode(e) {
    e.preventDefault();
    setError('');
    setMessage('');
    setSubmitting(true);
    try {
      const res = await api.post('/auth/password/forgot', { email });
      setMessage(res.data.message || 'If an account exists, a code was sent.');
      setStep('reset');
    } catch (err) {
      setError(getApiErrorMessage(err, 'Could not send reset code'));
    } finally {
      setSubmitting(false);
    }
  }

  async function reset(e) {
    e.preventDefault();
    setError('');
    setMessage('');
    if (newPassword !== confirm) {
      setError('Passwords do not match');
      return;
    }
    setSubmitting(true);
    try {
      const res = await api.post('/auth/password/reset', { email, code, newPassword });
      setMessage(res.data.message || 'Password updated');
      setStep('done');
    } catch (err) {
      setError(getApiErrorMessage(err, 'Could not reset password'));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#f7f9fc] px-4 py-10">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
        <div className="mb-6 flex items-center gap-2.5">
          <BrandMark className="h-8 w-8" color={colors[600]} />
          <span className="font-display text-lg font-semibold">{BRAND_NAME}</span>
        </div>
        <h1 className="font-display text-2xl font-semibold text-slate-900">Reset password</h1>
        <p className="mt-1.5 text-sm text-slate-500">
          We will email a one-time code so you can set a new password.
        </p>

        {error ? (
          <div className="mt-4 rounded-xl border border-red-100 bg-red-50 px-3.5 py-2.5 text-sm text-red-600">
            {error}
          </div>
        ) : null}
        {message ? (
          <div className="mt-4 rounded-xl border border-emerald-100 bg-emerald-50 px-3.5 py-2.5 text-sm text-emerald-700">
            {message}
          </div>
        ) : null}

        {step === 'request' ? (
          <form onSubmit={requestCode} className="mt-6 space-y-4">
            <label className="block text-xs font-semibold text-slate-600">
              Email
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
                placeholder="you@institute.com"
              />
            </label>
            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded-xl px-3 py-3 text-sm font-semibold text-white disabled:opacity-60"
              style={{ backgroundColor: colors[600] }}
            >
              {submitting ? 'Sending…' : 'Send reset code'}
            </button>
          </form>
        ) : null}

        {step === 'reset' ? (
          <form onSubmit={reset} className="mt-6 space-y-4">
            <label className="block text-xs font-semibold text-slate-600">
              Email
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
              />
            </label>
            <label className="block text-xs font-semibold text-slate-600">
              Reset code
              <input
                required
                value={code}
                onChange={(e) => setCode(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm tracking-widest"
                placeholder="6-digit code"
              />
            </label>
            <label className="block text-xs font-semibold text-slate-600">
              New password
              <input
                type="password"
                required
                minLength={8}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
              />
            </label>
            <label className="block text-xs font-semibold text-slate-600">
              Confirm password
              <input
                type="password"
                required
                minLength={8}
                value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
              />
            </label>
            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded-xl px-3 py-3 text-sm font-semibold text-white disabled:opacity-60"
              style={{ backgroundColor: colors[600] }}
            >
              {submitting ? 'Updating…' : 'Update password'}
            </button>
            <button
              type="button"
              onClick={requestCode}
              disabled={submitting}
              className="w-full text-sm text-slate-500 underline"
            >
              Resend code
            </button>
          </form>
        ) : null}

        {step === 'done' ? (
          <div className="mt-6">
            <Link
              to="/login"
              className="inline-flex w-full items-center justify-center rounded-xl px-3 py-3 text-sm font-semibold text-white"
              style={{ backgroundColor: colors[600] }}
            >
              Back to sign in
            </Link>
          </div>
        ) : null}

        <p className="mt-6 text-center text-sm text-slate-500">
          <Link to="/login" className="font-semibold text-slate-900 hover:underline">
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
}
