import { useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../services/api';
import AuthLayout from '../components/AuthLayout';
import { getApiErrorMessage } from '../utils/apiError';

export default function ForgotPassword() {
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
    <AuthLayout
      title="Reset password"
      subtitle="We will email a one-time code so you can set a new password."
      action={
        <Link to="/login" className="btn btn-secondary">
          Sign in
        </Link>
      }
    >
      {error ? <div className="alert alert-error mt-4">{error}</div> : null}
      {message ? <div className="alert alert-success mt-4">{message}</div> : null}

      {step === 'request' ? (
        <form onSubmit={requestCode} className="mt-6 space-y-4">
          <label className="field-label mb-0">
            Email
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="input mt-1.5 w-full"
              placeholder="you@institute.com"
            />
          </label>
          <button type="submit" disabled={submitting} className="btn btn-primary w-full">
            {submitting ? 'Sending…' : 'Send reset code'}
          </button>
        </form>
      ) : null}

      {step === 'reset' ? (
        <form onSubmit={reset} className="mt-6 space-y-4">
          <label className="field-label mb-0">
            Email
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="input mt-1.5 w-full"
            />
          </label>
          <label className="field-label mb-0">
            Reset code
            <input
              required
              value={code}
              onChange={(e) => setCode(e.target.value)}
              className="input mt-1.5 w-full tracking-widest"
              placeholder="6-digit code"
            />
          </label>
          <label className="field-label mb-0">
            New password
            <input
              type="password"
              required
              minLength={8}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className="input mt-1.5 w-full"
            />
          </label>
          <label className="field-label mb-0">
            Confirm password
            <input
              type="password"
              required
              minLength={8}
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              className="input mt-1.5 w-full"
            />
          </label>
          <button type="submit" disabled={submitting} className="btn btn-primary w-full">
            {submitting ? 'Updating…' : 'Update password'}
          </button>
          <button type="button" onClick={requestCode} disabled={submitting} className="btn btn-ghost w-full">
            Resend code
          </button>
        </form>
      ) : null}

      {step === 'done' ? (
        <div className="mt-6">
          <Link to="/login" className="btn btn-primary w-full">
            Back to sign in
          </Link>
        </div>
      ) : null}
    </AuthLayout>
  );
}
