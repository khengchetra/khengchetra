'use client';

import { useEffect } from 'react';

/**
 * The site is designed as a single dark, glassmorphic theme, so this
 * provider's only job is to guarantee the `dark` class is present on
 * <html> (enables any `dark:` variants used across the UI) before
 * anything else renders.
 */
export default function ThemeProvider({ children }: { children: React.ReactNode }) {
  useEffect(() => {
    document.documentElement.classList.add('dark');
  }, []);

  return <>{children}</>;
}
