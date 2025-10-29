'use client';

import { useState, useEffect, useMemo, useCallback } from 'react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Code2, Search, Check } from 'lucide-react';
import { cn } from '@/lib/utils';

interface CodeBlockDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onConfirm: (language: string | null) => void;
}

/**
 * 支持的编程语言列表
 * 按流行度和使用频率排序
 */
const POPULAR_LANGUAGES = [
  { value: 'javascript', label: 'JavaScript', icon: '🟨' },
  { value: 'typescript', label: 'TypeScript', icon: '🔷' },
  { value: 'python', label: 'Python', icon: '🐍' },
  { value: 'java', label: 'Java', icon: '☕' },
  { value: 'go', label: 'Go', icon: '🐹' },
  { value: 'rust', label: 'Rust', icon: '🦀' },
  { value: 'cpp', label: 'C++', icon: '⚡' },
  { value: 'csharp', label: 'C#', icon: '🔷' },
  { value: 'php', label: 'PHP', icon: '🐘' },
  { value: 'ruby', label: 'Ruby', icon: '💎' },
];

const ALL_LANGUAGES = [
  ...POPULAR_LANGUAGES,
  { value: 'html', label: 'HTML', icon: '🌐' },
  { value: 'css', label: 'CSS', icon: '🎨' },
  { value: 'scss', label: 'SCSS', icon: '🎨' },
  { value: 'sql', label: 'SQL', icon: '🗄️' },
  { value: 'bash', label: 'Bash', icon: '💻' },
  { value: 'shell', label: 'Shell', icon: '🐚' },
  { value: 'json', label: 'JSON', icon: '📦' },
  { value: 'yaml', label: 'YAML', icon: '📋' },
  { value: 'xml', label: 'XML', icon: '📄' },
  { value: 'markdown', label: 'Markdown', icon: '📝' },
  { value: 'kotlin', label: 'Kotlin', icon: '🟣' },
  { value: 'swift', label: 'Swift', icon: '🍎' },
  { value: 'r', label: 'R', icon: '📊' },
  { value: 'scala', label: 'Scala', icon: '🔴' },
  { value: 'dart', label: 'Dart', icon: '🎯' },
  { value: 'elixir', label: 'Elixir', icon: '💧' },
  { value: 'haskell', label: 'Haskell', icon: '🔷' },
  { value: 'lua', label: 'Lua', icon: '🌙' },
  { value: 'perl', label: 'Perl', icon: '🐪' },
  { value: 'powershell', label: 'PowerShell', icon: '⚡' },
  { value: 'graphql', label: 'GraphQL', icon: '🔷' },
  { value: 'dockerfile', label: 'Dockerfile', icon: '🐳' },
  { value: 'nginx', label: 'Nginx', icon: '🟢' },
  { value: 'terraform', label: 'Terraform', icon: '🟣' },
  { value: 'protobuf', label: 'Protocol Buffers', icon: '📦' },
  { value: 'c', label: 'C', icon: '⚙️' },
  { value: 'objectivec', label: 'Objective-C', icon: '🍎' },
  { value: 'clojure', label: 'Clojure', icon: '🟢' },
  { value: 'coffeescript', label: 'CoffeeScript', icon: '☕' },
  { value: 'elm', label: 'Elm', icon: '🌳' },
  { value: 'erlang', label: 'Erlang', icon: '📞' },
  { value: 'fsharp', label: 'F#', icon: '🔷' },
  { value: 'julia', label: 'Julia', icon: '🟣' },
  { value: 'ocaml', label: 'OCaml', icon: '🐫' },
  { value: 'reasonml', label: 'ReasonML', icon: '🔶' },
  { value: 'solidity', label: 'Solidity', icon: '💎' },
  { value: 'toml', label: 'TOML', icon: '📋' },
  { value: 'vb', label: 'Visual Basic', icon: '🔷' },
  { value: 'wasm', label: 'WebAssembly', icon: '⚡' },
  { value: 'zig', label: 'Zig', icon: '⚡' },
];

/**
 * 现代化的代码块插入对话框
 *
 * 功能：
 * - 支持 40+ 种编程语言
 * - 实时搜索过滤
 * - 热门语言快速选择
 * - 支持"无语法高亮"选项
 */
