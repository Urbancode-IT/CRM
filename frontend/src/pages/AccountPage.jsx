import { useEffect, useMemo, useState } from 'react';
import { Link, Navigate, useSearchParams } from 'react-router-dom';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { BRAND_NAME } from '../constants/brand';
import Modal from '../components/Modal';
import ConfirmDialog from '../components/ConfirmDialog';
import KeyboardShortcutsHelp from '../components/KeyboardShortcutsHelp';
import SystemSettings from './SystemSettings';
import { NavIcon as MenuIcon } from '../components/icons';
import { isWorkspaceAdmin } from '../utils/roles';

const SECTIONS = [
  {
    id: 'profile',
    label: 'Profile',
    icon: 'user',
    children: [
      { id: 'personal', label: 'Personal Information' },
      { id: 'email', label: 'Email Address' },
      { id: 'mobile', label: 'Mobile Numbers' },
    ],
  },
  { id: 'security', label: 'Security', icon: 'shield' },
  { id: 'mfa', label: 'Multi-Factor Authentication', icon: 'mfa' },
  { id: 'settings', label: 'Settings', icon: 'gear' },
  {
    id: 'system',
    label: 'System',
    icon: 'sliders',
    children: [
      { id: 'sys-hub', label: 'System hub' },
      { id: 'sys-integrations', label: 'Integrations' },
      { id: 'sys-brand', label: 'Brand & company' },
      { id: 'sys-appearance', label: 'Appearance' },
      { id: 'sys-email', label: 'Email templates' },
      { id: 'sys-channel', label: 'WhatsApp & SMS templates' },
      { id: 'sys-flags', label: 'Feature flags' },
      { id: 'sys-roles', label: 'Roles & permissions' },
      { id: 'sys-branches', label: 'Centre branches' },
      { id: 'sys-receipt', label: 'Receipt template' },
      { id: 'sys-reminders', label: 'Fee reminder rules' },
      { id: 'sys-calendar', label: 'Work calendar' },
      { id: 'sys-notify', label: 'Notifications' },
      { id: 'sys-backup', label: 'Backup & restore' },
      { id: 'sys-domain', label: 'Custom domain' },
      { id: 'sys-storage', label: 'Storage / uploads' },
      { id: 'sys-ai', label: 'AI centre summary' },
      { id: 'sys-audit', label: 'Master audit trail' },
      { id: 'sys-api', label: 'API & webhooks' },
      { id: 'sys-data', label: 'Data & export' },
      { id: 'sys-danger', label: 'Danger zone' },
    ],
  },
  { id: 'sessions', label: 'Sessions', icon: 'calendar' },
  { id: 'groups', label: 'Groups', icon: 'groups' },
  { id: 'privacy', label: 'Privacy', icon: 'lock' },
  { id: 'compliance', label: 'Compliance', icon: 'badge' },
];

const SYSTEM_SECTION_TO_TAB = {
  'sys-integrations': 'integrations',
  'sys-brand': 'brand',
  'sys-appearance': 'appearance',
  'sys-email': 'email-templates',
  'sys-channel': 'channel-templates',
  'sys-flags': 'feature-flags',
  'sys-roles': 'roles',
  'sys-branches': 'branches',
  'sys-receipt': 'receipt-template',
  'sys-reminders': 'reminder-rules',
  'sys-calendar': 'work-calendar',
  'sys-notify': 'notifications',
  'sys-backup': 'backup',
  'sys-domain': 'custom-domain',
  'sys-storage': 'storage',
  'sys-ai': 'ai-digest',
  'sys-audit': 'audit',
  'sys-api': 'api',
  'sys-data': 'data-export',
  'sys-danger': 'danger',
};

const SYSTEM_HUB_LINKS = [
  { label: 'Integrations', hint: 'Connection status only', section: 'sys-integrations' },
  { label: 'Brand & company', hint: 'Logo, GSTIN, address, receipts', section: 'sys-brand' },
  { label: 'Roles & permissions', hint: 'What each role can do', section: 'sys-roles' },
  { label: 'WhatsApp & SMS templates', hint: 'Channel message copy', section: 'sys-channel' },
  { label: 'Fee reminder rules', hint: 'Day 1 / 3 / 7 follow-ups', section: 'sys-reminders' },
  { label: 'Centre branches', hint: 'Multi-location centres', section: 'sys-branches' },
  { label: 'Receipt template', hint: 'PDF receipt layout', section: 'sys-receipt' },
  { label: 'Backup & AI digest', hint: 'Snapshots and weekly summary', section: 'sys-backup' },
  { label: 'Custom domain', hint: 'fees.yourcentre.com', section: 'sys-domain' },
  { label: 'Danger zone', hint: 'Transfer or delete workspace', section: 'sys-danger' },
];

const GENDER_OPTIONS = ["I'd prefer not to say", 'Female', 'Male', 'Non-binary', 'Other'];
const LANGUAGE_OPTIONS = [
  { value: 'en-US', label: 'English' },
  { value: 'en-IN', label: 'English (India)' },
  { value: 'ta-IN', label: 'Tamil' },
  { value: 'hi-IN', label: 'Hindi' },
];
const TIMEZONE_OPTIONS = [
  { value: 'Asia/Kolkata', label: '(GMT +05:30) India Standard Time (Asia/Kolkata)' },
  { value: 'Asia/Dubai', label: '(GMT +04:00) Gulf Standard Time (Asia/Dubai)' },
  { value: 'UTC', label: '(GMT +00:00) Coordinated Universal Time' },
];

