# 移动端 AI 助手测试指南

> **Phase 3 - Testing & Polish**
> 创建时间: 2025-01-13
> 最后更新: 2025-01-13 23:15

## 📋 测试概述

本文档提供移动端 AI 助手的全面测试策略，包括单元测试、实机测试和性能验证。

## 🧪 单元测试

### 测试文件结构

```
components/assistant/__tests__/
└── AssistantContainer.test.tsx  # AssistantContainer 组件测试
```

### AssistantContainer 测试覆盖

#### ✅ 已测试功能

1. **初始化状态测试**
   - 验证默认欢迎消息
   - 验证初始状态正确性

2. **输入交互测试**
   - 输入值更新
   - 空消息验证

3. **API 交互测试** ⚠️
   - 成功响应处理
   - 错误处理（网络、认证、服务器）
   - 重试机制
   - 并发请求防护

   **注意**: 由于 MSW (Mock Service Worker) 的异步问题，部分测试可能不稳定。建议在 CI/CD 环境中配置更长的超时时间。

4. **状态管理测试**
   - 项目生成条件判断
   - 错误清除功能

### 测试运行命令

```bash
# 运行所有测试
npm test

# 运行特定测试文件
npm test -- components/assistant/__tests__/AssistantContainer.test.tsx

# 生成覆盖率报告
npm run test:coverage

# 监视模式
npm run test:watch

# UI 模式
npm run test:ui
```

### 已知测试问题

1. **MSW 异步超时**
   - 部分 API 模拟测试可能超时
   - 解决方案：增加 `waitFor` 的 timeout 到 3000ms

2. **并发测试不稳定**
   - `should prevent concurrent requests` 测试偶尔失败
   - 原因：MSW 请求拦截时机问题
   - 建议：实际测试通过实机验证

## 📱 实机测试指南

### 测试设备要求

- **设备**: iPhone 16 Pro Max (推荐) 或其他 iOS 设备
- **系统**: iOS 17.0+
- **浏览器**: Safari 或 Chrome for iOS
- **网络**: Wi-Fi 或 4G/5G

### 测试准备

1. **启动开发服务器**
   ```bash
   npm run dev
   ```

2. **获取本地网络 IP**
   ```bash
   # macOS/Linux
   ifconfig | grep "inet " | grep -v 127.0.0.1

   # Windows
   ipconfig | findstr "IPv4"
   ```

3. **访问移动端页面**
   ```
   http://[YOUR_IP]:3000/assistant
   ```

   示例: `http://192.168.1.100:3000/assistant`

### 核心功能测试清单

#### 1. 布局与样式测试

- [ ] **安全区域适配**
  - [ ] 页面顶部不被刘海遮挡
  - [ ] 页面底部不被 Home Indicator 遮挡
  - [ ] 横屏模式正常显示（左右安全区域）

- [ ] **固定头部/底部**
  - [ ] 头部固定在顶部，滚动时不移动
  - [ ] 底部输入框固定在底部
  - [ ] 消息列表可滚动，不被头尾遮挡

- [ ] **响应式布局**
  - [ ] 竖屏模式布局正确
  - [ ] 横屏模式布局正确
  - [ ] 不同屏幕尺寸适配（iPhone SE, 14 Pro, 16 Pro Max）

#### 2. 交互功能测试

- [ ] **消息输入**
  - [ ] 点击输入框能正常聚焦
  - [ ] 键盘弹出后页面自动滚动到底部
  - [ ] 键盘收起后布局恢复正常
  - [ ] 输入中文、英文、Emoji 正常
  - [ ] 输入框高度自适应（多行文本）

- [ ] **消息发送**
  - [ ] 点击发送按钮成功发送
  - [ ] 发送后输入框清空
  - [ ] 发送时按钮禁用，防止重复发送
  - [ ] 消息立即显示在聊天界面

- [ ] **下拉菜单**
  - [ ] 点击质量指标按钮打开菜单
  - [ ] 菜单显示所有指标数据
  - [ ] 点击外部关闭菜单
  - [ ] 菜单滚动流畅

- [ ] **错误处理**
  - [ ] 网络错误时显示错误消息
  - [ ] 点击重试按钮可重新发送
  - [ ] 错误消息可手动关闭

#### 3. 性能测试

- [ ] **滚动性能**
  - [ ] 消息列表滚动流畅（60fps）
  - [ ] 使用硬件加速（transform3d）
  - [ ] 长列表（100+ 消息）不卡顿

