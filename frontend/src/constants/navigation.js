/** Navigation data shared by the sidebar, page headers, phone tab bar and quick search. */

export const ICON_BY_PATH = {
  '/app': 'home',
  '/app/students': 'users',
  '/app/parents': 'heart',
  '/app/courses': 'book',
  '/app/batches': 'layers',
  '/app/instructors': 'user',
  '/app/attendance': 'check',
  '/app/centre-desk?tab=timetable': 'calendar',
  '/app/tasks': 'list',
  '/app/centre-desk?tab=homework': 'edit',
  '/app/payments': 'card',
  '/app/centre-desk?tab=expenses': 'receipt',
  '/app/messages': 'message',
  '/app/reports': 'chart',
  '/app/ai': 'spark',
  '/app/centre-desk?tab=payroll': 'receipt',
  '/app/centre-desk?tab=leaves': 'clock',
  '/app/centre-desk?tab=whatsapp': 'sync',
  '/app/centre-desk?tab=announcements': 'megaphone',
  '/app/centre-desk?tab=trials': 'calendar',
  '/app/centre-desk?tab=classes': 'video',
  '/app/centre-desk?tab=referrals': 'share',
  '/app/ops?tab=consent': 'page',
  '/app/ops?tab=notes': 'edit',
  '/app/ops?tab=transport': 'truck',
  '/app/ops?tab=inventory': 'box',
  '/app/ops?tab=lost': 'search',
  '/app/modules': 'grid',
  '/app/forms': 'page',
  '/app/workflows': 'flow',
  '/app/recycle-bin': 'trash',
  '/account?section=settings': 'settings',
  '/app/settings': 'settings',
  '/app/billing': 'card',
};

/** Foldable sidebar — one link per feature (not mega Centre desk / Ops only). */
export const NAV_FOLDERS = [
  {
    id: 'classroom',
    name: 'Classroom',
    defaultOpen: true,
    items: [
      { name: 'Home', path: '/app' },
      { name: 'Students', path: '/app/students' },
      { name: 'Parents', path: '/app/parents' },
      { name: 'Courses', path: '/app/courses' },
      { name: 'Batches', path: '/app/batches' },
      { name: 'Instructors', path: '/app/instructors' },
      { name: 'Attendance', path: '/app/attendance' },
      { name: 'Timetable', path: '/app/centre-desk?tab=timetable' },
      { name: 'Tasks', path: '/app/tasks' },
      { name: 'Homework', path: '/app/centre-desk?tab=homework' },
    ],
  },
  {
    id: 'fees',
    name: 'Fees & reports',
    defaultOpen: true,
    items: [
      { name: 'Payments', path: '/app/payments' },
      { name: 'Expenses', path: '/app/centre-desk?tab=expenses' },
      { name: 'Messages', path: '/app/messages' },
      { name: 'Reports', path: '/app/reports' },
      { name: 'AI', path: '/app/ai' },
    ],
  },
  {
    id: 'staff',
    name: 'Staff',
    defaultOpen: true,
    items: [
      { name: 'Staff payroll', path: '/app/centre-desk?tab=payroll' },
      { name: 'Staff leave', path: '/app/centre-desk?tab=leaves' },
      { name: 'WhatsApp sync', path: '/app/centre-desk?tab=whatsapp' },
    ],
  },
  {
    id: 'front-desk',
    name: 'Front desk',
    defaultOpen: true,
    items: [
      { name: 'Announcements', path: '/app/centre-desk?tab=announcements' },
      { name: 'Trial bookings', path: '/app/centre-desk?tab=trials' },
      { name: 'Online classes', path: '/app/centre-desk?tab=classes' },
      { name: 'Referrals', path: '/app/centre-desk?tab=referrals' },
    ],
  },
  {
    id: 'ops',
    name: 'Ops',
    defaultOpen: true,
    items: [
      { name: 'Consent forms', path: '/app/ops?tab=consent' },
      { name: 'Progress notes', path: '/app/ops?tab=notes' },
      { name: 'Transport', path: '/app/ops?tab=transport' },
      { name: 'Inventory', path: '/app/ops?tab=inventory' },
      { name: 'Lost & found', path: '/app/ops?tab=lost' },
    ],
  },
  {
    id: 'build',
    name: 'Build',
    defaultOpen: false,
    items: [
      { name: 'Modules', path: '/app/modules' },
      { name: 'Forms', path: '/app/forms' },
      { name: 'Workflows', path: '/app/workflows' },
    ],
  },
  {
    id: 'account',
    name: 'Account',
    defaultOpen: false,
    items: [
      { name: 'Recycle Bin', path: '/app/recycle-bin' },
      { name: 'Settings', path: '/account?section=settings' },
      { name: 'Billing', path: '/app/billing' },
    ],
  },
];

