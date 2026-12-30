import { useEffect, useState } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import api from '../services/api';
import { SidebarBrand } from './AppShell';
import Avatar from './Avatar';
import Modal from './Modal';
import { NavIcon } from './icons';
import { ICON_BY_PATH, NAV_FOLDERS, isPathEnabled } from '../constants/navigation';
import { useTheme } from '../context/ThemeContext';

function pathIsActive(itemPath, location) {
  const [pathname, query = ''] = String(itemPath).split('?');
  if (location.pathname !== pathname) return false;
  const wantTab = new URLSearchParams(query).get('tab');
  const haveTab = new URLSearchParams(location.search).get('tab');
  if (!wantTab) {
    // plain paths: active when no tab query (or Home /app)
    return !haveTab;
  }
  if (!haveTab) {
    return wantTab === 'announcements' || wantTab === 'consent';
  }
  return wantTab === haveTab;
}

function folderContainsLocation(folder, location) {
  return folder.items.some((item) => {
    const base = String(item.path).split('?')[0];
    return location.pathname === base;
  });
}

function FolderHeading({ name, open, onToggle, children }) {
  return (
    <div className="flex items-center gap-1">
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        className="side-heading flex min-w-0 flex-1 items-center justify-between gap-2 rounded-lg py-1.5"
      >
        <span className="truncate">{name}</span>
        <NavIcon
          name="chevron"
          className={`h-3.5 w-3.5 shrink-0 transition-transform ${open ? '' : '-rotate-90'}`}
        />
      </button>
      {children}
    </div>
  );
}

function sectionIcon(section) {
  return ICON_BY_PATH[section.path] || (section.linkedModuleId ? 'grid' : 'page');
}

