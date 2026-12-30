import { useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import AuthLayout from '../components/AuthLayout';
import { verticalLabel } from '../constants/brand';
import { postAuthPath } from '../utils/postAuthPath';

function featureList(category) {
  const kind = verticalLabel(category);
  return [
    {
      title: 'Students & batches',
      body: `Manage ${kind} students, levels, and batch details in one list.`,
    },
    {
      title: 'Fee tracking',
      body: 'See monthly fees collected, pending, and overdue payments.',
    },
    {
      title: 'Attendance',
      body: 'Mark daily attendance and spot absences early.',
    },
    {
      title: 'Tasks',
      body: 'Keep follow-ups, reports, and class work organised.',
    },
  ];
}

export default function FeatureIntro() {
  const { user, dismissFeatureIntro } = useAuth();
  const navigate = useNavigate();
  const [submitting, setSubmitting] = useState(false);

  if (!user) return <Navigate to="/login" replace />;
  if (!user.onboardingCompleted) return <Navigate to="/onboarding" replace />;
  if (user.featureIntroSeen) return <Navigate to={postAuthPath(user)} replace />;

  async function finish() {
    setSubmitting(true);
    try {
      await dismissFeatureIntro();
      navigate(postAuthPath({ ...user, featureIntroSeen: true }), { replace: true });
    } catch {
      navigate(postAuthPath({ ...user, featureIntroSeen: true }), { replace: true });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AuthLayout
      wide
      title={`Your ${verticalLabel(user?.tenant?.businessCategory || user?.businessCategory)} dashboard is ready`}
      subtitle={
        user.instituteName
          ? `Setup saved for ${user.instituteName}. Here is what you can manage next.`
          : 'Here is what you can manage next.'
      }
    >
      <ul className="divide-y divide-slate-100 border-y border-slate-100">
        {featureList(user?.tenant?.businessCategory || user?.businessCategory).map((item) => (
          <li key={item.title} className="py-4">
            <div className="font-semibold text-slate-900">{item.title}</div>
            <p className="mt-1 text-sm text-slate-500">{item.body}</p>
          </li>
        ))}
      </ul>

      <div className="mt-8 flex items-center justify-end gap-3">
        <button type="button" onClick={finish} disabled={submitting} className="btn btn-ghost">
          Skip
        </button>
        <button type="button" onClick={finish} disabled={submitting} className="btn btn-primary">
          {submitting ? 'Opening...' : 'Open dashboard'}
        </button>
      </div>
    </AuthLayout>
  );
}
