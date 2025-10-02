"use client";

import { GlobalSearch } from "./global-search";
import { UserMenu } from "./user-menu";

// 极简Header - 固定高度60px
export function Header() {
  return (
    <header className="fixed top-0 left-0 right-0 h-[60px] bg-gradient-to-r from-[#1e293b] to-[#1a2332] border-b border-[#2d3748] z-50 shadow-lg">
      <div className="flex items-center justify-between h-full px-4">
        {/* 系统标题 */}
        <h1 className="text-xl font-bold text-white">项目管理系统</h1>

        {/* 全局搜索 */}
        <div className="flex-1 max-w-xl mx-8">
          <GlobalSearch />
        </div>

        {/* 右侧功能按钮 */}
        <div className="flex items-center space-x-4">
          {/* 用户菜单 */}
          <UserMenu />
        </div>
      </div>
    </header>
  );
}