export default function Sidebar({ user, logout, onClose, onEnabledModules }) {
  const navigate = useNavigate();
  const location = useLocation();
  const { openCustomize } = useTheme();
  const workspace = user?.tenant?.name || user?.instituteName || '';
  const [modules, setModules] = useState([]);
  const [enabledModules, setEnabledModules] = useState(null);
  const [openMap, setOpenMap] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const [nameDialog, setNameDialog] = useState(null);
  // { mode: 'module' | 'section', moduleId?, title, label, value }
  const [confirmDialog, setConfirmDialog] = useState(null);
  // { type: 'module' | 'section', moduleId, sectionId?, title, message }
  const [submitting, setSubmitting] = useState(false);

  function applyModules(list) {
    setModules(list);
    setOpenMap((prev) => {
      const next = { ...prev };
      list.forEach((m) => {
        if (next[m.id] === undefined) next[m.id] = true;
      });
      NAV_FOLDERS.forEach((f) => {
        const key = `folder:${f.id}`;
        if (next[key] === undefined) next[key] = f.defaultOpen !== false;
      });
      return next;
    });
  }

  useEffect(() => {
    let cancelled = false;

    function loadModules() {
      api
        .get('/modules')
        .then((res) => {
          if (cancelled) return;
          applyModules(res.data.modules || []);
          setError('');
        })
        .catch((err) => {
          if (!cancelled) setError(err.response?.data?.message || 'Failed to load modules');
        })
        .finally(() => {
          if (!cancelled) setLoading(false);
        });
    }

    loadModules();
    api
      .get('/platform/entitlements')
      .then((res) => {
        if (cancelled) return;
        setEnabledModules(res.data.modules || []);
        onEnabledModules?.(res.data.modules || []);
      })
      .catch(() => {
        if (!cancelled) setEnabledModules(null);
      });
    const onModulesChanged = () => loadModules();
    window.addEventListener('tusion:modules-changed', onModulesChanged);
    return () => {
      cancelled = true;
      window.removeEventListener('tusion:modules-changed', onModulesChanged);
    };
  }, []);

  // Keep the folder that owns the current page open
  useEffect(() => {
    setOpenMap((prev) => {
      const next = { ...prev };
      let changed = false;
      NAV_FOLDERS.forEach((f) => {
        if (!folderContainsLocation(f, location)) return;
        const key = `folder:${f.id}`;
        if (next[key] === false) {
          next[key] = true;
          changed = true;
        }
      });
      return changed ? next : prev;
    });
  }, [location.pathname, location.search]);

  function toggleModule(id) {
    setOpenMap((prev) => ({ ...prev, [id]: !prev[id] }));
  }

  function openAddModule() {
    setNameDialog({
      mode: 'module',
      title: 'New module',
      label: 'Module name',
      value: '',
    });
  }

  function openAddSection(moduleId, e) {
    e.stopPropagation();
    setNameDialog({
      mode: 'section',
      moduleId,
      title: 'New section',
      label: 'Section name',
      value: '',
    });
  }

  async function submitNameDialog(e) {
    e.preventDefault();
    if (!nameDialog) return;
    const name = nameDialog.value.trim();
    if (!name) {
      setNotice('Name is required');
      return;
    }

    setSubmitting(true);
    setNotice('');
    try {
      if (nameDialog.mode === 'module') {
        const res = await api.post('/modules', { name });
        const created = res.data.module;
        setModules((prev) => [...prev, created]);
        setOpenMap((prev) => ({ ...prev, [created.id]: true }));
        // Open the starter section so the new module isn't a dead end.
        if (res.data.section?.id) {
          navigate(`/app/modules/${created.id}/sections/${res.data.section.id}`);
          onClose?.();
        } else if (created.sections?.[0]?.id) {
          navigate(`/app/modules/${created.id}/sections/${created.sections[0].id}`);
          onClose?.();
        }
      } else {
        const res = await api.post(`/modules/${nameDialog.moduleId}/sections`, { name });
        setModules((prev) => prev.map((m) => (m.id === nameDialog.moduleId ? res.data.module : m)));
        setOpenMap((prev) => ({ ...prev, [nameDialog.moduleId]: true }));
        if (res.data.section?.id) {
          navigate(`/app/modules/${nameDialog.moduleId}/sections/${res.data.section.id}`);
          onClose?.();
        }
      }
      setNameDialog(null);
    } catch (err) {
      setNotice(err.response?.data?.message || 'Could not save');
    } finally {
      setSubmitting(false);
    }
  }

  function openDeleteModule(moduleId, e) {
    e.stopPropagation();
    setConfirmDialog({
      type: 'module',
      moduleId,
      title: 'Delete module',
      message: 'Delete this module and its custom sections? This cannot be undone.',
    });
  }

  function openDeleteSection(moduleId, sectionId, e) {
    e.preventDefault();
    e.stopPropagation();
    setConfirmDialog({
      type: 'section',
      moduleId,
      sectionId,
      title: 'Delete section',
      message: 'Delete this section? This cannot be undone.',
    });
  }

  async function confirmDelete() {
    if (!confirmDialog) return;
    setSubmitting(true);
    setNotice('');
    try {
      if (confirmDialog.type === 'module') {
        await api.delete(`/modules/${confirmDialog.moduleId}`);
        setModules((prev) => prev.filter((m) => m.id !== confirmDialog.moduleId));
      } else {
        const res = await api.delete(
          `/modules/${confirmDialog.moduleId}/sections/${confirmDialog.sectionId}`
        );
        setModules((prev) => prev.map((m) => (m.id === confirmDialog.moduleId ? res.data.module : m)));
      }
      setConfirmDialog(null);
    } catch (err) {
      setNotice(err.response?.data?.message || 'Could not delete');
    } finally {
      setSubmitting(false);
    }
  }

  function sectionTo(moduleId, section) {
    if (section.path) return section.path;
    return `/app/modules/${moduleId}/sections/${section.id}`;
  }

  return (
    <>
      <SidebarBrand subtitle={workspace} onClose={onClose} />

      <nav className="min-h-0 flex-1 overflow-y-auto px-3 pb-4">
        {loading ? <p className="side-heading py-1">Loading...</p> : null}
        {error ? <p className="px-3 py-1 text-xs text-red-500">{error}</p> : null}

        <div className="flex flex-col gap-4">
          {NAV_FOLDERS.map((folder) => {
            const folderKey = `folder:${folder.id}`;
            const isOpen = openMap[folderKey] !== false;
            const visibleItems = folder.items.filter((item) => isPathEnabled(item.path, enabledModules));
            if (!visibleItems.length) return null;
            return (
              <div key={folder.id}>
                <FolderHeading name={folder.name} open={isOpen} onToggle={() => toggleModule(folderKey)} />
                {isOpen ? (
                  <div className="mt-1 space-y-0.5">
                    {visibleItems.map((item) => {
                      const active = pathIsActive(item.path, location);
                      return (
                        <NavLink
                          key={item.path}
                          to={item.path}
                          end={String(item.path).split('?')[0] === '/app'}
                          onClick={onClose}
                          className={() => `side-link ${active ? 'is-active' : ''}`}
                        >
                          <NavIcon name={sectionIcon(item)} />
                          <span className="truncate">{item.name}</span>
                        </NavLink>
                      );
                    })}
                  </div>
                ) : null}
              </div>
            );
          })}

          {/* Modules the business created itself */}
          {modules
            .filter((mod) => !mod.isSystem)
            .map((mod) => {
              const isOpen = openMap[mod.id] !== false;
              return (
                <div key={mod.id}>
                  <FolderHeading name={mod.name} open={isOpen} onToggle={() => toggleModule(mod.id)}>
                    <button
                      type="button"
                      title="Add section"
                      aria-label={`Add section to ${mod.name}`}
                      onClick={(e) => openAddSection(mod.id, e)}
                      className="side-tool rail-hide"
                    >
                      <NavIcon name="plus" className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      title="Delete module"
                      aria-label={`Delete module ${mod.name}`}
                      onClick={(e) => openDeleteModule(mod.id, e)}
                      className="side-tool rail-hide hover:text-red-600"
                    >
                      <NavIcon name="trash" className="h-4 w-4" />
                    </button>
                  </FolderHeading>

                  {isOpen ? (
                    <div className="mt-1 space-y-0.5">
                      {mod.sections.length === 0 ? (
                        <button
                          type="button"
                          onClick={(e) => openAddSection(mod.id, e)}
                          className="side-link"
                        >
                          <NavIcon name="plus" />
                          Add first section
                        </button>
                      ) : (
                        mod.sections.map((section) => (
                          <div key={section.id} className="group/sec relative flex items-center">
                            <NavLink
                              to={sectionTo(mod.id, section)}
                              end={section.path === '/app'}
                              onClick={onClose}
                              className={({ isActive }) =>
                                `side-link has-tool ${isActive ? 'is-active' : ''}`
                              }
                            >
                              <NavIcon name={sectionIcon(section)} />
                              <span className="truncate">{section.name}</span>
                            </NavLink>
                            {!section.path && !section.linkedModuleId ? (
                              <button
                                type="button"
                                title="Delete section"
                                aria-label={`Delete section ${section.name}`}
                                onClick={(e) => openDeleteSection(mod.id, section.id, e)}
                                className="side-tool rail-hide absolute right-1.5 transition-opacity hover:text-red-600 focus-visible:opacity-100 lg:opacity-0 lg:group-hover/sec:opacity-100"
                              >
                                <NavIcon name="trash" className="h-4 w-4" />
                              </button>
                            ) : null}
                          </div>
                        ))
                      )}
                    </div>
                  ) : null}
                </div>
              );
            })}

          <button type="button" onClick={openAddModule} className="side-link">
            <NavIcon name="plus" />
            Add custom module
          </button>
        </div>
      </nav>

      <div className="shrink-0 border-t border-slate-500/15 p-3">
        <div className="side-user mb-1 flex items-center gap-3 px-3 py-2">
          <Avatar name={user?.name} />
          <div className="rail-hide min-w-0">
            <div className="truncate text-sm font-semibold">{user?.name}</div>
            {user?.membershipRole ? (
              <div className="truncate text-xs capitalize text-[color:var(--brand-sidebar-muted)]">
                {String(user.membershipRole).replace(/_/g, ' ')}
              </div>
            ) : null}
          </div>
        </div>
        <button
          type="button"
          onClick={() => {
            onClose?.();
            openCustomize();
          }}
          className="side-link"
        >
          <NavIcon name="palette" />
          Customize theme
        </button>
        <button type="button" onClick={logout} className="side-link">
          <NavIcon name="logout" />
          Log out
        </button>
      </div>

      <Modal
        open={Boolean(nameDialog)}
        title={nameDialog?.title}
        onClose={() => {
          if (!submitting) {
            setNameDialog(null);
            setNotice('');
          }
        }}
        footer={
          <>
            <button
              type="button"
              disabled={submitting}
              onClick={() => {
                setNameDialog(null);
                setNotice('');
              }}
              className="btn btn-secondary"
            >
              Cancel
            </button>
            <button type="submit" form="sidebar-name-form" disabled={submitting} className="btn btn-primary">
              {submitting ? 'Saving...' : 'Save'}
            </button>
          </>
        }
      >
        <form id="sidebar-name-form" onSubmit={submitNameDialog}>
          <label className="field-label">{nameDialog?.label}</label>
          <input
            value={nameDialog?.value || ''}
            onChange={(e) => setNameDialog((d) => ({ ...d, value: e.target.value }))}
            placeholder={nameDialog?.mode === 'module' ? 'e.g. Support' : 'e.g. Tickets'}
            className="input w-full"
          />
          {notice && nameDialog ? <p className="mt-2 text-xs text-red-600">{notice}</p> : null}
        </form>
      </Modal>

      <Modal
        open={Boolean(confirmDialog)}
        title={confirmDialog?.title}
        onClose={() => {
          if (!submitting) {
            setConfirmDialog(null);
            setNotice('');
          }
        }}
        footer={
          <>
            <button
              type="button"
              disabled={submitting}
              onClick={() => {
                setConfirmDialog(null);
                setNotice('');
              }}
              className="btn btn-secondary"
            >
              Cancel
            </button>
            <button type="button" disabled={submitting} onClick={confirmDelete} className="btn btn-danger">
              {submitting ? 'Deleting...' : 'Delete'}
            </button>
          </>
        }
      >
        <p className="text-sm text-slate-600">{confirmDialog?.message}</p>
        {notice && confirmDialog ? <p className="mt-2 text-xs text-red-600">{notice}</p> : null}
      </Modal>
    </>
  );
}