/** Which plan module each page belongs to. Pages without an entry are always shown. */
const MODULE_BY_PATH = {
  '/app': 'dashboard',
  '/app/students': 'students',
  '/app/parents': 'parents',
  '/app/courses': 'courses',
  '/app/batches': 'batches',
  '/app/instructors': 'staff',
  '/app/attendance': 'attendance',
  '/app/payments': 'payments',
  '/app/tasks': 'tasks',
  '/app/reports': 'reports',
  '/app/ai': 'ai_assistant',
  '/app/messages': 'messages',
  '/app/modules': 'custom_modules',
  '/app/forms': 'forms',
  '/app/workflows': 'workflows',
  '/app/recycle-bin': 'recycle_bin',
  '/app/centre-desk': 'dashboard',
  '/app/ops': 'dashboard',
};

export function isPathEnabled(path, enabledModules) {
  if (!enabledModules || !enabledModules.length) return true;
  const key = MODULE_BY_PATH[String(path).split('?')[0]];
  return !key || enabledModules.includes(key);
}

export const PLATFORM_NAV = [
  {
    label: 'Business',
    items: [
      { to: '/platform', label: 'Overview', icon: 'gauge', end: true },
      { to: '/platform/clients', label: 'Clients', icon: 'building' },
      { to: '/platform/support', label: 'Support', icon: 'help' },
    ],
  },
  {
    label: 'Plans and revenue',
    items: [
      { to: '/platform/plans', label: 'Plans', icon: 'layers' },
      { to: '/platform/modules', label: 'Modules', icon: 'grid' },
      { to: '/platform/subscriptions', label: 'Subscriptions', icon: 'sync' },
      { to: '/platform/billing', label: 'Billing', icon: 'card' },
      { to: '/platform/invoices', label: 'Invoices', icon: 'receipt' },
      { to: '/platform/usage', label: 'Usage', icon: 'chart' },
    ],
  },
  {
    label: 'System',
    items: [
      { to: '/platform/integrations', label: 'Integrations', icon: 'plug' },
      { to: '/platform/databases', label: 'Databases', icon: 'database' },
      { to: '/platform/audit', label: 'Audit logs', icon: 'list' },
      { to: '/platform/settings', label: 'Settings', icon: 'settings' },
    ],
  },
];

/** Icon for the page that is open, so a page header matches its menu entry. */
export function iconForLocation({ pathname, search }) {
  if (pathname.startsWith('/platform')) {
    const items = PLATFORM_NAV.flatMap((group) => group.items);
    const hit = items.find((item) => (item.end ? pathname === item.to : pathname.startsWith(item.to)));
    return hit?.icon || 'building';
  }
  const tab = new URLSearchParams(search).get('tab');
  if (tab && ICON_BY_PATH[`${pathname}?tab=${tab}`]) return ICON_BY_PATH[`${pathname}?tab=${tab}`];
  if (pathname === '/app/centre-desk') return 'megaphone';
  if (pathname.startsWith('/account')) return 'user';
  const base = pathname.split('/').slice(0, 3).join('/');
  return ICON_BY_PATH[base] || 'page';
}
