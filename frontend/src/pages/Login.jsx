import { useCallback, useState } from 'react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { postAuthPath } from '../utils/postAuthPath';
import AuthLayout from '../components/AuthLayout';
import GoogleSignInButton from '../components/GoogleSignInButton';
import { BRAND_NAME } from '../constants/brand';
import { getApiErrorMessage } from '../utils/apiError';

function safeNextPath(raw, fallbackUser) {
  if (typeof raw === 'string' && raw.startsWith('/') && !raw.startsWith('//')) {
    if (raw.startsWith('/app') || raw.startsWith('/account') || raw.startsWith('/platform')) return raw;
  }
  return postAuthPath(fallbackUser);
}

export default function Login() {
  const { login, verifyMfa, loginWithOtp, loginWithGoogle, user, loading } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const nextParam = searchParams.get('next');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [phone, setPhone] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [mfaToken, setMfaToken] = useState('');
  const [mfaCode, setMfaCode] = useState('');
  const [mode, setMode] = useState('password'); // password | otp | mfa
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleGoogleCredential = useCallback(
    async (credential) => {
      setError('');
      const result = await loginWithGoogle(credential);
      if (result?.mfaRequired) {
        setMfaToken(result.mfaToken);
        setMode('mfa');
        setMessage(result.message || 'Enter authenticator code');
        return;
      }
      navigate(safeNextPath(nextParam, result));
    },
    [loginWithGoogle, navigate, nextParam]
  );

  const handleGoogleError = useCallback((message) => {
    setError(message || 'Google Sign-In failed');
  }, []);

  if (!loading && user) {
    return <Navigate to={safeNextPath(nextParam, user)} replace />;
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setMessage('');
    setSubmitting(true);
    try {
      const result = await login(email, password);
      if (result?.mfaRequired) {
        setMfaToken(result.mfaToken);
        setMode('mfa');
        setMessage(result.message || 'Enter authenticator code');
        return;
      }
      navigate(safeNextPath(nextParam, result));
    } catch (err) {
      setError(getApiErrorMessage(err, 'Login failed'));
    } finally {
      setSubmitting(false);
    }
  }

  async function handleMfa(e) {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const loggedInUser = await verifyMfa(mfaToken, mfaCode);
      navigate(safeNextPath(nextParam, loggedInUser));
    } catch (err) {
      setError(getApiErrorMessage(err, 'MFA failed'));
    } finally {
      setSubmitting(false);
    }
  }

  async function requestOtp(e) {
    e.preventDefault();
    setError('');
    setMessage('');
    setSubmitting(true);
    try {
      const { default: api } = await import('../services/api');
      const res = await api.post('/auth/otp/request', { phone, email: phone ? undefined : email });
      setMessage(res.data.message || 'OTP sent');
    } catch (err) {
      setError(getApiErrorMessage(err, 'Could not send OTP'));
    } finally {
      setSubmitting(false);
    }
  }

  async function verifyOtp(e) {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const result = await loginWithOtp({ phone, email: phone ? undefined : email, code: otpCode });
      if (result?.mfaRequired) {
        setMfaToken(result.mfaToken);
        setMode('mfa');
        setMessage(result.message || 'Enter authenticator code');
        return;
      }
      navigate(safeNextPath(nextParam, result));
    } catch (err) {
      setError(getApiErrorMessage(err, 'OTP login failed'));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AuthLayout
      title="Sign in"
      subtitle={`Open your class workspace on ${BRAND_NAME}.`}
      action={
        <Link to="/register" className="btn btn-secondary">
          Create workspace
        </Link>
      }
    >
      {error && <div className="alert alert-error mb-5">{error}</div>}
      {message && <div className="alert alert-success mb-5">{message}</div>}

      <div className="mb-6 flex items-center justify-between gap-3">
        <div className="tabs">
          <button
            type="button"
            onClick={() => setMode('password')}
            className={`tab ${mode !== 'otp' ? 'is-active' : ''}`}
          >
            Password
          </button>
          <button
            type="button"
            onClick={() => setMode('otp')}
            className={`tab ${mode === 'otp' ? 'is-active' : ''}`}
          >
            OTP
          </button>
        </div>
        <Link to="/parent" className="link-action">
          Parent portal
        </Link>
      </div>

      {mode !== 'otp' && mode !== 'mfa' && (
        <GoogleSignInButton
          onCredential={handleGoogleCredential}
          onError={handleGoogleError}
          label="Continue with Google"
        />
      )}

      {mode === 'mfa' ? (
        <form onSubmit={handleMfa} className="mt-4">
          <label className="field-label">Authenticator / backup code</label>
          <input
            required
            value={mfaCode}
            onChange={(e) => setMfaCode(e.target.value)}
            className="input mb-4 w-full tracking-widest"
            placeholder="123456"
          />
          <button type="submit" disabled={submitting} className="btn btn-primary min-h-[2.75rem] w-full">
            {submitting ? 'Verifying…' : 'Verify & sign in'}
          </button>
        </form>
      ) : mode === 'otp' ? (
        <form className="mt-2 space-y-3">
          <input
            aria-label="Phone"
            placeholder="Phone with country code, or leave blank"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            className="input w-full"
          />
          {!phone && (
            <input
              type="email"
              placeholder="Email for OTP"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="input w-full"
            />
          )}
          <input
            placeholder="6-digit code"
            value={otpCode}
            onChange={(e) => setOtpCode(e.target.value)}
            className="input w-full tracking-widest"
          />
          <div className="flex gap-2">
            <button
              type="button"
              disabled={submitting}
              onClick={requestOtp}
              className="btn btn-secondary flex-1"
            >
              Send OTP
            </button>
            <button
              type="button"
              disabled={submitting}
              onClick={verifyOtp}
              className="btn btn-primary flex-1"
            >
              Verify
            </button>
          </div>
        </form>
      ) : (
        <>
          <div className="my-6 flex items-center gap-3">
            <div className="h-px flex-1 bg-slate-200" />
            <span className="text-xs font-semibold text-slate-500">or email</span>
            <div className="h-px flex-1 bg-slate-200" />
          </div>

          <form onSubmit={handleSubmit}>
            <label className="field-label">Email</label>
            <input
              type="email"
              required
              autoComplete="email"
              placeholder="you@institute.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="input mb-4 w-full"
            />

            <div className="mb-1.5 flex items-center justify-between">
              <label className="field-label mb-0">Password</label>
              <Link to="/forgot-password" className="text-xs font-medium text-brand-700 hover:underline">
                Forgot password?
              </Link>
            </div>
            <div className="relative mb-6">
              <input
                type={showPassword ? 'text' : 'password'}
                required
                autoComplete="current-password"
                placeholder="Enter your password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="input w-full pr-11"
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                tabIndex={-1}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute inset-y-0 right-0 flex items-center px-3.5 text-slate-400 transition hover:text-slate-700"
              >
                {showPassword ? (
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    className="h-4 w-4"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="M3.98 8.223A10.477 10.477 0 001.934 12c1.292 4.338 5.31 7.5 10.066 7.5.993 0 1.953-.138 2.863-.395M6.228 6.228A10.45 10.45 0 0112 4.5c4.756 0 8.773 3.162 10.065 7.5a10.522 10.522 0 01-4.293 5.774M6.228 6.228L3 3m3.228 3.228l3.65 3.65m7.894 7.894L21 21m-3.228-3.228l-3.65-3.65m0 0a3 3 0 10-4.243-4.243m4.242 4.242L9.88 9.88"
                    />
                  </svg>
                ) : (
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    className="h-4 w-4"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="M2.036 12.322a1.012 1.012 0 010-.639C3.423 7.51 7.36 4.5 12 4.5c4.638 0 8.573 3.007 9.963 7.178.07.207.07.431 0 .639C20.577 16.49 16.64 19.5 12 19.5c-4.638 0-8.573-3.007-9.963-7.178z"
                    />
                    <path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                  </svg>
                )}
              </button>
            </div>

            <button type="submit" disabled={submitting} className="btn btn-primary min-h-[2.75rem] w-full">
              {submitting ? 'Signing in…' : 'Sign in'}
            </button>
          </form>
        </>
      )}

      <p className="mt-7 text-center text-sm text-slate-500">
        New here?{' '}
        <Link to="/register" className="font-semibold text-slate-900 hover:underline">
          Create a workspace
        </Link>
      </p>
    </AuthLayout>
  );
}
