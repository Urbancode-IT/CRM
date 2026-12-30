import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { postAuthPath } from '../utils/postAuthPath';

export default function ProtectedRoute({ children, allowIncomplete = false }) {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return <div className="flex h-screen items-center justify-center text-slate-500">Loading...</div>;
  }
  if (!user) {
    const next = `${location.pathname}${location.search || ''}`;
    const loginTo = next && next !== '/' ? `/login?next=${encodeURIComponent(next)}` : '/login';
    return <Navigate to={loginTo} replace />;
  }

  if (!allowIncomplete && !user.isSuperAdmin) {
    const target = postAuthPath(user);
    if (target !== '/app') {
      return <Navigate to={target} replace />;
    }
  }

  if (allowIncomplete) {
    if (location.pathname === '/onboarding' && user.onboardingCompleted) {
      return <Navigate to={postAuthPath(user)} replace />;
    }
    if (location.pathname === '/feature-intro') {
      if (!user.onboardingCompleted) return <Navigate to="/onboarding" replace />;
      if (user.featureIntroSeen) return <Navigate to={postAuthPath(user)} replace />;
    }
  }

  return children;
}
