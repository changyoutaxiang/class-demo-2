/**
 * 记事本 Tiptap 编辑器特性开关
 * 
 * 用于灰度发布 Tiptap 编辑器，支持随时回滚
 */

/**
 * 检查是否启用 Tiptap 编辑器
 * @returns {boolean} 是否启用
 */
export function isTiptapEnabled(): boolean {
  // 从环境变量读取开关状态
  const enabled = process.env.NEXT_PUBLIC_NOTEBOOK_TIPTAP_ENABLED === 'true';
  
  if (typeof window !== 'undefined') {
    // 浏览器环境：支持从 localStorage 覆盖（用于测试）
    const localOverride = localStorage.getItem('notebook_tiptap_enabled');
    if (localOverride !== null) {
      return localOverride === 'true';
    }
  }
  
  return enabled;
}

/**
 * 在浏览器环境中手动启用/禁用 Tiptap
 * @param {boolean} enabled - 是否启用
 */
export function setTiptapEnabled(enabled: boolean): void {
  if (typeof window === 'undefined') {
    console.warn('setTiptapEnabled 只能在浏览器环境中调用');
    return;
  }
  
  localStorage.setItem('notebook_tiptap_enabled', String(enabled));
  console.log(`📝 Tiptap 编辑器已${enabled ? '启用' : '禁用'}，刷新页面生效`);
}

/**
 * 清除本地覆盖设置
 */
export function clearTiptapOverride(): void {
  if (typeof window === 'undefined') {
    return;
  }
  
  localStorage.removeItem('notebook_tiptap_enabled');
  console.log('📝 已清除 Tiptap 本地覆盖设置，将使用环境变量配置');
}

// 导出方便在控制台中使用的全局对象
if (typeof window !== 'undefined') {
  (window as any).__notebookFeatures = {
    isTiptapEnabled,
    setTiptapEnabled,
    clearTiptapOverride,
    help: () => {
      console.log(`
📝 记事本特性开关工具

用法：
  __notebookFeatures.isTiptapEnabled()     - 检查 Tiptap 是否启用
  __notebookFeatures.setTiptapEnabled(true)  - 启用 Tiptap（仅当前浏览器）
  __notebookFeatures.setTiptapEnabled(false) - 禁用 Tiptap（仅当前浏览器）
  __notebookFeatures.clearTiptapOverride()   - 清除本地覆盖设置

当前状态：${isTiptapEnabled() ? '✅ 已启用' : '❌ 未启用'}
      `);
    }
  };
}
