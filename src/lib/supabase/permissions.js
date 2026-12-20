export const ALL_SECTION_KEYS = [
  'events',
  'projects',
  'team',
  'discussions',
  'research',
  'compute',
  'news',
  'announcements',
  'blog',
  'about',
  'gallery',
];

export const PERMISSION_DEFS = [
  { key: 'can_create', label: 'Create items' },
  { key: 'can_edit', label: 'Edit items' },
  { key: 'can_delete', label: 'Delete items' },
  { key: 'can_feature', label: 'Feature on Facility' },
  { key: 'can_upload', label: 'Upload images' },
  { key: 'can_manage_users', label: 'Manage users & roles' },
];

export const ROLE_PRESETS = {
  superadmin: {
    label: 'Superadmin',
    description: 'Full access to all content, images, and user permissions.',
    permissions: {
      can_create: true,
      can_edit: true,
      can_delete: true,
      can_feature: true,
      can_upload: true,
      can_manage_users: true,
    },
  },
  admin: {
    label: 'Admin',
    description: 'Create, edit, delete, feature, and upload across allowed sections.',
    permissions: {
      can_create: true,
      can_edit: true,
      can_delete: true,
      can_feature: true,
      can_upload: true,
      can_manage_users: false,
    },
  },
  editor: {
    label: 'Editor',
    description: 'Create, edit, and upload content without deleting or managing users.',
    permissions: {
      can_create: true,
      can_edit: true,
      can_delete: false,
      can_feature: false,
      can_upload: true,
      can_manage_users: false,
    },
  },
  viewer: {
    label: 'Viewer',
    description: 'Read-only access to view records inside the admin panel.',
    permissions: {
      can_create: false,
      can_edit: false,
      can_delete: false,
      can_feature: false,
      can_upload: false,
      can_manage_users: false,
    },
  },
};

export const ALLOWED_ROLES = new Set(Object.keys(ROLE_PRESETS));

export function normalizePermissions(role, rawPermissions) {
  const base = ROLE_PRESETS[role]?.permissions || ROLE_PRESETS.viewer.permissions;
  if (role === 'superadmin') {
    return { ...ROLE_PRESETS.superadmin.permissions };
  }
  const merged = { ...base };
  if (rawPermissions && typeof rawPermissions === 'object') {
    for (const def of PERMISSION_DEFS) {
      if (typeof rawPermissions[def.key] === 'boolean') {
        merged[def.key] = rawPermissions[def.key];
      }
    }
  }
  return merged;
}

export function normalizeAllowedSections(raw) {
  if (!Array.isArray(raw)) return [];
  const valid = new Set(ALL_SECTION_KEYS);
  return [...new Set(raw.filter((s) => valid.has(s)))];
}

export function hasPermission(adminRecord, permissionKey, section = null) {
  if (!adminRecord) return false;
  if (adminRecord.role === 'superadmin') return true;

  const perms = normalizePermissions(adminRecord.role, adminRecord.permissions);
  if (!perms[permissionKey]) return false;

  if (section) {
    const allowed = normalizeAllowedSections(adminRecord.allowed_sections);
    if (allowed.length > 0 && !allowed.includes(section)) {
      return false;
    }
  }
  return true;
}

export function isSectionAllowed(adminRecord, section) {
  if (!adminRecord) return false;
  if (adminRecord.role === 'superadmin') return true;
  const allowed = normalizeAllowedSections(adminRecord.allowed_sections);
  return allowed.length === 0 || allowed.includes(section);
}
