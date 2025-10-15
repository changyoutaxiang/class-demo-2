# 性能基线报告 (2025-02-14)

## 构建环境
- Node.js 版本: $(node -v)
- Next.js 版本: 15.5.3
- 构建时间: $(date)

## 构建统计
- 构建命令: `npm run build`
- 构建结果: ✅ 成功
- 总页面数: 86 页 (静态生成)

## Lint 检查结果
- 总问题数: 219 个
  - 错误 (Errors): 2 个
  - 警告 (Warnings): 217 个

### 关键错误
1. `hooks/usePerformanceMonitor.ts:51` - React Hook useEffect 条件调用
2. (需要进一步检查)

## Bundle 分析 (待完成)
- 需要安装 @next/bundle-analyzer
- 需要运行 ANALYZE=true next build

## 性能指标 (待测量)
- FCP (First Contentful Paint): 待测量
- LCP (Largest Contentful Paint): 待测量
- TTFB (Time to First Byte): 待测量
- TTI (Time to Interactive): 待测量

## 下一步行动
1. 修复 2 个阻塞级错误
2. 安装 bundle-analyzer
3. 运行性能测试 (Lighthouse)
4. 记录路由切换性能基线
