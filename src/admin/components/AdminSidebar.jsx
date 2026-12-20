'use client';

import { CircleHelp, PanelLeftClose, PanelLeftOpen, ShieldCheck } from 'lucide-react';
import RobotFace from '@/components/ui/RobotFace';

export default function AdminSidebar({
  navItems,
  collections,
  sectionNames,
  section,
  isDirty,
  canManageUsers,
  allowedSections = [],
  collapsed = false,
  onToggleCollapse,
  onSelectSection,
  onHelp,
}) {
  const visibleNavItems = navItems.filter(([key]) => {
    if (!allowedSections || allowedSections.length === 0) return true;
    return allowedSections.includes(key);
  });

  return (
    <aside className={`admin-sidebar ${collapsed ? 'is-collapsed' : ''}`}>
      <div className="admin-brand">
        <div className="admin-robo-mark" title="AI Club Content Studio">
          <RobotFace variant={isDirty ? 'curious' : 'friendly'} size={collapsed ? 30 : 34} />
        </div>
        {!collapsed && (
          <div className="admin-brand-copy">
            <strong>AI CLUB</strong>
            <small>CONTENT STUDIO</small>
          </div>
        )}
        <button
          type="button"
          className="admin-collapse-btn"
          onClick={onToggleCollapse}
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        >
          {collapsed ? <PanelLeftOpen size={15} /> : <PanelLeftClose size={15} />}
        </button>
      </div>

      {!collapsed && <div className="admin-sidebar-label">WORKSPACE</div>}

      <nav className="admin-nav" aria-label="Content sections">
        {visibleNavItems.map(([key, title, Icon]) => {
          const count = Array.isArray(collections[key]) ? collections[key].length : 1;
          const active = section === key;
          const label = sectionNames[key] || title;
          return (
            <button
              key={key}
              type="button"
              className={`admin-nav-item ${active ? 'active' : ''}`}
              onClick={() => onSelectSection(key)}
              aria-current={active ? 'page' : undefined}
              title={collapsed ? `${label} (${count})` : undefined}
            >
              <span className="admin-nav-icon-wrap" data-anim={key}>
                <Icon size={17} strokeWidth={1.85} />
                {collapsed && active && isDirty && (
                  <i className="admin-nav-dirty-dot" title="Unsaved changes" />
                )}
              </span>
              {!collapsed && (
                <>
                  <span>{label}</span>
                  {active && isDirty && <i className="admin-nav-dirty" title="Unsaved changes" />}
                  <small>{count}</small>
                </>
              )}
            </button>
          );
        })}

        {canManageUsers && (
          <>
            {collapsed ? (
              <div className="admin-nav-divider" />
            ) : (
              <div className="admin-sidebar-label" style={{ paddingTop: '14px' }}>
                SECURITY
              </div>
            )}
            <button
              type="button"
              className={`admin-nav-item ${section === 'access' ? 'active' : ''}`}
              onClick={() => onSelectSection('access')}
              aria-current={section === 'access' ? 'page' : undefined}
              title={collapsed ? 'Access control' : undefined}
            >
              <span className="admin-nav-icon-wrap" data-anim="access">
                <ShieldCheck size={17} strokeWidth={1.85} />
              </span>
              {!collapsed && <span>Access control</span>}
            </button>
          </>
        )}
      </nav>

      <div className="admin-sidebar-bottom">
        <div className="admin-local-state" title={collapsed ? 'Supabase Live' : undefined}>
          <span className="admin-live-dot" />
          {!collapsed && (
            <div>
              <strong>SUPABASE LIVE</strong>
              <small>Synced to cloud database</small>
            </div>
          )}
        </div>
        <button
          type="button"
          className="admin-help"
          onClick={onHelp}
          title={collapsed ? 'How this works' : undefined}
        >
          <CircleHelp size={16} />
          {!collapsed && <span>How this works</span>}
        </button>
      </div>
    </aside>
  );
}
