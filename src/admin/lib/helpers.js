export const labelFor = (item, index) =>
  item?.title ||
  item?.topic ||
  item?.headline ||
  item?.name ||
  (String(item?.id || '').startsWith('new-') ? 'New item' : item?.id) ||
  `Record ${index + 1}`;

export const metaForItem = (item) => {
  const baseBadge = item?.category || item?.status || item?.domain || null;
  let badge = baseBadge;
  if (item?.registrationStatus && item?.category) {
    const lifecycle =
      item?.status && ['past', 'cancelled', 'closed'].includes(String(item.status).toLowerCase())
        ? String(item.status).toUpperCase()
        : String(item.registrationStatus).toUpperCase();
    badge = `${item.category} · ${lifecycle}`;
  }
  const sub =
    item?.date ||
    item?.publishDate ||
    item?.role ||
    item?.department ||
    item?.id ||
    'Club profile';
  return { badge, sub };
};

export const clone = (value) => JSON.parse(JSON.stringify(value));

export const humanize = (key) =>
  key
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/[_-]/g, ' ')
    .replace(/\b\w/g, (letter) => letter.toUpperCase());

export const slugify = (value) =>
  String(value || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

export function blankShape(value) {
  if (Array.isArray(value)) {
    return value.length && value.some((item) => item && typeof item === 'object')
      ? [blankShape(value[0])]
      : [];
  }
  if (value && typeof value === 'object') {
    return Object.fromEntries(
      Object.entries(value).map(([key, child]) => [key, blankShape(child)])
    );
  }
  if (typeof value === 'boolean') return false;
  if (typeof value === 'number') return 0;
  return '';
}

export function blankRecord(source, section) {
  const result = blankShape(source || {});
  result.id = `new-${section}-${Date.now()}`;
  return result;
}

export function updateAtPath(source, path, value) {
  const next = clone(source);
  let target = next;
  for (let index = 0; index < path.length - 1; index += 1) {
    target = target[path[index]];
  }
  target[path[path.length - 1]] = value;
  return next;
}
