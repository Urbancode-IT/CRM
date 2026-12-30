import { useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import AuthLayout from '../components/AuthLayout';
import { postAuthPath } from '../utils/postAuthPath';

const TIME_ZONES = [
  { value: 'Asia/Kolkata', label: '(GMT 5:30) India Standard Time (Asia/Kolkata)' },
  { value: 'Asia/Dubai', label: '(GMT 4:00) Gulf Standard Time (Asia/Dubai)' },
  { value: 'America/New_York', label: '(GMT -5:00) Eastern Time (America/New_York)' },
  { value: 'Europe/London', label: '(GMT 0:00) Greenwich Mean Time (Europe/London)' },
];

const LANGUAGES = [
  { value: 'en-US', label: 'English (United States)' },
  { value: 'en-IN', label: 'English (India)' },
  { value: 'ta-IN', label: 'Tamil (India)' },
];

const CURRENCIES = [
  { value: 'India', label: 'India (INR)' },
  { value: 'United States', label: 'United States (USD)' },
  { value: 'United Arab Emirates', label: 'UAE (AED)' },
];

export default function Onboarding() {
  const { user, completeOnboarding } = useAuth();
  const navigate = useNavigate();

  const [instituteName, setInstituteName] = useState('');
  const [studentCount, setStudentCount] = useState('');
  const [timeZone, setTimeZone] = useState('Asia/Kolkata');
  const [language, setLanguage] = useState('en-US');
  const [currencyLocale, setCurrencyLocale] = useState('India');
  const [loadSample, setLoadSample] = useState(true);
  const [businessCategory, setBusinessCategory] = useState(user?.tenant?.businessCategory || 'tuition');
  const [touched, setTouched] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  if (!user) return <Navigate to="/login" replace />;
  if (user.onboardingCompleted) {
    return <Navigate to={postAuthPath(user)} replace />;
  }

  const nameEmpty = !instituteName.trim();
  const showNameError = touched && nameEmpty;

  async function handleSubmit(e) {
    e.preventDefault();
    setTouched(true);
    setError('');
    if (nameEmpty) return;

    setSubmitting(true);
    try {
      await completeOnboarding({
        instituteName: instituteName.trim(),
        studentCount: studentCount === '' ? null : Number(studentCount),
        timeZone,
        language,
        currencyLocale,
        businessCategory,
        loadSampleData: loadSample,
      });
      navigate('/feature-intro', { replace: true });
    } catch (err) {
      setError(err.response?.data?.message || 'Could not complete setup');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AuthLayout
      wide
      title={`Hi ${user.name}`}
      subtitle="Set your institute details once. They are used for student fees, attendance and class reports."
    >
      <form onSubmit={handleSubmit} noValidate>
        {error && <div className="alert alert-error mb-4">{error}</div>}

        <label className="field-label">Institute / class name</label>
        <input
          type="text"
          value={instituteName}
          onChange={(e) => setInstituteName(e.target.value)}
          onBlur={() => setTouched(true)}
          placeholder="e.g. Bright Minds Tuition / AquaSwim Academy"
          className={`input w-full ${showNameError ? 'border-red-400 focus:border-red-400' : ''}`}
        />
        {showNameError && <p className="mt-1 text-xs text-red-600">Institute name is required.</p>}

        <label className="field-label mt-4">Student count</label>
        <input
          type="number"
          min="0"
          value={studentCount}
          onChange={(e) => setStudentCount(e.target.value)}
          placeholder="Optional"
          className="input mb-4 w-full"
        />

        <label className="field-label">Business category</label>
        <select
          value={businessCategory}
          onChange={(e) => setBusinessCategory(e.target.value)}
          className="input mb-4 w-full"
        >
          <option value="tuition">Tuition / Coaching</option>
          <option value="swimming">Swimming class</option>
          <option value="dance">Dance class</option>
          <option value="music">Music / Instrument class</option>
          <option value="sports">Sports / Fitness class</option>
          <option value="school">School / Education</option>
          <option value="training">Training Institute</option>
          <option value="service">Service Business</option>
          <option value="other">Other</option>
        </select>

        <label className="field-label">Time zone</label>
        <select value={timeZone} onChange={(e) => setTimeZone(e.target.value)} className="input mb-4 w-full">
          {TIME_ZONES.map((tz) => (
            <option key={tz.value} value={tz.value}>
              {tz.label}
            </option>
          ))}
        </select>

        <label className="field-label">Language</label>
        <select value={language} onChange={(e) => setLanguage(e.target.value)} className="input mb-4 w-full">
          {LANGUAGES.map((lang) => (
            <option key={lang.value} value={lang.value}>
              {lang.label}
            </option>
          ))}
        </select>

        <label className="field-label">Currency</label>
        <select
          value={currencyLocale}
          onChange={(e) => setCurrencyLocale(e.target.value)}
          className="input mb-5 w-full"
        >
          {CURRENCIES.map((c) => (
            <option key={c.value} value={c.value}>
              {c.label}
            </option>
          ))}
        </select>

        <label className="mb-6 flex cursor-pointer items-center gap-2.5 text-sm text-slate-700">
          <input
            type="checkbox"
            checked={loadSample}
            onChange={(e) => setLoadSample(e.target.checked)}
            className="h-4 w-4 rounded border-brand-200 text-brand-600 focus:ring-brand-500"
          />
          Load sample student data
        </label>

        <button type="submit" disabled={submitting} className="btn btn-primary w-full">
          {submitting ? 'Saving...' : 'Continue'}
        </button>
      </form>
    </AuthLayout>
  );
}
