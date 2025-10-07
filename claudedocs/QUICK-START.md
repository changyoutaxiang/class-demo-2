# 优化快速开始指南 ⚡

> **🎯 5分钟快速上手项目优化流程**

---

## 📚 文档导航

**您的优化指南针** 👇
```
claudedocs/OPTIMIZATION-PROGRESS.md  ← 🌟 每天都要看这个！
```

**其他参考文档**:
```
├── CLAUDE.md                          # 开发指南（给AI看）
├── claudedocs/
│   ├── OPTIMIZATION-PROGRESS.md       # 🌟 优化指南针（每天更新）
│   ├── health-check-report.md         # 完整评估（基线快照）
│   ├── critical-issues-supplement.md  # 高危问题说明
│   ├── improvement-roadmap.md         # 12周路线图
│   └── QUICK-START.md                 # 本文档
```

---

## 🚀 每日工作流（3步法）

### Step 1: 早上查看任务 (5分钟)

```bash
# 打开优化指南针
open claudedocs/OPTIMIZATION-PROGRESS.md

# 查看"本周聚焦"部分
# 选择今天要完成的1-2个任务
```

### Step 2: 执行优化工作 (全天)

```bash
# 按照任务说明执行
# 例如：修复TypeScript错误

# 1. 重新生成类型
npx supabase gen types typescript \
  --project-id zdgszsstnijidrcmnoqj \
  > lib/supabase/database.types.ts

# 2. 运行类型检查
npx tsc --noEmit

# 3. 修复报错
# ...
```

### Step 3: 下班前更新进度 (10分钟)

```bash
# 1. 标记完成的任务
# 将 - [ ] 改为 - [x]

# 2. 运行健康检查
./scripts/check-health.sh

# 3. 更新指标仪表盘
# 复制脚本输出的Markdown表格到文档

# 4. 在变更日志记录成果
### 2025-10-07 (周一)
- ✅ 完成运行时数据校验修复
- ✅ 删除force-rebuild.sh
- 📊 TypeScript错误: 377 → 325 (减少52个)
```

---

## 📅 每周复盘（周五下午）

### 复盘检查清单

```bash
# 1. 运行完整健康检查
./scripts/check-health.sh

# 2. 检查本周目标完成情况
cat claudedocs/OPTIMIZATION-PROGRESS.md | grep "本周聚焦" -A 10

# 3. 计算本周进展
# - P0任务完成率: X/9
# - 健康度提升: 68 → ?
# - 主要成果: ...

# 4. 规划下周任务
# 更新"本周聚焦"部分

# 5. 更新变更日志
### 2025-10-12 (周五)
- 📊 本周总结:
  - 完成P0任务: 6/9 (67%)
  - TypeScript错误: 377 → 185 (减少51%)
  - 健康度: 68 → 73 (+5分)
- 🎯 下周计划: 完成剩余P0 + 启动P1测试建设
```

---

## 🎯 优先级速查

### 本周必须完成（P0）

| 任务 | 时间 | 状态 |
|-----|------|------|
| 启用运行时校验 | 2h | 📍 `lib/data/workspace.ts:35` |
| 删除force-rebuild.sh | 1h | 📍 `force-rebuild.sh` |
| 日志脱敏 | 3h | 📍 `app/api/ai/*` |
| AI降级修复 | 4h | 📍 `lib/openrouter/service.ts` |
| 修复TS错误 | 8h | 📍 分2天完成 |
| xlsx替换 | 2h | 📍 安全漏洞 |
| Node版本约束 | 1h | 📍 创建`.nvmrc` |

### 下周计划（P1）

| 任务 | 时间 | 优先级 |
|-----|------|--------|
| 建立测试框架 | 8h | 🟡 高 |
| 修复Hooks依赖项 | 6h | 🟡 高 |
| API错误处理统一 | 4h | 🟡 高 |

---

## 🔧 常用命令速查

### 健康检查
```bash
# 完整健康检查（推荐每周五运行）
./scripts/check-health.sh

# 快速检查
npm run lint | grep "warning" | wc -l        # ESLint警告数
npx tsc --noEmit | grep "error TS" | wc -l   # TS错误数
npm audit --production                        # 安全漏洞
```

### 开发命令
```bash
npm run dev          # 启动开发服务器
npm run build        # 生产构建
npm run lint         # 代码检查
npm run test         # 运行测试（待建立）
```

### 代码修复
```bash
# 自动修复ESLint警告
npx eslint . --fix --ext .ts,.tsx

# TypeScript类型检查
npx tsc --noEmit

# 重新生成Supabase类型
npx supabase gen types typescript \
  --project-id zdgszsstnijidrcmnoqj \
  > lib/supabase/database.types.ts
```

---

## ⚡ 快速问题解决

### Q: 今天应该做什么？
**A**: 打开 `OPTIMIZATION-PROGRESS.md`，查看"本周聚焦"

### Q: 如何更新进度？
**A**: 完成任务后，将 `- [ ]` 改为 `- [x]`，然后运行 `./scripts/check-health.sh`

### Q: 如何计算健康度？
**A**: 运行 `./scripts/check-health.sh`，脚本会自动计算

### Q: 任务太多不知道从哪开始？
**A**: 按顺序执行P0任务，从第1个开始

### Q: 遇到问题怎么办？
**A**:
1. 查看 `critical-issues-supplement.md` 了解问题详情
2. 参考 `priority-fixes.md` 中的修复步骤
3. 如果仍然困难，调整预估时间或寻求帮助

### Q: 本周完不成怎么办？
**A**:
1. 优先完成高危任务（运行时校验、AI降级、日志脱敏）
2. 其他任务推迟到下周
3. 在周五复盘时调整计划

---

## 📞 获取帮助

### 查看详细说明
```bash
# 了解某个任务的详细背景
cat claudedocs/critical-issues-supplement.md  # 高危问题
cat claudedocs/priority-fixes.md              # 所有任务详情
```

### 查看长期规划
```bash
# 了解未来3个月的计划
cat claudedocs/improvement-roadmap.md
```

### 查看项目架构
```bash
# 了解项目整体架构
cat CLAUDE.md
```

---

## 🎯 成功标准

**Week 2**:
- ✅ P0任务100%完成
- ✅ 健康度≥75分
- ✅ TypeScript错误<200

**Week 4**:
- ✅ P1任务100%完成
- ✅ 健康度≥80分
- ✅ 测试覆盖率30%+

**Week 12**:
- ✅ 健康度≥85分
- ✅ 测试覆盖率70%+
- ✅ 建立持续改进机制

---

**💡 记住：小步快跑，持续改进！每天进步一点点，3个月后脱胎换骨！**

**🚀 现在就开始：打开 `OPTIMIZATION-PROGRESS.md` 开始第一个任务！**
