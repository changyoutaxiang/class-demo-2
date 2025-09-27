# AI 助手模块 - 依赖说明

本文档列出了 AI 助手模块所需的所有依赖项。

## 📦 NPM 依赖包

### 核心依赖

```json
{
  "dependencies": {
    "react": "^18.3.1",
    "react-dom": "^18.3.1",
    "react-router-dom": "^6.30.1",
    "@supabase/supabase-js": "^2.57.4",
    "lucide-react": "^0.462.0"
  }
}
```

**说明**：
- `react` & `react-dom`: React 框架
- `react-router-dom`: 路由管理
- `@supabase/supabase-js`: Supabase 客户端
- `lucide-react`: 图标库

### UI 组件（shadcn/ui）

```bash
# 使用 shadcn/ui CLI 安装
npx shadcn-ui@latest add button
npx shadcn-ui@latest add textarea
npx shadcn-ui@latest add card
npx shadcn-ui@latest add badge
npx shadcn-ui@latest add input
npx shadcn-ui@latest add label
npx shadcn-ui@latest add select
npx shadcn-ui@latest add toast
```

**底层依赖** (由 shadcn/ui 自动安装):
```json
{
  "@radix-ui/react-dialog": "^1.1.14",
  "@radix-ui/react-label": "^2.1.7",
  "@radix-ui/react-select": "^2.2.5",
  "@radix-ui/react-slot": "^1.2.3",
  "@radix-ui/react-toast": "^1.2.14",
  "class-variance-authority": "^0.7.1",
  "clsx": "^2.1.1",
  "tailwind-merge": "^2.6.0",
  "tailwindcss-animate": "^1.0.7"
}
```

### TypeScript 类型定义

```json
{
  "devDependencies": {
    "@types/react": "^18.3.23",
    "@types/react-dom": "^18.3.7",
    "@types/node": "^22.16.5",
    "typescript": "^5.8.3"
  }
}
```

## 🎨 样式依赖

### Tailwind CSS

```json
{
  "devDependencies": {
    "tailwindcss": "^3.4.17",
    "autoprefixer": "^10.4.21",
    "postcss": "^8.5.6"
  }
}
```

**Tailwind 配置示例**:
```javascript
// tailwind.config.js
module.exports = {
  content: [
    "./src/**/*.{js,jsx,ts,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        border: "hsl(var(--border))",
        input: "hsl(var(--input))",
        ring: "hsl(var(--ring))",
        background: "hsl(var(--background))",
        foreground: "hsl(var(--foreground))",
        primary: {
          DEFAULT: "hsl(var(--primary))",
          foreground: "hsl(var(--primary-foreground))",
        },
        // ... 其他颜色
      },
    },
  },
  plugins: [require("tailwindcss-animate")],
}
```

## 🚀 后端依赖

### Supabase Edge Functions

**运行时**: Deno

**依赖**:
```typescript
// 在 ai-task-analyzer/index.ts 中
import "https://deno.land/x/xhr@0.1.0/mod.ts";
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
```

**说明**：
- `xhr`: XMLHttpRequest polyfill
- `http/server`: Deno HTTP 服务器

### 外部 API

**OpenRouter API**
- 网站: https://openrouter.ai/
- 用途: 统一的 AI 模型访问接口
- 支持模型:
  - Google Gemini 2.5 Flash (默认)
  - OpenAI GPT-4 Turbo
  - Anthropic Claude 3 Opus
  - 等等...

**费用说明**：
- OpenRouter 按使用量计费
- Gemini 2.5 Flash: ~$0.001/1K tokens
- 查看最新价格: https://openrouter.ai/docs#models

## 🔧 开发工具依赖

### Supabase CLI

```bash
# 安装
npm install -g supabase

# 或使用 Homebrew (macOS)
brew install supabase/tap/supabase
```

**用途**：
- 部署 Edge Functions
- 管理数据库迁移
- 本地开发环境

### 构建工具

