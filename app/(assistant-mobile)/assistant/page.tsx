"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Sparkles, Menu } from "lucide-react";

/**
 * 移动端 AI 助手主页
 *
 * MVP 实现：
 * - 基础 UI 骨架
 * - 占位内容，等待后续功能整合
 *
 * 后续实现：
 * - 接入 DialogueContainer 逻辑
 * - 实现移动端专属交互
 */
export default function MobileAssistantPage() {
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <div className="h-full w-full flex flex-col">
      {/* 顶部工具栏 */}
      <header
        className="flex-shrink-0 h-14 px-4 flex items-center justify-between border-b border-gray-700"
        style={{
          backgroundColor: "rgba(30, 41, 59, 0.8)",
          backdropFilter: "blur(10px)",
        }}
      >
        <div className="flex items-center gap-2">
          <Sparkles className="h-5 w-5 text-purple-500" />
          <h1 className="text-lg font-semibold text-white">AI 助手</h1>
        </div>
        <Button
          variant="ghost"
          size="icon"
          onClick={() => setMenuOpen(!menuOpen)}
          aria-label="菜单"
        >
          <Menu className="h-5 w-5 text-gray-300" />
        </Button>
      </header>

      {/* 消息区域（占位）*/}
      <main className="flex-1 overflow-y-auto p-4">
        <div className="flex flex-col items-center justify-center h-full text-center">
          <Sparkles className="h-16 w-16 text-purple-500 mb-4 animate-pulse" />
          <h2 className="text-xl font-bold text-white mb-2">移动端 AI 助手</h2>
          <p className="text-sm text-gray-400 max-w-xs">
            基础架构已搭建完成
            <br />
            等待后续功能整合...
          </p>
        </div>
      </main>

      {/* 输入区域（占位）*/}
      <footer
        className="flex-shrink-0 p-4 border-t border-gray-700"
        style={{
          backgroundColor: "rgba(30, 41, 59, 0.8)",
          backdropFilter: "blur(10px)",
        }}
      >
        <div className="flex gap-2">
          <input
            type="text"
            placeholder="输入消息..."
            className="flex-1 h-12 px-4 rounded-lg bg-gray-800 border border-gray-700 text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-purple-500"
            disabled
          />
          <Button
            className="h-12 w-12 bg-gradient-to-r from-purple-600 to-blue-600"
            disabled
          >
            <Sparkles className="h-5 w-5" />
          </Button>
        </div>
      </footer>
    </div>
  );
}
