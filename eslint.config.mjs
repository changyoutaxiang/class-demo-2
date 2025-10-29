import { dirname } from "path";
import { fileURLToPath } from "url";
import { FlatCompat } from "@eslint/eslintrc";

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const compat = new FlatCompat({
  baseDirectory: __dirname,
});

const eslintConfig = [
  ...compat.extends("next/core-web-vitals", "next/typescript"),
  {
    ignores: [
      // 依赖和构建产物
      "node_modules/**",
      ".next/**",
      "out/**",
      "build/**",
      "dist/**",

      // 类型定义
      "next-env.d.ts",
      "*.d.ts",

      // 配置文件
      "scripts/**/*.js",
      "*.config.js",
      "*.config.mjs",
      "*.config.ts",

      // 测试文件（减少噪音）
      "**/__tests__/**",
      "**/*.test.ts",
      "**/*.test.tsx",
      "**/*.spec.ts",
      "**/*.spec.tsx",

      // 临时和缓存文件
      ".vercel/**",
      ".turbo/**",
      "coverage/**",
      "**/.DS_Store",

      // 文档
      "docs/**/*.md",
    ],
  },
  {
    rules: {
      // 类型安全 - 暂时关闭，逐步改进
      "@typescript-eslint/no-explicit-any": "off",

      // 代码清理 - 保持警告，但不阻塞构建
      // 忽略以下划线开头的未使用变量（表示有意不使用）
      "@typescript-eslint/no-unused-vars": ["warn", {
        "argsIgnorePattern": "^_",
        "varsIgnorePattern": "^_",
        "caughtErrorsIgnorePattern": "^_"
      }],

      // React Hooks - 保持警告，需要仔细处理
      "react-hooks/exhaustive-deps": "warn",

      // JSX 引号转义 - 保持警告
      "react/no-unescaped-entities": "warn",

      // 禁止 console 调用（使用 logger 替代）
      // 允许 console.warn 和 console.error（用于极端情况）
      // 改为 warn 避免阻塞构建，后续逐步清理
      "no-console": ["warn", {
        allow: ["warn", "error"]
      }],
    },
  },
];

export default eslintConfig;
