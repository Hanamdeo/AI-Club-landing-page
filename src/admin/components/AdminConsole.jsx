'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { Check, CircleHelp, X } from 'lucide-react';
import RobotFace from '@/components/ui/RobotFace';
import AdminSidebar from './AdminSidebar';
import AdminMain from './AdminMain';
import AuthScreen from './AuthScreen';
import ContentFields from './ContentFields';
import { DeleteModal, UnsavedModal } from './AdminModals';
import { NAV_ITEMS, NEW_ITEM_SHAPES } from '../lib/constants';
import { blankRecord, clone, labelFor, slugify } from '../lib/helpers';

export default function AdminConsole() {
  const [state, setState] = useState('loading');
  const [collections, setCollections] = useState({});
  const [sectionNames, setSectionNames] = useState({});
  const [section, setSection] = useState('events');
  const [selected, setSelected] = useState(0);
  const [draft, setDraft] = useState({});
  const [writingMode, setWritingMode] = useState('write');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [query, setQuery] = useState('');
  const [notice, setNotice] = useState(null);
  const [busy, setBusy] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [pendingAction, setPendingAction] = useState(null);

  useEffect(() => {
    fetch('/api/admin', { cache: 'no-store' })
      .then(async (response) => ({ response, data: await response.json() }))
      .then(({ data }) => {
        if (!data.configured) setState('setup');
        else if (!data.authenticated) setState('login');
        else {
          setCollections(data.collections);
          setSectionNames(data.names || {});
          setDraft(clone(data.collections?.events?.[0] || {}));
          setState('ready');
        }
      })
      .catch(() => {
        setState('error');
        setNotice({ kind: 'error', text: 'Could not reach the local admin service.' });
      });
  }, []);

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
          const text =
            `${labelFor(item, index)} ${item?.id || ''} ${item?.category || ''} ${item?.status || ''}`.toLowerCase();
          return text.includes(query.toLowerCase());
        }),
    [entries, query]
  );

  useEffect(() => {
    if (activeCollection === undefined) return;
    setSelected(0);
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
    const updated = isSingleton
      ? value
      : entries.map((entry, index) => (index === selected ? value : entry));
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
      if (isSingleton) setDraft(clone(data.value));
      else setDraft(clone(data.value[selected] || {}));
      flash('success', `${sectionNames[section] || 'Content'} saved.`);
    } catch (error) {
      flash('error', error.message);
    } finally {
      setBusy(false);
    }
  }, [draft, entries, flash, isSingleton, section, sectionNames, selected]);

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

  async function authenticate(action) {
    setBusy(true);
    setNotice(null);
    try {
      const response = await fetch('/api/admin', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action, password }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Could not sign in.');
      setPassword('');
      const fresh = await fetch('/api/admin', { cache: 'no-store' }).then((result) => result.json());
      setCollections(fresh.collections || {});
      setSectionNames(fresh.names || {});
      setDraft(clone(fresh.collections?.events?.[0] || {}));
      setState('ready');
      flash('success', action === 'setup' ? 'Password saved. Workspace ready.' : 'Signed in.');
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
    setState('login');
    flash('success', 'Signed out.');
  }

  function createRecord() {
    guardNavigation(() => {
      const blank = blankRecord(entries[0] || NEW_ITEM_SHAPES[section] || {}, section);
      const next = [...entries, blank];
      setCollections((current) => ({ ...current, [section]: next }));
      setSelected(next.length - 1);
      setDraft(blank);
      flash('info', 'New item added. Fill in details and press Save changes.');
    });
  }

  async function deleteRecord() {
    const next = entries.filter((_, index) => index !== selected);
    const nextIndex = Math.max(0, selected - 1);
    setConfirmDelete(false);
    setBusy(true);
    try {
      const response = await fetch('/api/admin', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ collection: section, value: next }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Could not delete item.');
      setCollections((current) => ({ ...current, [section]: data.value }));
      setSelected(nextIndex);
      setDraft(clone(data.value[nextIndex] || {}));
      flash('success', 'Item deleted.');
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
        OPENING CONTENT STUDIO
      </div>
    );
  }

  if (state === 'error' || state === 'setup' || state === 'login') {
    const mode = state === 'setup' ? 'setup' : 'login';
    return (
      <AuthScreen
        mode={mode}
        password={password}
        setPassword={setPassword}
        showPassword={showPassword}
        setShowPassword={setShowPassword}
        busy={busy}
        notice={notice}
        onSubmit={() => authenticate(mode)}
      />
    );
  }

  const selectedLabel = selectedItem ? labelFor(selectedItem, selected) : 'New record';

  return (
    <main className="admin-shell">
      <AdminSidebar
        navItems={NAV_ITEMS}
        collections={collections}
        sectionNames={sectionNames}
        section={section}
        isDirty={isDirty}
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
            'Select a section, edit any field, and press Ctrl+S (or Save changes). Blog posts support Markdown preview.'
          )
        }
      />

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
        draft={draft}
        busy={busy}
        isDirty={isDirty}
        labelFor={labelFor}
        onSignOut={() => guardNavigation(signOut)}
        onQueryChange={setQuery}
        onSelectEntry={(index) => {
          if (index === selected) return;
          guardNavigation(() => setSelected(index));
        }}
        onCreateRecord={createRecord}
        onConfirmDelete={() => setConfirmDelete(true)}
        onDiscardChanges={discardChanges}
        onSaveRecord={saveRecord}
        renderFields={() => (
          <ContentFields
            value={draft}
            onChange={setDraft}
            article={section === 'blog'}
            writingMode={writingMode}
            setWritingMode={setWritingMode}
          />
        )}
      />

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
            setDraft(clone(selectedItem || {}));
            action();
          }}
        />
      )}
    </main>
  );
}
