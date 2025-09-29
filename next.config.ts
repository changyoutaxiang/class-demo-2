import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // 基础配置
  typescript: {
    ignoreBuildErrors: true,
  },
  eslint: {
    ignoreDuringBuilds: true,
  },

  // 暂时禁用实验性功能以确保Vercel部署成功
  // experimental: {
  //   optimizePackageImports: [
  //     'lucide-react',
  //     '@radix-ui/react-dialog',
  //     '@radix-ui/react-dropdown-menu',
  //     '@radix-ui/react-select',
  //     '@radix-ui/react-tabs',
  //     '@radix-ui/react-tooltip',
  //     'recharts',
  //     '@dnd-kit/core',
  //     '@dnd-kit/sortable',
  //   ],
  //   webVitalsAttribution: ['CLS', 'LCP'],
  // },

  // 编译器优化
  compiler: {
    // 生产环境移除console
    removeConsole: process.env.NODE_ENV === 'production' ? {
      exclude: ['error', 'warn']
    } : false,
  },

  // 图片优化
  images: {
    formats: ['image/webp', 'image/avif'],
    deviceSizes: [640, 750, 828, 1080, 1200, 1920],
    imageSizes: [16, 32, 48, 64, 96, 128, 256, 384],
  },

  // 简化的Webpack配置，确保Vercel兼容性
  webpack: (config) => {
    return config;
  },
};

export default nextConfig;