function NavIcon({ type, className = 'h-4 w-4' }) {
  const props = {
    viewBox: '0 0 24 24',
    className,
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: '1.8',
    'aria-hidden': true,
  };
  if (type === 'user') {
    return (
      <svg {...props}>
        <circle cx="12" cy="8" r="3.5" />
        <path strokeLinecap="round" d="M5 19c1.5-3 4-4.5 7-4.5S17.5 16 19 19" />
      </svg>
    );
  }
  if (type === 'shield') {
    return (
      <svg {...props}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M12 3l8 3v6c0 5-3.5 8.5-8 10-4.5-1.5-8-5-8-10V6l8-3z" />
      </svg>
    );
  }
  if (type === 'mfa') {
    return (
      <svg {...props}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M12 3l8 3v6c0 5-3.5 8.5-8 10-4.5-1.5-8-5-8-10V6l8-3z" />
        <path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4" />
      </svg>
    );
  }
  if (type === 'gear') {
    return (
      <svg {...props}>
        <circle cx="12" cy="12" r="3" />
        <path strokeLinecap="round" d="M12 3v2M12 19v2M4.2 6.5l1.8 1M18 16.5l1.8 1M3 12h2M19 12h2M4.2 17.5l1.8-1M18 7.5l1.8-1" />
      </svg>
    );
  }
  if (type === 'sliders') {
    return (
      <svg {...props}>
        <path strokeLinecap="round" d="M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M2 14h4M10 8h4M18 16h4" />
      </svg>
    );
  }
  if (type === 'calendar') {
    return (
      <svg {...props}>
        <rect x="3" y="5" width="18" height="16" rx="2" />
        <path strokeLinecap="round" d="M3 10h18M8 3v4M16 3v4" />
      </svg>
    );
  }
  if (type === 'groups') {
    return (
      <svg {...props}>
        <circle cx="9" cy="8" r="3" />
        <path strokeLinecap="round" d="M2 19c.8-2.8 2.8-4 5-4s4.2 1.2 5 4" />
        <circle cx="17" cy="9" r="2.5" />
        <path strokeLinecap="round" d="M14.5 19c.5-2 1.8-3 3.5-3s2.7.8 3.2 2.5" />
      </svg>
    );
  }
  if (type === 'lock') {
    return (
      <svg {...props}>
        <rect x="5" y="11" width="14" height="10" rx="2" />
        <path strokeLinecap="round" d="M8 11V8a4 4 0 1 1 8 0v3" />
      </svg>
    );
  }
  return (
    <svg {...props}>
      <circle cx="12" cy="12" r="8" />
      <path strokeLinecap="round" d="M8 12h8M12 8v8" />
    </svg>
  );
}

function Field({ label, value }) {
  return (
    <div>
      <p className="text-xs font-medium text-slate-500">{label}</p>
      <p className="mt-1 text-sm font-medium text-slate-900">{value || '—'}</p>
    </div>
  );
}

function Card({ title, children, action }) {
  return (
    <section className="w-full">
      <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
        <h1 className="page-title">{title}</h1>
        {action}
      </div>
      {children}
    </section>
  );
}

function Toggle({ checked, onChange, label, hint }) {
  return (
    <label className="flex cursor-pointer items-start justify-between gap-4 rounded-xl border border-slate-200 px-4 py-3">
      <span>
        <span className="block text-sm font-medium text-slate-900">{label}</span>
        {hint ? <span className="mt-0.5 block text-xs text-slate-500">{hint}</span> : null}
      </span>
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="mt-1 h-4 w-4 rounded border-slate-300"
      />
    </label>
  );
}

function languageLabel(code) {
  return LANGUAGE_OPTIONS.find((l) => l.value === code)?.label || code || 'English';
}

function timezoneLabel(code) {
  return TIMEZONE_OPTIONS.find((t) => t.value === code)?.label || code || '—';
}

function formatWhen(value) {
  if (!value) return '—';
  try {
    return new Date(value).toLocaleString();
  } catch {
    return String(value);
  }
}

