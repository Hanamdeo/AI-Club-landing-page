'use client';

import React, { createContext, useContext, useMemo } from 'react';
import { setLiveContentSnapshot } from '@/lib/contentSelectors';

const ContentContext = createContext({
  collections: null,
  getCollection: (_name, fallback) => fallback,
  getFeatured: (_name, fallback = []) => fallback.filter((item) => Boolean(item?.featured)),
});

export default function ContentProvider({ initialCollections = null, children }) {
  // Synchronously prime selector snapshot so SSR and first client paint match with live Supabase data
  if (initialCollections) {
    setLiveContentSnapshot(initialCollections);
  }

  const value = useMemo(
    () => ({
      collections: initialCollections,
      getCollection(name, fallback) {
        if (initialCollections && initialCollections[name] !== undefined) {
          return initialCollections[name];
        }
        return fallback;
      },
      getFeatured(name, fallback = []) {
        const list =
          initialCollections && Array.isArray(initialCollections[name])
            ? initialCollections[name]
            : fallback;
        return list.filter((item) => Boolean(item?.featured));
      },
    }),
    [initialCollections]
  );

  return <ContentContext.Provider value={value}>{children}</ContentContext.Provider>;
}

export function useLiveContent() {
  return useContext(ContentContext);
}