- [ ] **动画性能**
  - [ ] 键盘弹出/收起动画流畅
  - [ ] 下拉菜单展开/收起动画流畅
  - [ ] 加载动画流畅

- [ ] **内存管理**
  - [ ] 长时间使用不崩溃
  - [ ] 切换到后台再返回正常
  - [ ] 消息历史正确保留

#### 4. 触摸交互测试

- [ ] **触摸目标大小**
  - [ ] 所有按钮 ≥44px 可点击区域
  - [ ] 发送按钮易于点击
  - [ ] 质量指标按钮易于点击

- [ ] **触摸反馈**
  - [ ] 按钮按下有视觉反馈
  - [ ] 长按无意外触发
  - [ ] 滑动滚动顺滑

- [ ] **防误触**
  - [ ] 快速点击不会多次触发
  - [ ] 加载时按钮禁用
  - [ ] 输入时不会误触其他按钮

#### 5. 键盘交互测试

- [ ] **键盘弹出**
  - [ ] 点击输入框键盘正确弹出
  - [ ] 键盘类型正确（文本键盘）
  - [ ] 键盘不遮挡输入框

- [ ] **键盘行为**
  - [ ] 点击发送后键盘保持打开（用户友好）
  - [ ] 点击消息区域键盘收起
  - [ ] 滚动时键盘不自动收起

- [ ] **虚拟键盘高度**
  - [ ] 不同键盘高度都能正确适配
  - [ ] 第三方输入法兼容
  - [ ] 横屏键盘正常

#### 6. AI 对话功能测试

- [ ] **对话流程**
  - [ ] 发送消息后显示加载状态
  - [ ] AI 回复正确显示
  - [ ] 对话历史正确保留
  - [ ] 多轮对话上下文正确

- [ ] **质量指标**
  - [ ] 信心度、相关性、完整度正确显示
  - [ ] 决策状态（继续/暂停/准备好）正确
  - [ ] 进度百分比实时更新

- [ ] **项目生成**
  - [ ] 满足条件时"生成项目"按钮可用
  - [ ] 点击生成项目跳转正确

### 测试场景

#### 场景 1: 首次使用流程

1. 打开页面，查看欢迎消息
2. 输入: "我想创建一个任务管理系统"
3. 查看 AI 回复
4. 继续多轮对话，完善需求
5. 查看质量指标变化
6. 等待"生成项目"按钮激活

#### 场景 2: 错误处理流程

1. 关闭 Wi-Fi，触发网络错误
2. 查看错误提示
3. 打开 Wi-Fi
4. 点击重试按钮
5. 验证消息重新发送成功

#### 场景 3: 长会话测试

1. 进行 20+ 轮对话
2. 滚动到历史消息
3. 继续发送新消息
4. 验证滚动和性能

#### 场景 4: 多任务切换

1. 进行对话中
2. 切换到其他 App
3. 返回浏览器
4. 验证状态保留
5. 继续对话

## 🎨 样式微调建议

### 安全区域优化

当前已实现的 CSS 变量：

```css
/* globals.css 中已定义 */
.mobile-header-safe {
  padding-top: max(1rem, env(safe-area-inset-top));
}

.mobile-footer-safe {
  padding-bottom: max(1rem, env(safe-area-inset-bottom));
}

.mobile-main-safe {
  padding-left: env(safe-area-inset-left);
  padding-right: env(safe-area-inset-right);
}
```

### 键盘适配优化

#### 当前实现（MobileView.tsx）

```typescript
// 键盘弹出时页面自动滚动
useEffect(() => {
  const handleResize = () => {
    if (document.activeElement instanceof HTMLInputElement ||
        document.activeElement instanceof HTMLTextAreaElement) {
      setTimeout(() => {
        actions.scrollToBottom();
      }, 300);
    }
  };

  window.addEventListener('resize', handleResize);
  return () => window.removeEventListener('resize', handleResize);
}, [actions]);
```

#### 建议改进

1. **添加 viewport 固定**
   ```html
   <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no">
   ```

2. **使用 visualViewport API**（更精确的键盘检测）
   ```typescript
   useEffect(() => {
     if ('visualViewport' in window) {
       const viewport = window.visualViewport!;
       const handleViewportChange = () => {
         const keyboardHeight = window.innerHeight - viewport.height;
         // 根据键盘高度调整布局
       };
       viewport.addEventListener('resize', handleViewportChange);
       return () => viewport.removeEventListener('resize', handleViewportChange);
     }
   }, []);
   ```