export default function AccountPage() {
  const { user, updateProfile, refreshUser, logout } = useAuth();
  const { colors, openCustomize } = useTheme();
  const [params, setParams] = useSearchParams();
  const section = params.get('section') || 'personal';
  const [navOpen, setNavOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(true);
  const [systemOpen, setSystemOpen] = useState(() => String(params.get('section') || '').startsWith('sys-'));
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [personalExtras, setPersonalExtras] = useState(() => {
    try {
      return (
        JSON.parse(localStorage.getItem('tusion.memberPrefs') || 'null') || {
          signature: '',
          channels: { email: true, whatsapp: true, sms: false, inApp: true },
        }
      );
    } catch {
      return { signature: '', channels: { email: true, whatsapp: true, sms: false, inApp: true } };
    }
  });

  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  const [passwordForm, setPasswordForm] = useState({ currentPassword: '', newPassword: '', confirm: '' });
  const [secondaryEmail, setSecondaryEmail] = useState('');
  const [mobileValue, setMobileValue] = useState('');
  const [settingsForm, setSettingsForm] = useState(null);
  const [sessions, setSessions] = useState([]);
  const [members, setMembers] = useState([]);
  const [logs, setLogs] = useState([]);
  const [backupCodes, setBackupCodes] = useState([]);
  const [loadingSection, setLoadingSection] = useState(false);
  const [mfaSetup, setMfaSetup] = useState(null);
  const [mfaCode, setMfaCode] = useState('');
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState('staff');
  const [confirmAction, setConfirmAction] = useState(null);

  const accent = colors[600] || '#2563eb';
  const initials = useMemo(
    () =>
      (user?.name || 'U')
        .split(' ')
        .filter(Boolean)
        .slice(0, 2)
        .map((p) => p[0]?.toUpperCase())
        .join(''),
    [user?.name]
  );

  useEffect(() => {
    if (!user) return;
    setSecondaryEmail(user.secondaryEmail || '');
    setMobileValue(user.mobile || '');
    setSettingsForm({
      loginAlerts: user.loginAlerts !== false,
      emailMarketing: Boolean(user.emailMarketing),
      shareAnalytics: user.shareAnalytics !== false,
      language: user.language || 'en-US',
      timeZone: user.timeZone || 'Asia/Kolkata',
    });
  }, [user]);

  useEffect(() => {
    if (String(section).startsWith('sys-')) setSystemOpen(true);
  }, [section]);

  useEffect(() => {
    if (!user) return undefined;
    let cancelled = false;
    async function load() {
      setLoadingSection(true);
      setError('');
      try {
        if (section === 'sessions') {
          const res = await api.get('/auth/sessions');
          if (!cancelled) setSessions(res.data.sessions || []);
        } else if (section === 'groups') {
          const res = await api.get('/auth/members');
          if (!cancelled) setMembers(res.data.members || []);
        } else if (section === 'compliance') {
          const res = await api.get('/auth/compliance');
          if (!cancelled) setLogs(res.data.logs || []);
        }
      } catch (err) {
        if (!cancelled) setError(err.response?.data?.message || 'Failed to load section');
      } finally {
        if (!cancelled) setLoadingSection(false);
      }
    }
    load();
    return () => {
      cancelled = true;
    };
  }, [section, user]);

  if (!user) return <Navigate to="/login" replace />;

  function openSection(id) {
    setParams({ section: id });
    setMessage('');
    setError('');
    setBackupCodes([]);
    if (['personal', 'email', 'mobile'].includes(id)) setProfileOpen(true);
    if (String(id).startsWith('sys-')) setSystemOpen(true);
  }

  function startEdit() {
    setError('');
    setMessage('');
    setForm({
      name: user.name || '',
      displayName: user.displayName || user.name || '',
      gender: user.gender || "I'd prefer not to say",
      country: user.country || 'India',
      state: user.state || '',
      language: user.language || 'en-US',
      timeZone: user.timeZone || 'Asia/Kolkata',
      mobile: user.mobile || '',
    });
    setEditing(true);
  }

  async function saveProfile(e) {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      await updateProfile(form);
      setMessage('Profile updated');
      setEditing(false);
    } catch (err) {
      setError(err.response?.data?.message || 'Could not save profile');
    } finally {
      setSaving(false);
    }
  }

  async function saveMobile(e) {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      await api.put('/auth/settings', { mobile: mobileValue });
      await refreshUser();
      setMessage('Mobile number saved');
    } catch (err) {
      setError(err.response?.data?.message || 'Could not save mobile');
    } finally {
      setSaving(false);
    }
  }

  async function saveSecondaryEmail(e) {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      await api.put('/auth/settings', { secondaryEmail });
      await refreshUser();
      setMessage('Recovery email saved');
    } catch (err) {
      setError(err.response?.data?.message || 'Could not save email');
    } finally {
      setSaving(false);
    }
  }

  async function savePassword(e) {
    e.preventDefault();
    if (passwordForm.newPassword !== passwordForm.confirm) {
      setError('New password and confirm password must match');
      return;
    }
    setSaving(true);
    setError('');
    try {
      const res = await api.put('/auth/password', {
        currentPassword: passwordForm.currentPassword,
        newPassword: passwordForm.newPassword,
      });
      setPasswordForm({ currentPassword: '', newPassword: '', confirm: '' });
      setMessage(res.data.message || 'Password updated');
    } catch (err) {
      setError(err.response?.data?.message || 'Could not change password');
    } finally {
      setSaving(false);
    }
  }

  async function startMfaSetup() {
    setSaving(true);
    setError('');
    try {
      const res = await api.post('/auth/mfa/setup');
      setMfaSetup(res.data);
      setMessage('Scan the secret in Google Authenticator / Authy, then enter a code to enable.');
    } catch (err) {
      setError(err.response?.data?.message || 'Could not start MFA setup');
    } finally {
      setSaving(false);
    }
  }

  async function toggleMfa(enabled) {
    setSaving(true);
    setError('');
    try {
      const res = await api.put('/auth/mfa', { enabled, code: mfaCode });
      await refreshUser();
      setBackupCodes(res.data.backupCodes || []);
      // Secret is only from setup; never re-sent after MFA is enabled.
      if (!enabled) setMfaSetup(null);
      setMfaCode('');
      setMessage(res.data.message || (enabled ? 'MFA enabled' : 'MFA disabled'));
    } catch (err) {
      setError(err.response?.data?.message || 'Could not update MFA');
    } finally {
      setSaving(false);
    }
  }

  async function sendInvite(e) {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      const res = await api.post('/auth/members/invite', { email: inviteEmail, role: inviteRole });
      setMessage(res.data.acceptUrl ? `Invite sent. Link: ${res.data.acceptUrl}` : 'Invite sent');
      setInviteEmail('');
      const list = await api.get('/auth/members');
      setMembers(list.data.members || []);
    } catch (err) {
      setError(err.response?.data?.message || 'Invite failed');
    } finally {
      setSaving(false);
    }
  }

  async function revokeMember(id) {
    setConfirmAction({
      type: 'member',
      id,
      title: 'Remove member?',
      message: 'They will lose access to this workspace immediately.',
      confirmLabel: 'Remove member',
    });
  }

  function changeMemberRole(member, role) {
    setConfirmAction({
      type: 'member-role',
      id: member.id,
      role,
      danger: false,
      title: 'Change role?',
      message: `${member.user?.name || member.user?.email || 'This member'} will change from ${member.role} to ${role}. Their access changes immediately.${
        role === 'instructor' ? ' They see classes only if an instructor profile is linked to their login.' : ''
      }`,
      confirmLabel: 'Change role',
    });
  }

  async function runConfirmAction() {
    if (!confirmAction) return;
    setSaving(true);
    setError('');
    try {
      if (confirmAction.type === 'member') {
        await api.delete(`/auth/members/${confirmAction.id}`);
        const list = await api.get('/auth/members');
        setMembers(list.data.members || []);
        setMessage('Member removed');
      } else if (confirmAction.type === 'member-role') {
        await api.patch(`/auth/members/${confirmAction.id}`, { role: confirmAction.role });
        const list = await api.get('/auth/members');
        setMembers(list.data.members || []);
        setMessage('Role changed');
      } else if (confirmAction.type === 'session') {
        await api.delete(`/auth/sessions/${confirmAction.id}`);
        const res = await api.get('/auth/sessions');
        setSessions(res.data.sessions || []);
        setMessage('Session signed out');
      } else if (confirmAction.type === 'mfa-off') {
        await api.put('/auth/mfa', { enabled: false, code: mfaCode || undefined });
        await refreshUser();
        setMessage('MFA disabled');
        setMfaCode('');
      }
      setConfirmAction(null);
    } catch (err) {
      setError(err.response?.data?.message || 'Action failed');
    } finally {
      setSaving(false);
    }
  }

  async function saveSettings(e) {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      await api.put('/auth/settings', settingsForm);
      try {
        localStorage.setItem('tusion.memberPrefs', JSON.stringify(personalExtras));
      } catch {
        /* ignore */
      }
      if (user?.membershipRole === 'owner' || user?.membershipRole === 'admin' || user?.isSuperAdmin) {
        try {
          await api.put('/system-settings', { settings: { memberPrefs: personalExtras } });
        } catch {
          /* personal extras still saved locally */
        }
      }
      await refreshUser();
      setMessage('Settings saved');
    } catch (err) {
      setError(err.response?.data?.message || 'Could not save settings');
    } finally {
      setSaving(false);
    }
  }

  async function revokeSession(id) {
    setConfirmAction({
      type: 'session',
      id,
      title: 'Sign out this session?',
      message: 'That device will need to sign in again.',
      confirmLabel: 'Sign out session',
    });
  }

  async function revokeOthers() {
    setSaving(true);
    setError('');
    try {
      const res = await api.delete('/auth/sessions');
      const list = await api.get('/auth/sessions');
      setSessions(list.data.sessions || []);
      setMessage(`Signed out ${res.data.revoked || 0} other session(s)`);
    } catch (err) {
      setError(err.response?.data?.message || 'Could not sign out other sessions');
    } finally {
      setSaving(false);
    }
  }

  async function exportData() {
    setSaving(true);
    setError('');
    try {
      const res = await api.get('/auth/privacy/export');
      const blob = new Blob([JSON.stringify(res.data.export, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `user-account-export-${Date.now()}.json`;
      a.click();
      URL.revokeObjectURL(url);
      setMessage('Privacy export downloaded');
    } catch (err) {
      setError(err.response?.data?.message || 'Export failed');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="app-surface flex min-h-screen flex-col bg-slate-50 text-slate-800">
      <header className="shrink-0 border-b border-slate-200 bg-white">
        <div className="flex w-full items-center justify-between px-4 py-3 sm:px-6 lg:px-8">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setNavOpen((v) => !v)}
              aria-expanded={navOpen}
              aria-label={navOpen ? 'Close account menu' : 'Open account menu'}
              className="-ml-2 inline-flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 lg:hidden"
            >
              <MenuIcon name={navOpen ? 'close' : 'menu'} className="h-5 w-5" />
            </button>
            <span
              className="flex h-8 w-8 items-center justify-center rounded-md text-white"
              style={{ backgroundColor: accent }}
            >
              <NavIcon type="shield" className="h-4 w-4" />
            </span>
            <div>
              <p className="text-sm font-semibold text-slate-900">Accounts</p>
              <p className="text-[11px] text-slate-500">{BRAND_NAME}</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <Link to="/app" className="text-sm font-medium text-slate-600 hover:text-slate-900">
              Back to app
            </Link>
            <div
              className="flex h-9 w-9 items-center justify-center rounded-full text-sm font-semibold text-white"
              style={{ backgroundColor: accent }}
            >
              {initials}
            </div>
          </div>
        </div>
      </header>

      <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
        <aside className={`${navOpen ? 'flex' : 'hidden'} lg:flex w-full shrink-0 flex-col overflow-hidden text-slate-200 lg:h-auto lg:min-h-0 lg:w-72 lg:self-stretch`} style={{ backgroundColor: colors.sidebar }}>
          <nav className="flex-1 space-y-0.5 overflow-y-auto p-2">
            {SECTIONS.map((item) => {
              const systemChildActive =
                item.id === 'system' &&
                (section === 'sys-hub' || String(section).startsWith('sys-'));
              const activeParent =
                item.id === 'profile'
                  ? ['personal', 'email', 'mobile'].includes(section)
                  : item.id === 'system'
                    ? systemChildActive
                    : section === item.id;
              const childrenOpen =
                item.id === 'profile'
                  ? profileOpen
                  : item.id === 'system'
                    ? systemOpen
                    : Boolean(item.children && activeParent);
              const parentHighlighted =
                activeParent ||
                (item.id === 'system' && systemOpen) ||
                (item.id === 'profile' && profileOpen);
              return (
                <div key={item.id}>
                  <button
                    type="button"
                    onClick={() => {
                      if (item.id === 'system') {
                        setSystemOpen((open) => {
                          const next = !open;
                          if (next && !String(section).startsWith('sys-')) openSection('sys-hub');
                          return next;
                        });
                        return;
                      }
                      if (item.id === 'profile') {
                        setProfileOpen((open) => {
                          const next = !open;
                          if (next && !['personal', 'email', 'mobile'].includes(section)) {
                            openSection('personal');
                          }
                          return next;
                        });
                        return;
                      }
                      openSection(item.id);
                      setNavOpen(false);
                    }}
                    className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2.5 text-left text-sm transition ${
                      parentHighlighted
                        ? 'bg-white/10 font-semibold text-white'
                        : 'text-slate-300 hover:bg-white/5'
                    }`}
                    style={activeParent ? { boxShadow: `inset 3px 0 0 ${accent}` } : undefined}
                  >
                    <span style={{ color: parentHighlighted ? accent : undefined }}>
                      <NavIcon type={item.icon} />
                    </span>
                    <span className="flex-1">{item.label}</span>
                    {item.children ? (
                      <svg
                        viewBox="0 0 24 24"
                        className={`h-3.5 w-3.5 shrink-0 text-slate-400 transition ${childrenOpen ? 'rotate-0' : '-rotate-90'}`}
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        aria-hidden
                      >
                        <path strokeLinecap="round" strokeLinejoin="round" d="M6 9l6 6 6-6" />
                      </svg>
                    ) : null}
                  </button>
                  {item.children && childrenOpen ? (
                    <div className="mb-1 ml-4 space-y-0.5 border-l border-white/10 py-1 pl-3">
                      {item.children.map((child) => {
                        const active = section === child.id;
                        return (
                          <button
                            key={child.id}
                            type="button"
                            onClick={() => {
                              openSection(child.id);
                              setNavOpen(false);
                            }}
                            className={`flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-[13px] ${
                              active ? 'font-semibold text-white' : 'text-slate-400 hover:text-slate-200'
                            }`}
                          >
                            <span
                              className="h-1.5 w-1.5 rounded-full"
                              style={{ backgroundColor: active ? accent : 'transparent' }}
                            />
                            {child.label}
                          </button>
                        );
                      })}
                    </div>
                  ) : null}
                </div>
              );
            })}
          </nav>
          <div className="mt-auto border-t border-white/10 p-3">
            <button
              type="button"
              onClick={logout}
              className="w-full rounded-lg px-3 py-2 text-left text-sm text-rose-300 hover:bg-white/5"
            >
              Sign out
            </button>
          </div>
        </aside>

        <main className="min-h-0 min-w-0 flex-1 space-y-4 overflow-y-auto p-4 sm:p-6 lg:p-8">
          {error ? <div className="alert alert-error">{error}</div> : null}
          {message ? <div className="alert alert-success">{message}</div> : null}

          {section === 'personal' ? (
            <Card
              title="Profile"
              action={
                <button
                  type="button"
                  onClick={startEdit}
                  className="btn btn-primary"
                  style={{ backgroundColor: accent }}
                >
                  Edit
                </button>
              }
            >
              <div className="mb-8 flex items-center gap-4">
                <div
                  className="flex h-16 w-16 items-center justify-center rounded-full text-xl font-semibold text-white"
                  style={{ backgroundColor: accent }}
                >
                  {initials}
                </div>
                <div>
                  <p className="text-xl font-semibold text-slate-900">{user.name}</p>
                  <p className="text-sm text-slate-500">{user.email}</p>
                </div>
              </div>
              <div className="grid gap-6 sm:grid-cols-2">
                <Field label="Full Name" value={user.name} />
                <Field label="Display Name" value={user.displayName || user.name} />
                <Field label="Gender" value={user.gender || "I'd prefer not to say"} />
                <Field label="Country/Region" value={user.country || 'India'} />
                <Field label="State" value={user.state || '—'} />
                <Field label="Language" value={languageLabel(user.language)} />
                <Field label="Time zone" value={timezoneLabel(user.timeZone)} />
              </div>
            </Card>
          ) : null}

          {section === 'email' ? (
            <Card title="My Email Addresses">
              <p className="mb-5 max-w-2xl text-sm text-slate-500">
                Manage emails used for sign-in and recovery.
              </p>
              <div className="rounded-xl border border-slate-200 p-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-semibold text-slate-900">{user.email}</p>
                    <p className="mt-1 text-xs text-slate-500">
                      Primary · {user.authProvider === 'google' ? 'Google sign-in' : 'Password sign-in'}
                    </p>
                  </div>
                  <span
                    className="rounded-full px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wide text-white"
                    style={{ backgroundColor: accent }}
                  >
                    Verified
                  </span>
                </div>
              </div>
              <form onSubmit={saveSecondaryEmail} className="mt-4 rounded-xl border border-slate-200 p-4">
                <label className="block text-xs font-medium text-slate-600">
                  Recovery email
                  <input
                    type="email"
                    value={secondaryEmail}
                    onChange={(e) => setSecondaryEmail(e.target.value)}
                    placeholder="backup@email.com"
                    className="input mt-1 w-full"
                  />
                </label>
                <button
                  type="submit"
                  disabled={saving}
                  className="btn btn-primary mt-3"
                  style={{ backgroundColor: accent }}
                >
                  {saving ? 'Saving...' : 'Save recovery email'}
                </button>
              </form>
            </Card>
          ) : null}

          {section === 'mobile' ? (
            <Card title="Mobile Numbers">
              <p className="mb-4 text-sm text-slate-500">
                Used for account recovery and optional login alerts.
              </p>
              <form onSubmit={saveMobile} className="rounded-xl border border-slate-200 p-4">
                <label className="block text-xs font-medium text-slate-600">
                  Mobile number
                  <input
                    value={mobileValue}
                    onChange={(e) => setMobileValue(e.target.value)}
                    placeholder="+91 98765 43210"
                    className="input mt-1 w-full"
                  />
                </label>
                <button
                  type="submit"
                  disabled={saving}
                  className="btn btn-primary mt-3"
                  style={{ backgroundColor: accent }}
                >
                  {saving ? 'Saving...' : 'Save mobile'}
                </button>
              </form>
            </Card>
          ) : null}

          {section === 'security' ? (
            <Card title="Security">
              <p className="mb-4 text-sm text-slate-500">
                Change your password. Other devices will be signed out after a successful change.
              </p>
              <form onSubmit={savePassword} className="grid max-w-md gap-3">
                <label className="block text-xs font-medium text-slate-600">
                  Current password
                  <input
                    type="password"
                    value={passwordForm.currentPassword}
                    onChange={(e) => setPasswordForm((f) => ({ ...f, currentPassword: e.target.value }))}
                    className="input mt-1 w-full"
                    required={user.authProvider !== 'google'}
                  />
                </label>
                <label className="block text-xs font-medium text-slate-600">
                  New password
                  <input
                    type="password"
                    value={passwordForm.newPassword}
                    onChange={(e) => setPasswordForm((f) => ({ ...f, newPassword: e.target.value }))}
                    className="input mt-1 w-full"
                    minLength={6}
                    required
                  />
                </label>
                <label className="block text-xs font-medium text-slate-600">
                  Confirm new password
                  <input
                    type="password"
                    value={passwordForm.confirm}
                    onChange={(e) => setPasswordForm((f) => ({ ...f, confirm: e.target.value }))}
                    className="input mt-1 w-full"
                    minLength={6}
                    required
                  />
                </label>
                <button
                  type="submit"
                  disabled={saving}
                  className="btn btn-primary"
                  style={{ backgroundColor: accent }}
                >
                  {saving ? 'Updating...' : 'Update password'}
                </button>
              </form>
            </Card>
          ) : null}

          {section === 'mfa' ? (
            <Card title="Multi-Factor Authentication">
              <p className="mb-4 text-sm text-slate-500">
                Use an authenticator app (TOTP). Backup codes are shown once when you enable MFA.
              </p>
              {!user.mfaEnabled ? (
                <div className="space-y-3">
                  <button
                    type="button"
                    disabled={saving}
                    onClick={startMfaSetup}
                    className="btn btn-secondary"
                  >
                    Generate authenticator secret
                  </button>
                  {mfaSetup?.secret ? (
                    <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm">
                      <p className="font-mono text-xs break-all">Secret: {mfaSetup.secret}</p>
                      <p className="mt-2 text-xs text-slate-500 break-all">{mfaSetup.otpauthUrl}</p>
                      <input
                        value={mfaCode}
                        onChange={(e) => setMfaCode(e.target.value)}
                        placeholder="6-digit code from app"
                        className="input mt-3 w-full"
                      />
                      <button
                        type="button"
                        disabled={saving || !mfaCode}
                        onClick={() => toggleMfa(true)}
                        className="btn btn-primary mt-3"
                        style={{ backgroundColor: accent }}
                      >
                        Confirm & enable MFA
                      </button>
                    </div>
                  ) : null}
                </div>
              ) : (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 p-4">
                  <div>
                    <p className="text-sm font-semibold text-slate-900">Status: Enabled</p>
                    <p className="mt-1 text-xs text-slate-500">Login will ask for a TOTP or backup code.</p>
                    <input
                      value={mfaCode}
                      onChange={(e) => setMfaCode(e.target.value)}
                      placeholder="Current code to disable"
                      className="mt-2 rounded-md border border-slate-200 px-3 py-2 text-sm"
                    />
                  </div>
                  <button
                    type="button"
                    disabled={saving || !mfaCode}
                    onClick={() =>
                      setConfirmAction({
                        type: 'mfa-off',
                        title: 'Disable multi-factor authentication?',
                        message: 'Your account will only need email and password until MFA is turned back on.',
                        confirmLabel: 'Disable MFA',
                      })
                    }
                    className="btn btn-primary"
                    style={{ backgroundColor: accent }}
                  >
                    Disable MFA
                  </button>
                </div>
              )}
              {backupCodes.length > 0 ? (
                <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-4">
                  <p className="text-sm font-semibold text-amber-900">Save these backup codes</p>
                  <ul className="mt-2 grid grid-cols-2 gap-2 font-mono text-sm text-amber-950">
                    {backupCodes.map((c) => (
                      <li key={c}>{c}</li>
                    ))}
                  </ul>
                </div>
              ) : null}
            </Card>
          ) : null}

          {section === 'sys-hub' ? (
            <Card title="System">
              <p className="mb-4 text-sm text-slate-500">
                Workspace system controls — brand, appearance, integrations, templates, and audit. Owner / admin only.
                Use the System dropdown in the left sidebar.
              </p>
              <div className="grid gap-3 sm:grid-cols-2">
                {SYSTEM_HUB_LINKS.map((item) => (
                  <button
                    key={item.section}
                    type="button"
                    onClick={() => openSection(item.section)}
                    className="rounded-xl border border-slate-200 px-4 py-3 text-left transition hover:border-slate-300 hover:bg-slate-50"
                  >
                    <p className="text-sm font-semibold text-slate-900">{item.label}</p>
                    <p className="mt-0.5 text-xs text-slate-500">{item.hint}</p>
                  </button>
                ))}
              </div>
            </Card>
          ) : null}

          {SYSTEM_SECTION_TO_TAB[section] ? (
            <div className="-m-4 sm:-m-6 lg:-m-8">
              <SystemSettings embed forcedTab={SYSTEM_SECTION_TO_TAB[section]} />
            </div>
          ) : null}

          {section === 'settings' ? (
            <Card
              title="Settings"
              action={
                <button
                  type="button"
                  onClick={openCustomize}
                  className="btn btn-secondary btn-sm"
                >
                  Open themes
                </button>
              }
            >
              <p className="mb-4 text-sm text-slate-500">
                Your personal preferences for this login. Workspace brand, integrations, and email templates live under
                System.
              </p>
              {settingsForm ? (
                <form onSubmit={saveSettings} className="space-y-3">
                  <Toggle
                    checked={settingsForm.loginAlerts}
                    onChange={(v) => setSettingsForm((f) => ({ ...f, loginAlerts: v }))}
                    label="Login alerts"
                    hint="Get notified about new sign-ins when available"
                  />
                  <Toggle
                    checked={settingsForm.emailMarketing}
                    onChange={(v) => setSettingsForm((f) => ({ ...f, emailMarketing: v }))}
                    label="Product emails"
                    hint="Tips and product updates"
                  />
                  <Toggle
                    checked={settingsForm.shareAnalytics}
                    onChange={(v) => setSettingsForm((f) => ({ ...f, shareAnalytics: v }))}
                    label="Share usage analytics"
                    hint="Helps improve the product"
                  />
                  <div className="grid gap-3 sm:grid-cols-2">
                    <label className="block text-xs font-medium text-slate-600">
                      Language
                      <select
                        value={settingsForm.language}
                        onChange={(e) => setSettingsForm((f) => ({ ...f, language: e.target.value }))}
                        className="input mt-1 w-full"
                      >
                        {LANGUAGE_OPTIONS.map((l) => (
                          <option key={l.value} value={l.value}>
                            {l.label}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="block text-xs font-medium text-slate-600">
                      Time zone
                      <select
                        value={settingsForm.timeZone}
                        onChange={(e) => setSettingsForm((f) => ({ ...f, timeZone: e.target.value }))}
                        className="input mt-1 w-full"
                      >
                        {TIMEZONE_OPTIONS.map((t) => (
                          <option key={t.value} value={t.value}>
                            {t.label}
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>

                  <div className="rounded-xl border border-slate-200 p-4">
                    <p className="text-sm font-semibold text-slate-900">Notification channels</p>
                    <p className="mt-0.5 text-xs text-slate-500">Choose how you prefer personal alerts.</p>
                    <div className="mt-3 grid gap-2 sm:grid-cols-2">
                      {[
                        ['email', 'Email'],
                        ['whatsapp', 'WhatsApp'],
                        ['sms', 'SMS'],
                        ['inApp', 'In-app'],
                      ].map(([key, label]) => (
                        <Toggle
                          key={key}
                          checked={Boolean(personalExtras.channels?.[key])}
                          onChange={(v) =>
                            setPersonalExtras((p) => ({
                              ...p,
                              channels: { ...p.channels, [key]: v },
                            }))
                          }
                          label={label}
                        />
                      ))}
                    </div>
                  </div>

                  <label className="block text-xs font-medium text-slate-600">
                    Signature
                    <textarea
                      rows={3}
                      value={personalExtras.signature || ''}
                      onChange={(e) => setPersonalExtras((p) => ({ ...p, signature: e.target.value }))}
                      className="input mt-1 w-full"
                      placeholder="Used on progress notes / certificates"
                    />
                  </label>

                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <button
                      type="submit"
                      disabled={saving}
                      className="btn btn-primary"
                      style={{ backgroundColor: accent }}
                    >
                      {saving ? 'Saving...' : 'Save settings'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setShortcutsOpen(true)}
                      className="btn btn-secondary"
                    >
                      Keyboard shortcuts
                    </button>
                    {(user?.membershipRole === 'owner' ||
                      user?.membershipRole === 'admin' ||
                      user?.isSuperAdmin) && (
                      <Link
                        to="/account?section=sys-hub"
                        className="btn btn-secondary"
                      >
                        Open System →
                      </Link>
                    )}
                  </div>
                </form>
              ) : null}
            </Card>
          ) : null}

          {section === 'sessions' ? (
            <Card
              title="Sessions"
              action={
                <button
                  type="button"
                  disabled={saving}
                  onClick={revokeOthers}
                  className="btn btn-secondary btn-sm"
                >
                  Sign out other sessions
                </button>
              }
            >
              {loadingSection ? <p className="text-sm text-slate-500">Loading sessions...</p> : null}
              <p className="mb-3 text-sm text-slate-500">
                Connected devices for this login. Revoke any session you do not recognise.
              </p>
              <div className="space-y-2">
                {sessions.map((s) => (
                  <div
                    key={s.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 px-4 py-3"
                  >
                    <div className="flex items-start gap-3">
                      <span className="mt-0.5 flex h-9 w-9 items-center justify-center rounded-xl bg-slate-100 text-xs font-bold text-slate-600">
                        {(s.label || 'D').slice(0, 1).toUpperCase()}
                      </span>
                      <div>
                        <p className="text-sm font-semibold text-slate-900">
                          {s.label || 'Device'}
                          {s.current ? (
                            <span className="ml-2 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold uppercase text-emerald-700">
                              Current
                            </span>
                          ) : null}
                        </p>
                        <p className="mt-1 text-xs text-slate-500">
                          {s.ip || 'IP unknown'} · Last active {formatWhen(s.lastActiveAt)}
                          {s.userAgent ? ` · ${String(s.userAgent).slice(0, 48)}` : ''}
                        </p>
                      </div>
                    </div>
                    {!s.current ? (
                      <button
                        type="button"
                        disabled={saving}
                        onClick={() => revokeSession(s.id)}
                        className="link-danger"
                      >
                        Sign out
                      </button>
                    ) : null}
                  </div>
                ))}
                {!loadingSection && sessions.length === 0 ? (
                  <p className="text-sm text-slate-500">
                    No tracked sessions yet. Sign out and sign in again to start session tracking.
                  </p>
                ) : null}
              </div>
            </Card>
          ) : null}

          {section === 'groups' ? (
            <Card title="Groups">
              <p className="mb-4 text-sm text-slate-500">
                People with access to <strong>{user.tenant?.name || 'this workspace'}</strong>.
              </p>
              <form onSubmit={sendInvite} className="mb-4 flex flex-wrap gap-2">
                <input
                  required
                  type="email"
                  placeholder="teammate@email.com"
                  value={inviteEmail}
                  onChange={(e) => setInviteEmail(e.target.value)}
                  className="input min-w-[200px] flex-1"
                />
                <select
                  value={inviteRole}
                  onChange={(e) => setInviteRole(e.target.value)}
                  className="input input-sm"
                >
                  <option value="staff">Staff</option>
                  <option value="instructor">Instructor</option>
                  <option value="admin">Admin</option>
                </select>
                <button
                  type="submit"
                  disabled={saving}
                  className="btn btn-primary"
                  style={{ backgroundColor: accent }}
                >
                  Invite
                </button>
              </form>
              {loadingSection ? <p className="text-sm text-slate-500">Loading members...</p> : null}
              <div className="overflow-x-auto rounded-xl border border-slate-200">
                <table className="min-w-full text-left text-sm">
                  <thead className="table-head">
                    <tr>
                      <th className="px-4 py-2">Member</th>
                      <th className="px-4 py-2">Role</th>
                      <th className="px-4 py-2">Status</th>
                      <th className="px-4 py-2"></th>
                    </tr>
                  </thead>
                  <tbody>
                    {members.map((m) => (
                      <tr key={m.id} className="border-t border-slate-100">
                        <td className="px-4 py-3">
                          <p className="font-medium text-slate-900">{m.user?.name || '—'}</p>
                          <p className="text-xs text-slate-500">{m.user?.email}</p>
                        </td>
                        <td className="px-4 py-3 capitalize text-slate-700">
                          {isWorkspaceAdmin(user) &&
                          m.role !== 'owner' &&
                          m.status !== 'disabled' &&
                          m.user?.email !== user?.email ? (
                            <select
                              aria-label={`Role of ${m.user?.name || m.user?.email}`}
                              value={m.role}
                              disabled={saving}
                              onChange={(e) => changeMemberRole(m, e.target.value)}
                              className="input input-sm"
                            >
                              <option value="staff">Staff</option>
                              <option value="instructor">Instructor</option>
                              <option value="admin">Admin</option>
                            </select>
                          ) : (
                            m.role
                          )}
                        </td>
                        <td className="px-4 py-3 capitalize text-slate-700">{m.status}</td>
                        <td className="px-4 py-3 text-right">
                          {m.role !== 'owner' ? (
                            <button
                              type="button"
                              onClick={() => revokeMember(m.id)}
                              className="link-danger"
                            >
                              Remove
                            </button>
                          ) : null}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {!loadingSection && members.length === 0 ? (
                  <p className="px-4 py-6 text-sm text-slate-500">No members found.</p>
                ) : null}
              </div>
            </Card>
          ) : null}

          {section === 'privacy' ? (
            <Card title="Privacy">
              <p className="mb-4 text-sm text-slate-500">
                Download a copy of your account profile and workspace memberships.
              </p>
              <button
                type="button"
                disabled={saving}
                onClick={exportData}
                className="btn btn-primary"
                style={{ backgroundColor: accent }}
              >
                {saving ? 'Preparing...' : 'Download my data'}
              </button>
            </Card>
          ) : null}

          {section === 'compliance' ? (
            <Card title="Compliance">
              <p className="mb-4 text-sm text-slate-500">
                Recent account and workspace activity for audit.
              </p>
              {loadingSection ? <p className="text-sm text-slate-500">Loading activity...</p> : null}
              <div className="space-y-2">
                {logs.map((l) => (
                  <div key={l.id} className="rounded-xl border border-slate-200 px-4 py-3">
                    <p className="text-sm font-medium text-slate-900">{l.action}</p>
                    <p className="mt-1 text-xs text-slate-500">
                      {l.entityType || 'Account'} {l.entityId ? `· ${l.entityId}` : ''} ·{' '}
                      {formatWhen(l.createdAt)}
                    </p>
                  </div>
                ))}
                {!loadingSection && logs.length === 0 ? (
                  <p className="text-sm text-slate-500">No audit events yet for this account.</p>
                ) : null}
              </div>
            </Card>
          ) : null}
        </main>
      </div>

      <Modal
        open={editing}
        title="Edit profile"
        onClose={() => {
          if (!saving) setEditing(false);
        }}
        footer={
          <>
            <button
              type="button"
              disabled={saving}
              onClick={() => setEditing(false)}
              className="btn btn-secondary"
            >
              Cancel
            </button>
            <button
              type="submit"
              form="account-profile-form"
              disabled={saving}
              className="btn btn-primary"
              style={{ backgroundColor: accent }}
            >
              {saving ? 'Saving...' : 'Save'}
            </button>
          </>
        }
      >
        {form ? (
          <form id="account-profile-form" onSubmit={saveProfile} className="grid gap-3 sm:grid-cols-2">
            <label className="block text-xs font-medium text-slate-600 sm:col-span-2">
              Full Name
              <input
                value={form.name}
                onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                className="input mt-1 w-full"
                required
              />
            </label>
            <label className="block text-xs font-medium text-slate-600 sm:col-span-2">
              Display Name
              <input
                value={form.displayName}
                onChange={(e) => setForm((f) => ({ ...f, displayName: e.target.value }))}
                className="input mt-1 w-full"
              />
            </label>
            <label className="block text-xs font-medium text-slate-600">
              Gender
              <select
                value={form.gender}
                onChange={(e) => setForm((f) => ({ ...f, gender: e.target.value }))}
                className="input mt-1 w-full"
              >
                {GENDER_OPTIONS.map((g) => (
                  <option key={g} value={g}>
                    {g}
                  </option>
                ))}
              </select>
            </label>
            <label className="block text-xs font-medium text-slate-600">
              Country/Region
              <input
                value={form.country}
                onChange={(e) => setForm((f) => ({ ...f, country: e.target.value }))}
                className="input mt-1 w-full"
              />
            </label>
            <label className="block text-xs font-medium text-slate-600">
              State
              <input
                value={form.state}
                onChange={(e) => setForm((f) => ({ ...f, state: e.target.value }))}
                className="input mt-1 w-full"
              />
            </label>
            <label className="block text-xs font-medium text-slate-600">
              Mobile
              <input
                value={form.mobile}
                onChange={(e) => setForm((f) => ({ ...f, mobile: e.target.value }))}
                className="input mt-1 w-full"
              />
            </label>
            <label className="block text-xs font-medium text-slate-600">
              Language
              <select
                value={form.language}
                onChange={(e) => setForm((f) => ({ ...f, language: e.target.value }))}
                className="input mt-1 w-full"
              >
                {LANGUAGE_OPTIONS.map((l) => (
                  <option key={l.value} value={l.value}>
                    {l.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="block text-xs font-medium text-slate-600 sm:col-span-2">
              Time zone
              <select
                value={form.timeZone}
                onChange={(e) => setForm((f) => ({ ...f, timeZone: e.target.value }))}
                className="input mt-1 w-full"
              >
                {TIMEZONE_OPTIONS.map((t) => (
                  <option key={t.value} value={t.value}>
                    {t.label}
                  </option>
                ))}
              </select>
            </label>
          </form>
        ) : null}
      </Modal>

      <ConfirmDialog
        open={Boolean(confirmAction)}
        title={confirmAction?.title || 'Confirm'}
        message={confirmAction?.message || ''}
        confirmLabel={confirmAction?.confirmLabel || 'Confirm'}
        danger={confirmAction?.danger !== false}
        busy={saving}
        onClose={() => {
          if (!saving) setConfirmAction(null);
        }}
        onConfirm={runConfirmAction}
      />
      <KeyboardShortcutsHelp open={shortcutsOpen} onClose={() => setShortcutsOpen(false)} />
    </div>
  );
}
