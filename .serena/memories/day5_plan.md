# Day 5 工作计划 - P0 任务

## 目标
完成优先修复清单中的 P0 级别任务(紧急优先级,本周内完成)

## 任务列表

### P0-1: 修复关键 TypeScript 错误 ⚠️
**预计时间**: 4 小时
**当前状态**: 104 个 TypeScript 错误
**目标**: 降至 0 个错误

**子任务**:
1. 移除临时配置 (next.config.ts)
   - `typescript: { ignoreBuildErrors: false }`
   - `eslint: { ignoreDuringBuilds: false }`

2. 重新生成 Supabase 类型
   ```bash
   npx supabase gen types typescript \
     --project-id zdgszsstnijidrcmnoqj \
     > lib/supabase/database.types.ts
   ```

3. 逐个修复类型错误
   - app/api/ai/chat/route.ts (body 参数可选性)
   - app/api/ai-config/features/route.ts (ParserError)
   - app/(dashboard)/files/page.tsx (file_size, file_type)

4. 运行类型检查验证
   ```bash
   npx tsc --noEmit
   ```

### P0-2: 安全更新 🔒
**预计时间**: 30 分钟
**影响**: 安全漏洞修复

**子任务**:
1. 更新有安全补丁的包
   ```bash
   npm update next@15.5.4 typescript@5.9.3 tailwindcss@4.1.14
   ```

2. 检查更新结果
   ```bash
   npm audit
   ```

### P0-3: 评估 xlsx 库替代方案 📊
**预计时间**: 2 小时
**问题**: 高危安全漏洞 (原型污染 + ReDoS)
**推荐方案**: exceljs

**影响范围**:
- Excel 文件导入功能
- 预算导出功能

**迁移步骤**:
1. 安装新库
   ```bash
   npm install exceljs
   npm uninstall xlsx
   ```

2. 搜索所有使用 xlsx 的文件
   ```bash
   grep -r "import.*xlsx" --include="*.ts" --include="*.tsx"
   ```

3. 重写 Excel 导入/导出逻辑
   - lib/import/data-import.ts
   - lib/export/report-generator.ts
   - 其他可能的使用点

4. 测试所有 Excel 相关功能

### P0-4: 清理未使用代码 🧹
**预计时间**: 3 小时
**目标**: 清理约 300 个未使用的导入

**策略**:
1. 批量自动修复
   ```bash
   npx eslint . --fix --ext .ts,.tsx
   ```

2. 手动清理复杂情况
   重点文件:
   - app/(dashboard)/projects/[id]/page.tsx (30+)
   - app/(dashboard)/projects/page.tsx (15+)
   - app/(dashboard)/budgets/page.tsx (10+)

3. 验证修复结果
   ```bash
   npm run lint | grep "no-unused-vars" | wc -l
   ```

## 时间分配
- P0-1: 4 小时 (最优先)
- P0-2: 0.5 小时
- P0-3: 2 小时
- P0-4: 3 小时
**总计**: 9.5 小时

## 成功标准
✅ TypeScript 错误: 104 → 0
✅ 安全漏洞: 修复高危漏洞
✅ xlsx 库: 完全迁移到 exceljs
✅ 未使用代码: 减少 50%+ (300 → <150)

## 验收标准
1. `npx tsc --noEmit` 无错误
2. `npm audit` 无高危漏洞
3. `npm run build` 成功
4. `npm run lint` 错误数显著减少
5. 所有 Excel 功能测试通过

## 潜在风险
⚠️ TypeScript 错误修复可能引入新问题
⚠️ xlsx → exceljs 迁移可能影响现有功能
⚠️ 批量清理可能误删有用代码

## 缓解措施
✅ 创建 feature 分支: `feature/day5-p0-fixes`
✅ 每个子任务完成后提交
✅ 定期运行测试和构建
✅ 保留回滚点

## 下一步 (Day 6)
- P1 任务: 建立测试基础设施
- P1 任务: 修复 React Hooks 依赖项
- P1 任务: 消除 any 类型
