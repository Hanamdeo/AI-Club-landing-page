'use client';

import { useCallback, useEffect, useState } from 'react';
import {
  Check,
  ChevronRight,
  LogOut,
  Plus,
  RefreshCw,
  ShieldCheck,
  Trash2,
  UserPlus,
} from 'lucide-react';
import RobotFace from '@/components/ui/RobotFace';
import {
  ALL_SECTION_KEYS,
  PERMISSION_DEFS,
  ROLE_PRESETS,
} from '@/lib/supabase/permissions';

export default function AccessControlPanel({
  currentUserEmail,
  currentUserRole,
  sectionNames,
  onSignOut,
  onFlash,
}) {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [savingId, setSavingId] = useState(null);
  const [migrationNeeded, setMigrationNeeded] = useState(false);

  const [newEmail, setNewEmail] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [newRole, setNewRole] = useState('editor');
  const [adding, setAdding] = useState(false);

  const loadUsers = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/admin/users', { cache: 'no-store' });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not load users.');
      setUsers(data.users || []);
      setMigrationNeeded(Boolean(data.migrationNeeded));
    } catch (err) {
      onFlash('error', err.message);
    } finally {
      setLoading(false);
    }
  }, [onFlash]);

  useEffect(() => {
    loadUsers();
  }, [loadUsers]);

  async function handleAddUser(event) {
    event.preventDefault();
    if (!newEmail.trim() || newPassword.length < 8) return;
    setAdding(true);
    try {
      const res = await fetch('/api/admin/users', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: newEmail.trim().toLowerCase(),
          password: newPassword,
          role: newRole,
          permissions: ROLE_PRESETS[newRole]?.permissions || {},
          allowedSections: [],
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to add user.');
      setUsers((prev) => {
        const exists = prev.some((u) => u.userId === data.user.userId);
        return exists
          ? prev.map((u) => (u.userId === data.user.userId ? data.user : u))
          : [...prev, data.user];
      });
      setNewEmail('');
      setNewPassword('');
      setNewRole('editor');
      onFlash('success', `Granted ${data.user.role} access to ${data.user.email}.`);
    } catch (err) {
      onFlash('error', err.message);
    } finally {
      setAdding(false);
    }
  }

  function updateLocalUser(userId, updater) {
    setUsers((prev) => prev.map((u) => (u.userId === userId ? updater(u) : u)));
  }

  async function saveUser(user) {
    setSavingId(user.userId);
    try {
      const res = await fetch('/api/admin/users', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: user.userId,
          role: user.role,
          permissions: user.permissions,
          allowedSections: user.allowedSections,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to update permissions.');
      updateLocalUser(user.userId, () => data.user);
      onFlash('success', `Updated permissions for ${data.user.email}.`);
    } catch (err) {
      onFlash('error', err.message);
    } finally {
      setSavingId(null);
    }
  }

  async function revokeUser(user) {
    if (user.email === currentUserEmail) {
      onFlash('error', 'You cannot revoke your own access.');
      return;
    }
    setSavingId(user.userId);
    try {
      const res = await fetch('/api/admin/users', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: user.userId }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to revoke access.');
      setUsers((prev) => prev.filter((u) => u.userId !== user.userId));
      onFlash('success', `Revoked admin access for ${user.email}.`);
    } catch (err) {
      onFlash('error', err.message);
    } finally {
      setSavingId(null);
    }
  }

  return (
    <section className="admin-main">
      <header className="admin-topbar">
        <div className="admin-breadcrumb">
          <span>ADMIN</span>
          <ChevronRight size={13} />
          <strong>ACCESS CONTROL</strong>
        </div>
        <div className="admin-top-actions">
          <span className="admin-local-pill">
            <span className="admin-live-dot" />
            RBAC ENFORCED
          </span>
          <button type="button" className="admin-logout" onClick={onSignOut}>
            <LogOut size={14} /> Sign out
          </button>
        </div>
      </header>

      <div className="admin-main-scroll">
        <div className="admin-content">
          <div className="admin-heading-row">
            <div className="admin-heading-main">
              <RobotFace variant="focused" size={52} className="admin-heading-robo" />
              <div>
                <div className="admin-kicker">
                  SECURITY <span>·</span> ROLE-BASED ACCESS CONTROL
                </div>
                <h1>ACCESS CONTROL</h1>
                <p>
                  Grant admin access, assign roles, and control exactly what each member can view or edit.
                </p>
              </div>
            </div>
            <div className="admin-heading-actions">
              <button
                type="button"
                className="admin-secondary-button"
                onClick={loadUsers}
                disabled={loading}
              >
                <RefreshCw size={13} className={loading ? 'admin-spin' : ''} />
                Refresh
              </button>
            </div>
          </div>

          <div className="admin-divider" />

          {migrationNeeded && (
            <div className="admin-rbac-notice">
              <ShieldCheck size={16} />
              <div>
                <strong>Run one-time SQL migration for custom per-user permissions</strong>
                <span>
                  Roles already work! To persist custom permission toggles &amp; allowed sections, run{' '}
                  <code>supabase/migrations/add_permissions.sql</code> in Supabase SQL Editor.
                </span>
              </div>
            </div>
          )}

          {/* Grant Access Form */}
          <form className="admin-add-user-card" onSubmit={handleAddUser}>
            <div className="admin-add-user-head">
              <UserPlus size={16} />
              <h2>GRANT ACCESS TO A TEAM MEMBER</h2>
            </div>
            <div className="admin-add-user-grid">
              <div className="admin-field">
                <label htmlFor="new-user-email">EMAIL</label>
                <input
                  id="new-user-email"
                  type="email"
                  value={newEmail}
                  onChange={(e) => setNewEmail(e.target.value)}
                  placeholder="teammate@mitsgwalior.in"
                  required
                />
              </div>
              <div className="admin-field">
                <label htmlFor="new-user-password">TEMPORARY PASSWORD</label>
                <input
                  id="new-user-password"
                  type="password"
                  minLength={8}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Min 8 characters"
                  required
                />
              </div>
              <div className="admin-field">
                <label htmlFor="new-user-role">ROLE</label>
                <select
                  id="new-user-role"
                  value={newRole}
                  onChange={(e) => setNewRole(e.target.value)}
                >
                  {Object.entries(ROLE_PRESETS).map(([key, preset]) => {
                    if (key === 'superadmin' && currentUserRole !== 'superadmin') return null;
                    return (
                      <option key={key} value={key}>
                        {preset.label}
                      </option>
                    );
                  })}
                </select>
              </div>
              <button
                type="submit"
                className="admin-save admin-add-user-submit"
                disabled={adding || !newEmail.trim() || newPassword.length < 8}
              >
                {adding ? <span className="admin-button-spinner" /> : <Plus size={15} />}
                {adding ? 'Adding...' : 'Add member'}
              </button>
            </div>
            <small className="admin-role-hint">
              {ROLE_PRESETS[newRole]?.description}
            </small>
          </form>

          {/* Authorized Users List */}
          <div className="admin-users-list">
            {loading ? (
              <div className="admin-empty-list">Loading authorized users...</div>
            ) : users.length === 0 ? (
              <div className="admin-empty-list">No users found in admin_users.</div>
            ) : (
              users.map((user) => {
                const isSelf = user.email === currentUserEmail;
                const isSuper = user.role === 'superadmin';
                const disabledEdit = isSuper && currentUserRole !== 'superadmin';

                return (
                  <div className="admin-user-card" key={user.userId}>
                    <div className="admin-user-top">
                      <div className="admin-user-identity">
                        <RobotFace
                          variant={isSuper ? 'focused' : user.role === 'admin' ? 'analytical' : 'friendly'}
                          size={34}
                        />
                        <div>
                          <strong>
                            {user.email}
                            {isSelf && <span className="admin-you-badge">YOU</span>}
                          </strong>
                          <small>{ROLE_PRESETS[user.role]?.description || user.role}</small>
                        </div>
                      </div>
                      <div className="admin-user-top-actions">
                        <select
                          aria-label={`Role for ${user.email}`}
                          value={user.role}
                          disabled={disabledEdit || (isSelf && isSuper)}
                          onChange={(e) => {
                            const nextRole = e.target.value;
                            updateLocalUser(user.userId, (u) => ({
                              ...u,
                              role: nextRole,
                              permissions: { ...ROLE_PRESETS[nextRole].permissions },
                            }));
                          }}
                          className="admin-role-select"
                        >
                          {Object.entries(ROLE_PRESETS).map(([key, preset]) => {
                            if (key === 'superadmin' && currentUserRole !== 'superadmin' && !isSuper) {
                              return null;
                            }
                            return (
                              <option key={key} value={key}>
                                {preset.label}
                              </option>
                            );
                          })}
                        </select>
                        {!isSelf && !disabledEdit && (
                          <button
                            type="button"
                            className="admin-icon-button danger"
                            onClick={() => revokeUser(user)}
                            disabled={savingId === user.userId}
                            title={`Revoke access for ${user.email}`}
                          >
                            <Trash2 size={14} />
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Granular Permissions */}
                    <div className="admin-user-block">
                      <span className="admin-user-block-label">CAPABILITIES</span>
                      <div className="admin-perm-grid">
                        {PERMISSION_DEFS.map((perm) => {
                          const checked = Boolean(user.permissions?.[perm.key]);
                          const locked = isSuper || disabledEdit;
                          return (
                            <label
                              key={perm.key}
                              className={`admin-perm-pill ${checked ? 'active' : ''} ${locked ? 'locked' : ''}`}
                            >
                              <input
                                type="checkbox"
                                checked={checked}
                                disabled={locked}
                                onChange={(e) => {
                                  const nextVal = e.target.checked;
                                  updateLocalUser(user.userId, (u) => ({
                                    ...u,
                                    permissions: {
                                      ...u.permissions,
                                      [perm.key]: nextVal,
                                    },
                                  }));
                                }}
                              />
                              <span>{perm.label}</span>
                            </label>
                          );
                        })}
                      </div>
                    </div>

                    {/* Allowed Sections */}
                    <div className="admin-user-block">
                      <span className="admin-user-block-label">
                        ALLOWED SECTIONS{' '}
                        <em>
                          {user.allowedSections.length === 0
                            ? '(All sections)'
                            : `(${user.allowedSections.length} selected)`}
                        </em>
                      </span>
                      <div className="admin-section-chips">
                        <button
                          type="button"
                          disabled={isSuper || disabledEdit}
                          className={`admin-chip ${user.allowedSections.length === 0 ? 'active' : ''}`}
                          onClick={() =>
                            updateLocalUser(user.userId, (u) => ({ ...u, allowedSections: [] }))
                          }
                        >
                          All sections
                        </button>
                        {ALL_SECTION_KEYS.map((key) => {
                          const active = user.allowedSections.includes(key);
                          return (
                            <button
                              key={key}
                              type="button"
                              disabled={isSuper || disabledEdit}
                              className={`admin-chip ${active ? 'active' : ''}`}
                              onClick={() =>
                                updateLocalUser(user.userId, (u) => {
                                  const exists = u.allowedSections.includes(key);
                                  const next = exists
                                    ? u.allowedSections.filter((s) => s !== key)
                                    : [...u.allowedSections, key];
                                  return { ...u, allowedSections: next };
                                })
                              }
                            >
                              {sectionNames[key] || key}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {!isSuper && !disabledEdit && (
                      <div className="admin-user-foot">
                        <button
                          type="button"
                          className="admin-save"
                          disabled={savingId === user.userId}
                          onClick={() => saveUser(user)}
                        >
                          {savingId === user.userId ? (
                            <span className="admin-button-spinner" />
                          ) : (
                            <Check size={14} />
                          )}
                          {savingId === user.userId ? 'Saving...' : 'Save permissions'}
                        </button>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
