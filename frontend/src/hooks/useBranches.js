import { useEffect, useState } from 'react';
import api from '../services/api';

const STORAGE_KEY = 'tusion_active_branch';

export function getStoredBranchId() {
  try {
    return localStorage.getItem(STORAGE_KEY) || '';
  } catch {
    return '';
  }
}

export function setStoredBranchId(id) {
  try {
    if (!id) localStorage.removeItem(STORAGE_KEY);
    else localStorage.setItem(STORAGE_KEY, id);
  } catch {
    /* ignore */
  }
}

export default function useBranches() {
  const [branches, setBranches] = useState([]);
  const [branchId, setBranchIdState] = useState(getStoredBranchId());
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .get('/centre-desk/branches')
      .then((res) => setBranches((res.data.branches || []).filter((b) => b.status !== 'inactive')))
      .catch(() => setBranches([]))
      .finally(() => setLoading(false));
  }, []);

  function setBranchId(id) {
    const next = id || '';
    setBranchIdState(next);
    setStoredBranchId(next);
  }

  return { branches, branchId, setBranchId, loading };
}
