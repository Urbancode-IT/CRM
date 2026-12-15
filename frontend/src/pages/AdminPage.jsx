import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { Navigate } from 'react-router-dom';

export default function AdminPage() {
  const { user } = useAuth();
  if (!user?.isSuperAdmin) return <Navigate to="/app" replace />;

  return (
    <div className="mx-auto max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
      <h1 className="text-lg font-semibold text-slate-900">Platform rent dashboard moved</h1>
      <p className="mt-2 text-sm text-slate-600">
        App rent + all-in-one owner dashboard ippo <strong>separate login</strong>-la iruku. Rent kudutha centres-oda
        app-la ithu theriyathu.
      </p>
      <p className="mt-3 text-sm text-slate-600">
        Open:{' '}
        <Link className="font-semibold text-brand-600 underline" to="/owner-rent">
          /owner-rent
        </Link>
      </p>
      <p className="mt-2 text-xs text-slate-400">Email + password → backend .env OWNER_VAULT_EMAIL / OWNER_VAULT_PASSWORD</p>
    </div>
  );
}
