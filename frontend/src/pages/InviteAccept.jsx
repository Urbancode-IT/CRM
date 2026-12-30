import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import AuthLayout from '../components/AuthLayout';
import { postAuthPath } from '../utils/postAuthPath';

export default function InviteAccept() {
  const { token } = useParams();
  const navigate = useNavigate();
  const auth = useAuth();
  const [preview, setPreview] = useState(null);
  const [name, setName] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    api
      .get(`/auth/invites/${token}`)
      .then((res) => setPreview(res.data))
      .catch((err) => setError(err.response?.data?.message || 'Invite not found'));
  }, [token]);

  async function accept(e) {
    e.preventDefault();
    setError('');
    try {
      const res = await api.post('/auth/invites/accept', { token, name, password });
      if (res.data.loginRequired) {
        navigate('/login');
        return;
      }
      localStorage.setItem('tuition_user', JSON.stringify(res.data.user));
      if (res.data.user?.tenantId) localStorage.setItem('tuition_tenant', res.data.user.tenantId);
      localStorage.removeItem('tuition_token');
      if (auth?.refreshUser) {
        await auth.refreshUser();
      } else {
        window.location.assign(postAuthPath(res.data.user));
        return;
      }
      navigate(postAuthPath(res.data.user));
    } catch (err) {
      setError(err.response?.data?.message || 'Could not accept invite');
    }
  }

  return (
    <AuthLayout
      title="Accept invite"
      subtitle={
        preview ? (
          <>
            Join <strong>{preview.workspaceName}</strong> as {preview.role} ({preview.email})
          </>
        ) : null
      }
    >
      <form onSubmit={accept}>
        {error && <div className="alert alert-error">{error}</div>}
        <div className="mt-4 space-y-3">
          <label className="field-label">
            Your name
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="input mt-1.5 w-full font-normal"
            />
          </label>
          <label className="field-label">
            {preview?.existingAccount ? 'Your current password' : 'Set password (min 8)'}
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="input mt-1.5 w-full font-normal"
            />
          </label>
          <button type="submit" className="btn btn-primary w-full">
            Join workspace
          </button>
          <Link to="/login" className="link-action block text-center">
            Back to login
          </Link>
        </div>
      </form>
    </AuthLayout>
  );
}
