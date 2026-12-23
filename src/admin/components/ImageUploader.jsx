'use client';

import { useRef, useState } from 'react';
import { Image as ImageIcon, Loader2, Trash2, UploadCloud } from 'lucide-react';

export default function ImageUploader({
  label = 'Image',
  bucket,
  recordId,
  imageUrl,
  imagePath,
  onUploaded,
  onRemove,
}) {
  const inputRef = useRef(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');

  async function handleFile(file) {
    if (!file) return;
    setError('');
    if (!file.type.startsWith('image/')) {
      setError('Please select a valid image file (PNG, JPG, WEBP, AVIF).');
      return;
    }
    const maxBytes = bucket === 'team-photos' ? 5 * 1024 * 1024 : 8 * 1024 * 1024;
    if (file.size > maxBytes) {
      setError(`Image exceeds ${Math.round(maxBytes / (1024 * 1024))} MB limit.`);
      return;
    }

    setUploading(true);
    try {
      const presignRes = await fetch('/api/admin/upload', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          bucket,
          recordId: recordId || 'item',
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
      if (!uploadRes.ok) throw new Error('Upload to Supabase Storage failed.');

      // Clean up old file if replacing an existing Supabase-hosted image
      if (imagePath && imagePath !== presign.path) {
        fetch('/api/admin/upload', {
          method: 'DELETE',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ bucket, path: imagePath }),
        }).catch(() => {});
      }

      onUploaded({ publicUrl: presign.publicUrl, path: presign.path });
    } catch (err) {
      setError(err.message || 'Upload failed.');
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = '';
    }
  }

  async function handleRemove() {
    setError('');
    if (imagePath) {
      fetch('/api/admin/upload', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ bucket, path: imagePath }),
      }).catch(() => {});
    }
    onRemove();
  }

  return (
    <div className="admin-field admin-field-wide">
      <label>{label} · Supabase Storage ({bucket})</label>
      <div
        className="admin-uploader"
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          const file = e.dataTransfer?.files?.[0];
          if (file) handleFile(file);
        }}
      >
        {imageUrl ? (
          <div className="admin-uploader-preview">
            <img src={imageUrl} alt={label} className="admin-uploader-img" />
            <div className="admin-uploader-meta">
              <strong title={imageUrl}>{imagePath || imageUrl}</strong>
              <div className="admin-uploader-actions">
                <button
                  type="button"
                  className="admin-secondary-button"
                  onClick={() => inputRef.current?.click()}
                  disabled={uploading}
                >
                  {uploading ? <Loader2 size={13} className="admin-spin" /> : <UploadCloud size={13} />}
                  {uploading ? 'Uploading...' : 'Replace'}
                </button>
                <button
                  type="button"
                  className="admin-icon-button danger"
                  onClick={handleRemove}
                  disabled={uploading}
                  title="Remove image"
                >
                  <Trash2 size={14} />
                </button>
              </div>
            </div>
          </div>
        ) : (
          <button
            type="button"
            className="admin-uploader-drop"
            onClick={() => inputRef.current?.click()}
            disabled={uploading}
          >
            {uploading ? (
              <Loader2 size={18} className="admin-spin" />
            ) : (
              <ImageIcon size={18} />
            )}
            <span>
              {uploading ? 'Uploading directly to Supabase Storage...' : 'Click or drag & drop an image to upload'}
            </span>
            <small>PNG, JPG, WEBP, AVIF · stored in {bucket}</small>
          </button>
        )}

        <input
          ref={inputRef}
          type="file"
          accept="image/png,image/jpeg,image/webp,image/avif,image/gif"
          className="admin-uploader-input"
          onChange={(e) => handleFile(e.target.files?.[0])}
        />
      </div>
      {error && <small className="admin-uploader-error">{error}</small>}
    </div>
  );
}
