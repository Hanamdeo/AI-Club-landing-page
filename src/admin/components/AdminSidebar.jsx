'use client';

import { useState } from 'react';
import { ArrowUpRight, LogOut, Mail, ShieldCheck } from 'lucide-react';
import RobotFace from '@/components/ui/RobotFace';

// Icons8 animated IDs mapped to sidebar sections.
// Shows static PNG at rest and switches to animated GIF on hover.
const ICONS8_IDS = {
  events: 'bxb0wUTtzvtu',
  blog: 'qUY5wJugZol5',
  projects: 'iO3Id3lnmr0e',
  discussions: 'L8SfwwK2wETj',
  research: 'zTNGI71zfd5e',
  compute: 'KUk9ibzWzGz3',
  team: '99FWxwH8K2ra',
  news: 'MC4R2U7GwVmm',
  announcements: '21DAyRc11VTK',
  gallery: 'FScZSO9kcTHn',
};

function SidebarNavIcon({ iconKey, FallbackIcon, isHovered }) {
  const [broken, setBroken] = useState(false);
  const id = ICONS8_IDS[iconKey];

  if (!id || broken) {
    return <FallbackIcon size={17} strokeWidth={1.85} />;
  }

  const format = isHovered ? 'gif' : 'png';
  const colorParam = isHovered ? '000000' : 'f7f7f7';
  const src = `https://img.icons8.com/?size=96&id=${id}&format=${format}&color=${colorParam}`;

  return (
    <img
      src={src}
      alt=""
      width={18}
      height={18}
      aria-hidden="true"
      className={`admin-icons8-img ${isHovered ? 'is-gif' : 'is-png'}`}
      loading="eager"
      decoding="async"
      onError={() => setBroken(true)}
    />
  );
}

export default function AdminSidebar({
  navItems,
  collections,
  sectionNames,
  section,
  isDirty,
  canManageUsers,
  allowedSections = [],
  onSelectSection,
  onSignOut,
}) {
  const [hoveredKey, setHoveredKey] = useState(null);
  const [isExpanded, setIsExpanded] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const collapsed = !isExpanded;

  const visibleNavItems = navItems.filter(([key]) => {
    if (!allowedSections || allowedSections.length === 0) return true;
    return allowedSections.includes(key);
  });

  const mobileEntries = [
    ...visibleNavItems.map(([key, title]) => ({
      key,
      label: sectionNames[key] || title,
    })),
    ...(canManageUsers
      ? [
          { key: 'mailer', label: 'Mail Dispatch' },
          { key: 'access', label: 'Access Control' },
        ]
      : []),
  ];

  return (
    <>
      {/* Mobile Floating Menu Toggle Bar (<= 760px) */}
      <div className="admin-mobile-header">
        <div className="admin-mobile-brand">
          <img
            src="/logo.png"
            alt="AI Club Logo"
            width={28}
            height={28}
            style={{ width: 28, height: 28, borderRadius: '999px', objectFit: 'cover', border: '1px solid rgba(255,255,255,0.22)' }}
          />
          <strong>AI CLUB</strong>
        </div>
        <div className="admin-mobile-actions">
          {onSignOut && (
            <button
              type="button"
              className="admin-mobile-menu-btn admin-mobile-logout-btn"
              onClick={onSignOut}
              aria-label="Sign out"
              title="Sign out"
            >
              <LogOut size={16} strokeWidth={1.9} />
            </button>
          )}
          <button
            type="button"
            className="admin-mobile-menu-btn"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-label="Toggle admin menu"
            aria-expanded={mobileMenuOpen}
          >
            <span className={`admin-hamburger-icon ${mobileMenuOpen ? 'is-open' : ''}`}>
              <span />
              <span />
              <span />
            </span>
          </button>
        </div>
      </div>

      {/* Floating Rounded-Pill Stack Menu (<= 760px) */}
      {mobileMenuOpen && (
        <div
          className="admin-mobile-pill-overlay"
          onClick={() => setMobileMenuOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Admin sections menu"
        >
          <div
            className="admin-mobile-pill-stack"
            onClick={(e) => e.stopPropagation()}
          >
            {mobileEntries.map((item, idx) => {
              const active = section === item.key;
              return (
                <button
                  key={item.key}
                  type="button"
                  style={{ animationDelay: `${idx * 35}ms` }}
                  className={`admin-mobile-pill-btn ${active ? 'active' : ''}`}
                  onClick={() => {
                    onSelectSection(item.key);
                    setMobileMenuOpen(false);
                  }}
                >
                  <span>{item.label}</span>
                  <ArrowUpRight size={19} strokeWidth={2.2} />
                </button>
              );
            })}
          </div>
        </div>
      )}

      <aside
      className={`admin-sidebar ${collapsed ? 'is-collapsed' : 'is-expanded'}`}
      onMouseEnter={() => setIsExpanded(true)}
      onMouseLeave={() => {
        setIsExpanded(false);
        setHoveredKey(null);
      }}
    >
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
      </div>

      {!collapsed && <div className="admin-sidebar-label">WORKSPACE</div>}

      <nav className="admin-nav" aria-label="Content sections">
        {visibleNavItems.map(([key, title, Icon]) => {
          const count = Array.isArray(collections[key]) ? collections[key].length : 1;
          const active = section === key;
          const label = sectionNames[key] || title;
          const isHovered = hoveredKey === key;
          return (
            <button
              key={key}
              type="button"
              className={`admin-nav-item ${active ? 'active' : ''}`}
              onClick={() => onSelectSection(key)}
              onMouseEnter={() => setHoveredKey(key)}
              onMouseLeave={() => setHoveredKey((prev) => (prev === key ? null : prev))}
              onFocus={() => {
                setIsExpanded(true);
                setHoveredKey(key);
              }}
              onBlur={() => setHoveredKey((prev) => (prev === key ? null : prev))}
              aria-current={active ? 'page' : undefined}
              title={collapsed ? `${label} (${count})` : undefined}
            >
              <span className="admin-nav-icon-wrap" data-anim={key}>
                <SidebarNavIcon iconKey={key} FallbackIcon={Icon} isHovered={isHovered} />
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
              className={`admin-nav-item ${section === 'mailer' ? 'active' : ''}`}
              onClick={() => onSelectSection('mailer')}
              onMouseEnter={() => setHoveredKey('mailer')}
              onMouseLeave={() => setHoveredKey((prev) => (prev === 'mailer' ? null : prev))}
              onFocus={() => {
                setIsExpanded(true);
                setHoveredKey('mailer');
              }}
              onBlur={() => setHoveredKey((prev) => (prev === 'mailer' ? null : prev))}
              aria-current={section === 'mailer' ? 'page' : undefined}
              title={collapsed ? 'Mail Dispatch' : undefined}
            >
              <span className="admin-nav-icon-wrap" data-anim="mailer">
                <Mail size={17} strokeWidth={1.85} />
              </span>
              {!collapsed && <span>Mail Dispatch</span>}
            </button>
            <button
              type="button"
              className={`admin-nav-item ${section === 'access' ? 'active' : ''}`}
              onClick={() => onSelectSection('access')}
              onMouseEnter={() => setHoveredKey('access')}
              onMouseLeave={() => setHoveredKey((prev) => (prev === 'access' ? null : prev))}
              onFocus={() => {
                setIsExpanded(true);
                setHoveredKey('access');
              }}
              onBlur={() => setHoveredKey((prev) => (prev === 'access' ? null : prev))}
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
    </aside>
    </>
  );
}
