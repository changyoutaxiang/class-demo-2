import type { NextConfig } from "next";
import bundleAnalyzer from '@next/bundle-analyzer';

// Bundle Analyzer 配置
const withBundleAnalyzer = bundleAnalyzer({
  enabled: process.env.ANALYZE === 'true',
});

const nextConfig: NextConfig = {
  // 基础配置
  typescript: {
    ignoreBuildErrors: false, // ✅ 已启用类型检查 - 任务5 (2025-10-06)
  },
  eslint: {
    ignoreDuringBuilds: true, // ✅ 允许 ESLint 警告存在，不阻塞构建
  },

  // ✅ 启用包导入优化 - 性能优化阶段一
  experimental: {
    optimizePackageImports: process.env.NODE_ENV === 'production' ? [
      // UI组件库
      'lucide-react',
      '@radix-ui/react-dialog',
      '@radix-ui/react-dropdown-menu',
      '@radix-ui/react-select',
      '@radix-ui/react-tabs',
      '@radix-ui/react-tooltip',
      '@radix-ui/react-popover',
      '@radix-ui/react-scroll-area',
      '@radix-ui/react-avatar',
      '@radix-ui/react-checkbox',
      '@radix-ui/react-label',
      '@radix-ui/react-radio-group',
      '@radix-ui/react-separator',
      '@radix-ui/react-switch',
      '@radix-ui/react-slot',
      '@radix-ui/react-progress',
      '@radix-ui/react-collapsible',

      // 其他大型库
      // 注意：@dnd-kit 与 optimizePackageImports 不兼容，已移除
      // 注意：以下 markdown 相关库已移除,改用懒加载优化:
      // - react-markdown (LazyMarkdownPreview 懒加载)
      // - remark-gfm (作为 react-markdown 依赖)
      // - rehype-highlight (作为 react-markdown 依赖)
      // 注意：@tiptap/* 库未添加到此列表(不兼容 optimizePackageImports)
      // - 通过 LazyTiptapEditor 懒加载优化
      'zustand',
    ] : undefined,

    // 启用 Web Vitals 监控
    webVitalsAttribution: ['CLS', 'LCP', 'FID', 'FCP', 'TTFB'],
  },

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
    minimumCacheTTL: 60,
  },

  // 生产环境禁用 source maps
  productionBrowserSourceMaps: false,

  // 启用压缩
  compress: true,

  // 移除 X-Powered-By header
  poweredByHeader: false,

  // 简化的 headers 配置（移除MIME类型覆盖以避免Vercel冲突）
  async headers() {
    return [
      // Next.js静态资源缓存
      {
        source: '/_next/static/:path*',
        headers: [
          {
            key: 'Cache-Control',
            value: 'public, max-age=31536000, immutable',
          },
        ],
      },
      // CSS 文件确保正确的 MIME type
      {
        source: '/_next/static/css/:path*.css',
        headers: [
          {
            key: 'Content-Type',
            value: 'text/css; charset=utf-8',
          },
          {
            key: 'X-Content-Type-Options',
            value: 'nosniff',
          },
        ],
      },
      // JavaScript 文件确保正确的 MIME type
      {
        source: '/_next/static/chunks/:path*.js',
        headers: [
          {
            key: 'Content-Type',
            value: 'application/javascript; charset=utf-8',
          },
          {
            key: 'X-Content-Type-Options',
            value: 'nosniff',
          },
        ],
      },
      // 全局安全头部
      {
        source: '/:path*',
        headers: [
          ...(
            process.env.NODE_ENV === 'production'
              ? [{ key: 'X-Frame-Options', value: 'DENY' }]
              : []
          ),
          {
            key: 'X-Content-Type-Options',
            value: 'nosniff',
          },
          {
            key: 'Referrer-Policy',
            value: 'strict-origin-when-cross-origin',
          },
        ],
      },
    ];
  },

  // 优化的Webpack配置 - 性能优化阶段二
  webpack: (config, { isServer }) => {
    // 配置tiktoken的wasm文件
    if (isServer) {
      config.resolve.fallback = {
        ...config.resolve.fallback,
        fs: false,
      };
    }

    // 配置.wasm文件的加载
    config.experiments = {
      ...config.experiments,
      asyncWebAssembly: true,
      layers: true,
    };

    // ✅ 客户端代码分割优化 - 减少chunk数量
    if (!isServer && process.env.NODE_ENV === 'production') {
      config.optimization = {
        ...config.optimization,
        splitChunks: {
          chunks: 'all',
          cacheGroups: {
            // 禁用默认分组
            default: false,
            defaultVendors: false,

            // 核心框架代码 (React, Next.js等)
            framework: {
              name: 'framework',
              test: /[\\/]node_modules[\\/](react|react-dom|scheduler|next)[\\/]/,
              priority: 40,
              enforce: true,
              reuseExistingChunk: true,
            },

            // UI组件库 (shadcn/ui, Radix UI等)
            ui: {
              name: 'ui-components',
              test: /[\\/]node_modules[\\/](@radix-ui|class-variance-authority|clsx|tailwind-merge|lucide-react|react-hook-form|sonner|next-themes)[\\/]/,
              priority: 30,
              enforce: true,
              reuseExistingChunk: true,
            },

            // 代码编辑器 (monaco-editor体积很大,单独分组)
            editor: {
              name: 'editor',
              test: /[\\/]node_modules[\\/](@monaco-editor|monaco-editor)[\\/]/,
              priority: 28,
              enforce: true,
              reuseExistingChunk: true,
            },

            // 大型第三方库
            // 注意: 不包含 markdown 相关库,它们通过 dynamic() 懒加载:
            // - @tiptap/* → LazyTiptapEditor (编辑器核心)
            // - react-markdown, remark-gfm, rehype-highlight → LazyMarkdownPreview (渲染引擎)
            // - lowlight, highlight.js → LazyTiptapEditor (代码高亮)
            // 这样可以减少初始 bundle 大小,只在需要时加载
            libs: {
              name: 'libs',
              test: /[\\/]node_modules[\\/](date-fns|zustand|recharts|html2canvas|jspdf|exceljs)[\\/]/,
              priority: 25,
              enforce: true,
              reuseExistingChunk: true,
            },

            // DnD Kit 组件库 (单独处理，避免代码分割问题)
            dndkit: {
              name: 'dndkit',
              test: /[\\/]node_modules[\\/]@dnd-kit[\\/]/,
              priority: 22,
              enforce: true,
              reuseExistingChunk: true,
            },

            // 其他node_modules依赖
            vendor: {
              name: 'vendor',
              test: /[\\/]node_modules[\\/]/,
              priority: 20,
              enforce: true,
              reuseExistingChunk: true,
              minSize: 30000,    // 30KB - 避免过小的chunk
              maxSize: 2000000,  // 2MB - 平衡包大小和请求数
              // 目标: 将30+小文件合并为3-5个中等大小的chunk
            },

            // 共享组件代码 (被3次以上引用且大于20KB)
            common: {
              name: 'common',
              minChunks: 3, // 提高到3次,减少common体积
              minSize: 20000, // 至少20KB才打包
              priority: 10,
              reuseExistingChunk: true,
              enforce: true,
            },
          },
        },
      };

      // 添加性能预算监控
      if (process.env.NODE_ENV === 'production') {
        config.performance = {
          maxAssetSize: 2000000, // 单个文件2MB警告 (与vendor maxSize一致)
          maxEntrypointSize: 3000000, // 入口文件3MB警告
          hints: 'warning',
        };
      }
    }

    return config;
  },
};

export default withBundleAnalyzer(nextConfig);
