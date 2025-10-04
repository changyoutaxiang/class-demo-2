import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // 基础配置
  typescript: {
    ignoreBuildErrors: true,
  },
  eslint: {
    ignoreDuringBuilds: true,
  },

  // ✅ 启用包导入优化 - 性能优化阶段一
  experimental: {
    optimizePackageImports: [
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
      '@dnd-kit/core',
      '@dnd-kit/sortable',
      '@dnd-kit/utilities',
      'date-fns',
      'zustand',
      'react-markdown',
      'remark-gfm',
      'rehype-highlight',
    ],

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

  // 🔧 修复MIME类型问题：确保静态资源使用正确的Content-Type
  async headers() {
    return [
      // ===== 优先级1: Next.js构建资源（优先匹配，防止被覆盖） =====
      {
        // Next.js静态资源目录（带hash的不可变资源）
        source: '/_next/static/:path*',
        headers: [
          {
            key: 'Cache-Control',
            value: 'public, max-age=31536000, immutable',
          },
          {
            key: 'X-Content-Type-Options',
            value: 'nosniff',
          },
        ],
      },

      // ===== 优先级2: 静态文件MIME类型修复（排除_next目录） =====
      {
        // CSS文件（排除_next目录，避免冲突）
        source: '/:path((?!_next).*).css',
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
      {
        // JavaScript文件（排除_next目录）
        source: '/:path((?!_next).*).js',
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
      {
        // WebAssembly文件（用于tiktoken等）
        source: '/:path*.wasm',
        headers: [
          {
            key: 'Content-Type',
            value: 'application/wasm',
          },
          {
            key: 'X-Content-Type-Options',
            value: 'nosniff',
          },
        ],
      },
      {
        // JSON文件
        source: '/:path*.json',
        headers: [
          {
            key: 'Content-Type',
            value: 'application/json; charset=utf-8',
          },
          {
            key: 'X-Content-Type-Options',
            value: 'nosniff',
          },
        ],
      },
      {
        // SVG文件
        source: '/:path*.svg',
        headers: [
          {
            key: 'Content-Type',
            value: 'image/svg+xml',
          },
          {
            key: 'X-Content-Type-Options',
            value: 'nosniff',
          },
        ],
      },

      // ===== 优先级3: 全局安全头部 =====
      {
        // 为所有页面添加安全防护头部
        source: '/:path*',
        headers: [
          {
            key: 'X-Frame-Options',
            value: 'DENY', // 防止点击劫持攻击
          },
          {
            key: 'X-Content-Type-Options',
            value: 'nosniff', // 防止MIME类型嗅探
          },
          {
            key: 'Referrer-Policy',
            value: 'strict-origin-when-cross-origin', // 控制Referer信息泄露
          },
          {
            key: 'Permissions-Policy',
            value: 'camera=(), microphone=(), geolocation=()', // 禁用不需要的浏览器API
          },
        ],
      },

      // ===== 优先级4: 其他静态资源缓存策略 =====
      {
        // public目录下的静态文件（可能更新的资源）
        source: '/static/:path*',
        headers: [
          {
            key: 'Cache-Control',
            value: 'public, max-age=86400, must-revalidate', // 1天缓存，需重新验证
          },
        ],
      },
      {
        // favicon和其他不常变化的文件
        source: '/(favicon.ico|robots.txt|sitemap.xml)',
        headers: [
          {
            key: 'Cache-Control',
            value: 'public, max-age=604800', // 1周缓存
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
    if (!isServer) {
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
            libs: {
              name: 'libs',
              test: /[\\/]node_modules[\\/](@dnd-kit|date-fns|zustand|recharts|react-markdown|highlight\.js|html2canvas|jspdf|xlsx)[\\/]/,
              priority: 25,
              enforce: true,
              reuseExistingChunk: true,
            },

            // 其他node_modules依赖 (优化后的配置)
            vendor: {
              name: 'vendor',
              test: /[\\/]node_modules[\\/]/,
              priority: 20,
              enforce: true,
              reuseExistingChunk: true,
              minSize: 30000,    // 30KB - 避免过小的chunk
              maxSize: 2000000,  // 2MB - 平衡包大小和请求数,从500KB提升到2MB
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

export default nextConfig;
