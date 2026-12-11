'use client';

import React, { useEffect, useState } from 'react';

/**
 * Renders a member profile photo from a dynamic URL and cleanly falls back
 * to the member's initials if no photo is available or if loading fails.
 */
export default function MemberPhoto({
  src,
  name,
  initials,
  imgClassName = 'w-full h-full object-cover',
  fallbackClassName = 'w-full h-full flex items-center justify-center font-barlow-condensed font-bold text-white select-none',
  loading = 'lazy',
  draggable = false,
}) {
  const [hasError, setHasError] = useState(false);

  useEffect(() => {
    setHasError(false);
  }, [src]);

  if (!src || hasError) {
    return (
      <div className={fallbackClassName} aria-label={name}>
        <span>{initials}</span>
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
