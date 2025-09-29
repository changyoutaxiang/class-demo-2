import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // 基础配置
  typescript: {
    ignoreBuildErrors: true,
  },
  eslint: {
    ignoreDuringBuilds: true,
  },

  // 实验性功能优化
  experimental: {
    // 优化包导入
    optimizePackageImports: [
      'lucide-react',
      '@radix-ui/react-dialog',
      '@radix-ui/react-dropdown-menu',
      '@radix-ui/react-select',
      '@radix-ui/react-tabs',
      '@radix-ui/react-tooltip',
      'recharts',
      '@dnd-kit/core',
      '@dnd-kit/sortable',
    ],

    // 启用Turbo优化
    turbo: {
      rules: {
        '*.svg': {
          loaders: ['@svgr/webpack'],
          as: '*.js',
        },
      },
    },

    // 启用并行构建
    webVitalsAttribution: ['CLS', 'LCP'],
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
  },

  // Webpack优化
  webpack: (config, { dev, isServer }) => {
    // 生产环境优化
    if (!dev && !isServer) {
      // 代码分割优化
      config.optimization = {
        ...config.optimization,
        splitChunks: {
          chunks: 'all',
          cacheGroups: {
            // 基础vendor包
            vendor: {
              test: /[\\/]node_modules[\\/]/,
              name: 'vendors',
              chunks: 'all',
              priority: 10,
              enforce: true,
            },
            // UI组件包
            ui: {
              test: /[\\/]node_modules[\\/](@radix-ui|lucide-react)[\\/]/,
              name: 'ui-components',
              chunks: 'all',
              priority: 20,
              enforce: true,
            },
            // 图表包
            charts: {
              test: /[\\/]node_modules[\\/](recharts|gantt-task-react)[\\/]/,
              name: 'charts',
              chunks: 'all',
              priority: 20,
              enforce: true,
            },
            // DnD包
            dnd: {
              test: /[\\/]node_modules[\\/]@dnd-kit[\\/]/,
              name: 'dnd',
              chunks: 'all',
              priority: 20,
              enforce: true,
            },
            // 工具包
            utils: {
              test: /[\\/]node_modules[\\/](date-fns|clsx|tailwind-merge)[\\/]/,
              name: 'utils',
              chunks: 'all',
              priority: 15,
            },
          },
        },
      };

      // Tree shaking优化
      config.optimization.usedExports = true;
      config.optimization.sideEffects = false;

      // 压缩优化
      config.optimization.minimize = true;
    }

    // 模块解析优化
    config.resolve.alias = {
      ...config.resolve.alias,
      // 避免重复导入
      'react': require.resolve('react'),
      'react-dom': require.resolve('react-dom'),
    };

    // 性能预算
    config.performance = {
      hints: dev ? false : 'warning',
      maxEntrypointSize: 512000, // 500KB
      maxAssetSize: 256000, // 250KB
    };

    return config;
  },

  // 输出优化
  output: 'standalone',

  // 压缩优化
  compress: true,

  // 开发优化
  ...(process.env.NODE_ENV === 'development' && {
    // 开发环境禁用Source Map以提升速度
    productionBrowserSourceMaps: false,
  }),
};

export default nextConfig;
