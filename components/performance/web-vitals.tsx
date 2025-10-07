'use client';

import { useEffect } from 'react';

export function WebVitals() {
  useEffect(() => {
    if (typeof window !== 'undefined') {
      // @ts-expect-error - web-vitals 包为可选依赖
      import('web-vitals')
        .then(({ onCLS, onFID, onFCP, onLCP, onTTFB }) => {
          onCLS(console.log);
          onFID(console.log);
          onFCP(console.log);
          onLCP(console.log);
          onTTFB(console.log);
        })
        .catch(() => {
          // web-vitals 包未安装，静默忽略
          console.warn('web-vitals 包未安装，性能监控已禁用');
        });
    }
  }, []);

  return null;
}