### 触摸反馈优化

#### 建议添加触摸样式

```css
/* 按钮按下效果 */
button:active {
  opacity: 0.7;
  transform: scale(0.95);
  transition: all 0.1s ease;
}

/* 移除 iOS 默认高亮 */
* {
  -webkit-tap-highlight-color: transparent;
}

/* 自定义触摸高亮 */
.touch-highlight:active {
  background-color: rgba(255, 255, 255, 0.1);
}
```

### 滚动性能优化

当前已实现：

```css
.mobile-smooth-scroll {
  -webkit-overflow-scrolling: touch;
  scroll-behavior: smooth;
}

.mobile-hw-accelerated {
  transform: translateZ(0);
  backface-visibility: hidden;
}
```

## ⚡ 性能优化验证

### 测试工具

1. **Chrome DevTools** (桌面模拟)
   - Performance 面板录制
   - Lighthouse 移动端评分
   - Network 面板（3G 模拟）

2. **Safari Web Inspector** (实机)
   - 连接 iPhone 进行远程调试
   - Timelines 面板分析性能
   - Console 查看错误和警告

3. **React DevTools Profiler**
   - 组件渲染次数
   - 渲染耗时分析
   - 重渲染原因追踪

### 性能指标目标

| 指标 | 目标值 | 当前值 | 状态 |
|-----|-------|-------|------|
| FCP (First Contentful Paint) | < 1.8s | TBD | ⏳ |
| LCP (Largest Contentful Paint) | < 2.5s | TBD | ⏳ |
| FID (First Input Delay) | < 100ms | TBD | ⏳ |
| CLS (Cumulative Layout Shift) | < 0.1 | TBD | ⏳ |
| TTI (Time to Interactive) | < 3.8s | TBD | ⏳ |
| 滚动帧率 | 60fps | TBD | ⏳ |

### 性能优化清单

- [x] 使用 CSS 硬件加速 (`transform3d`)
- [x] 图片懒加载（如有）
- [x] 防止输入防抖（通过 `isLoading` 状态）
- [ ] 虚拟列表（如消息 > 100 条）
- [ ] 消息分页加载
- [ ] Service Worker 缓存策略

## 🐛 已知问题与解决方案

### 1. 单元测试异步问题

**问题**: MSW 模拟的 API 调用偶尔超时

**临时方案**:
- 增加 `waitFor` 超时时间到 3000ms
- 优先通过实机测试验证功能

**长期方案**:
- 升级 MSW 版本
- 使用 Playwright 进行 E2E 测试

### 2. iOS Safari 滚动回弹

**问题**: iOS Safari 的 bounce 效果可能导致布局问题

**解决方案**:
```css
body {
  overscroll-behavior: none;
  position: fixed;
  width: 100%;
  height: 100%;
}
```

### 3. 第三方输入法兼容性

**问题**: 部分输入法（搜狗、百度）键盘高度检测不准确

**解决方案**: 使用 `visualViewport` API 替代 `window.innerHeight`

## 📚 测试报告模板

### 实机测试报告

```markdown
## 测试信息
- 测试日期: YYYY-MM-DD
- 测试人员: [姓名]
- 设备: iPhone 16 Pro Max
- 系统版本: iOS 17.2
- 浏览器: Safari 17.2

## 测试结果
- ✅ 安全区域适配正常
- ✅ 键盘交互流畅
- ⚠️ 长列表滚动偶有卡顿
- ❌ 横屏模式下拉菜单位置偏移

## 问题详情
### 问题 1: 长列表滚动卡顿
- **严重程度**: 中
- **复现步骤**:
  1. 发送 50+ 条消息
  2. 快速滚动到顶部
  3. 观察帧率
- **预期行为**: 60fps 流畅滚动
- **实际行为**: 偶尔掉到 45fps
- **建议方案**: 实现虚拟列表

## 总体评价
整体表现良好，核心功能正常，建议修复横屏问题后上线。
```

## 🚀 下一步行动

1. **Phase 3 完成项**
   - [x] 创建单元测试文件
   - [x] 编写测试文档
   - [ ] 执行完整实机测试
   - [ ] 记录性能数据
   - [ ] 修复发现的问题

2. **Phase 4 规划**（未来）
   - [ ] E2E 测试集成（Playwright）
   - [ ] 自动化性能监控
   - [ ] 用户体验优化
   - [ ] 多设备兼容性测试

---

**维护者**: Claude + 开发团队
**最后更新**: 2025-01-13 23:15
