'use client';

import React, { useEffect, useState } from 'react';
import Image from 'next/image';

function canUseNextImage(src) {
  if (typeof src !== 'string' || !src) return false;
  if (src.startsWith('/')) return true;
  try {
    const { protocol, hostname } = new URL(src);
    return (
      protocol === 'https:' &&
      (hostname === 'supabase.co' || hostname.endsWith('.supabase.co'))
    );
  } catch {
    return false;
  }
}

/**
 * Renders a member profile photo from a dynamic URL (via Next.js Image Optimization
 * for local and Supabase Storage URLs) and cleanly falls back to the member's
 * initials if no photo is available or if loading fails.
 */
export default function MemberPhoto({
  src,
  name,
  initials,
  imgClassName = 'w-full h-full object-cover',
  fallbackClassName = 'w-full h-full flex items-center justify-center font-barlow-condensed font-bold text-white select-none',
  loading = 'lazy',
  draggable = false,
  sizes = '(max-width: 640px) 144px, 160px',
  quality = 80,
}) {
  const [hasError, setHasError] = useState(false);

  useEffect(() => {
    setHasError(false);
  }, [src]);

  if (!src || hasError) {
    return (
      <div className={fallbackClassName} role="img" aria-label={name}>
        <span>{initials}</span>
      </div>
    );
  }

  if (canUseNextImage(src)) {
    return (
      <div className="relative w-full h-full">
        <Image
          src={src}
          alt={name}
          fill
          sizes={sizes}
          quality={quality}
          loading={loading}
          draggable={draggable}
          onError={() => setHasError(true)}
          className={imgClassName}
        />
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={name}
      draggable={draggable}
      loading={loading}
      onError={() => setHasError(true)}
      className={imgClassName}
    />
  );
}
