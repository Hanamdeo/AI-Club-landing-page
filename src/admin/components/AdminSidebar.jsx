'use client';

import { CircleHelp, ShieldCheck } from 'lucide-react';
import RobotFace from '@/components/ui/RobotFace';

export default function AdminSidebar({
  navItems,
  collections,
  sectionNames,
  section,
  isDirty,
  canManageUsers,
  allowedSections = [],
  onSelectSection,
  onHelp,
}) {
  const visibleNavItems = navItems.filter(([key]) => {
    if (!allowedSections || allowedSections.length === 0) return true;
    return allowedSections.includes(key);
  });

  return (
    <aside className="admin-sidebar">
      <div className="admin-brand">
        <div className="admin-robo-mark">
          <RobotFace variant={isDirty ? 'curious' : 'friendly'} size={34} />
        </div>
        <div>
          <strong>AI CLUB</strong>
          <small>CONTENT STUDIO</small>
        </div>
      </div>

      <div className="admin-sidebar-label">WORKSPACE</div>

      <nav className="admin-nav" aria-label="Content sections">
        {visibleNavItems.map(([key, title, Icon]) => {
          const count = Array.isArray(collections[key]) ? collections[key].length : 1;
          const active = section === key;
          return (
            <button
              key={key}
              type="button"
              className={`admin-nav-item ${active ? 'active' : ''}`}
              onClick={() => onSelectSection(key)}
              aria-current={active ? 'page' : undefined}
            >
              <Icon size={15} strokeWidth={1.9} />
              <span>{sectionNames[key] || title}</span>
              {active && isDirty && <i className="admin-nav-dirty" title="Unsaved changes" />}
              <small>{count}</small>
            </button>
          );
        })}

        {canManageUsers && (
          <>
            <div className="admin-sidebar-label" style={{ paddingTop: '14px' }}>
              SECURITY
            </div>
            <button
              type="button"
              className={`admin-nav-item ${section === 'access' ? 'active' : ''}`}
              onClick={() => onSelectSection('access')}
              aria-current={section === 'access' ? 'page' : undefined}
            >
              <ShieldCheck size={15} strokeWidth={1.9} />
              <span>Access control</span>
            </button>
          </>
        )}
      </nav>

      <div className="admin-sidebar-bottom">
        <div className="admin-local-state">
          <span className="admin-live-dot" />
          <div>
            <strong>LOCAL SERVER</strong>
            <small>Changes stay on this machine</small>
          </div>
        </div>
        <button type="button" className="admin-help" onClick={onHelp}>
          <CircleHelp size={14} />
          How this works
        </button>
      </div>
    </aside>
  );
}
