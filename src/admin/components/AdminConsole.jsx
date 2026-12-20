'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { Check, CircleHelp, X } from 'lucide-react';
import RobotFace from '@/components/ui/RobotFace';
import AdminSidebar from './AdminSidebar';
import AdminMain from './AdminMain';
import AccessControlPanel from './AccessControlPanel';
import AuthScreen from './AuthScreen';
import ContentFields from './ContentFields';
import { DeleteModal, UnsavedModal } from './AdminModals';
import { NAV_ITEMS, NEW_ITEM_SHAPES } from '../lib/constants';
import { blankRecord, clone, labelFor, slugify } from '../lib/helpers';

export default function AdminConsole() {
  const [state, setState] = useState('loading');
  const [collections, setCollections] = useState({});
  const [sectionNames, setSectionNames] = useState({});
  const [buckets, setBuckets] = useState({});
  const [userEmail, setUserEmail] = useState('');
  const [userRole, setUserRole] = useState('admin');
  const [userPermissions, setUserPermissions] = useState({});
  const [allowedSections, setAllowedSections] = useState([]);
  const [section, setSection] = useState('events');
  const [selected, setSelected] = useState(0);
  const [draft, setDraft] = useState({});
  const [writingMode, setWritingMode] = useState('write');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [query, setQuery] = useState('');
  const [featuredFilter, setFeaturedFilter] = useState('all');
  const [notice, setNotice] = useState(null);
  const [busy, setBusy] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [pendingAction, setPendingAction] = useState(null);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem('aiclub_admin_sidebar_collapsed');
      if (saved === 'true') setSidebarCollapsed(true);
    } catch {
      // Ignore storage errors
    }
  }, []);

  const toggleSidebar = useCallback(() => {
    setSidebarCollapsed((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem('aiclub_admin_sidebar_collapsed', String(next));
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  }, []);

  const loadWorkspace = useCallback(async () => {
    const response = await fetch('/api/admin', { cache: 'no-store' });
    const data = await response.json();
    if (!data.configured) {
      setState('error');
      setNotice({ kind: 'error', text: data.error || 'Supabase is not configured.' });
    } else if (!data.authenticated) {
      setState('login');
    } else {
      setCollections(data.collections || {});
      setSectionNames(data.names || {});
      setBuckets(data.buckets || {});
      setUserEmail(data.user?.email || '');
      setUserRole(data.user?.role || 'admin');
      setUserPermissions(data.user?.permissions || {});
      setAllowedSections(data.user?.allowedSections || []);
      const firstAllowed =
        data.user?.allowedSections?.length > 0
          ? data.user.allowedSections[0]
          : 'events';
      setSection(firstAllowed);
      setSelected(0);
      const list = data.collections?.[firstAllowed];
      setDraft(clone(Array.isArray(list) ? list[0] || {} : list || {}));
      setState('ready');
    }
  }, []);

  useEffect(() => {
    loadWorkspace().catch(() => {
      setState('error');
      setNotice({ kind: 'error', text: 'Could not reach the admin API.' });
    });
  }, [loadWorkspace]);

  const activeCollection = collections[section];
  const isSingleton = !Array.isArray(activeCollection);
  const entries = isSingleton ? [activeCollection].filter(Boolean) : activeCollection || [];
  const selectedItem = isSingleton ? activeCollection : entries[selected];

  const isDirty = useMemo(() => {
    if (state !== 'ready' || !selectedItem) return false;
    try {
      return JSON.stringify(draft) !== JSON.stringify(selectedItem);
    } catch {
      return false;
    }
  }, [draft, selectedItem, state]);

  const visibleEntries = useMemo(
    () =>
      entries
        .map((item, index) => ({ item, index }))
        .filter(({ item, index }) => {
          if (!isSingleton) {
            if (featuredFilter === 'featured' && !item?.featured) return false;
            if (featuredFilter === 'regular' && item?.featured) return false;
          }
          const text =
            `${labelFor(item, index)} ${item?.id || ''} ${item?.category || ''} ${item?.status || ''}`.toLowerCase();
          return text.includes(query.toLowerCase());
        }),
    [entries, featuredFilter, isSingleton, query]
  );

  useEffect(() => {
    if (activeCollection === undefined) return;
    setSelected(0);
    setFeaturedFilter('all');
    setDraft(clone(isSingleton ? activeCollection : entries[0] || {}));
    setConfirmDelete(false);
  }, [section]);

  useEffect(() => {
    if (isSingleton || !entries[selected]) return;
    setDraft(clone(entries[selected]));
  }, [selected, section]);

  useEffect(() => {
    if (!isDirty) return undefined;
    const handleBeforeUnload = (event) => {
      event.preventDefault();
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [isDirty]);

  const flash = useCallback((kind, text) => {
    setNotice({ kind, text });
    window.setTimeout(() => setNotice(null), 4000);
  }, []);

  const saveRecord = useCallback(async () => {
    const value = clone(draft);
    if (value.slug === '' && (value.title || value.name || value.topic || value.headline)) {
      value.slug = slugify(value.title || value.name || value.topic || value.headline);
    }
    const updated = isSingleton ? value : [value];
    if (!value || Array.isArray(value) || typeof value !== 'object') {
      flash('error', 'Record must be a valid object.');
      return;
    }
    setBusy(true);
    try {
      const response = await fetch('/api/admin', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ collection: section, value: updated }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Could not save changes.');
      setCollections((current) => ({ ...current, [section]: data.value }));
      if (isSingleton) {
        setDraft(clone(data.value));
      } else {
        const nextIndex = data.value.findIndex((row) => row.id === value.id);
        if (nextIndex >= 0) {
          setSelected(nextIndex);
          setDraft(clone(data.value[nextIndex]));
        } else {
          const fallbackIndex = Math.min(selected, Math.max(0, data.value.length - 1));
          setSelected(fallbackIndex);
          setDraft(clone(data.value[fallbackIndex] || {}));
        }
      }
      flash('success', `${sectionNames[section] || 'Content'} saved to Supabase.`);
    } catch (error) {
      flash('error', error.message);
    } finally {
      setBusy(false);
    }
  }, [draft, flash, isSingleton, section, sectionNames, selected]);

  useEffect(() => {
    if (state !== 'ready') return undefined;
    const onKeyDown = (event) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 's') {
        event.preventDefault();
        if (!busy && (isSingleton || entries.length > 0)) saveRecord();
      } else if (event.key === 'Escape') {
        setConfirmDelete(false);
        setPendingAction(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [busy, entries.length, isSingleton, saveRecord, state]);

  function guardNavigation(action) {
    if (isDirty) setPendingAction(() => action);
    else action();
  }

  function discardChanges() {
    setDraft(clone(selectedItem || {}));
    flash('info', 'Reverted unsaved changes.');
  }

  async function toggleFeatured(index) {
    const item = entries[index];
    if (!item?.id) return;
    const nextFeatured = !item.featured;

    // Optimistic update
    setCollections((current) => ({
      ...current,
      [section]: current[section].map((row, idx) =>
        idx === index ? { ...row, featured: nextFeatured } : row
      ),
    }));
    if (index === selected) {
      setDraft((d) => ({ ...d, featured: nextFeatured }));
    }

    try {
      const response = await fetch(`/api/admin/${section}/${encodeURIComponent(item.id)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ featured: nextFeatured }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Could not update featured status.');
      flash(
        'success',
        nextFeatured
          ? 'Marked as Featured (visible on Facility page).'
          : 'Removed from Facility page.'
      );
    } catch (error) {
      // Revert on failure
      setCollections((current) => ({
        ...current,
        [section]: current[section].map((row, idx) =>
          idx === index ? { ...row, featured: !nextFeatured } : row
        ),
      }));
      if (index === selected) {
        setDraft((d) => ({ ...d, featured: !nextFeatured }));
      }
      flash('error', error.message);
    }
  }

  async function login() {
    setBusy(true);
    setNotice(null);
    try {
      const response = await fetch('/api/admin', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'login', email, password }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Could not sign in.');
      setPassword('');
      await loadWorkspace();
      flash('success', 'Signed in to Supabase.');
    } catch (error) {
      flash('error', error.message);
    } finally {
      setBusy(false);
    }
  }

  async function signOut() {
    await fetch('/api/admin', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'logout' }),
    });
    setCollections({});
    setUserEmail('');
    setState('login');
    flash('success', 'Signed out.');
  }

  function createRecord() {
    guardNavigation(() => {
      const blank = blankRecord(entries[0] || NEW_ITEM_SHAPES[section] || {}, section);
      if ('featured' in blank) blank.featured = false;
      if (section === 'team') {
        const minSort = entries.reduce(
          (min, m) => (typeof m?.sortOrder === 'number' ? Math.min(min, m.sortOrder) : min),
          0
        );
        blank.sortOrder = minSort - 1;
      }
      const next = [blank, ...entries];
      setCollections((current) => ({ ...current, [section]: next }));
      setSelected(0);
      setFeaturedFilter('all');
      setDraft(blank);
      flash('info', 'New item added at top. Fill in details and press Save changes.');
    });
  }

  async function deleteRecord() {
    const target = entries[selected];
    if (!target?.id) return;
    setConfirmDelete(false);
    setBusy(true);
    try {
      const response = await fetch(`/api/admin/${section}/${encodeURIComponent(target.id)}`, {
        method: 'DELETE',
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Could not delete item.');
      const next = entries.filter((_, index) => index !== selected);
      const nextIndex = Math.max(0, selected - 1);
      setCollections((current) => ({ ...current, [section]: next }));
      setSelected(nextIndex);
      setDraft(clone(next[nextIndex] || {}));
      flash('success', 'Item deleted from Supabase.');
    } catch (error) {
      flash('error', error.message);
    } finally {
      setBusy(false);
    }
  }

  if (state === 'loading') {
    return (
      <div className="admin-loading">
        <RobotFace variant="analytical" size={44} />
        <span className="admin-spinner" />
        CONNECTING TO SUPABASE
      </div>
    );
  }

  if (state === 'error' || state === 'login') {
    return (
      <AuthScreen
        email={email}
        setEmail={setEmail}
        password={password}
        setPassword={setPassword}
        showPassword={showPassword}
        setShowPassword={setShowPassword}
        busy={busy}
        notice={notice}
        onSubmit={login}
      />
    );
  }

  const selectedLabel = selectedItem ? labelFor(selectedItem, selected) : 'New record';

  const canManageUsers =
    userRole === 'superadmin' || Boolean(userPermissions?.can_manage_users);

  return (
    <main className={`admin-shell ${sidebarCollapsed ? 'sidebar-collapsed' : ''}`}>
      <AdminSidebar
        navItems={NAV_ITEMS}
        collections={collections}
        sectionNames={sectionNames}
        section={section}
        isDirty={section !== 'access' && isDirty}
        canManageUsers={canManageUsers}
        allowedSections={allowedSections}
        collapsed={sidebarCollapsed}
        onToggleCollapse={toggleSidebar}
        onSelectSection={(key) => {
          if (key === section) return;
          guardNavigation(() => {
            setSection(key);
            setQuery('');
          });
        }}
        onHelp={() =>
          flash(
            'info',
            'Click the star on any item to show/hide it on the 3D Facility page. Press Ctrl+S to save changes to Supabase.'
          )
        }
      />

      {section === 'access' && canManageUsers ? (
        <AccessControlPanel
          currentUserEmail={userEmail}
          currentUserRole={userRole}
          sectionNames={sectionNames}
          onSignOut={() => guardNavigation(signOut)}
          onFlash={flash}
        />
      ) : (
        <AdminMain
          section={section}
          sectionNames={sectionNames}
          collections={collections}
          isSingleton={isSingleton}
          entries={entries}
          visibleEntries={visibleEntries}
          selected={selected}
          selectedLabel={selectedLabel}
          query={query}
          featuredFilter={featuredFilter}
          draft={draft}
          busy={busy}
          isDirty={isDirty}
          userEmail={userEmail}
          labelFor={labelFor}
          onSignOut={() => guardNavigation(signOut)}
          onQueryChange={setQuery}
          onFeaturedFilterChange={setFeaturedFilter}
          onSelectEntry={(index) => {
            if (index === selected) return;
            guardNavigation(() => setSelected(index));
          }}
          onToggleFeatured={toggleFeatured}
          onCreateRecord={createRecord}
          onConfirmDelete={() => setConfirmDelete(true)}
          onDiscardChanges={discardChanges}
          onSaveRecord={saveRecord}
          renderFields={() => (
            <ContentFields
              value={draft}
              onChange={setDraft}
              article={section === 'blog'}
              section={section}
              imageBucket={buckets[section]}
              writingMode={writingMode}
              setWritingMode={setWritingMode}
            />
          )}
        />
      )}

      {notice && (
        <div className={`admin-toast ${notice.kind}`} role="status">
          <span>
            {notice.kind === 'success' ? (
              <Check size={15} />
            ) : notice.kind === 'error' ? (
              <X size={15} />
            ) : (
              <CircleHelp size={15} />
            )}
          </span>
          {notice.text}
          <button type="button" onClick={() => setNotice(null)} aria-label="Dismiss">
            <X size={13} />
          </button>
        </div>
      )}

      {confirmDelete && (
        <DeleteModal
          label={selectedLabel}
          onCancel={() => setConfirmDelete(false)}
          onConfirm={deleteRecord}
        />
      )}

      {pendingAction && (
        <UnsavedModal
          label={selectedLabel}
          onCancel={() => setPendingAction(null)}
          onDiscard={() => {
            const action = pendingAction;
            setPendingAction(null);
            action();
          }}
        />
      )}
    </main>
  );
}
