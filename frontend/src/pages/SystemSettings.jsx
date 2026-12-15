import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, Navigate, useSearchParams } from 'react-router-dom';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { BRAND_NAME } from '../constants/brand';
import Modal from '../components/Modal';
import {
  RolesPanel,
  BranchesPanel,
  ReceiptTemplatePanel,
  ChannelTemplatesPanel,
  ReminderRulesPanel,
  BackupPanel,
  CustomDomainPanel,
  StoragePanel,
  AiDigestPanel,
  DangerZonePanel,
} from '../components/system/SystemExtraTabs';

const NAV = [
  {
    id: 'system',
    label: 'System',
    items: [
      { id: 'integrations', label: 'Integrations', icon: 'plug' },
      { id: 'brand', label: 'Brand & company', icon: 'building' },
      { id: 'appearance', label: 'Appearance', icon: 'palette' },
      { id: 'email-templates', label: 'Email templates', icon: 'mail' },
      { id: 'channel-templates', label: 'WhatsApp & SMS templates', icon: 'mail' },
      { id: 'feature-flags', label: 'Feature flags', icon: 'flag' },
      { id: 'roles', label: 'Roles & permissions', icon: 'shield' },
      { id: 'branches', label: 'Centre branches', icon: 'building' },
      { id: 'receipt-template', label: 'Receipt template', icon: 'page' },
      { id: 'reminder-rules', label: 'Fee reminder rules', icon: 'bell' },
      { id: 'work-calendar', label: 'Work calendar', icon: 'calendar' },
      { id: 'notifications', label: 'Notifications', icon: 'bell' },
      { id: 'backup', label: 'Backup & restore', icon: 'download' },
      { id: 'custom-domain', label: 'Custom domain', icon: 'globe' },
      { id: 'storage', label: 'Storage / uploads', icon: 'box' },
      { id: 'ai-digest', label: 'AI centre summary', icon: 'spark' },
      { id: 'audit', label: 'Master audit trail', icon: 'list' },
      { id: 'api', label: 'API & webhooks', icon: 'code' },
      { id: 'data-export', label: 'Data & export', icon: 'download' },
      { id: 'danger', label: 'Danger zone', icon: 'shield' },
    ],
  },
  {
    id: 'workspace',
    label: 'Workspace',
    items: [
      { id: 'localization', label: 'Localization', icon: 'globe' },
      { id: 'parent-portal', label: 'Parent portal', icon: 'users' },
      { id: 'team', label: 'Team & access', icon: 'users' },
      { id: 'billing', label: 'Billing', icon: 'card' },
      { id: 'security', label: 'Security shortcuts', icon: 'shield' },
    ],
  },
];

const DAY_LABELS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const APPEARANCE_TABS = [
  { id: 'themes', label: 'Themes' },
  { id: 'colours', label: 'Colours' },
  { id: 'type', label: 'Type' },
  { id: 'layout', label: 'Layout' },
  { id: 'charts', label: 'Charts' },
  { id: 'advanced', label: 'Advanced' },
];

function statusPill(status) {
  if (status === 'connected' || status === 'active') {
    return 'bg-emerald-50 text-emerald-700 ring-emerald-200';
  }
  if (status === 'inactive') return 'bg-slate-100 text-slate-600 ring-slate-200';
  return 'bg-amber-50 text-amber-800 ring-amber-200';
}

function statusLabel(status) {
  if (status === 'connected') return 'Connected';
  if (status === 'active') return 'Active';
  if (status === 'inactive') return 'Inactive';
  return 'Not configured';
}

function Field({ label, children, className = '', hint }) {
  return (
    <label className={`block ${className}`}>
      <span className="mb-1.5 block text-xs font-medium text-slate-600">{label}</span>
      {children}
      {hint ? <span className="mt-1 block text-[11px] text-slate-400">{hint}</span> : null}
    </label>
  );
}

function inputClass(night) {
  return `w-full rounded-xl border px-3 py-2.5 text-sm outline-none transition focus:border-brand-500 ${
    night
      ? 'border-white/15 bg-slate-900 text-slate-100 placeholder:text-slate-500'
      : 'border-slate-200 bg-white text-slate-900 placeholder:text-slate-400'
  }`;
}

function Panel({ title, subtitle, actions, children, night }) {
  return (
    <div>
      <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className={`text-2xl font-semibold tracking-tight ${night ? 'text-white' : 'text-slate-900'}`}>
            {title}
          </h1>
          {subtitle ? (
            <p className={`mt-1 max-w-2xl text-sm ${night ? 'text-slate-400' : 'text-slate-500'}`}>{subtitle}</p>
          ) : null}
        </div>
        {actions}
      </div>
      {children}
    </div>
  );
}

function CardShell({ children, night, className = '' }) {
  return (
    <div
      className={`rounded-2xl border p-5 sm:p-6 ${
        night ? 'border-white/10 bg-slate-950/80' : 'border-slate-200/80 bg-white shadow-sm'
      } ${className}`}
    >
      {children}
    </div>
  );
}

function SaveBar({ dirty, saving, saved, onSave, onReset }) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      {saved ? (
        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700">
          <CheckIcon /> Saved
        </span>
      ) : null}
      {dirty ? (
        <button
          type="button"
          onClick={onReset}
          className="rounded-xl border border-slate-200 px-3 py-2 text-sm font-medium text-slate-600 dark:border-white/15 dark:text-slate-300"
        >
          Reset
        </button>
      ) : null}
      <button
        type="button"
        disabled={!dirty || saving}
        onClick={onSave}
        className="rounded-xl bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-50"
      >
        {saving ? 'Saving…' : 'Save'}
      </button>
    </div>
  );
}

