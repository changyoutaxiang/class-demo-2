'use client';

import { useEffect } from 'react';

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  useEffect(() => {
    // 强制使用深色主题
    const root = document.documentElement;
    root.classList.add('dark');
  }, []);

  return <>{children}</>;
}