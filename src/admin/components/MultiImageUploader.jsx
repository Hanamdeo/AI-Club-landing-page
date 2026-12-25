'use client';

import { useRef, useState } from 'react';
import { Image as ImageIcon, Loader2, Star, Trash2, UploadCloud } from 'lucide-react';

export default function MultiImageUploader({
  label = 'Event Photos',
  bucket,
  recordId,
  images = [],
  featureUrl = '',
  onChange,
}) {
  const inputRef = useRef(null);
  const [uploadingCount, setUploadingCount] = useState(0);
  const [error, setError] = useState('');

  async function uploadSingleFile(file) {
    if (!file.type.startsWith('image/')) {
      throw new Error(`${file.name}: not a valid image file.`);
    }
    const maxBytes = 8 * 1024 * 1024;
    if (file.size > maxBytes) {
      throw new Error(`${file.name}: exceeds 8 MB limit.`);
    }

    const presignRes = await fetch('/api/admin/upload', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        bucket,
        recordId: recordId || 'gallery-event',
        filename: file.name,
        contentType: file.type,
      }),
    });
    const presign = await presignRes.json();
    if (!presignRes.ok) throw new Error(presign.error || 'Could not start upload.');

    const uploadRes = await fetch(presign.signedUrl, {
      method: 'PUT',
      headers: { 'Content-Type': file.type },
      body: file,
    });
    if (!uploadRes.ok) throw new Error(`Upload failed for ${file.name}.`);

    return { url: presign.publicUrl, path: presign.path };
  }

  async function handleFiles(fileList) {
    const files = Array.from(fileList || []).filter(Boolean);
    if (files.length === 0) return;

    setError('');
    setUploadingCount(files.length);

    const uploaded = [];
    const errors = [];

    for (const file of files) {
      try {
        const item = await uploadSingleFile(file);
        uploaded.push(item);
      } catch (err) {
        errors.push(err.message || 'Upload failed.');
      } finally {
        setUploadingCount((c) => Math.max(0, c - 1));
      }
    }

    if (uploaded.length > 0) {
      const nextImages = [...images, ...uploaded];
      const nextFeature = featureUrl || uploaded[0].url;
      const featureObj = nextImages.find((img) => img.url === nextFeature) || uploaded[0];
      onChange({
        images: nextImages,
        featureUrl: featureObj.url,
        featurePath: featureObj.path || '',
      });
    }

    if (errors.length > 0) {
      setError(errors.join(' '));
    }

    if (inputRef.current) inputRef.current.value = '';
  }

  function handleSetFeature(img) {
    onChange({
      images,
      featureUrl: img.url,
      featurePath: img.path || '',
    });
  }

  function handleRemove(index) {
    const target = images[index];
    if (target?.path) {
      fetch('/api/admin/upload', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ bucket, path: target.path }),
      }).catch(() => {});
    }

    const nextImages = images.filter((_, i) => i !== index);
    let nextFeatureUrl = featureUrl;
    let nextFeaturePath = '';

    if (target?.url === featureUrl) {
      nextFeatureUrl = nextImages[0]?.url || '';
      nextFeaturePath = nextImages[0]?.path || '';
    } else {
      const existingFeature = nextImages.find((img) => img.url === featureUrl);
      nextFeaturePath = existingFeature?.path || '';
    }

    onChange({
      images: nextImages,
      featureUrl: nextFeatureUrl,
      featurePath: nextFeaturePath,
    });
  }

  const uploading = uploadingCount > 0;

  return (
    <div className="admin-field admin-field-wide">
      <label>
        {label} ({images.length}) · Supabase Storage ({bucket})
      </label>

      <div
        className="admin-uploader"
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          if (e.dataTransfer?.files?.length) handleFiles(e.dataTransfer.files);
        }}
      >
        <button
          type="button"
          className="admin-uploader-drop"
          onClick={() => inputRef.current?.click()}
          disabled={uploading}
        >
          {uploading ? (
            <Loader2 size={20} className="admin-spin" />
          ) : (
            <UploadCloud size={20} />
          )}
          <span>
            {uploading
              ? `Uploading ${uploadingCount} image${uploadingCount > 1 ? 's' : ''} to Supabase...`
              : 'Click or drag & drop multiple event photos here'}
          </span>
          <small>
            Bulk upload supported · PNG, JPG, WEBP, AVIF up to 8 MB each · Select a feature image below
          </small>
        </button>

        {images.length > 0 && (
          <div className="admin-multi-grid">
            {images.map((img, index) => {
              const isFeature = img.url === featureUrl;
              return (
                <div
                  key={img.path || `${img.url}-${index}`}
                  className={`admin-multi-card${isFeature ? ' is-feature' : ''}`}
                >
                  <img src={img.url} alt={`Event photo ${index + 1}`} className="admin-multi-img" />
                  {isFeature && (
                    <span className="admin-multi-badge">
                      <Star size={10} fill="currentColor" /> Feature
                    </span>
                  )}
                  <div className="admin-multi-actions">
                    {!isFeature && (
                      <button
                        type="button"
                        className="admin-secondary-button"
                        onClick={() => handleSetFeature(img)}
                        title="Use as event card feature image"
                      >
                        <ImageIcon size={12} /> Set Feature
                      </button>
                    )}
                    <button
                      type="button"
                      className="admin-icon-button danger"
                      onClick={() => handleRemove(index)}
                      title="Delete photo"
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        <input
          ref={inputRef}
          type="file"
          accept="image/*"
          multiple
          className="admin-uploader-input"
          onChange={(e) => handleFiles(e.target.files)}
        />
      </div>

      {error && <span className="admin-uploader-error">{error}</span>}
    </div>
  );
}
