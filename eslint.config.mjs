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
      "node_modules/**",
      ".next/**",
      "out/**",
      "build/**",
      "next-env.d.ts",
      "scripts/**/*.js",
      "*.config.js",
    ],
  },
  {
    rules: {
      // 类型安全 - 暂时关闭，逐步改进
      "@typescript-eslint/no-explicit-any": "off",

      // 代码清理 - 保持警告，但不阻塞构建
      "@typescript-eslint/no-unused-vars": "warn",

      // React Hooks - 保持警告，需要仔细处理
      "react-hooks/exhaustive-deps": "warn",

      // JSX 引号转义 - 保持警告
      "react/no-unescaped-entities": "warn",
    },
  },
];

export default eslintConfig;
