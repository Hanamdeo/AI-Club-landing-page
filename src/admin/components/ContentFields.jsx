'use client';

import { Plus, X } from 'lucide-react';
import ArticleBodyEditor from './ArticleBodyEditor';
import { blankShape, humanize, updateAtPath } from '../lib/helpers';

export default function ContentFields({
  value,
  onChange,
  path = [],
  article = false,
  writingMode,
  setWritingMode,
}) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;

  return (
    <div className="admin-form-fields">
      {Object.entries(value)
        .filter(([key]) => key !== 'id')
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
                <div className="admin-field admin-field-wide" key={key}>
                  <label>{label}</label>
                  <textarea
                    className="admin-simple-textarea list-input"
                    value={child.join('\n')}
                    onChange={(event) =>
                      onChange(
                        updateAtPath(
                          value,
                          [key],
                          event.target.value
                            .split(/[\n,]/)
                            .map((item) => item.trim())
                            .filter(Boolean)
                        )
                      )
                    }
                    placeholder="Add one item per line"
                  />
                  <small>Enter one item per line.</small>
                </div>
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
            return (
              <label className="admin-checkbox-field" key={key}>
                <input
                  type="checkbox"
                  checked={child}
                  onChange={(event) => onChange(updateAtPath(value, [key], event.target.checked))}
                />
                <span>{label}</span>
              </label>
            );
          }

          const isLong =
            /description|summary|excerpt|body|bio|abstract|focus|content|prerequisite|mission|vision|details|quote/i.test(
              key
            );
          const isDate = /^(date|endDate|publishDate|publishedDate|expiresAt)$/i.test(key);
          const isLink = /url|github|linkedin|website/i.test(key);
          const isEmail = /email/i.test(key);
          const isStatus = /^(status|statusCode|registrationStatus)$/i.test(key);
          const stringValue = child == null ? '' : String(child);
          const options = isStatus
            ? [
                ...new Set(
                  [
                    stringValue,
                    'draft',
                    'published',
                    'archived',
                    'upcoming',
                    'past',
                    'open',
                    'closed',
                    'waitlist',
                  ].filter(Boolean)
                ),
              ]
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
                          : event.target.value
                      )
                    )
                  }
                  placeholder={
                    key === 'slug'
                      ? 'Leave blank to create from the title'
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
