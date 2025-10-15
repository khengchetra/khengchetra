"use client";

import { useEffect, useState } from "react";

export default function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [isDark, setIsDark] = useState<boolean | null>(null);
  const [splash, setSplash] = useState(true);

  useEffect(() => {
    // initial theme from prefers-color-scheme
    const prefersDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
    const stored = localStorage.getItem('theme');
    const dark = stored ? stored === 'dark' : prefersDark;
    setIsDark(dark);
    if (dark) document.documentElement.classList.add('dark');
    else document.documentElement.classList.remove('dark');

    // auto hide splash after short delay
    const t = setTimeout(() => setSplash(false), 1800);
    return () => clearTimeout(t);
  }, []);

  useEffect(() => {
    if (isDark === null) return;
    if (isDark) document.documentElement.classList.add('dark');
    else document.documentElement.classList.remove('dark');
    localStorage.setItem('theme', isDark ? 'dark' : 'light');
  }, [isDark]);

  return (
    <div className="min-h-screen">
      {splash && (
        <div className="splash" onClick={() => setSplash(false)}>
          {/* Replace /angkor-wat.gif in public with your Khmer Angkor GIF */}
          <img src="/angkor-wat.gif" alt="Angkor Wat splash" />
        </div>
      )}

      {/* small top bar for name and theme toggle */}
      <header className="fixed top-6 left-1/2 -translate-x-1/2 z-40 flex items-center gap-4 px-4 py-2 rounded-full bg-white/6 dark:bg-black/20 backdrop-blur-md border border-white/6">
        <div className="text-sm font-medium">Your Name — Web Developer</div>
        <div className="ml-3 flex items-center gap-3">
          <button
            aria-label="toggle theme"
            onClick={() => setIsDark((v) => !v)}
            className="p-2 rounded-full icon-glow bg-white/6 dark:bg-black/30"
          >
            {isDark ? '🌙' : '☀️'}
          </button>
        </div>
      </header>

      <main className="pt-28">{children}</main>
    </div>
  );
}
