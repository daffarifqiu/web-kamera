'use client';

import { useEffect, useState } from 'react';
import type { KumaLocale } from './kuma-copy';

const LOCALE_COOKIE = 'kuma_locale';

export function useKumaLocale(initialLocale: KumaLocale = 'id') {
  const [locale, setLocale] = useState<KumaLocale>(initialLocale);

  useEffect(() => {
    try {
      const match = document.cookie.match(/(?:^|;\s*)kuma_locale=(id|en)(?:;|$)/i);
      if (match && (match[1] === 'id' || match[1] === 'en')) {
        setLocale(match[1]);
      }
    } catch {
      // Abaikan jika cookie tidak dapat dibaca
    }
  }, []);

  const updateLocale = (next: KumaLocale) => {
    setLocale(next);
    try {
      document.cookie = `${LOCALE_COOKIE}=${next}; path=/; max-age=31536000; samesite=lax`;
      window.localStorage.setItem(LOCALE_COOKIE, next);
    } catch {
      // Abaikan pada mode penyimpanan terbatas
    }
  };

  return { locale, setLocale: updateLocale };
}