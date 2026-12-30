import { Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function AdminPage() {
  const { user } = useAuth();
  if (!user?.isSuperAdmin) return <Navigate to="/app" replace />;
  return <Navigate to="/platform" replace />;
}
