'use client';

import { Plus, X } from 'lucide-react';
import ArticleBodyEditor from './ArticleBodyEditor';
import ImageUploader from './ImageUploader';
import MultiImageUploader from './MultiImageUploader';
import TagListInput from './TagListInput';
import { blankShape, humanize, updateAtPath } from '../lib/helpers';

const IMAGE_FIELD_FOR_SECTION = {
  events: { key: 'featuredImage', label: 'Event Banner Image' },
  gallery: { key: 'image', label: 'Gallery Photo' },
  discussions: { key: 'imageUrl', label: 'GD Cover Image' },
  team: { key: 'imageUrl', label: 'Profile Photo' },
};

export default function ContentFields({
  value,
  onChange,
  path = [],
  article = false,
  section,
  imageBucket,
  writingMode,
  setWritingMode,
}) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;

  const isRoot = path.length === 0;
  const isGalleryRoot = isRoot && section === 'gallery' && Boolean(imageBucket);
  const imgSpec = !isGalleryRoot && isRoot && imageBucket ? IMAGE_FIELD_FOR_SECTION[section] : null;

  return (
    <div className="admin-form-fields">
      {isGalleryRoot && (
        <MultiImageUploader
          label="Event Gallery Photos"
          bucket={imageBucket}
          recordId={value.id || value.eventSlug || 'gallery'}
          images={Array.isArray(value.images) ? value.images : []}
          featureUrl={value.image || ''}
          onChange={({ images: nextImages, featureUrl, featurePath }) => {
            onChange({
              ...value,
              images: nextImages,
              image: featureUrl,
              imagePath: featurePath,
            });
          }}
        />
      )}

      {imgSpec && (
        <ImageUploader
          label={imgSpec.label}
          bucket={imageBucket}
          recordId={value.id || value.slug || section}
          imageUrl={value[imgSpec.key] || ''}
          imagePath={value.imagePath || ''}
          onUploaded={({ publicUrl, path: storagePath }) => {
            onChange({
              ...value,
              [imgSpec.key]: publicUrl,
              imagePath: storagePath,
            });
          }}
          onRemove={() => {
            onChange({
              ...value,
              [imgSpec.key]: '',
              imagePath: '',
            });
          }}
        />
      )}

      {Object.entries(value)
        .filter(([key]) => {
          const hidden = ['id', 'imagePath', 'sortOrder', 'updatedAt', '_isNew', 'statusCode'];
          if (isRoot && section === 'gallery') {
            hidden.push('images', 'image');
          }
          if (isRoot && section === 'events') {
            hidden.push(
              'registrationEnabled',
              'registrationLimit',
              'registrationStart',
              'registrationEnd'
            );
          }
          return !hidden.includes(key);
        })
        .map(([key, child]) => {
          const nextPath = [...path, key];
          const label = humanize(key);

          if (article && key === 'body' && typeof child === 'string') {
            return (
              <div className="admin-field admin-field-wide" key={key}>
                <label>{label}</label>
                <ArticleBodyEditor
                  value={child}
                  onChange={(next) => onChange(updateAtPath(value, [key], next))}
                  mode={writingMode}
                  setMode={setWritingMode}
                />
              </div>
            );
          }

          if (Array.isArray(child)) {
            const primitive = child.every(
              (item) => item == null || ['string', 'number'].includes(typeof item)
            );
            if (primitive) {
              return (
                <TagListInput
                  key={key}
                  label={label}
                  values={child}
                  onChange={(nextList) => onChange(updateAtPath(value, [key], nextList))}
                  placeholder={`Type ${label.toLowerCase()} and press comma or Enter...`}
                />
              );
            }
            return (
              <div className="admin-field admin-field-wide" key={key}>
                <div className="admin-array-heading">
                  <label>{label}</label>
                  <button
                    type="button"
                    className="admin-secondary-button"
                    onClick={() => {
                      const sample = child[0] || {};
                      onChange(updateAtPath(value, [key], [...child, blankShape(sample)]));
                    }}
                  >
                    <Plus size={13} /> Add {label.toLowerCase()}
                  </button>
                </div>
                {child.map((item, index) => (
                  <div className="admin-repeat-card" key={`${key}-${index}`}>
                    <div className="admin-repeat-heading">
                      <strong>
                        {label} {index + 1}
                      </strong>
                      <button
                        type="button"
                        title={`Remove ${label.toLowerCase()}`}
                        onClick={() =>
                          onChange(
                            updateAtPath(
                              value,
                              [key],
                              child.filter((_, itemIndex) => itemIndex !== index)
                            )
                          )
                        }
                      >
                        <X size={13} />
                      </button>
                    </div>
                    <ContentFields
                      value={item}
                      path={[...nextPath, index]}
                      onChange={(updated) =>
                        onChange(
                          updateAtPath(
                            value,
                            [key],
                            child.map((existing, itemIndex) =>
                              itemIndex === index ? updated : existing
                            )
                          )
                        )
                      }
                      article={false}
                    />
                  </div>
                ))}
              </div>
            );
          }

          if (child && typeof child === 'object') {
            return (
              <fieldset className="admin-nested-fields" key={key}>
                <legend>{label}</legend>
                <ContentFields
                  value={child}
                  path={nextPath}
                  onChange={(updated) => onChange(updateAtPath(value, [key], updated))}
                  article={false}
                />
              </fieldset>
            );
          }

          if (typeof child === 'boolean') {
            const isFeatured = key === 'featured';
            return (
              <label className={`admin-checkbox-field ${isFeatured ? 'is-featured-toggle' : ''}`} key={key}>
                <input
                  type="checkbox"
                  checked={child}
                  onChange={(event) => onChange(updateAtPath(value, [key], event.target.checked))}
                />
                <span>
                  {isFeatured ? 'Featured on Facility Page' : label}
                </span>
              </label>
            );
          }

          const isLong =
            /description|summary|excerpt|body|bio|abstract|focus|content|prerequisite|mission|vision|details|quote/i.test(
              key
            );
          const isDate = /^(date|endDate|publishDate|publishedDate|expiresAt)$/i.test(key);
          const isLink = /url|github|linkedin|website|image/i.test(key);
          const isEmail = /email/i.test(key);
          const isStatus = /^(status|registrationStatus)$/i.test(key);
          const stringValue = child == null ? '' : String(child);
          const statusPresets =
            key === 'registrationStatus'
              ? ['open', 'closed', 'waitlist']
              : section === 'events' && key === 'status'
                ? ['upcoming', 'open', 'past', 'cancelled', 'closed']
                : [
                    'draft',
                    'published',
                    'archived',
                    'upcoming',
                    'past',
                    'active',
                    'expired',
                    'open',
                    'closed',
                    'waitlist',
                  ];
          const options = isStatus
            ? [...new Set([stringValue, ...statusPresets].filter(Boolean))]
            : [];

          return (
            <div className={`admin-field ${isLong ? 'admin-field-wide' : ''}`} key={key}>
              <label htmlFor={`field-${nextPath.join('-')}`}>{label}</label>
              {isLong ? (
                <textarea
                  id={`field-${nextPath.join('-')}`}
                  className="admin-simple-textarea"
                  value={stringValue}
                  onChange={(event) => onChange(updateAtPath(value, [key], event.target.value))}
                  placeholder={`Write ${label.toLowerCase()}...`}
                />
              ) : isStatus ? (
                <select
                  id={`field-${nextPath.join('-')}`}
                  value={stringValue}
                  onChange={(event) => onChange(updateAtPath(value, [key], event.target.value))}
                >
                  {options.map((option) => (
                    <option key={option} value={option}>
                      {humanize(option)}
                    </option>
                  ))}
                </select>
              ) : (
                <input
                  id={`field-${nextPath.join('-')}`}
                  type={
                    isDate
                      ? 'date'
                      : isEmail
                        ? 'email'
                        : isLink
                          ? 'url'
                          : typeof child === 'number'
                            ? 'number'
                            : 'text'
                  }
                  value={stringValue}
                  onChange={(event) =>
                    onChange(
                      updateAtPath(
                        value,
                        [key],
                        typeof child === 'number'
                          ? Number(event.target.value)
                          : key === 'registrationUrl'
                            ? event.target.value.trim()
                            : event.target.value
                      )
                    )
                  }
                  placeholder={
                    key === 'slug'
                      ? 'Leave blank to create from the title'
                      : key === 'registrationUrl'
                        ? 'https://forms.gle/...'
                        : `Enter ${label.toLowerCase()}`
                  }
                />
              )}
            </div>
          );
        })}
    </div>
  );
}
