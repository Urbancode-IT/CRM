const PLATFORM_MODULES = [
  { key: 'dashboard', name: 'Dashboard', description: 'Workspace overview', icon: 'home', route: '/app', permissions: [], dependencies: [], sortOrder: 0 },
  { key: 'students', name: 'Students', description: 'Student records', icon: 'users', route: '/app/students', permissions: ['students.manage'], dependencies: ['dashboard'], sortOrder: 1 },
  { key: 'parents', name: 'Parents', description: 'Parent CRM', icon: 'users', route: '/app/parents', permissions: ['students.manage'], dependencies: ['students'], sortOrder: 2 },
  { key: 'parent_portal', name: 'Parent Portal', description: 'Parent self-service portal', icon: 'users', route: '/parent', permissions: ['parent.portal'], dependencies: ['students'], sortOrder: 3 },
  { key: 'courses', name: 'Courses', description: 'Course catalogue', icon: 'page', route: '/app/courses', permissions: ['students.manage'], dependencies: ['dashboard'], sortOrder: 4 },
  { key: 'batches', name: 'Batches', description: 'Class batches', icon: 'calendar', route: '/app/batches', permissions: ['students.manage'], dependencies: ['courses'], sortOrder: 5 },
  { key: 'staff', name: 'Staff', description: 'Instructors and staff', icon: 'users', route: '/app/instructors', permissions: ['team.manage'], dependencies: ['dashboard'], sortOrder: 6 },
  { key: 'attendance', name: 'Attendance', description: 'Daily attendance', icon: 'calendar', route: '/app/attendance', permissions: ['attendance.mark'], dependencies: ['students'], sortOrder: 7 },
  { key: 'payments', name: 'Payments', description: 'Fee collection', icon: 'wallet', route: '/app/payments', permissions: ['fees.manage'], dependencies: ['students'], sortOrder: 8 },
  { key: 'tasks', name: 'Tasks', description: 'Tasks and recurring work', icon: 'checklist', route: '/app/tasks', permissions: [], dependencies: ['dashboard'], sortOrder: 9 },
  { key: 'reports', name: 'Reports', description: 'Operational reports', icon: 'page', route: '/app/reports', permissions: ['reports.export'], dependencies: ['dashboard'], sortOrder: 10 },
  { key: 'email_automation', name: 'Email Automation', description: 'Receipts and reminders', icon: 'mail', route: '/app/messages', permissions: ['messages.send'], dependencies: ['dashboard'], sortOrder: 11 },
  { key: 'ai_analysis', name: 'AI Analysis', description: 'Student and centre analysis', icon: 'spark', route: '/app/ai', permissions: [], dependencies: ['students'], sortOrder: 12 },
  { key: 'ai_assistant', name: 'AI Assistant', description: 'Natural language CRM assistant', icon: 'spark', route: '/app/ai', permissions: [], dependencies: ['ai_analysis'], sortOrder: 13 },
  { key: 'multi_branch', name: 'Multi-Branch', description: 'Branch-scoped operations', icon: 'home', route: '/app/settings', permissions: ['system.manage'], dependencies: ['dashboard'], sortOrder: 14 },
  { key: 'forms', name: 'Forms', description: 'Form builder', icon: 'form', route: '/app/forms', permissions: [], dependencies: ['dashboard'], sortOrder: 15 },
  { key: 'workflows', name: 'Workflows', description: 'Automation rules', icon: 'flow', route: '/app/workflows', permissions: ['workflows.manage'], dependencies: ['dashboard'], sortOrder: 16 },
  { key: 'custom_modules', name: 'Custom Modules', description: 'Custom module studio', icon: 'grid', route: '/app/modules', permissions: ['modules.manage'], dependencies: ['dashboard'], sortOrder: 17 },
  { key: 'messages', name: 'Messages', description: 'Parent and student messaging', icon: 'mail', route: '/app/messages', permissions: ['messages.send'], dependencies: ['dashboard'], sortOrder: 18 },
  { key: 'recycle_bin', name: 'Recycle Bin', description: 'Restore archived records', icon: 'trash', route: '/app/recycle-bin', permissions: [], dependencies: ['dashboard'], sortOrder: 19 },
];

const PLAN_MODULE_KEYS = {
  trial: PLATFORM_MODULES.map((m) => m.key),
  basic: ['dashboard', 'students', 'courses', 'attendance', 'recycle_bin'],
  standard: [
    'dashboard', 'students', 'parents', 'parent_portal', 'courses', 'batches', 'staff',
    'attendance', 'payments', 'tasks', 'email_automation', 'forms', 'messages', 'recycle_bin',
  ],
  premium: PLATFORM_MODULES.map((m) => m.key),
  advanced: PLATFORM_MODULES.map((m) => m.key),
  custom: [],
};

const ROUTE_MODULE_MAP = {
  '/api/dashboard': 'dashboard',
  '/api/students': 'students',
  '/api/parents': 'parents',
  '/api/courses': 'courses',
  '/api/batches': 'batches',
  '/api/instructors': 'staff',
  '/api/attendance': 'attendance',
  '/api/payments': 'payments',
  '/api/tasks': 'tasks',
  '/api/reports': 'reports',
  '/api/analysis': 'ai_analysis',
  '/api/ai': 'ai_assistant',
  '/api/forms': 'forms',
  '/api/workflows': 'workflows',
  '/api/custom-modules': 'custom_modules',
  '/api/modules': 'custom_modules',
  '/api/messages': 'messages',
  '/api/recycle-bin': 'recycle_bin',
};

module.exports = { PLATFORM_MODULES, PLAN_MODULE_KEYS, ROUTE_MODULE_MAP };
