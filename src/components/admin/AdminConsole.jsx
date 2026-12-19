'use client';

import { useEffect, useMemo, useState } from 'react';
import { Activity, BookOpen, Check, ChevronRight, CircleHelp, Database, Eye, EyeOff, FileText, FolderKanban, Image as ImageIcon, LogOut, Newspaper, Plus, Radio, Search, ShieldCheck, Sparkles, Trash2, Users, X } from 'lucide-react';

const NAV_ITEMS = [
  ['events', 'Events', Activity],
  ['projects', 'Projects', FolderKanban],
  ['team', 'Team', Users],
  ['discussions', 'Discussions', CircleHelp],
  ['research', 'Research tracks', Sparkles],
  ['compute', 'Compute specs', Database],
  ['news', 'AI radar', Radio],
  ['announcements', 'Announcements', Newspaper],
  ['blog', 'Blog posts', BookOpen],
  ['about', 'About & club info', FileText],
  ['gallery', 'Event gallery', ImageIcon],
];

const labelFor = (item, index) => item?.title || item?.topic || item?.headline || item?.name || (String(item?.id || '').startsWith('new-') ? 'New item' : item?.id) || `Record ${index + 1}`;
const clone = (value) => JSON.parse(JSON.stringify(value));
const humanize = (key) => key.replace(/([a-z0-9])([A-Z])/g, '$1 $2').replace(/[_-]/g, ' ').replace(/\b\w/g, (letter) => letter.toUpperCase());
const slugify = (value) => String(value || '').toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const NEW_ITEM_SHAPES = {
  events: { slug: '', title: '', description: '', date: '', endDate: '', time: '', venue: '', category: '', registrationUrl: '', registrationStatus: 'open', featured: false, featuredImage: '', seats: '', status: 'upcoming', prerequisites: '', coordinator: '' },
  projects: { title: '', description: '', category: '', contributors: [], technologies: [], github: '', liveDemo: '', featured: false, status: 'In progress', statusCode: 'draft', benchmarks: [{ metric: '', value: '' }] },
  team: { name: '', role: '', department: '', affiliation: '', bio: '', initials: '', domain: '', category: '', level: '', levelTitle: '', github: '', linkedin: '', email: '' },
  discussions: { topic: '', abstract: '', date: '', time: '', venue: '', category: '', moderator: '', registrationUrl: '', registrationStatus: 'open', featured: false, status: 'upcoming', resources: [{ name: '', url: '' }], prerequisites: '' },
  research: { title: '', lead: '', focus: '', publications: [], technologies: [], clusterAllocation: '' },
  news: { headline: '', summary: '', source: '', date: '', category: '', url: '', featured: false, impactLevel: 'Medium', tags: [] },
  announcements: { title: '', content: '', date: '', expiresAt: '', urgency: 'normal', actionText: '', actionLink: '', featured: false, status: 'active' },
  blog: { slug: '', title: '', summary: '', author: '', authorRole: '', publishDate: '', readTime: '', category: '', tags: [], status: 'draft', references: [{ title: '', url: '' }], body: '' },
  gallery: { title: '', category: '', date: '', caption: '', eventSlug: '', eventTitle: '', alt: '', image: '' },
};

function blankShape(value) {
  if (Array.isArray(value)) return value.length && value.some((item) => item && typeof item === 'object') ? [blankShape(value[0])] : [];
  if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([key, child]) => [key, blankShape(child)]));
  if (typeof value === 'boolean') return false;
  if (typeof value === 'number') return 0;
  return '';
}

function blankRecord(source, section) {
  const result = blankShape(source || {});
  result.id = `new-${section}-${Date.now()}`;
  return result;
}

function updateAtPath(source, path, value) {
  const next = clone(source);
  let target = next;
  for (let index = 0; index < path.length - 1; index += 1) target = target[path[index]];
  target[path[path.length - 1]] = value;
  return next;
}

