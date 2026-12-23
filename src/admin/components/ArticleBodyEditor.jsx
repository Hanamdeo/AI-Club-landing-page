'use client';

function inlineMarkdown(text) {
  return String(text)
    .split(/(\*\*[^*]+\*\*|`[^`]+`|\*[^*]+\*)/g)
    .map((part, index) => {
      if (part.startsWith('**') && part.endsWith('**')) {
        return <strong key={index}>{part.slice(2, -2)}</strong>;
      }
      if (part.startsWith('`') && part.endsWith('`')) {
        return <code key={index}>{part.slice(1, -1)}</code>;
      }
      if (part.startsWith('*') && part.endsWith('*')) {
        return <em key={index}>{part.slice(1, -1)}</em>;
      }
      return part;
    });
}

function MarkdownPreview({ value }) {
  const blocks = String(value || '')
    .trim()
    .split(/\n\s*\n/)
    .filter(Boolean);

  if (!blocks.length) {
    return <p className="admin-preview-empty">Your article preview will appear here.</p>;
  }

  return (
    <div className="admin-markdown-preview">
      {blocks.map((block, index) => {
        const heading = block.match(/^(#{1,3})\s+(.+)$/);
        if (heading) {
          const Tag = `h${heading[1].length + 1}`;
          return <Tag key={index}>{inlineMarkdown(heading[2])}</Tag>;
        }
        if (/^```/.test(block)) {
          return (
            <pre key={index}>
              <code>{block.replace(/^```[^\n]*\n?/, '').replace(/\n?```$/, '')}</code>
            </pre>
          );
        }
        const lines = block.split('\n');
        if (lines.every((line) => /^\s*[-*]\s+/.test(line))) {
          return (
            <ul key={index}>
              {lines.map((line, lineIndex) => (
                <li key={lineIndex}>{inlineMarkdown(line.replace(/^\s*[-*]\s+/, ''))}</li>
              ))}
            </ul>
          );
        }
        return (
          <p key={index}>
            {lines.map((line, lineIndex) => (
              <span key={lineIndex}>
                {lineIndex > 0 && <br />}
                {inlineMarkdown(line)}
              </span>
            ))}
          </p>
        );
      })}
    </div>
  );
}

export default function ArticleBodyEditor({ value, onChange, mode, setMode }) {
  return (
    <div className={`admin-article-workbench mode-${mode}`}>
      <div className="admin-article-toolbar">
        <div className="admin-writing-modes">
          {[
            ['write', 'Write'],
            ['split', 'Split'],
            ['preview', 'Preview'],
          ].map(([key, label]) => (
            <button
              key={key}
              type="button"
              className={mode === key ? 'active' : ''}
              onClick={() => setMode(key)}
            >
              {label}
            </button>
          ))}
        </div>
        <span>Markdown supported</span>
      </div>
      <div className="admin-article-panes">
        {mode !== 'preview' && (
          <textarea
            value={value || ''}
            onChange={(event) => onChange(event.target.value)}
            placeholder={'# Introduction\n\nWrite your article here. Use **bold**, headings, and lists.'}
            aria-label="Article body in Markdown"
          />
        )}
        {mode !== 'write' && (
          <div className="admin-article-preview">
            <MarkdownPreview value={value} />
          </div>
        )}
      </div>
      {mode === 'write' && (
        <div className="admin-writing-hint">
          Tip: start a line with <code>#</code> for a heading, or <code>-</code> for a list.
        </div>
      )}
    </div>
  );
}