function Switch({ checked, onChange }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className={`relative h-6 w-11 shrink-0 rounded-full transition ${
        checked ? 'bg-brand-600' : 'bg-slate-300'
      }`}
    >
      <span
        className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition ${
          checked ? 'left-5' : 'left-0.5'
        }`}
      />
    </button>
  );
}

function ToggleRow({ label, hint, checked, onChange, night }) {
  return (
    <div
      className={`flex items-start justify-between gap-4 rounded-xl border px-4 py-3 ${
        night ? 'border-white/10' : 'border-slate-200'
      }`}
    >
      <span>
        <span className={`block text-sm font-medium ${night ? 'text-slate-100' : 'text-slate-900'}`}>{label}</span>
        {hint ? <span className={`mt-0.5 block text-xs ${night ? 'text-slate-400' : 'text-slate-500'}`}>{hint}</span> : null}
      </span>
      <Switch checked={checked} onChange={onChange} />
    </div>
  );
}

function CheckIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2.4" aria-hidden>
      <path strokeLinecap="round" strokeLinejoin="round" d="M5 12l4.5 4.5L19 7" />
    </svg>
  );
}

function SlidersIcon({ className = 'h-4 w-4' }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>
      <path strokeLinecap="round" d="M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M2 14h4M10 8h4M18 16h4" />
    </svg>
  );
}

function Chevron({ open }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={`h-3.5 w-3.5 transition ${open ? 'rotate-0' : '-rotate-90'}`}
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      aria-hidden
    >
      <path strokeLinecap="round" strokeLinejoin="round" d="M6 9l6 6 6-6" />
    </svg>
  );
}

function NavGlyph({ type }) {
  const props = {
    viewBox: '0 0 24 24',
    className: 'h-3.5 w-3.5',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: '1.8',
    'aria-hidden': true,
  };
  if (type === 'plug') {
    return (
      <svg {...props}>
        <path strokeLinecap="round" d="M9 7v4M15 7v4M8 11h8v2a4 4 0 0 1-8 0v-2zM12 17v3" />
      </svg>
    );
  }
  if (type === 'building') {
    return (
      <svg {...props}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M4 20h16M6 20V8l6-4 6 4v12M10 12h.01M14 12h.01M10 16h.01M14 16h.01" />
      </svg>
    );
  }
  if (type === 'palette') {
    return (
      <svg {...props}>
        <path strokeLinecap="round" d="M12 3a9 9 0 1 0 0 18h1.5a2.5 2.5 0 0 0 0-5H13a1 1 0 0 1-1-1 1 1 0 0 1 1-1h2a9 9 0 0 0-3-11z" />
      </svg>
    );
  }
  if (type === 'mail') {
    return (
      <svg {...props}>
        <rect x="3" y="5" width="18" height="14" rx="2" />
        <path strokeLinecap="round" d="m4 7 8 6 8-6" />
      </svg>
    );
  }
  if (type === 'flag') {
    return (
      <svg {...props}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M5 21V4m0 0h10l-2 4 2 4H5" />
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
  if (type === 'bell') {
    return (
      <svg {...props}>
        <path strokeLinecap="round" d="M6 17h12l-1.2-2.2a6 6 0 0 1-.8-3V9a5 5 0 0 0-10 0v2.8a6 6 0 0 1-.8 3L6 17zM10 20h4" />
      </svg>
    );
  }
  if (type === 'list') {
    return (
      <svg {...props}>
        <path strokeLinecap="round" d="M8 7h12M8 12h12M8 17h12M4 7h.01M4 12h.01M4 17h.01" />
      </svg>
    );
  }
  if (type === 'code') {
    return (
      <svg {...props}>
        <path strokeLinecap="round" strokeLinejoin="round" d="m8 8-4 4 4 4M16 8l4 4-4 4" />
      </svg>
    );
  }
  if (type === 'download') {
    return (
      <svg {...props}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v10m0 0 4-4m-4 4-4-4M5 19h14" />
      </svg>
    );
  }
  if (type === 'globe') {
    return (
      <svg {...props}>
        <circle cx="12" cy="12" r="9" />
        <path strokeLinecap="round" d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18" />
      </svg>
    );
  }
  if (type === 'card') {
    return (
      <svg {...props}>
        <rect x="3" y="6" width="18" height="12" rx="2" />
        <path strokeLinecap="round" d="M3 10h18" />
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
  if (type === 'box') {
    return (
      <svg {...props}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M21 8H3l2-4h14l2 4zM3 8v11a1 1 0 0 0 1 1h16a1 1 0 0 0 1-1V8M12 12v6" />
      </svg>
    );
  }
  if (type === 'spark' || type === 'page') {
    return (
      <svg {...props}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M12 3l1.5 5.5L19 10l-5.5 1.5L12 17l-1.5-5.5L5 10l5.5-1.5L12 3z" />
      </svg>
    );
  }
  return (
    <svg {...props}>
      <circle cx="9" cy="8" r="3" />
      <path strokeLinecap="round" d="M3 19c.8-2.8 2.8-4 5-4s4.2 1.2 5 4" />
      <circle cx="17" cy="9" r="2.5" />
    </svg>
  );
}

function themeBar(colors) {
  return [colors[800], colors[600], colors[400], colors[200], colors[100]];
}

function themeBlurb(theme) {
  if (theme.id === 'ocean') return 'Brand default';
  if (theme.id === 'navy') return 'Deep blue CRM';
  if (theme.id === 'teal') return 'Calm centre look';
  if (theme.id === 'green') return 'Fresh growth';
  if (theme.id === 'orange') return 'Warm energy';
  if (theme.id === 'slate' || theme.id === 'brown') return 'Neutral slate';
  return 'Click to apply';
}

export default function SystemSettings({ embed = false, forcedTab = null } = {}) {
  const { user, refreshUser } = useAuth();
  const {
    resolvedMode,
    themes,
    themeId,
    setThemeId,
    modeId,
    modes,
    setModeId,
    appearanceId,
    appearances,
    setAppearanceId,
    fontSizeId,
    fontSizes,
    setFontSizeId,
    colors,
  } = useTheme();
  const night = resolvedMode === 'night';
  const [params, setParams] = useSearchParams();
  const tab = forcedTab || params.get('tab') || 'integrations';
  const [navQuery, setNavQuery] = useState('');
  const [openGroups, setOpenGroups] = useState({ system: true, workspace: true });
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(true);
  const [overview, setOverview] = useState(null);
  const [integrations, setIntegrations] = useState([]);
  const [messagingApis, setMessagingApis] = useState(null);
  const [waForm, setWaForm] = useState({
    enabled: false,
    token: '',
    phoneNumberId: '',
    businessAccountId: '',
    clearToken: false,
  });
  const [smsForm, setSmsForm] = useState({
    enabled: false,
    provider: 'twilio',
    accountSid: '',
    authToken: '',
    from: '',
    msg91AuthKey: '',
    msg91SenderId: '',
    clearAuthToken: false,
    clearMsg91AuthKey: false,
  });
  const [templates, setTemplates] = useState([]);
  const [templateQ, setTemplateQ] = useState('');
  const [editingTemplate, setEditingTemplate] = useState(null);
  const [auditLogs, setAuditLogs] = useState([]);
  const [auditQ, setAuditQ] = useState('');
  const [appearanceTab, setAppearanceTab] = useState('themes');
  const [brandForm, setBrandForm] = useState(null);
  const [flagsForm, setFlagsForm] = useState(null);
  const [notifyForm, setNotifyForm] = useState(null);
  const [calendarForm, setCalendarForm] = useState(null);
  const [localeForm, setLocaleForm] = useState(null);
  const [portalForm, setPortalForm] = useState(null);
  const [apiForm, setApiForm] = useState(null);
  const [rolesForm, setRolesForm] = useState(null);
  const [branchesForm, setBranchesForm] = useState(null);
  const [receiptForm, setReceiptForm] = useState(null);
  const [reminderForm, setReminderForm] = useState(null);
  const [backupForm, setBackupForm] = useState(null);
  const [domainForm, setDomainForm] = useState(null);
  const [storageForm, setStorageForm] = useState(null);
  const [aiDigestForm, setAiDigestForm] = useState(null);
  const [channelTemplates, setChannelTemplates] = useState([]);
  const [channelQ, setChannelQ] = useState('');
  const [channelFilter, setChannelFilter] = useState('');
  const [editingChannel, setEditingChannel] = useState(null);
  const [wizardStep, setWizardStep] = useState(0);
  const [saving, setSaving] = useState(false);
  const [savedFlash, setSavedFlash] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [chartAccent, setChartAccent] = useState(() => {
    try {
      return localStorage.getItem('tusion.chartAccent') || 'brand';
    } catch {
      return 'brand';
    }
  });

  const canAccess = user?.membershipRole === 'owner' || user?.membershipRole === 'admin' || user?.isSuperAdmin;

  const setTab = useCallback(
    (id) => {
      if (embed || forcedTab) return;
      setParams({ tab: id });
      setError('');
      setMessage('');
      setDirty(false);
      setSavedFlash(false);
    },
    [setParams, embed, forcedTab]
  );

  const filteredNav = useMemo(() => {
    const q = navQuery.trim().toLowerCase();
    if (!q) return NAV;
    return NAV.map((group) => ({
      ...group,
      items: group.items.filter((i) => i.label.toLowerCase().includes(q) || i.id.includes(q)),
    })).filter((g) => g.items.length);
  }, [navQuery]);

  const hydrateForms = useCallback((data) => {
    setBrandForm({
      gstin: '',
      receiptFooter: '',
      ...data.branding,
    });
    setFlagsForm(Object.fromEntries(data.featureFlags.map((f) => [f.key, f.enabled])));
    setNotifyForm(Object.fromEntries(data.notifications.map((n) => [n.key, n.enabled])));
    setCalendarForm({
      ...data.workCalendar,
      holidays: [...(data.workCalendar.holidays || [])],
      holidayDraft: { name: '', date: '', type: 'Centre holiday' },
    });
    setLocaleForm({ ...data.localization });
    setPortalForm({ ...data.parentPortal });
    setApiForm({
      webhookUrl: data.api?.webhookUrl || '',
      webhooksEnabled: data.api?.webhooksEnabled === true,
    });
    setRolesForm(data.rolePermissions?.matrix || null);
    setBranchesForm([...(data.branches || [])]);
    setReceiptForm({ ...data.receiptTemplate });
    setReminderForm({
      ...data.reminderRules,
      days: [...(data.reminderRules?.days || [])],
      channels: { ...(data.reminderRules?.channels || {}) },
    });
    setBackupForm({ ...data.backup });
    setDomainForm({ ...data.customDomain });
    setStorageForm({ ...data.storage });
    setAiDigestForm({ ...data.aiDigest });
  }, []);

  const loadOverview = useCallback(async () => {
    const res = await api.get('/system-settings/overview');
    setOverview(res.data);
    hydrateForms(res.data);
  }, [hydrateForms]);

  useEffect(() => {
    if (!canAccess) return undefined;
    let cancelled = false;
    (async () => {
      setLoading(true);
      setError('');
      try {
        await loadOverview();
        if (tab === 'integrations') {
          const res = await api.get('/system-settings/integrations');
          if (!cancelled) {
            setIntegrations(res.data.integrations || []);
            const m = res.data.messagingApis || null;
            setMessagingApis(m);
            if (m?.whatsapp) {
              setWaForm({
                enabled: Boolean(m.whatsapp.enabled),
                token: '',
                phoneNumberId:
                  m.whatsapp.phoneNumberId && !String(m.whatsapp.phoneNumberId).startsWith('(from')
                    ? m.whatsapp.phoneNumberId
                    : '',
                businessAccountId: m.whatsapp.businessAccountId || '',
                clearToken: false,
              });
            }
            if (m?.sms) {
              setSmsForm({
                enabled: Boolean(m.sms.enabled),
                provider: m.sms.provider || 'twilio',
                accountSid:
                  m.sms.accountSid && !String(m.sms.accountSid).startsWith('(from')
                    ? m.sms.accountSid
                    : '',
                authToken: '',
                from: m.sms.from || '',
                msg91AuthKey: '',
                msg91SenderId: m.sms.msg91SenderId || '',
                clearAuthToken: false,
                clearMsg91AuthKey: false,
              });
            }
          }
        }
        if (tab === 'email-templates') {
          const res = await api.get('/system-settings/email-templates', { params: { q: templateQ || undefined } });
          if (!cancelled) setTemplates(res.data.templates || []);
        }
        if (tab === 'audit') {
          const res = await api.get('/system-settings/audit', { params: { q: auditQ || undefined } });
          if (!cancelled) setAuditLogs(res.data.logs || []);
        }
        if (tab === 'channel-templates') {
          const res = await api.get('/system-settings/channel-templates', {
            params: { q: channelQ || undefined, channel: channelFilter || undefined },
          });
          if (!cancelled) setChannelTemplates(res.data.templates || []);
        }
      } catch (err) {
        if (!cancelled) setError(err.response?.data?.message || err.message || 'Failed to load settings');
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [canAccess, tab, loadOverview, templateQ, auditQ, channelQ, channelFilter]);

  async function savePatch(payload) {
    setSaving(true);
    setError('');
    setMessage('');
    try {
      await api.put('/system-settings', payload);
      await refreshUser();
      await loadOverview();
      setDirty(false);
      setSavedFlash(true);
      setMessage('Settings saved');
      setTimeout(() => setSavedFlash(false), 2500);
    } catch (err) {
      setError(err.response?.data?.message || err.message || 'Save failed');
    } finally {
      setSaving(false);
    }
  }

  function markDirty(updater) {
    setDirty(true);
    setSavedFlash(false);
    updater();
  }

  function setChart(id) {
    setChartAccent(id);
    try {
      localStorage.setItem('tusion.chartAccent', id);
    } catch {
      /* ignore */
    }
  }

  if (!canAccess) {
    return embed ? (
      <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
        System settings are available to workspace owners and admins.
      </div>
    ) : (
      <Navigate to="/app" replace />
    );
  }

  const shellBg = night ? 'bg-slate-900' : 'bg-[#f4f6f8]';
  const muted = night ? 'text-slate-400' : 'text-slate-500';
  const text = night ? 'text-slate-100' : 'text-slate-900';
  const scaleKeys = [50, 100, 200, 300, 400, 500, 600, 700, 800, 900];

  return (
    <div
      className={
        embed
          ? `min-h-[70vh] ${night ? 'bg-transparent' : 'bg-transparent'}`
          : `flex h-screen flex-col overflow-hidden ${shellBg}`
      }
    >
      {!embed ? (
        <header
          className={`flex shrink-0 items-center justify-between border-b px-4 py-3 sm:px-6 ${
            night ? 'border-white/10 bg-slate-950' : 'border-slate-200 bg-white'
          }`}
        >
          <div className="flex items-center gap-3">
            <Link
              to="/app"
              className={`rounded-lg border px-2.5 py-1.5 text-sm font-medium ${
                night
                  ? 'border-white/15 text-slate-200 hover:bg-white/5'
                  : 'border-slate-200 text-slate-700 hover:bg-slate-50'
              }`}
            >
              ← Back to app
            </Link>
            <div>
              <p className={`text-sm font-semibold ${text}`}>System settings</p>
              <p className={`text-[11px] ${muted}`}>{user?.tenant?.name || user?.instituteName || BRAND_NAME}</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Link
              to="/account?section=sys-hub"
              className={`rounded-lg px-2 py-1 text-sm ${
                night ? 'text-slate-300 hover:bg-white/10' : 'text-slate-600 hover:bg-slate-50'
              }`}
            >
              Account
            </Link>
          </div>
        </header>
      ) : null}

      <div className={embed ? 'block' : 'flex min-h-0 flex-1'}>
      {!embed ? (
      <aside
        className={`hidden w-64 shrink-0 overflow-y-auto border-r p-4 md:block ${
          night ? 'border-white/10 bg-slate-950' : 'border-slate-200 bg-white'
        }`}
      >
        <input
          value={navQuery}
          onChange={(e) => setNavQuery(e.target.value)}
          placeholder="Search settings…"
          className={`${inputClass(night)} mb-4`}
        />
        {filteredNav.map((group) => {
          const open = openGroups[group.id] !== false;
          return (
            <div key={group.id} className="mb-4">
              <button
                type="button"
                onClick={() => setOpenGroups((g) => ({ ...g, [group.id]: !open }))}
                className={`mb-1 flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-sm font-semibold ${text}`}
              >
                <span
                  className={`inline-flex h-6 w-6 items-center justify-center rounded-md ${
                    night ? 'bg-white/10 text-slate-200' : 'bg-slate-100 text-slate-600'
                  }`}
                >
                  <SlidersIcon className="h-3.5 w-3.5" />
                </span>
                <span className="flex-1 text-left">{group.label}</span>
                <Chevron open={open} />
              </button>
              {open ? (
                <div className="space-y-0.5">
                  {group.items.map((item) => {
                    const active = tab === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setTab(item.id)}
                        className={`flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-sm transition ${
                          active
                            ? night
                              ? 'bg-white/10 font-semibold text-white'
                              : 'bg-slate-100 font-semibold text-slate-900'
                            : night
                              ? 'text-slate-400 hover:bg-white/5 hover:text-slate-200'
                              : 'text-slate-500 hover:bg-slate-50 hover:text-slate-800'
                        }`}
                      >
                        <NavGlyph type={item.icon} />
                        {item.label}
                      </button>
                    );
                  })}
                </div>
              ) : null}
            </div>
          );
        })}
        <div className={`mt-6 border-t pt-4 text-xs ${night ? 'border-white/10' : 'border-slate-100'} ${muted}`}>
          <Link to="/account?section=personal" className="font-medium text-brand-600 hover:underline">
            ← Account profile
          </Link>
        </div>
      </aside>
      ) : null}

      <div className={`min-w-0 flex-1 ${embed ? 'p-4 sm:p-6' : 'overflow-y-auto p-4 sm:p-6 lg:p-8'}`}>
        {!embed ? (
        <div className="mb-4 md:hidden">
          <select value={tab} onChange={(e) => setTab(e.target.value)} className={inputClass(night)}>
            {NAV.flatMap((g) => g.items).map((item) => (
              <option key={item.id} value={item.id}>
                {item.label}
              </option>
            ))}
          </select>
        </div>
        ) : null}

        {error ? (
          <div className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>
        ) : null}
        {message ? (
          <div className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
            {message}
          </div>
        ) : null}
        {loading && !overview ? <p className={muted}>Loading settings…</p> : null}

        {tab === 'integrations' ? (
          <Panel
            title="Integrations"
            subtitle="Paste API keys here like .env — WhatsApp & SMS save per centre. Payments / AI still use server env."
            night={night}
            actions={
              <button
                type="button"
                disabled={saving}
                onClick={async () => {
                  setSaving(true);
                  setError('');
                  setMessage('');
                  try {
                    const res = await api.put('/system-settings/messaging-apis', {
                      messagingApis: {
                        whatsapp: {
                          enabled: waForm.enabled,
                          phoneNumberId: waForm.phoneNumberId,
                          businessAccountId: waForm.businessAccountId,
                          ...(waForm.token.trim() ? { token: waForm.token.trim() } : {}),
                          clearToken: waForm.clearToken || undefined,
                        },
                        sms: {
                          enabled: smsForm.enabled,
                          provider: smsForm.provider,
                          accountSid: smsForm.accountSid,
                          from: smsForm.from,
                          msg91SenderId: smsForm.msg91SenderId,
                          ...(smsForm.authToken.trim() ? { authToken: smsForm.authToken.trim() } : {}),
                          ...(smsForm.msg91AuthKey.trim()
                            ? { msg91AuthKey: smsForm.msg91AuthKey.trim() }
                            : {}),
                          clearAuthToken: smsForm.clearAuthToken || undefined,
                          clearMsg91AuthKey: smsForm.clearMsg91AuthKey || undefined,
                        },
                      },
                    });
                    setMessagingApis(res.data.messagingApis);
                    setWaForm((f) => ({ ...f, token: '', clearToken: false }));
                    setSmsForm((f) => ({
                      ...f,
                      authToken: '',
                      msg91AuthKey: '',
                      clearAuthToken: false,
                      clearMsg91AuthKey: false,
                    }));
                    const statusRes = await api.get('/system-settings/integrations');
                    setIntegrations(statusRes.data.integrations || []);
                    setMessage('WhatsApp & SMS API keys saved');
                    setSavedFlash(true);
                    setTimeout(() => setSavedFlash(false), 2000);
                  } catch (err) {
                    setError(err.response?.data?.message || 'Failed to save messaging APIs');
                  } finally {
                    setSaving(false);
                  }
                }}
                className="rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"
              >
                {saving ? 'Saving…' : 'Save messaging APIs'}
              </button>
            }
          >
            <div className="mb-4 grid gap-4 lg:grid-cols-2">
              <CardShell night={night}>
                <div className="mb-3 flex items-center justify-between gap-2">
                  <div>
                    <p className={`text-sm font-semibold ${text}`}>WhatsApp (Meta Cloud API)</p>
                    <p className={`mt-0.5 text-xs ${muted}`}>
                      {messagingApis?.whatsapp?.connected
                        ? `Connected · ${messagingApis.whatsapp.source}`
                        : 'Not connected — fill fields like .env'}
                      {messagingApis?.whatsapp?.tokenHint
                        ? ` · token ${messagingApis.whatsapp.tokenHint}`
                        : ''}
                    </p>
                  </div>
                  <label className="flex items-center gap-2 text-xs font-medium text-slate-600">
                    <input
                      type="checkbox"
                      checked={waForm.enabled}
                      onChange={(e) => setWaForm({ ...waForm, enabled: e.target.checked })}
                    />
                    WHATSAPP_ENABLED
                  </label>
                </div>
                <div className="space-y-3">
                  <Field label="WHATSAPP_TOKEN" hint="Leave blank to keep existing token">
                    <input
                      type="password"
                      autoComplete="off"
                      className={inputClass(night)}
                      placeholder={messagingApis?.whatsapp?.tokenSet ? '•••••••• (saved)' : 'EAAG…'}
                      value={waForm.token}
                      onChange={(e) => setWaForm({ ...waForm, token: e.target.value, clearToken: false })}
                    />
                  </Field>
                  <Field label="WHATSAPP_PHONE_NUMBER_ID">
                    <input
                      className={inputClass(night)}
                      placeholder="123456789012345"
                      value={waForm.phoneNumberId}
                      onChange={(e) => setWaForm({ ...waForm, phoneNumberId: e.target.value })}
                    />
                  </Field>
                  <Field
                    label="WHATSAPP_BUSINESS_ACCOUNT_ID"
                    hint="WABA id — needed for template sync"
                  >
                    <input
                      className={inputClass(night)}
                      placeholder="WABA / Business Account ID"
                      value={waForm.businessAccountId}
                      onChange={(e) => setWaForm({ ...waForm, businessAccountId: e.target.value })}
                    />
                  </Field>
                  <label className="flex items-center gap-2 text-xs text-rose-600">
                    <input
                      type="checkbox"
                      checked={waForm.clearToken}
                      onChange={(e) => setWaForm({ ...waForm, clearToken: e.target.checked })}
                    />
                    Clear saved WHATSAPP_TOKEN
                  </label>
                </div>
              </CardShell>

              <CardShell night={night}>
                <div className="mb-3 flex items-center justify-between gap-2">
                  <div>
                    <p className={`text-sm font-semibold ${text}`}>SMS</p>
                    <p className={`mt-0.5 text-xs ${muted}`}>
                      {messagingApis?.sms?.connected
                        ? `Connected · ${messagingApis.sms.source} (${messagingApis.sms.provider})`
                        : 'Not connected — Twilio or MSG91'}
                    </p>
                  </div>
                  <label className="flex items-center gap-2 text-xs font-medium text-slate-600">
                    <input
                      type="checkbox"
                      checked={smsForm.enabled}
                      onChange={(e) => setSmsForm({ ...smsForm, enabled: e.target.checked })}
                    />
                    SMS_ENABLED
                  </label>
                </div>
                <div className="space-y-3">
                  <Field label="SMS_PROVIDER">
                    <select
                      className={inputClass(night)}
                      value={smsForm.provider}
                      onChange={(e) => setSmsForm({ ...smsForm, provider: e.target.value })}
                    >
                      <option value="twilio">Twilio</option>
                      <option value="msg91">MSG91 (India)</option>
                    </select>
                  </Field>
                  {smsForm.provider === 'twilio' ? (
                    <>
                      <Field label="TWILIO_ACCOUNT_SID">
                        <input
                          className={inputClass(night)}
                          placeholder="ACxxxxxxxx"
                          value={smsForm.accountSid}
                          onChange={(e) => setSmsForm({ ...smsForm, accountSid: e.target.value })}
                        />
                      </Field>
                      <Field label="TWILIO_AUTH_TOKEN" hint="Leave blank to keep existing">
                        <input
                          type="password"
                          autoComplete="off"
                          className={inputClass(night)}
                          placeholder={messagingApis?.sms?.authTokenSet ? '•••••••• (saved)' : 'Auth token'}
                          value={smsForm.authToken}
                          onChange={(e) =>
                            setSmsForm({ ...smsForm, authToken: e.target.value, clearAuthToken: false })
                          }
                        />
                      </Field>
                      <Field label="TWILIO_FROM" hint="E.164 e.g. +15551234567">
                        <input
                          className={inputClass(night)}
                          placeholder="+91…"
                          value={smsForm.from}
                          onChange={(e) => setSmsForm({ ...smsForm, from: e.target.value })}
                        />
                      </Field>
                      <label className="flex items-center gap-2 text-xs text-rose-600">
                        <input
                          type="checkbox"
                          checked={smsForm.clearAuthToken}
                          onChange={(e) => setSmsForm({ ...smsForm, clearAuthToken: e.target.checked })}
                        />
                        Clear saved TWILIO_AUTH_TOKEN
                      </label>
                    </>
                  ) : (
                    <>
                      <Field label="MSG91_AUTH_KEY" hint="Leave blank to keep existing">
                        <input
                          type="password"
                          autoComplete="off"
                          className={inputClass(night)}
                          placeholder={
                            messagingApis?.sms?.msg91AuthKeySet ? '•••••••• (saved)' : 'Auth key'
                          }
                          value={smsForm.msg91AuthKey}
                          onChange={(e) =>
                            setSmsForm({
                              ...smsForm,
                              msg91AuthKey: e.target.value,
                              clearMsg91AuthKey: false,
                            })
                          }
                        />
                      </Field>
                      <Field label="MSG91_SENDER_ID" hint="6-char sender id">
                        <input
                          className={inputClass(night)}
                          placeholder="TUSION"
                          value={smsForm.msg91SenderId}
                          onChange={(e) => setSmsForm({ ...smsForm, msg91SenderId: e.target.value })}
                        />
                      </Field>
                      <label className="flex items-center gap-2 text-xs text-rose-600">
                        <input
                          type="checkbox"
                          checked={smsForm.clearMsg91AuthKey}
                          onChange={(e) =>
                            setSmsForm({ ...smsForm, clearMsg91AuthKey: e.target.checked })
                          }
                        />
                        Clear saved MSG91_AUTH_KEY
                      </label>
                    </>
                  )}
                </div>
              </CardShell>
            </div>

            <CardShell night={night} className="mb-4">
              <p className={`text-sm font-semibold ${text}`}>Other integrations (server env)</p>
              <p className={`mt-1 text-xs ${muted}`}>
                Step {wizardStep + 1} of 3 — Payments → AI → Google sign-in (still configured on the server).
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                {['Payments', 'AI (Gemini)', 'Google'].map((label, i) => (
                  <button
                    key={label}
                    type="button"
                    onClick={() => setWizardStep(i)}
                    className={`rounded-full px-3 py-1.5 text-xs font-semibold ${
                      wizardStep === i
                        ? 'bg-brand-600 text-white'
                        : night
                          ? 'bg-white/10 text-slate-300'
                          : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    {i + 1}. {label}
                  </button>
                ))}
              </div>
              <p className={`mt-3 text-sm ${muted}`}>
                {wizardStep === 0 &&
                  'Add RAZORPAY_KEY_ID/SECRET or CASHFREE_APP_ID/SECRET on the server, then test a fee checkout.'}
                {wizardStep === 1 && 'Set AI_ENABLED=true and GEMINI_API_KEY for student progress analysis.'}
                {wizardStep === 2 && 'Set GOOGLE_CLIENT_ID to allow staff Google sign-in on Login.'}
              </p>
            </CardShell>
            <div className="grid gap-3 sm:grid-cols-2">
              {integrations.map((item) => (
                <CardShell key={item.id} night={night}>
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className={`text-sm font-semibold ${text}`}>{item.name}</p>
                      <p className={`mt-1 text-xs ${muted}`}>{item.hint}</p>
                      <p className={`mt-2 text-[11px] uppercase tracking-wide ${muted}`}>{item.category}</p>
                    </div>
                    <span
                      className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-semibold ring-1 ring-inset ${statusPill(
                        item.status
                      )}`}
                    >
                      {statusLabel(item.status)}
                    </span>
                  </div>
                </CardShell>
              ))}
            </div>
          </Panel>
        ) : null}

        {tab === 'brand' && brandForm ? (
          <Panel
            title="Brand & company"
            subtitle={`Centre identity across ${BRAND_NAME} — receipts, parent portal, and emails.`}
            night={night}
            actions={
              <SaveBar
                dirty={dirty}
                saving={saving}
                saved={savedFlash}
                onReset={() => {
                  hydrateForms(overview);
                  setDirty(false);
                }}
                onSave={() =>
                  savePatch({
                    name: brandForm.companyName || overview.tenant.name,
                    branding: brandForm,
                  })
                }
              />
            }
          >
            <CardShell night={night}>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Product name">
                  <input
                    className={inputClass(night)}
                    value={brandForm.productName}
                    onChange={(e) => markDirty(() => setBrandForm({ ...brandForm, productName: e.target.value }))}
                  />
                </Field>
                <Field label="Company name">
                  <input
                    className={inputClass(night)}
                    value={brandForm.companyName}
                    onChange={(e) => markDirty(() => setBrandForm({ ...brandForm, companyName: e.target.value }))}
                  />
                </Field>
                <Field label="Legal name" className="sm:col-span-2">
                  <input
                    className={inputClass(night)}
                    value={brandForm.legalName}
                    onChange={(e) => markDirty(() => setBrandForm({ ...brandForm, legalName: e.target.value }))}
                  />
                </Field>
                <Field label="Support email">
                  <input
                    type="email"
                    className={inputClass(night)}
                    value={brandForm.supportEmail}
                    onChange={(e) => markDirty(() => setBrandForm({ ...brandForm, supportEmail: e.target.value }))}
                  />
                </Field>
                <Field label="Support phone">
                  <input
                    className={inputClass(night)}
                    value={brandForm.supportPhone}
                    onChange={(e) => markDirty(() => setBrandForm({ ...brandForm, supportPhone: e.target.value }))}
                  />
                </Field>
                <Field label="Website URL">
                  <input
                    className={inputClass(night)}
                    value={brandForm.websiteUrl}
                    onChange={(e) => markDirty(() => setBrandForm({ ...brandForm, websiteUrl: e.target.value }))}
                  />
                </Field>
                <Field label="GSTIN" hint="Shown on fee receipts when set">
                  <input
                    className={inputClass(night)}
                    value={brandForm.gstin || ''}
                    onChange={(e) => markDirty(() => setBrandForm({ ...brandForm, gstin: e.target.value }))}
                    placeholder="22AAAAA0000A1Z5"
                  />
                </Field>
                <Field label="Logo URL" className="sm:col-span-2">
                  <div
                    className={`mb-2 rounded-xl border border-dashed px-4 py-6 text-center ${
                      night ? 'border-white/20' : 'border-slate-300'
                    }`}
                  >
                    {brandForm.logoUrl ? (
                      <img src={brandForm.logoUrl} alt="" className="mx-auto mb-3 h-14 w-14 rounded-xl object-cover" />
                    ) : (
                      <p className={`text-sm ${muted}`}>Paste a logo URL below — preview updates live</p>
                    )}
                    <input
                      className={inputClass(night)}
                      value={brandForm.logoUrl}
                      onChange={(e) => markDirty(() => setBrandForm({ ...brandForm, logoUrl: e.target.value }))}
                      placeholder="https://…/logo.png"
                    />
                  </div>
                </Field>
                <Field label="Favicon URL">
                  <input
                    className={inputClass(night)}
                    value={brandForm.faviconUrl}
                    onChange={(e) => markDirty(() => setBrandForm({ ...brandForm, faviconUrl: e.target.value }))}
                  />
                </Field>
                <Field label="Tagline">
                  <input
                    className={inputClass(night)}
                    value={brandForm.tagline}
                    onChange={(e) => markDirty(() => setBrandForm({ ...brandForm, tagline: e.target.value }))}
                  />
                </Field>
                <Field label="Address line 1" className="sm:col-span-2">
                  <input
                    className={inputClass(night)}
                    value={brandForm.addressLine1}
                    onChange={(e) => markDirty(() => setBrandForm({ ...brandForm, addressLine1: e.target.value }))}
                  />
                </Field>
                <Field label="Address line 2" className="sm:col-span-2">
                  <input
                    className={inputClass(night)}
                    value={brandForm.addressLine2}
                    onChange={(e) => markDirty(() => setBrandForm({ ...brandForm, addressLine2: e.target.value }))}
                  />
                </Field>
                <Field label="City">
                  <input
                    className={inputClass(night)}
                    value={brandForm.city}
                    onChange={(e) => markDirty(() => setBrandForm({ ...brandForm, city: e.target.value }))}
                  />
                </Field>
                <Field label="Region / state">
                  <input
                    className={inputClass(night)}
                    value={brandForm.region}
                    onChange={(e) => markDirty(() => setBrandForm({ ...brandForm, region: e.target.value }))}
                  />
                </Field>
                <Field label="Postal code">
                  <input
                    className={inputClass(night)}
                    value={brandForm.postalCode}
                    onChange={(e) => markDirty(() => setBrandForm({ ...brandForm, postalCode: e.target.value }))}
                  />
                </Field>
                <Field label="Country">
                  <input
                    className={inputClass(night)}
                    value={brandForm.country}
                    onChange={(e) => markDirty(() => setBrandForm({ ...brandForm, country: e.target.value }))}
                  />
                </Field>
                <Field label="Receipt footer" className="sm:col-span-2" hint="Extra line printed on payment receipts">
                  <textarea
                    rows={2}
                    className={inputClass(night)}
                    value={brandForm.receiptFooter || ''}
                    onChange={(e) => markDirty(() => setBrandForm({ ...brandForm, receiptFooter: e.target.value }))}
                    placeholder="Thank you for trusting our centre."
                  />
                </Field>
              </div>

              <div className={`mt-6 rounded-xl border p-4 ${night ? 'border-white/10' : 'border-slate-100 bg-slate-50'}`}>
                <p className={`text-xs font-medium uppercase tracking-wide ${muted}`}>Live preview</p>
                <div className="mt-3 flex items-center gap-3">
                  {brandForm.logoUrl ? (
                    <img src={brandForm.logoUrl} alt="" className="h-12 w-12 rounded-xl object-cover" />
                  ) : (
                    <span
                      className="flex h-12 w-12 items-center justify-center rounded-xl text-sm font-bold text-white"
                      style={{ backgroundColor: colors[600] }}
                    >
                      {(brandForm.companyName || 'T').slice(0, 1)}
                    </span>
                  )}
                  <div>
                    <p className={`font-semibold ${text}`}>{brandForm.companyName || 'Your centre'}</p>
                    <p className={`text-xs ${muted}`}>{brandForm.tagline || brandForm.productName || BRAND_NAME}</p>
                    {brandForm.gstin ? <p className={`mt-1 text-[11px] ${muted}`}>GSTIN {brandForm.gstin}</p> : null}
                  </div>
                </div>
              </div>
            </CardShell>
          </Panel>
        ) : null}

        {tab === 'appearance' ? (
          <Panel
            title="Appearance"
            subtitle="Pick · tweak · preview · it applies instantly on this device"
            night={night}
            actions={
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700">
                  <CheckIcon /> Live
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setThemeId('ocean');
                    setModeId('auto');
                    setAppearanceId('dark');
                    setFontSizeId('medium');
                    setChart('brand');
                  }}
                  className={`rounded-xl border px-3 py-2 text-sm ${night ? 'border-white/15' : 'border-slate-200'}`}
                >
                  Default
                </button>
              </div>
            }
          >
            <div className={`mb-4 flex flex-wrap gap-1 border-b ${night ? 'border-white/10' : 'border-slate-200'}`}>
              {APPEARANCE_TABS.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setAppearanceTab(t.id)}
                  className={`px-3 py-2 text-sm font-medium ${
                    appearanceTab === t.id ? `border-b-2 border-brand-600 ${text}` : muted
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            {appearanceTab === 'themes' ? (
              <>
                <p className={`mb-3 text-sm ${muted}`}>One click to start. Fine-tune on the other tabs.</p>
                <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                  {themes.map((theme) => {
                    const active = theme.id === themeId;
                    const bar = themeBar(theme.colors);
                    return (
                      <button
                        key={theme.id}
                        type="button"
                        onClick={() => setThemeId(theme.id)}
                        className={`overflow-hidden rounded-2xl border text-left transition ${
                          active
                            ? night
                              ? 'border-white bg-white/10 ring-2 ring-white/40'
                              : 'border-slate-900 bg-slate-50 ring-2 ring-slate-900/10'
                            : night
                              ? 'border-white/10 hover:border-white/25'
                              : 'border-slate-200 hover:border-slate-300'
                        }`}
                      >
                        <div className="flex h-10">
                          {bar.map((c, i) => (
                            <span key={`${theme.id}-${i}`} className="flex-1" style={{ backgroundColor: c }} />
                          ))}
                        </div>
                        <div className="p-3">
                          <p className={`text-sm font-semibold ${text}`}>{theme.name}</p>
                          <p className={`text-xs ${muted}`}>{active ? 'Selected' : themeBlurb(theme)}</p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </>
            ) : null}

            {appearanceTab === 'colours' ? (
              <CardShell night={night}>
                <p className={`mb-3 text-sm ${muted}`}>Live brand scale from the selected theme.</p>
                <div className="grid grid-cols-5 gap-2 sm:grid-cols-10">
                  {scaleKeys.map((k) => (
                    <div key={k} className="text-center">
                      <div className="h-12 rounded-xl border border-black/5" style={{ backgroundColor: colors[k] }} />
                      <p className={`mt-1 text-[10px] ${muted}`}>{k}</p>
                    </div>
                  ))}
                </div>
              </CardShell>
            ) : null}

            {appearanceTab === 'type' ? (
              <CardShell night={night}>
                <p className={`mb-3 text-sm font-medium ${text}`}>Font size</p>
                <div className="grid gap-2 sm:grid-cols-2">
                  {fontSizes.map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setFontSizeId(f.id)}
                      className={`rounded-xl border px-4 py-3 text-left ${
                        fontSizeId === f.id
                          ? 'border-brand-600 bg-brand-50'
                          : night
                            ? 'border-white/10'
                            : 'border-slate-200'
                      }`}
                    >
                      <span className={`block text-sm font-semibold ${text}`}>{f.name}</span>
                      <span className={`text-xs ${muted}`}>{f.description}</span>
                    </button>
                  ))}
                </div>
              </CardShell>
            ) : null}

            {appearanceTab === 'layout' ? (
              <div className="grid gap-3 sm:grid-cols-2">
                <CardShell night={night}>
                  <p className={`mb-3 text-sm font-medium ${text}`}>Mode</p>
                  <div className="flex flex-wrap gap-2">
                    {modes.map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => setModeId(m.id)}
                        className={`rounded-full px-3 py-1.5 text-sm font-medium ${
                          modeId === m.id
                            ? 'bg-brand-600 text-white'
                            : night
                              ? 'bg-white/10 text-slate-200'
                              : 'bg-slate-100 text-slate-700'
                        }`}
                      >
                        {m.name}
                      </button>
                    ))}
                  </div>
                </CardShell>
                <CardShell night={night}>
                  <p className={`mb-3 text-sm font-medium ${text}`}>Sidebar</p>
                  <div className="flex flex-wrap gap-2">
                    {appearances.map((a) => (
                      <button
                        key={a.id}
                        type="button"
                        onClick={() => setAppearanceId(a.id)}
                        className={`rounded-full px-3 py-1.5 text-sm font-medium ${
                          appearanceId === a.id
                            ? 'bg-brand-600 text-white'
                            : night
                              ? 'bg-white/10 text-slate-200'
                              : 'bg-slate-100 text-slate-700'
                        }`}
                      >
                        {a.name}
                      </button>
                    ))}
                  </div>
                </CardShell>
              </div>
            ) : null}

            {appearanceTab === 'charts' ? (
              <CardShell night={night}>
                <p className={`mb-3 text-sm ${muted}`}>Accent used for dashboard bars and report charts on this device.</p>
                <div className="grid gap-2 sm:grid-cols-3">
                  {[
                    { id: 'brand', label: 'Brand', color: colors[600] },
                    { id: 'emerald', label: 'Emerald', color: '#059669' },
                    { id: 'amber', label: 'Amber', color: '#d97706' },
                  ].map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => setChart(c.id)}
                      className={`flex items-center gap-3 rounded-xl border px-3 py-3 text-left ${
                        chartAccent === c.id
                          ? 'border-brand-600 bg-brand-50'
                          : night
                            ? 'border-white/10'
                            : 'border-slate-200'
                      }`}
                    >
                      <span className="h-8 w-8 rounded-lg" style={{ backgroundColor: c.color }} />
                      <span className={`text-sm font-semibold ${text}`}>{c.label}</span>
                    </button>
                  ))}
                </div>
              </CardShell>
            ) : null}

            {appearanceTab === 'advanced' ? (
              <CardShell night={night}>
                <p className={`text-sm ${muted}`}>
                  Appearance is per device. Workspace brand (logo, company, GSTIN) lives under Brand & company and syncs
                  for the whole team.
                </p>
              </CardShell>
            ) : null}
          </Panel>
        ) : null}

        {tab === 'email-templates' ? (
          <Panel
            title="Email templates"
            subtitle="Transactional copy for invites, password reset, receipts, and parent access. Use {{variables}}."
            night={night}
          >
            <input
              value={templateQ}
              onChange={(e) => setTemplateQ(e.target.value)}
              placeholder="Search templates…"
              className={`${inputClass(night)} mb-4 max-w-xl`}
            />
            <CardShell night={night} className="overflow-hidden p-0 sm:p-0">
              <div
                className={`grid grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)_auto_auto] gap-3 border-b px-4 py-3 text-[11px] font-semibold uppercase tracking-wide ${
                  night ? 'border-white/10 text-slate-400' : 'border-slate-100 text-slate-500'
                }`}
              >
                <span>Name</span>
                <span>Code</span>
                <span>Status</span>
                <span />
              </div>
              {templates.map((t) => (
                <div
                  key={t.code}
                  className={`grid grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)_auto_auto] items-center gap-3 border-b px-4 py-3 last:border-0 ${
                    night ? 'border-white/5' : 'border-slate-50'
                  }`}
                >
                  <div className="min-w-0">
                    <p className={`truncate text-sm font-semibold ${text}`}>{t.name}</p>
                    <p className={`truncate text-xs ${muted}`}>{t.description}</p>
                  </div>
                  <code className={`truncate text-xs ${muted}`}>{t.code}</code>
                  <span
                    className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ring-1 ring-inset ${statusPill(
                      t.status
                    )}`}
                  >
                    {statusLabel(t.status)}
                  </span>
                  <button
                    type="button"
                    onClick={() => setEditingTemplate(t)}
                    className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium ${
                      night ? 'border-white/15 text-slate-200' : 'border-slate-200 text-slate-700'
                    }`}
                  >
                    Edit
                  </button>
                </div>
              ))}
              {!templates.length ? <p className={`px-4 py-8 text-sm ${muted}`}>No templates match.</p> : null}
            </CardShell>
          </Panel>
        ) : null}

        {tab === 'feature-flags' && flagsForm && overview ? (
          <Panel
            title="Feature flags"
            subtitle="Turn product areas on/off for this workspace without redeploying."
            night={night}
            actions={
              <SaveBar
                dirty={dirty}
                saving={saving}
                saved={savedFlash}
                onReset={() => {
                  hydrateForms(overview);
                  setDirty(false);
                }}
                onSave={() => savePatch({ settings: { featureFlags: flagsForm } })}
              />
            }
          >
            <div className="grid gap-2">
              {overview.featureFlags.map((f) => (
                <ToggleRow
                  key={f.key}
                  label={f.label}
                  hint={f.description}
                  checked={Boolean(flagsForm[f.key])}
                  night={night}
                  onChange={(v) => markDirty(() => setFlagsForm({ ...flagsForm, [f.key]: v }))}
                />
              ))}
            </div>
          </Panel>
        ) : null}

        {tab === 'work-calendar' && calendarForm ? (
          <Panel
            title="Work calendar"
            subtitle="Working days, centre hours, and holidays used for attendance planning."
            night={night}
            actions={
              <SaveBar
                dirty={dirty}
                saving={saving}
                saved={savedFlash}
                onReset={() => {
                  hydrateForms(overview);
                  setDirty(false);
                }}
                onSave={() =>
                  savePatch({
                    settings: {
                      workCalendar: {
                        weekStartsOn: Number(calendarForm.weekStartsOn),
                        workingDays: calendarForm.workingDays,
                        openTime: calendarForm.openTime,
                        closeTime: calendarForm.closeTime,
                        holidays: calendarForm.holidays,
                        skipAttendanceOnHolidays: calendarForm.skipAttendanceOnHolidays !== false,
                      },
                    },
                  })
                }
              />
            }
          >
            <div className="grid gap-4">
              <CardShell night={night}>
                <div className="grid gap-4 sm:grid-cols-3">
                  <Field label="Week starts on">
                    <select
                      className={inputClass(night)}
                      value={calendarForm.weekStartsOn}
                      onChange={(e) =>
                        markDirty(() => setCalendarForm({ ...calendarForm, weekStartsOn: Number(e.target.value) }))
                      }
                    >
                      {DAY_LABELS.map((d, i) => (
                        <option key={d} value={i}>
                          {d}
                        </option>
                      ))}
                    </select>
                  </Field>
                  <Field label="Opens">
                    <input
                      type="time"
                      className={inputClass(night)}
                      value={calendarForm.openTime}
                      onChange={(e) => markDirty(() => setCalendarForm({ ...calendarForm, openTime: e.target.value }))}
                    />
                  </Field>
                  <Field label="Closes">
                    <input
                      type="time"
                      className={inputClass(night)}
                      value={calendarForm.closeTime}
                      onChange={(e) => markDirty(() => setCalendarForm({ ...calendarForm, closeTime: e.target.value }))}
                    />
                  </Field>
                </div>
                <p className={`mb-2 mt-4 text-xs font-medium ${muted}`}>Working days</p>
                <div className="flex flex-wrap gap-2">
                  {DAY_LABELS.map((d, i) => {
                    const on = calendarForm.workingDays.includes(i);
                    return (
                      <button
                        key={d}
                        type="button"
                        onClick={() =>
                          markDirty(() => {
                            const set = new Set(calendarForm.workingDays);
                            if (set.has(i)) set.delete(i);
                            else set.add(i);
                            setCalendarForm({ ...calendarForm, workingDays: [...set].sort() });
                          })
                        }
                        className={`rounded-full px-3 py-1.5 text-xs font-semibold ${
                          on ? 'bg-brand-600 text-white' : night ? 'bg-white/10 text-slate-300' : 'bg-slate-100 text-slate-600'
                        }`}
                      >
                        {d}
                      </button>
                    );
                  })}
                </div>
                <div className="mt-4">
                  <ToggleRow
                    label="Skip attendance on holidays"
                    hint="Holiday calendar days will not auto-mark students absent"
                    checked={calendarForm.skipAttendanceOnHolidays !== false}
                    night={night}
                    onChange={(v) => markDirty(() => setCalendarForm({ ...calendarForm, skipAttendanceOnHolidays: v }))}
                  />
                </div>
              </CardShell>

              <CardShell night={night}>
                <p className={`mb-3 text-sm font-semibold ${text}`}>Holidays</p>
                <div className="mb-3 grid gap-2 sm:grid-cols-[1.2fr_1fr_1fr_auto]">
                  <input
                    className={inputClass(night)}
                    placeholder="Holiday name"
                    value={calendarForm.holidayDraft.name}
                    onChange={(e) =>
                      setCalendarForm({
                        ...calendarForm,
                        holidayDraft: { ...calendarForm.holidayDraft, name: e.target.value },
                      })
                    }
                  />
                  <input
                    type="date"
                    className={inputClass(night)}
                    value={calendarForm.holidayDraft.date}
                    onChange={(e) =>
                      setCalendarForm({
                        ...calendarForm,
                        holidayDraft: { ...calendarForm.holidayDraft, date: e.target.value },
                      })
                    }
                  />
                  <select
                    className={inputClass(night)}
                    value={calendarForm.holidayDraft.type}
                    onChange={(e) =>
                      setCalendarForm({
                        ...calendarForm,
                        holidayDraft: { ...calendarForm.holidayDraft, type: e.target.value },
                      })
                    }
                  >
                    {['Public holiday', 'Centre holiday', 'Exam break', 'Weather', 'Other'].map((t) => (
                      <option key={t}>{t}</option>
                    ))}
                  </select>
                  <button
                    type="button"
                    className="rounded-xl bg-brand-600 px-3 py-2 text-sm font-semibold text-white"
                    onClick={() => {
                      const d = calendarForm.holidayDraft;
                      if (!d.name || !d.date) return;
                      markDirty(() =>
                        setCalendarForm({
                          ...calendarForm,
                          holidays: [...calendarForm.holidays, { ...d }],
                          holidayDraft: { name: '', date: '', type: 'Centre holiday' },
                        })
                      );
                    }}
                  >
                    Add
                  </button>
                </div>
                <div className="space-y-2">
                  {calendarForm.holidays.map((h, idx) => (
                    <div
                      key={`${h.date}-${h.name}-${idx}`}
                      className={`flex items-center justify-between rounded-xl border px-3 py-2 text-sm ${
                        night ? 'border-white/10' : 'border-slate-200'
                      }`}
                    >
                      <span>
                        <span className={`font-medium ${text}`}>{h.name}</span>
                        <span className={`ml-2 text-xs ${muted}`}>
                          {h.date} · {h.type}
                        </span>
                      </span>
                      <button
                        type="button"
                        className="text-xs text-red-600"
                        onClick={() =>
                          markDirty(() =>
                            setCalendarForm({
                              ...calendarForm,
                              holidays: calendarForm.holidays.filter((_, i) => i !== idx),
                            })
                          )
                        }
                      >
                        Remove
                      </button>
                    </div>
                  ))}
                  {!calendarForm.holidays.length ? <p className={`text-sm ${muted}`}>No holidays yet.</p> : null}
                </div>
              </CardShell>
            </div>
          </Panel>
        ) : null}

        {tab === 'notifications' && notifyForm && overview ? (
          <Panel
            title="Notifications"
            subtitle="Choose which automated emails and alerts this centre sends."
            night={night}
            actions={
              <SaveBar
                dirty={dirty}
                saving={saving}
                saved={savedFlash}
                onReset={() => {
                  hydrateForms(overview);
                  setDirty(false);
                }}
                onSave={() => savePatch({ settings: { notifications: notifyForm } })}
              />
            }
          >
            <div className="grid gap-2">
              {overview.notifications.map((n) => (
                <ToggleRow
                  key={n.key}
                  label={n.label}
                  hint={n.description}
                  checked={Boolean(notifyForm[n.key])}
                  night={night}
                  onChange={(v) => markDirty(() => setNotifyForm({ ...notifyForm, [n.key]: v }))}
                />
              ))}
            </div>
          </Panel>
        ) : null}

        {tab === 'audit' ? (
          <Panel
            title="Master audit trail"
            subtitle="Workspace-wide activity for compliance — who changed what, and when."
            night={night}
          >
            <input
              value={auditQ}
              onChange={(e) => setAuditQ(e.target.value)}
              placeholder="Search actions, entities…"
              className={`${inputClass(night)} mb-4 max-w-xl`}
            />
            <CardShell night={night} className="overflow-x-auto p-0 sm:p-0">
              <table className="min-w-full text-left text-sm">
                <thead>
                  <tr
                    className={`border-b text-[11px] uppercase tracking-wide ${
                      night ? 'border-white/10 text-slate-400' : 'border-slate-100 text-slate-500'
                    }`}
                  >
                    <th className="px-4 py-3 font-semibold">When</th>
                    <th className="px-4 py-3 font-semibold">Action</th>
                    <th className="px-4 py-3 font-semibold">Entity</th>
                    <th className="px-4 py-3 font-semibold">User</th>
                  </tr>
                </thead>
                <tbody>
                  {auditLogs.map((log) => (
                    <tr key={log.id} className={night ? 'border-b border-white/5' : 'border-b border-slate-50'}>
                      <td className={`whitespace-nowrap px-4 py-3 ${muted}`}>
                        {log.createdAt ? new Date(log.createdAt).toLocaleString() : '—'}
                      </td>
                      <td className={`px-4 py-3 font-medium ${text}`}>{log.action}</td>
                      <td className={`px-4 py-3 ${muted}`}>
                        {log.entityType || '—'}
                        {log.entityId ? ` · ${String(log.entityId).slice(0, 12)}` : ''}
                      </td>
                      <td className={`px-4 py-3 ${muted}`}>{log.userId ? String(log.userId).slice(0, 8) : '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {!auditLogs.length ? <p className={`px-4 py-8 text-sm ${muted}`}>No audit events yet.</p> : null}
            </CardShell>
          </Panel>
        ) : null}

        {tab === 'api' && apiForm ? (
          <Panel
            title="API & webhooks"
            subtitle="Outbound hooks for fee paid, lead created, and attendance events. Secrets stay on the server."
            night={night}
            actions={
              <SaveBar
                dirty={dirty}
                saving={saving}
                saved={savedFlash}
                onReset={() => {
                  hydrateForms(overview);
                  setDirty(false);
                }}
                onSave={() => savePatch({ settings: { api: apiForm } })}
              />
            }
          >
            <div className="grid gap-3">
              <ToggleRow
                label="Enable webhooks"
                hint="POST JSON to your URL when key events happen"
                checked={Boolean(apiForm.webhooksEnabled)}
                night={night}
                onChange={(v) => markDirty(() => setApiForm({ ...apiForm, webhooksEnabled: v }))}
              />
              <CardShell night={night}>
                <Field label="Webhook URL">
                  <input
                    className={inputClass(night)}
                    value={apiForm.webhookUrl}
                    onChange={(e) => markDirty(() => setApiForm({ ...apiForm, webhookUrl: e.target.value }))}
                    placeholder="https://hooks.example.com/tusion"
                  />
                </Field>
                <p className={`mt-3 text-xs ${muted}`}>
                  Events: `payment.paid`, `lead.created`, `attendance.marked`, `student.created`
                </p>
              </CardShell>
            </div>
          </Panel>
        ) : null}

        {tab === 'data-export' ? (
          <Panel
            title="Data & export"
            subtitle="Take your centre data with you — reports, privacy export, and recycle bin."
            night={night}
          >
            <div className="grid gap-3 sm:grid-cols-2">
              {[
                ['Reports & CSV', 'Attendance, fees, and custom modules', '/app/reports'],
                ['Privacy export', 'Download your account data package', '/account?section=privacy'],
                ['Recycle bin', 'Restore soft-deleted students and records', '/app/recycle-bin'],
                ['Compliance', 'Workspace compliance notes', '/account?section=compliance'],
              ].map(([label, hint, href]) => (
                <Link
                  key={href}
                  to={href}
                  className={`rounded-2xl border px-4 py-4 transition ${
                    night
                      ? 'border-white/10 hover:bg-white/5'
                      : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50'
                  }`}
                >
                  <p className={`text-sm font-semibold ${text}`}>{label}</p>
                  <p className={`mt-1 text-xs ${muted}`}>{hint}</p>
                </Link>
              ))}
            </div>
          </Panel>
        ) : null}

        {tab === 'localization' && localeForm ? (
          <Panel
            title="Localization"
            subtitle="Timezone, language, and currency defaults for this workspace."
            night={night}
            actions={
              <SaveBar
                dirty={dirty}
                saving={saving}
                saved={savedFlash}
                onReset={() => {
                  hydrateForms(overview);
                  setDirty(false);
                }}
                onSave={() => savePatch({ settings: { ...localeForm } })}
              />
            }
          >
            <CardShell night={night}>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Timezone">
                  <select
                    className={inputClass(night)}
                    value={localeForm.timeZone}
                    onChange={(e) => markDirty(() => setLocaleForm({ ...localeForm, timeZone: e.target.value }))}
                  >
                    {['Asia/Kolkata', 'Asia/Dubai', 'Asia/Singapore', 'UTC', 'America/New_York'].map((z) => (
                      <option key={z} value={z}>
                        {z}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field label="Language">
                  <select
                    className={inputClass(night)}
                    value={localeForm.language}
                    onChange={(e) => markDirty(() => setLocaleForm({ ...localeForm, language: e.target.value }))}
                  >
                    {[
                      ['en-US', 'English'],
                      ['en-IN', 'English (India)'],
                      ['ta-IN', 'Tamil'],
                      ['hi-IN', 'Hindi'],
                    ].map(([v, l]) => (
                      <option key={v} value={v}>
                        {l}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field label="Currency">
                  <select
                    className={inputClass(night)}
                    value={localeForm.currency}
                    onChange={(e) => markDirty(() => setLocaleForm({ ...localeForm, currency: e.target.value }))}
                  >
                    {['INR', 'AED', 'USD', 'SGD'].map((c) => (
                      <option key={c}>{c}</option>
                    ))}
                  </select>
                </Field>
                <Field label="Date format">
                  <select
                    className={inputClass(night)}
                    value={localeForm.dateFormat}
                    onChange={(e) => markDirty(() => setLocaleForm({ ...localeForm, dateFormat: e.target.value }))}
                  >
                    {['DD/MM/YYYY', 'MM/DD/YYYY', 'YYYY-MM-DD'].map((c) => (
                      <option key={c}>{c}</option>
                    ))}
                  </select>
                </Field>
              </div>
            </CardShell>
          </Panel>
        ) : null}

        {tab === 'parent-portal' && portalForm ? (
          <Panel
            title="Parent portal"
            subtitle="What parents can see after OTP / magic-link login."
            night={night}
            actions={
              <SaveBar
                dirty={dirty}
                saving={saving}
                saved={savedFlash}
                onReset={() => {
                  hydrateForms(overview);
                  setDirty(false);
                }}
                onSave={() => savePatch({ settings: { parentPortal: portalForm } })}
              />
            }
          >
            <div className="grid gap-2">
              {[
                ['enabled', 'Enable parent portal', 'Allow parents to sign in with phone OTP'],
                ['showFees', 'Show fees', 'Fee history and dues'],
                ['showAttendance', 'Show attendance', 'Daily attendance status'],
                ['showAnnouncements', 'Show announcements', 'Centre notices in portal'],
                ['allowReceiptDownload', 'Receipt download', 'PDF receipt when payment is paid'],
              ].map(([key, label, hint]) => (
                <ToggleRow
                  key={key}
                  label={label}
                  hint={hint}
                  checked={Boolean(portalForm[key])}
                  night={night}
                  onChange={(v) => markDirty(() => setPortalForm({ ...portalForm, [key]: v }))}
                />
              ))}
            </div>
          </Panel>
        ) : null}

        {tab === 'team' ? (
          <Panel title="Team & access" subtitle="Invite staff and manage roles from Account." night={night}>
            <CardShell night={night}>
              <p className={`text-sm ${muted}`}>
                Owners and admins can invite instructors, change roles, and revoke access.
              </p>
              <Link
                to="/account?section=groups"
                className="mt-4 inline-flex rounded-xl bg-brand-600 px-4 py-2 text-sm font-semibold text-white"
              >
                Open team settings
              </Link>
            </CardShell>
          </Panel>
        ) : null}

        {tab === 'billing' ? (
          <Panel title="Billing" subtitle="Plan, seats, and invoices for this workspace." night={night}>
            <CardShell night={night}>
              <p className={`text-sm ${text}`}>
                Plan: <strong>{user?.subscription?.plan?.name || user?.subscription?.status || 'Trial'}</strong>
              </p>
              <Link
                to="/app/billing"
                className="mt-4 inline-flex rounded-xl bg-brand-600 px-4 py-2 text-sm font-semibold text-white"
              >
                Manage billing
              </Link>
            </CardShell>
          </Panel>
        ) : null}

        {tab === 'security' ? (
          <Panel title="Security shortcuts" subtitle="Account-level protection for your login." night={night}>
            <div className="grid gap-3 sm:grid-cols-2">
              {[
                ['Password', '/account?section=security'],
                ['Multi-factor auth', '/account?section=mfa'],
                ['Active sessions', '/account?section=sessions'],
                ['Privacy export', '/account?section=privacy'],
              ].map(([label, href]) => (
                <Link
                  key={href}
                  to={href}
                  className={`rounded-2xl border px-4 py-4 text-sm font-semibold transition ${
                    night
                      ? 'border-white/10 text-slate-100 hover:bg-white/5'
                      : 'border-slate-200 text-slate-900 hover:bg-slate-50'
                  }`}
                >
                  {label} →
                </Link>
              ))}
            </div>
          </Panel>
        ) : null}

        {tab === 'roles' ? (
          <RolesPanel
            overview={overview}
            form={rolesForm}
            setForm={setRolesForm}
            markDirty={markDirty}
            dirty={dirty}
            saving={saving}
            savedFlash={savedFlash}
            hydrate={hydrateForms}
            savePatch={savePatch}
            night={night}
          />
        ) : null}
        {tab === 'branches' ? (
          <BranchesPanel
            overview={overview}
            form={branchesForm}
            setForm={setBranchesForm}
            markDirty={markDirty}
            dirty={dirty}
            saving={saving}
            savedFlash={savedFlash}
            hydrate={hydrateForms}
            savePatch={savePatch}
            night={night}
          />
        ) : null}
        {tab === 'receipt-template' ? (
          <ReceiptTemplatePanel
            overview={overview}
            form={receiptForm}
            setForm={setReceiptForm}
            brandForm={brandForm}
            markDirty={markDirty}
            dirty={dirty}
            saving={saving}
            savedFlash={savedFlash}
            hydrate={hydrateForms}
            savePatch={savePatch}
            night={night}
            colors={colors}
          />
        ) : null}
        {tab === 'channel-templates' ? (
          <ChannelTemplatesPanel
            night={night}
            templates={channelTemplates}
            setTemplates={setChannelTemplates}
            templateQ={channelQ}
            setTemplateQ={setChannelQ}
            channelFilter={channelFilter}
            setChannelFilter={setChannelFilter}
            editing={editingChannel}
            setEditing={setEditingChannel}
            saving={saving}
            setSaving={setSaving}
            setError={setError}
            setMessage={setMessage}
          />
        ) : null}
        {tab === 'reminder-rules' ? (
          <ReminderRulesPanel
            overview={overview}
            form={reminderForm}
            setForm={setReminderForm}
            markDirty={markDirty}
            dirty={dirty}
            saving={saving}
            savedFlash={savedFlash}
            hydrate={hydrateForms}
            savePatch={savePatch}
            night={night}
          />
        ) : null}
        {tab === 'backup' ? (
          <BackupPanel
            overview={overview}
            form={backupForm}
            setForm={setBackupForm}
            markDirty={markDirty}
            dirty={dirty}
            saving={saving}
            savedFlash={savedFlash}
            hydrate={hydrateForms}
            savePatch={savePatch}
            night={night}
            setMessage={setMessage}
            setError={setError}
          />
        ) : null}
        {tab === 'custom-domain' ? (
          <CustomDomainPanel
            overview={overview}
            form={domainForm}
            setForm={setDomainForm}
            markDirty={markDirty}
            dirty={dirty}
            saving={saving}
            savedFlash={savedFlash}
            hydrate={hydrateForms}
            savePatch={savePatch}
            night={night}
          />
        ) : null}
        {tab === 'storage' ? (
          <StoragePanel
            overview={overview}
            form={storageForm}
            setForm={setStorageForm}
            markDirty={markDirty}
            dirty={dirty}
            saving={saving}
            savedFlash={savedFlash}
            hydrate={hydrateForms}
            savePatch={savePatch}
            night={night}
          />
        ) : null}
        {tab === 'ai-digest' ? (
          <AiDigestPanel
            overview={overview}
            form={aiDigestForm}
            setForm={setAiDigestForm}
            markDirty={markDirty}
            dirty={dirty}
            saving={saving}
            savedFlash={savedFlash}
            hydrate={hydrateForms}
            savePatch={savePatch}
            night={night}
            setMessage={setMessage}
            setError={setError}
          />
        ) : null}
        {tab === 'danger' ? (
          <DangerZonePanel
            night={night}
            tenantName={overview?.tenant?.name || ''}
            setMessage={setMessage}
            setError={setError}
          />
        ) : null}
      </div>
      </div>

      <Modal
        open={Boolean(editingTemplate)}
        title={editingTemplate ? `Edit · ${editingTemplate.name}` : 'Edit template'}
        onClose={() => setEditingTemplate(null)}
        footer={
          <>
            <button
              type="button"
              className="rounded-md border border-slate-200 px-4 py-2 text-sm"
              onClick={() => setEditingTemplate(null)}
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={saving}
              className="rounded-md bg-brand-600 px-4 py-2 text-sm font-medium text-white disabled:opacity-60"
              onClick={async () => {
                if (!editingTemplate) return;
                setSaving(true);
                try {
                  const res = await api.put(`/system-settings/email-templates/${editingTemplate.code}`, {
                    subject: editingTemplate.subject,
                    body: editingTemplate.body,
                    status: editingTemplate.status,
                  });
                  setTemplates((prev) =>
                    prev.map((t) => (t.code === res.data.template.code ? { ...t, ...res.data.template } : t))
                  );
                  setEditingTemplate(null);
                  setMessage('Template saved');
                } catch (err) {
                  setError(err.response?.data?.message || err.message || 'Failed to save template');
                } finally {
                  setSaving(false);
                }
              }}
            >
              {saving ? 'Saving…' : 'Save template'}
            </button>
          </>
        }
      >
        {editingTemplate ? (
          <div className="space-y-3">
            <p className="text-xs text-slate-500">
              Variables: {(editingTemplate.variables || []).map((v) => `{{${v}}}`).join(' · ')}
            </p>
            <Field label="Subject">
              <input
                className={inputClass(false)}
                value={editingTemplate.subject || ''}
                onChange={(e) => setEditingTemplate({ ...editingTemplate, subject: e.target.value })}
              />
            </Field>
            <Field label="Body">
              <textarea
                rows={10}
                className={inputClass(false)}
                value={editingTemplate.body || ''}
                onChange={(e) => setEditingTemplate({ ...editingTemplate, body: e.target.value })}
              />
            </Field>
            <Field label="Status">
              <select
                className={inputClass(false)}
                value={editingTemplate.status || 'active'}
                onChange={(e) => setEditingTemplate({ ...editingTemplate, status: e.target.value })}
              >
                <option value="active">Active</option>
                <option value="inactive">Inactive</option>
              </select>
            </Field>
          </div>
        ) : null}
      </Modal>
    </div>
  );
}
