/**
 * 功能开关配置
 * 
 * 用于控制新功能的启用/禁用，支持平滑的功能迁移和 A/B 测试
 */

/**
 * 是否启用 Tiptap 富文本编辑器
 * 
 * - true: 使用新的 Tiptap 编辑器（富文本、Markdown 支持）
 * - false: 使用旧的 Textarea 编辑器
 * 
 * 环境变量：NEXT_PUBLIC_ENABLE_TIPTAP_EDITOR
 * 默认值：false（保持向后兼容）
 */
export function useTiptapEditor(): boolean {
  // 优先使用环境变量
  const envFlag = process.env.NEXT_PUBLIC_ENABLE_TIPTAP_EDITOR;
  
  if (envFlag !== undefined) {
    return envFlag === 'true' || envFlag === '1';
  }
  
  // 开发环境下可以通过 localStorage 启用（方便测试）
  if (typeof window !== 'undefined' && process.env.NODE_ENV === 'development') {
    const localFlag = localStorage.getItem('enableTiptapEditor');
    if (localFlag !== null) {
      return localFlag === 'true';
    }
  }
  
  // 默认启用 Tiptap 编辑器
  return true;
}

/**
 * 在开发环境下手动启用 Tiptap 编辑器
 * 在浏览器控制台中运行：window.enableTiptap()
 */
if (typeof window !== 'undefined' && process.env.NODE_ENV === 'development') {
  (window as any).enableTiptap = () => {
    localStorage.setItem('enableTiptapEditor', 'true');
    console.log('✅ Tiptap 编辑器已启用，请刷新页面');
    window.location.reload();
  };
  
  (window as any).disableTiptap = () => {
    localStorage.setItem('enableTiptapEditor', 'false');
    console.log('❌ Tiptap 编辑器已禁用，请刷新页面');
    window.location.reload();
  };
  
  console.log('💡 提示：在控制台运行 enableTiptap() 或 disableTiptap() 来切换编辑器');
}

/**
 * 功能开关配置对象
 * 可以在这里添加更多的功能开关
 */
export const featureFlags = {
  tiptapEditor: useTiptapEditor,
} as const;