function inlineMarkdown(text) {
  return String(text).split(/(\*\*[^*]+\*\*|`[^`]+`|\*[^*]+\*)/g).map((part, index) => {
    if (part.startsWith('**') && part.endsWith('**')) return <strong key={index}>{part.slice(2, -2)}</strong>;
    if (part.startsWith('`') && part.endsWith('`')) return <code key={index}>{part.slice(1, -1)}</code>;
    if (part.startsWith('*') && part.endsWith('*')) return <em key={index}>{part.slice(1, -1)}</em>;
    return part;
  });
}

function MarkdownPreview({ value }) {
  const blocks = String(value || '').trim().split(/\n\s*\n/).filter(Boolean);
  if (!blocks.length) return <p className="admin-preview-empty">Your article preview will appear here.</p>;
  return <div className="admin-markdown-preview">{blocks.map((block, index) => {
    const heading = block.match(/^(#{1,3})\s+(.+)$/);
    if (heading) {
      const Tag = `h${heading[1].length + 1}`;
      return <Tag key={index}>{inlineMarkdown(heading[2])}</Tag>;
    }
    if (/^```/.test(block)) return <pre key={index}><code>{block.replace(/^```[^\n]*\n?/, '').replace(/\n?```$/, '')}</code></pre>;
    const lines = block.split('\n');
    if (lines.every((line) => /^\s*[-*]\s+/.test(line))) return <ul key={index}>{lines.map((line, lineIndex) => <li key={lineIndex}>{inlineMarkdown(line.replace(/^\s*[-*]\s+/, ''))}</li>)}</ul>;
    return <p key={index}>{lines.map((line, lineIndex) => <span key={lineIndex}>{lineIndex > 0 && <br />}{inlineMarkdown(line)}</span>)}</p>;
  })}</div>;
}

function ArticleBodyEditor({ value, onChange, mode, setMode }) {
  return <div className={`admin-article-workbench mode-${mode}`}>
    <div className="admin-article-toolbar"><div className="admin-writing-modes">{[['write', 'Write'], ['split', 'Split'], ['preview', 'Preview']].map(([key, label]) => <button key={key} type="button" className={mode === key ? 'active' : ''} onClick={() => setMode(key)}>{label}</button>)}</div><span>Markdown is supported</span></div>
    <div className="admin-article-panes">
      {mode !== 'preview' && <textarea value={value || ''} onChange={(event) => onChange(event.target.value)} placeholder={'# Introduction\n\nWrite your article here. Use **bold**, headings, and lists.'} aria-label="Article body in Markdown" />}
      {mode !== 'write' && <div className="admin-article-preview"><MarkdownPreview value={value} /></div>}
    </div>
    {mode === 'write' && <div className="admin-writing-hint">Tip: start a line with <code>#</code> for a heading, or <code>-</code> for a list.</div>}
  </div>;
}

function ContentFields({ value, onChange, path = [], article = false, writingMode, setWritingMode }) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  return <div className="admin-form-fields">{Object.entries(value).filter(([key]) => key !== 'id').map(([key, child]) => {
    const nextPath = [...path, key];
    const label = humanize(key);
    if (article && key === 'body' && typeof child === 'string') return <div className="admin-field admin-field-wide" key={key}><label>{label}</label><ArticleBodyEditor value={child} onChange={(next) => onChange(updateAtPath(value, [key], next))} mode={writingMode} setMode={setWritingMode} /></div>;
    if (Array.isArray(child)) {
      const primitive = child.every((item) => item == null || ['string', 'number'].includes(typeof item));
      if (primitive) return <div className="admin-field admin-field-wide" key={key}><label>{label}</label><textarea className="admin-simple-textarea list-input" value={child.join('\n')} onChange={(event) => onChange(updateAtPath(value, [key], event.target.value.split(/[\n,]/).map((item) => item.trim()).filter(Boolean)))} placeholder="Add one item per line" /><small>Enter one item per line.</small></div>;
      return <div className="admin-field admin-field-wide" key={key}><div className="admin-array-heading"><label>{label}</label><button type="button" className="admin-secondary-button" onClick={() => { const sample = child[0] || {}; onChange(updateAtPath(value, [key], [...child, blankShape(sample)])); }}><Plus size={14} /> Add {label.toLowerCase()}</button></div>{child.map((item, index) => <div className="admin-repeat-card" key={`${key}-${index}`}><div className="admin-repeat-heading"><strong>{label} {index + 1}</strong><button type="button" title={`Remove ${label.toLowerCase()}`} onClick={() => onChange(updateAtPath(value, [key], child.filter((_, itemIndex) => itemIndex !== index)))}><X size={14} /></button></div><ContentFields value={item} path={[...nextPath, index]} onChange={(updated) => onChange(updateAtPath(value, [key], child.map((existing, itemIndex) => itemIndex === index ? updated : existing)))} article={false} /></div>)}</div>;
    }
    if (child && typeof child === 'object') return <fieldset className="admin-nested-fields" key={key}><legend>{label}</legend><ContentFields value={child} path={nextPath} onChange={(updated) => onChange(updateAtPath(value, [key], updated))} article={false} /></fieldset>;
    if (typeof child === 'boolean') return <label className="admin-checkbox-field" key={key}><input type="checkbox" checked={child} onChange={(event) => onChange(updateAtPath(value, [key], event.target.checked))} /><span>{label}</span></label>;
    const isLong = /description|summary|excerpt|body|bio|abstract|focus|content|prerequisite|mission|vision|details|quote/i.test(key);
    const isDate = /^(date|endDate|publishDate|publishedDate|expiresAt)$/i.test(key);
    const isLink = /url|github|linkedin|website/i.test(key);
    const isEmail = /email/i.test(key);
    const isStatus = /^(status|statusCode|registrationStatus)$/i.test(key);
    const stringValue = child == null ? '' : String(child);
    const options = isStatus ? [...new Set([stringValue, 'draft', 'published', 'archived', 'upcoming', 'past', 'open', 'closed', 'waitlist'].filter(Boolean))] : [];
    return <div className={`admin-field ${isLong ? 'admin-field-wide' : ''}`} key={key}><label htmlFor={`field-${nextPath.join('-')}`}>{label}</label>{isLong ? <textarea id={`field-${nextPath.join('-')}`} className="admin-simple-textarea" value={stringValue} onChange={(event) => onChange(updateAtPath(value, [key], event.target.value))} placeholder={`Write ${label.toLowerCase()}...`} /> : isStatus ? <select id={`field-${nextPath.join('-')}`} value={stringValue} onChange={(event) => onChange(updateAtPath(value, [key], event.target.value))}>{options.map((option) => <option key={option} value={option}>{humanize(option)}</option>)}</select> : <input id={`field-${nextPath.join('-')}`} type={isDate ? 'date' : isEmail ? 'email' : isLink ? 'url' : typeof child === 'number' ? 'number' : 'text'} value={stringValue} onChange={(event) => onChange(updateAtPath(value, [key], typeof child === 'number' ? Number(event.target.value) : event.target.value))} placeholder={key === 'slug' ? 'Leave blank to create from the title' : `Enter ${label.toLowerCase()}`} />}</div>;
  })}</div>;
}

