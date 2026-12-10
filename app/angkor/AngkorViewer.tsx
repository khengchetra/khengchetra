'use client';

import { useState } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';

const AngkorScene = dynamic(() => import('@/components/AngkorScene'), {
  ssr: false,
  loading: () => <div className="absolute inset-0 bg-black" />,
});

export default function AngkorViewer() {
  const [hint, setHint] = useState(false);

  return (
    <main className="fixed inset-0 bg-black text-white">
      <AngkorScene className="absolute inset-0" onHint={setHint} />

      <Link
        href="/"
        className="absolute top-4 left-4 z-10 rounded-full khmer-nav px-4 py-2 text-sm font-medium text-amber-100 hover:text-white"
      >
        ← Back
      </Link>

      <p
        className={`absolute bottom-6 left-1/2 -translate-x-1/2 z-10 text-xs sm:text-sm text-white/80 pointer-events-none transition-opacity duration-[2000ms] [text-shadow:0_1px_6px_rgba(0,0,0,0.7)] ${
          hint ? 'opacity-100' : 'opacity-0'
        }`}
      >
        Drag to orbit · Scroll to zoom
      </p>
    </main>
  );
}