export function CodeBlockDialog({
  open,
  onOpenChange,
  onConfirm,
}: CodeBlockDialogProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedLanguage, setSelectedLanguage] = useState<string | null>(null);

  // 重置状态
  useEffect(() => {
    if (open) {
      setSearchQuery('');
      setSelectedLanguage(null);
    }
  }, [open]);

  // 过滤语言列表
  const filteredLanguages = useMemo(() => {
    if (!searchQuery.trim()) {
      return ALL_LANGUAGES;
    }

    const query = searchQuery.toLowerCase();
    return ALL_LANGUAGES.filter(
      (lang) =>
        lang.label.toLowerCase().includes(query) ||
        lang.value.toLowerCase().includes(query)
    );
  }, [searchQuery]);

  // 处理确认
  const handleConfirm = useCallback(() => {
    onConfirm(selectedLanguage);
    onOpenChange(false);
  }, [selectedLanguage, onConfirm, onOpenChange]);

  // 处理语言选择
  const handleLanguageSelect = useCallback((language: string | null) => {
    setSelectedLanguage(language);
  }, []);

  // 双击直接插入
  const handleLanguageDoubleClick = useCallback((language: string | null) => {
    setSelectedLanguage(language);
    onConfirm(language);
    onOpenChange(false);
  }, [onConfirm, onOpenChange]);

  // ✅ 修复无限循环: 创建稳定的事件处理器
  const handleSearchChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    setSearchQuery(e.target.value);
  }, []);

  const handleCancel = useCallback(() => {
    onOpenChange(false);
  }, [onOpenChange]);

  const handleNoSyntaxClick = useCallback(() => {
    handleLanguageSelect(null);
  }, [handleLanguageSelect]);

  const handleNoSyntaxDoubleClick = useCallback(() => {
    handleLanguageDoubleClick(null);
  }, [handleLanguageDoubleClick]);

  // 为热门语言按钮创建 Map
  const popularLanguageClickHandlers = useMemo(() => {
    const handlers = new Map<string, () => void>();
    POPULAR_LANGUAGES.forEach((lang) => {
      handlers.set(`click-${lang.value}`, () => handleLanguageSelect(lang.value));
    });
    return handlers;
  }, [handleLanguageSelect]);

  const popularLanguageDoubleClickHandlers = useMemo(() => {
    const handlers = new Map<string, () => void>();
    POPULAR_LANGUAGES.forEach((lang) => {
      handlers.set(`dblclick-${lang.value}`, () => handleLanguageDoubleClick(lang.value));
    });
    return handlers;
  }, [handleLanguageDoubleClick]);

  // 为过滤语言列表创建 Map
  const filteredLanguageClickHandlers = useMemo(() => {
    const handlers = new Map<string, () => void>();
    filteredLanguages.forEach((lang) => {
      handlers.set(`click-${lang.value}`, () => handleLanguageSelect(lang.value));
    });
    return handlers;
  }, [filteredLanguages, handleLanguageSelect]);

  const filteredLanguageDoubleClickHandlers = useMemo(() => {
    const handlers = new Map<string, () => void>();
    filteredLanguages.forEach((lang) => {
      handlers.set(`dblclick-${lang.value}`, () => handleLanguageDoubleClick(lang.value));
    });
    return handlers;
  }, [filteredLanguages, handleLanguageDoubleClick]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[550px]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Code2 className="h-5 w-5" />
            插入代码块
          </DialogTitle>
          <DialogDescription>
            选择代码块的编程语言以启用语法高亮
          </DialogDescription>
        </DialogHeader>

        <div className="grid gap-4 py-4">
          {/* 搜索框 */}
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="搜索语言..."
              value={searchQuery}
              onChange={handleSearchChange}
              className="pl-9"
              autoFocus
            />
          </div>

          {/* 热门语言（仅在无搜索时显示） */}
          {!searchQuery && (
            <div className="space-y-2">
              <Label className="text-xs text-muted-foreground">热门语言</Label>
              <div className="grid grid-cols-5 gap-2">
                {POPULAR_LANGUAGES.map((lang) => (
                  <Button
                    key={lang.value}
                    type="button"
                    variant={selectedLanguage === lang.value ? 'default' : 'outline'}
                    size="sm"
                    onClick={popularLanguageClickHandlers.get(`click-${lang.value}`)}
                    onDoubleClick={popularLanguageDoubleClickHandlers.get(`dblclick-${lang.value}`)}
                    className="h-auto py-2 flex flex-col items-center gap-1 text-xs"
                  >
                    <span className="text-base">{lang.icon}</span>
                    <span className="truncate w-full">{lang.label}</span>
                  </Button>
                ))}
              </div>
            </div>
          )}

          {/* 所有语言列表 */}
          <div className="space-y-2">
            <Label className="text-xs text-muted-foreground">
              {searchQuery ? '搜索结果' : '所有语言'}
            </Label>
            <ScrollArea className="h-[300px] rounded-md border">
              <div className="p-2 space-y-1">
                {/* 无语法高亮选项 */}
                <button
                  type="button"
                  onClick={handleNoSyntaxClick}
                  onDoubleClick={handleNoSyntaxDoubleClick}
                  className={cn(
                    'w-full flex items-center gap-3 px-3 py-2 rounded-md text-sm transition-colors',
                    'hover:bg-accent',
                    selectedLanguage === null && 'bg-accent font-medium'
                  )}
                >
                  <span className="text-lg">⚪</span>
                  <span className="flex-1 text-left">无语法高亮</span>
                  {selectedLanguage === null && (
                    <Check className="h-4 w-4 text-primary" />
                  )}
                </button>

                {/* 语言列表 */}
                {filteredLanguages.length > 0 ? (
                  filteredLanguages.map((lang) => (
                    <button
                      key={lang.value}
                      type="button"
                      onClick={filteredLanguageClickHandlers.get(`click-${lang.value}`)}
                      onDoubleClick={filteredLanguageDoubleClickHandlers.get(`dblclick-${lang.value}`)}
                      className={cn(
                        'w-full flex items-center gap-3 px-3 py-2 rounded-md text-sm transition-colors',
                        'hover:bg-accent',
                        selectedLanguage === lang.value && 'bg-accent font-medium'
                      )}
                    >
                      <span className="text-lg">{lang.icon}</span>
                      <span className="flex-1 text-left">{lang.label}</span>
                      {selectedLanguage === lang.value && (
                        <Check className="h-4 w-4 text-primary" />
                      )}
                    </button>
                  ))
                ) : (
                  <div className="py-8 text-center text-sm text-muted-foreground">
                    未找到匹配的语言
                  </div>
                )}
              </div>
            </ScrollArea>
            <p className="text-xs text-muted-foreground">
              提示：双击语言名称可直接插入
            </p>
          </div>
        </div>

        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            onClick={handleCancel}
          >
            取消
          </Button>
          <Button
            type="button"
            onClick={handleConfirm}
          >
            插入代码块
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
