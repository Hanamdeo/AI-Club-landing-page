'use client';

import { useEffect, useState } from 'react';

let cachedPhotos = null;
let inflightRequest = null;

async function loadTeamPhotos() {
  if (cachedPhotos) return cachedPhotos;
  if (inflightRequest) return inflightRequest;

  inflightRequest = fetch('/api/team-photos')
    .then(async (res) => {
      if (!res.ok) return {};
      const data = await res.json();
      const photos = data?.photos && typeof data.photos === 'object' ? data.photos : {};
      cachedPhotos = photos;
      return photos;
    })
    .catch(() => ({}))
    .finally(() => {
      inflightRequest = null;
    });

  return inflightRequest;
}

/**
 * Fetches dynamic team member photo URLs from `/api/team-photos` once per session.
 * Gracefully falls back to an empty map if the bucket isn't configured or fails.
 */
export function useTeamPhotos() {
  const [photos, setPhotos] = useState(() => cachedPhotos || {});
  const [isLoading, setIsLoading] = useState(() => !cachedPhotos);

  useEffect(() => {
    let active = true;

    if (cachedPhotos) {
      setPhotos(cachedPhotos);
      setIsLoading(false);
      return undefined;
    }

    loadTeamPhotos().then((resolved) => {
      if (!active) return;
      setPhotos(resolved);
      setIsLoading(false);
    });

    return () => {
      active = false;
    };
  }, []);

  return { photos, isLoading };
}
