"use client";

import { Bot, User } from "lucide-react";
import { Button } from "@/components/ui/button";
import { GlobalSearch } from "./global-search";

// Header组件 - PRD 3.2.2定义：高度60px
export function Header() {
  return (
    <header className="fixed top-0 left-0 right-0 h-[60px] bg-[#1e293b] border-b border-[#475569] z-50">
      <div className="flex items-center justify-between h-full px-4">
        {/* Logo和标题 */}
        <div className="flex items-center space-x-4">
          <h1 className="text-xl font-bold text-white">项目管理系统</h1>
        </div>

        {/* 全局搜索 */}
        <div className="flex-1 max-w-xl mx-8">
          <GlobalSearch />
        </div>

        {/* 右侧功能按钮 */}
        <div className="flex items-center space-x-4">
          {/* AI助手按钮 */}
          <Button
            variant="ghost"
            size="sm"
            className="text-gray-300 hover:text-white hover:bg-[#475569]"
          >
            <Bot className="h-5 w-5" />
            <span className="ml-2">AI助手</span>
          </Button>

          {/* 用户头像 */}
          <Button
            variant="ghost"
            size="icon"
            className="rounded-full text-gray-300 hover:text-white hover:bg-[#475569]"
          >
            <User className="h-5 w-5" />
          </Button>
        </div>
      </div>
    </header>
  );
}