export default function AdminConsole() {
  const [state, setState] = useState('loading');
  const [assembling, setAssembling] = useState(true);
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

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setAssembling(false);
      return undefined;
    }
    const timer = window.setTimeout(() => setAssembling(false), 2800);
    return () => window.clearTimeout(timer);
  }, []);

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
      .catch(() => { setState('error'); setNotice({ kind: 'error', text: 'Could not reach the local admin service.' }); });
  }, []);

  const activeCollection = collections[section];
  const isSingleton = !Array.isArray(activeCollection);
  const entries = isSingleton ? [activeCollection].filter(Boolean) : activeCollection || [];
  const visibleEntries = useMemo(() => entries.map((item, index) => ({ item, index })).filter(({ item, index }) => {
    const text = `${labelFor(item, index)} ${item?.id || ''} ${item?.category || ''}`.toLowerCase();
    return text.includes(query.toLowerCase());
  }), [activeCollection, query]);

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

  const flash = (kind, text) => {
    setNotice({ kind, text });
    window.setTimeout(() => setNotice(null), 4200);
  };

  async function authenticate(action) {
    setBusy(true);
    setNotice(null);
    try {
      const response = await fetch('/api/admin', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action, password }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Could not sign in.');
      if (action === 'setup') setState('ready');
      else setState('ready');
      setPassword('');
      const fresh = await fetch('/api/admin', { cache: 'no-store' }).then((result) => result.json());
      setCollections(fresh.collections || {});
      setSectionNames(fresh.names || {});
      flash('success', action === 'setup' ? 'Password saved. Your admin session is ready.' : 'You are signed in.');
    } catch (error) {
      flash('error', error.message);
    } finally { setBusy(false); }
  }

  async function signOut() {
    await fetch('/api/admin', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'logout' }) });
    setCollections({});
    setState('login');
    flash('success', 'You have signed out.');
  }

  function createRecord() {
    const blank = blankRecord(entries[0] || NEW_ITEM_SHAPES[section] || {}, section);
    const next = [...entries, blank];
    setCollections((current) => ({ ...current, [section]: next }));
    setSelected(next.length - 1);
    setDraft(blank);
    setNotice({ kind: 'info', text: 'New item added. Fill in the details, then save your changes.' });
  }

  async function saveRecord() {
    const value = clone(draft);
    if (value.slug === '' && (value.title || value.name || value.topic || value.headline)) value.slug = slugify(value.title || value.name || value.topic || value.headline);
    const updated = isSingleton ? value : entries.map((entry, index) => index === selected ? value : entry);
    if (isSingleton && (!value || Array.isArray(value) || typeof value !== 'object')) {
      flash('error', 'Club information must be a JSON object.'); return;
    }
    if (!isSingleton && (!value || Array.isArray(value) || typeof value !== 'object')) {
      flash('error', 'A content record must be a JSON object.'); return;
    }
    await persist(updated);
  }

  async function persist(value) {
    setBusy(true);
    try {
      const response = await fetch('/api/admin', {
        method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ collection: section, value }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Could not save changes.');
      setCollections((current) => ({ ...current, [section]: data.value }));
      if (isSingleton) setDraft(clone(data.value));
      else setDraft(clone(data.value[selected] || {}));
      flash('success', `${sectionNames[section] || 'Content'} saved to this local site.`);
    } catch (error) { flash('error', error.message); }
    finally { setBusy(false); }
  }

  async function deleteRecord() {
    const next = entries.filter((_, index) => index !== selected);
    setConfirmDelete(false);
    setSelected(Math.max(0, selected - 1));
    setDraft(clone(next[Math.max(0, selected - 1)] || {}));
    await persist(next);
  }

  if (state === 'loading') return <><div className="admin-loading"><span className="admin-spinner" /> Opening secure workspace</div>{assembling && <AgenticAssembly onSkip={() => setAssembling(false)} />}</>;
  if (state === 'error') return <><AuthScreen mode="login" password={password} setPassword={setPassword} showPassword={showPassword} setShowPassword={setShowPassword} busy={busy} notice={notice} assembling={assembling} onSubmit={() => authenticate('login')} />{assembling && <AgenticAssembly onSkip={() => setAssembling(false)} />}</>;
  if (state === 'setup' || state === 'login') return <><AuthScreen mode={state} password={password} setPassword={setPassword} showPassword={showPassword} setShowPassword={setShowPassword} busy={busy} notice={notice} assembling={assembling} onSubmit={() => authenticate(state === 'setup' ? 'setup' : 'login')} />{assembling && <AgenticAssembly onSkip={() => setAssembling(false)} />}</>;

  const selectedItem = isSingleton ? activeCollection : entries[selected];
  const selectedLabel = selectedItem ? labelFor(selectedItem, selected) : 'New record';

  return (
    <><main className={`admin-shell ${assembling ? 'agentic-building' : ''}`}>
      <aside className="admin-sidebar">
        <div className="admin-brand"><div className="admin-mark"><span>AI</span></div><div><strong>AI CLUB</strong><small>LOCAL CONTENT STUDIO</small></div></div>
        <div className="admin-sidebar-label">WORKSPACE</div>
        <nav className="admin-nav" aria-label="Content sections">
          {NAV_ITEMS.map(([key, title, Icon]) => {
            const count = Array.isArray(collections[key]) ? collections[key].length : 1;
            return <button key={key} className={`admin-nav-item ${section === key ? 'active' : ''}`} onClick={() => { setSection(key); setQuery(''); }}><Icon size={16} strokeWidth={1.8} /><span>{sectionNames[key] || title}</span><small>{count}</small></button>;
          })}
        </nav>
        <div className="admin-sidebar-bottom"><div className="admin-local-state"><span className="admin-live-dot" /><div><strong>Local server</strong><small>Changes stay on this machine</small></div></div><button className="admin-help" onClick={() => flash('info', 'Choose a section, select an item, update its fields, and save. Blog posts also include a writing preview.')}><CircleHelp size={15} />How this works</button></div>
      </aside>

      <section className="admin-main">
        <header className="admin-topbar"><div className="admin-breadcrumb"><span>Content</span><ChevronRight size={14} /><strong>{sectionNames[section] || section}</strong></div><div className="admin-top-actions"><span className="admin-local-pill"><span className="admin-live-dot" />LOCAL ONLY</span><button className="admin-logout" onClick={signOut}><LogOut size={15} /> Sign out</button></div></header>

        <div className="admin-content">
          <div className="admin-heading-row"><div><div className="admin-kicker">CONTENT MANAGEMENT <span>·</span> {String(Object.keys(collections).length).padStart(2, '0')} SECTIONS</div><h1>{sectionNames[section] || 'Content'}</h1><p>Choose an item, make your changes, and save.</p></div></div>

          <div className="admin-workspace">
            <section className="admin-list-panel">
              <div className="admin-panel-heading"><div><h2>Content items</h2><span>{entries.length} {entries.length === 1 ? 'record' : 'records'}</span></div>{!isSingleton && <button className="admin-add" onClick={createRecord}><Plus size={15} /> New item</button>}</div>
              <label className="admin-search"><Search size={15} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Filter content..." /></label>
              <div className="admin-item-list">{visibleEntries.length ? visibleEntries.map(({ item, index }) => <button key={item?.id || item?.slug || index} onClick={() => setSelected(index)} className={`admin-item ${selected === index ? 'selected' : ''}`}><span className="admin-item-dot" /><span className="admin-item-copy"><strong>{labelFor(item, index)}</strong><small>{item?.category || item?.date || item?.role || item?.id || 'Club profile'}</small></span><ChevronRight size={15} /></button>) : <div className="admin-empty-list">{entries.length ? 'No matching records.' : 'No items in this section yet.'}</div>}</div>
              <div className="admin-list-foot"><span>Select an item to update it. Changes stay on this machine.</span></div>
            </section>

            <section className="admin-editor-panel">
              <div className="admin-panel-heading editor-head"><div><div className="admin-editor-label">{isSingleton ? 'CLUB INFORMATION' : `EDIT ${sectionNames[section]?.toUpperCase() || 'ITEM'}`}</div><h2>{selectedLabel}</h2></div><div className="admin-editor-tools">{!isSingleton && entries.length > 0 && <button className="admin-icon-button danger" title="Delete this item" onClick={() => setConfirmDelete(true)}><Trash2 size={15} /></button>}</div></div>
              <p className="admin-editor-hint">Update the fields below. Select <strong>Save changes</strong> when you’re done.</p>
              <div className="admin-friendly-form">{draft && Object.keys(draft).length ? <ContentFields value={draft} onChange={setDraft} article={section === 'blog'} writingMode={writingMode} setWritingMode={setWritingMode} /> : <div className="admin-empty-list">Select an item to edit.</div>}</div>
              <div className="admin-editor-footer"><span><ShieldCheck size={14} /> Your updates are saved to this local website</span><button className="admin-save" onClick={saveRecord} disabled={busy || (!isSingleton && entries.length === 0)}>{busy ? <span className="admin-button-spinner" /> : <Check size={16} />}{busy ? 'Saving...' : 'Save changes'}</button></div>
            </section>
          </div>

          <div className="admin-bottom-note"><div className="admin-note-icon"><ShieldCheck size={17} /></div><div><strong>Private local workspace</strong><span>Changes appear on this website while the local server is running.</span></div><span className="admin-note-lock">SESSION PROTECTED</span></div>
        </div>
      </section>

      {notice && <div className={`admin-toast ${notice.kind}`}><span>{notice.kind === 'success' ? <Check size={16} /> : notice.kind === 'error' ? <X size={16} /> : <CircleHelp size={16} />}</span>{notice.text}<button onClick={() => setNotice(null)} aria-label="Dismiss"><X size={14} /></button></div>}
      {confirmDelete && <div className="admin-modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setConfirmDelete(false); }}><section className="admin-delete-modal" role="dialog" aria-modal="true" aria-labelledby="delete-title"><div className="admin-delete-icon"><Trash2 size={20} /></div><h2 id="delete-title">Delete this item?</h2><p><strong>{selectedLabel}</strong> will be removed from the local website content. This change saves immediately.</p><div className="admin-modal-actions"><button onClick={() => setConfirmDelete(false)}>Keep item</button><button className="confirm" onClick={deleteRecord}>Delete item</button></div></section></div>}
    </main>{assembling && <AgenticAssembly onSkip={() => setAssembling(false)} />}</>
  );
}

const ASSEMBLY_AGENTS = [
  { name: 'SHELL', sx: '4%', sy: '12%', ex: '91%', ey: '15%', delay: '0s', color: '#FFFFFF' },
  { name: 'NAV', sx: '94%', sy: '80%', ex: '10%', ey: '33%', delay: '.24s', color: '#AEB4B6' },
  { name: 'DATA', sx: '6%', sy: '87%', ex: '45%', ey: '58%', delay: '.48s', color: '#D7D9D9' },
  { name: 'EDITOR', sx: '95%', sy: '13%', ex: '75%', ey: '68%', delay: '.72s', color: '#E6E2D8' },
  { name: 'ACCESS', sx: '50%', sy: '4%', ex: '84%', ey: '87%', delay: '.96s', color: '#FFFFFF' },
  { name: 'SYNC', sx: '48%', sy: '95%', ex: '52%', ey: '34%', delay: '1.2s', color: '#858B8D' },
];

function AgenticAssembly({ onSkip }) {
  return (
    <div className="agentic-cursors" aria-label="Agentic cursors assembling the admin page">
      <div className="agentic-build-progress" />
      {ASSEMBLY_AGENTS.map((agent) => <div key={agent.name} className="agentic-cursor-agent" style={{ '--start-x': agent.sx, '--start-y': agent.sy, '--end-x': agent.ex, '--end-y': agent.ey, '--agent-delay': agent.delay, '--agent-color': agent.color }}><svg viewBox="0 0 24 28" aria-hidden="true"><path d="M2.2 1.5v22.1l6.1-5.8 4.1 9.1 4-1.8-4.1-8.9h8.1L2.2 1.5Z" /></svg><span>{agent.name}</span></div>)}
      <button className="agentic-skip" onClick={onSkip}>Skip intro <span>↗</span></button>
    </div>
  );
}

function AuthScreen({ mode, password, setPassword, showPassword, setShowPassword, busy, notice, assembling, onSubmit }) {
  const setup = mode === 'setup';
  return <main className={`admin-auth-shell ${assembling ? 'agentic-auth-building' : ''}`}><div className="admin-auth-orb orb-one" /><div className="admin-auth-orb orb-two" /><div className="admin-auth-card"><div className="admin-auth-brand"><div className="admin-mark"><span>AI</span></div><div><strong>AI CLUB</strong><small>PRIVATE CONTENT STUDIO</small></div></div><div className="admin-auth-shield"><ShieldCheck size={21} /></div><div className="admin-auth-kicker">PRIVATE GATEWAY <span>·</span> LOCAL ACCESS</div><h1>{setup ? 'Create your admin password' : 'Welcome back'}</h1><p>{setup ? 'Choose a strong password to protect this private workspace. It is stored on this machine only.' : 'Sign in to manage the content across your AI Club website.'}</p><form onSubmit={(event) => { event.preventDefault(); onSubmit(); }}><label className="admin-auth-label" htmlFor="admin-password">{setup ? 'CREATE PASSWORD' : 'ADMIN PASSWORD'}</label><div className="admin-password-field"><input id="admin-password" autoComplete={setup ? 'new-password' : 'current-password'} type={showPassword ? 'text' : 'password'} minLength={setup ? 12 : undefined} value={password} onChange={(event) => setPassword(event.target.value)} placeholder={setup ? 'At least 12 characters' : 'Enter your password'} required autoFocus /><button type="button" onClick={() => setShowPassword(!showPassword)} aria-label={showPassword ? 'Hide password' : 'Show password'}>{showPassword ? <EyeOff size={17} /> : <Eye size={17} />}</button></div>{setup && <span className="admin-password-tip">Use at least 12 characters. You will need it each time you return.</span>}<button className="admin-auth-submit" type="submit" disabled={busy || (setup && password.length < 12)}>{busy ? <span className="admin-button-spinner" /> : <ShieldCheck size={16} />}{busy ? 'Please wait...' : setup ? 'Create password & continue' : 'Sign in securely'}<ChevronRight size={16} /></button></form>{notice && <div className={`admin-auth-notice ${notice.kind}`}>{notice.text}</div>}<div className="admin-auth-foot"><span className="admin-live-dot" /> PRIVATE ROUTE <i /> NO PUBLIC NAVIGATION</div></div><div className="admin-auth-caption">AI CLUB <span>·</span> CONTENT CONTROL <span>·</span> LOCAL DEVELOPMENT</div></main>;
}
