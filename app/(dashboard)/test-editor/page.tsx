'use client';

import { useState } from 'react';
import { LazyTiptapEditor as TiptapEditor } from '@/components/notebook/LazyTiptapEditor';
import { LazyEditorToolbar as EditorToolbar } from '@/components/notebook/LazyEditorToolbar';
import { Editor } from '@tiptap/react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { toast } from 'sonner';

/**
 * Tiptap 编辑器测试页面
 * 
 * 用于验证编辑器的核心功能
 */
export default function TestEditorPage() {
  const [editor, setEditor] = useState<Editor | null>(null);
  const [markdown, setMarkdown] = useState('');
  const [savedContent, setSavedContent] = useState('');

  // 初始内容示例
  const initialContent = `# Tiptap 编辑器测试

## 功能验证清单

### 1. 文本格式化
- **粗体文本**
- *斜体文本*
- \`行内代码\`
- ~~删除线~~

### 2. 标题层级
支持 H1 到 H4 的标题

### 3. 列表功能

#### 无序列表
- 第一项
- 第二项
  - 嵌套项 1
  - 嵌套项 2

#### 有序列表
1. 第一步
2. 第二步
3. 第三步

#### 任务列表
- [ ] 待办事项 1
- [x] 已完成事项
- [ ] 待办事项 2

### 4. 代码块

\`\`\`typescript
// TypeScript 代码示例
interface User {
  id: string;
  name: string;
  email: string;
}

function greet(user: User): string {
  return \`Hello, \${user.name}!\`;
}
\`\`\`

\`\`\`python
# Python 代码示例
def fibonacci(n):
    if n <= 1:
        return n
    return fibonacci(n-1) + fibonacci(n-2)

print(fibonacci(10))
\`\`\`

### 5. 引用

> 这是一段引用文本。
> 可以用于标注重要信息或引用他人的话。

### 6. 链接和图片

[访问 Tiptap 官网](https://tiptap.dev)

---

## 测试说明

1. **编辑内容** - 在上方编辑器中修改内容
2. **使用工具栏** - 点击工具栏按钮测试格式化功能
3. **测试快捷键** - 使用 Cmd+B、Cmd+I 等快捷键
4. **查看 Markdown** - 点击"显示 Markdown"按钮查看输出
5. **测试保存** - 点击"保存"按钮测试自动保存功能

## AI-Friendly 特性

本编辑器设计为 AI 友好，支持：
- 结构化内容（标题层级）
- 任务跟踪（checkbox）
- 代码示例（语法高亮）
- 清晰的语义标记
`;

  const handleEditorReady = (editorInstance: Editor) => {
    setEditor(editorInstance);
    console.log('✅ 编辑器初始化完成');
  };

  const handleChange = (newMarkdown: string) => {
    setMarkdown(newMarkdown);
    console.log('📝 内容已更新，长度:', newMarkdown.length);
  };

  const handleSave = () => {
    setSavedContent(markdown);
    toast.success('内容已保存！');
    console.log('💾 保存的内容:', markdown);
  };

  const handleAIAction = (action: 'title' | 'summary' | 'keywords' | 'polish' | 'tags') => {
    toast.info(`AI 功能: ${action}（当前为演示模式）`);
    console.log('🤖 触发 AI 功能:', action);
  };

  const loadInitialContent = () => {
    if (editor) {
      editor.commands.setContent(initialContent);
      toast.success('已加载示例内容');
    }
  };

  const clearContent = () => {
    if (editor) {
      editor.commands.clearContent();
      setMarkdown('');
      setSavedContent('');
      toast.success('内容已清空');
    }
  };

  return (
    <div className="container mx-auto p-6 max-w-6xl">
      {/* 页面标题 */}
      <div className="mb-6">
        <h1 className="text-3xl font-bold mb-2">🧪 Tiptap 编辑器测试</h1>
        <p className="text-muted-foreground">
          测试编辑器的各项功能，验证 Markdown 输入输出
        </p>
      </div>

      {/* 操作按钮 */}
      <div className="flex gap-2 mb-4">
        <Button onClick={loadInitialContent} variant="outline">
          加载示例内容
        </Button>
        <Button onClick={clearContent} variant="outline">
          清空内容
        </Button>
        <Button onClick={handleSave} className="bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-700 hover:to-purple-700">
          保存
        </Button>
      </div>

      {/* 编辑器区域 */}
      <Card className="mb-6 overflow-hidden">
        <EditorToolbar 
          editor={editor} 
          onAIAction={handleAIAction}
          showAIButtons={true}
        />
        <div className="p-4 bg-background min-h-[500px]">
          <TiptapEditor
            initialContent={initialContent}
            placeholder="开始输入测试内容..."
            onChange={handleChange}
            onEditorReady={handleEditorReady}
            autoSaveDelay={3000}
            className="min-h-[400px]"
          />
        </div>
      </Card>

      {/* 统计信息 */}
      <div className="grid grid-cols-3 gap-4 mb-6">
        <Card className="p-4">
          <div className="text-sm text-muted-foreground mb-1">字符数</div>
          <div className="text-2xl font-bold">{markdown.length}</div>
        </Card>
        <Card className="p-4">
          <div className="text-sm text-muted-foreground mb-1">行数</div>
          <div className="text-2xl font-bold">{markdown.split('\n').length}</div>
        </Card>
        <Card className="p-4">
          <div className="text-sm text-muted-foreground mb-1">单词数</div>
          <div className="text-2xl font-bold">
            {markdown.split(/\s+/).filter(Boolean).length}
          </div>
        </Card>
      </div>

      {/* Markdown 输出 */}
      <Card className="p-4 mb-6">
        <h3 className="text-lg font-semibold mb-3">Markdown 输出</h3>
        <div className="bg-gray-900 text-gray-100 p-4 rounded-lg overflow-x-auto">
          <pre className="text-sm whitespace-pre-wrap">{markdown || '（内容为空）'}</pre>
        </div>
      </Card>

      {/* 保存的内容 */}
      {savedContent && (
        <Card className="p-4 border-green-500">
          <h3 className="text-lg font-semibold mb-3 text-green-600">已保存的内容</h3>
          <div className="bg-gray-900 text-gray-100 p-4 rounded-lg overflow-x-auto">
            <pre className="text-sm whitespace-pre-wrap">{savedContent}</pre>
          </div>
        </Card>
      )}

      {/* 功能检查清单 */}
      <Card className="p-6 mt-6">
        <h3 className="text-lg font-semibold mb-4">✅ 功能检查清单</h3>
        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-2">
            <h4 className="font-medium text-sm text-muted-foreground">基础功能</h4>
            <ul className="space-y-1 text-sm">
              <li>□ 编辑器加载</li>
              <li>□ 内容显示</li>
              <li>□ 文本输入</li>
              <li>□ 自动保存（3秒延迟）</li>
            </ul>
          </div>
          <div className="space-y-2">
            <h4 className="font-medium text-sm text-muted-foreground">格式化</h4>
            <ul className="space-y-1 text-sm">
              <li>□ 粗体/斜体</li>
              <li>□ 标题（H1-H4）</li>
              <li>□ 列表（有序/无序/任务）</li>
              <li>□ 代码块/行内代码</li>
            </ul>
          </div>
          <div className="space-y-2">
            <h4 className="font-medium text-sm text-muted-foreground">快捷键</h4>
            <ul className="space-y-1 text-sm">
              <li>□ Cmd+B（粗体）</li>
              <li>□ Cmd+I（斜体）</li>
              <li>□ Cmd+K（链接）</li>
              <li>□ Cmd+`（行内代码）</li>
            </ul>
          </div>
          <div className="space-y-2">
            <h4 className="font-medium text-sm text-muted-foreground">高级功能</h4>
            <ul className="space-y-1 text-sm">
              <li>□ 语法高亮</li>
              <li>□ Markdown 输出</li>
              <li>□ 撤销/重做</li>
              <li>□ AI 按钮显示</li>
            </ul>
          </div>
        </div>
      </Card>

      {/* 调试信息 */}
      <Card className="p-6 mt-6 bg-gray-50 dark:bg-gray-900">
        <h3 className="text-lg font-semibold mb-4">🔍 调试信息</h3>
        <div className="space-y-2 text-sm font-mono">
          <div>编辑器状态: {editor ? '✅ 已初始化' : '⏳ 加载中...'}</div>
          <div>Markdown 长度: {markdown.length} 字符</div>
          <div>已保存: {savedContent ? '✅ 是' : '❌ 否'}</div>
          <div>浏览器: {typeof window !== 'undefined' ? navigator.userAgent : 'SSR'}</div>
        </div>
      </Card>

      {/* 使用提示 */}
      <Card className="p-6 mt-6 border-blue-500 bg-blue-50 dark:bg-blue-950">
        <h3 className="text-lg font-semibold mb-3 text-blue-600 dark:text-blue-400">
          💡 使用提示
        </h3>
        <ul className="space-y-2 text-sm">
          <li>• 打开浏览器控制台查看详细日志</li>
          <li>• 尝试所有工具栏按钮</li>
          <li>• 测试各种快捷键组合</li>
          <li>• 观察自动保存行为（停止输入3秒后触发）</li>
          <li>• 检查 Markdown 输出是否正确</li>
          <li>• 验证任务列表的勾选功能</li>
        </ul>
      </Card>
    </div>
  );
}