```json
{
  "devDependencies": {
    "vite": "^5.4.19",
    "@vitejs/plugin-react-swc": "^3.11.0",
    "eslint": "^9.32.0"
  }
}
```

## 📊 数据库依赖

### PostgreSQL (通过 Supabase)

**必需的表**:
- `projects` - 项目表
- `tasks` - 任务表
- `notes` - 笔记表

**必需的功能**:
- Row Level Security (RLS)
- UUID 生成
- 时间戳

**SQL 扩展**:
```sql
-- 确保启用了 UUID 扩展
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- 确保启用了数组类型支持（tags 字段）
-- PostgreSQL 默认支持
```

## 🌐 浏览器兼容性

**最低要求**:
- Chrome 90+
- Firefox 88+
- Safari 14+
- Edge 90+

**关键特性依赖**:
- ES6+ JavaScript
- Fetch API
- CSS Grid & Flexbox
- CSS Custom Properties

## 🔐 环境变量

**必需的环境变量**:

```bash
# Supabase 配置
VITE_SUPABASE_URL=your_supabase_url
VITE_SUPABASE_PUBLISHABLE_KEY=your_supabase_anon_key

# Supabase Function Secrets
OPENROUTER_API_KEY=your_openrouter_api_key
```

## 📝 可选依赖

### 增强功能

如果需要额外功能，可以添加：

```json
{
  "dependencies": {
    "react-markdown": "^9.0.0",       // Markdown 渲染
    "date-fns": "^3.6.0",              // 日期处理
    "@tanstack/react-query": "^5.83.0" // 数据缓存
  }
}
```

## 🔄 版本兼容性

### Node.js 版本

- **推荐**: Node.js 18.x 或更高
- **最低**: Node.js 16.x

### Supabase 版本

- **CLI**: v1.150.0+
- **JS Client**: v2.57.0+

### TypeScript 版本

- **推荐**: TypeScript 5.x
- **最低**: TypeScript 4.9

## 📦 完整的 package.json 示例

```json
{
  "name": "your-project",
  "version": "1.0.0",
  "type": "module",
  "scripts": {
    "dev": "vite",
    "build": "vite build",
    "lint": "eslint .",
    "preview": "vite preview"
  },
  "dependencies": {
    "react": "^18.3.1",
    "react-dom": "^18.3.1",
    "react-router-dom": "^6.30.1",
    "@supabase/supabase-js": "^2.57.4",
    "lucide-react": "^0.462.0",
    "@radix-ui/react-dialog": "^1.1.14",
    "@radix-ui/react-label": "^2.1.7",
    "@radix-ui/react-select": "^2.2.5",
    "@radix-ui/react-slot": "^1.2.3",
    "@radix-ui/react-toast": "^1.2.14",
    "class-variance-authority": "^0.7.1",
    "clsx": "^2.1.1",
    "tailwind-merge": "^2.6.0",
    "tailwindcss-animate": "^1.0.7"
  },
  "devDependencies": {
    "@types/node": "^22.16.5",
    "@types/react": "^18.3.23",
    "@types/react-dom": "^18.3.7",
    "@vitejs/plugin-react-swc": "^3.11.0",
    "autoprefixer": "^10.4.21",
    "eslint": "^9.32.0",
    "postcss": "^8.5.6",
    "tailwindcss": "^3.4.17",
    "typescript": "^5.8.3",
    "vite": "^5.4.19"
  }
}
```

## 🚨 注意事项

1. **OpenRouter API Key**: 需要自行注册获取，有免费额度
2. **Supabase 项目**: 免费套餐足够开发使用
3. **shadcn/ui**: 组件会复制到项目中，可自由修改
4. **Tailwind CSS**: 必需，UI 组件依赖其样式系统

## 📚 相关链接

- [React 文档](https://react.dev/)
- [Supabase 文档](https://supabase.com/docs)
- [shadcn/ui 文档](https://ui.shadcn.com/)
- [OpenRouter 文档](https://openrouter.ai/docs)
- [Tailwind CSS 文档](https://tailwindcss.com/docs)

---

**最后更新**: 2025-09-26