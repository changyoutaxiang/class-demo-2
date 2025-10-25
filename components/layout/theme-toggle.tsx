"use client";

import { Moon, Sun, Monitor } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useThemeStore } from "@/store/theme-store";

export function ThemeToggle() {
  const { theme, setTheme } = useThemeStore();

  const getIcon = () => {
    if (theme === "light") return <Sun className="h-5 w-5" />;
    if (theme === "dark") return <Moon className="h-5 w-5" />;
    return <Monitor className="h-5 w-5" />;
  };

  const getLabel = () => {
    if (theme === "light") return "浅色模式";
    if (theme === "dark") return "深色模式";
    return "跟随系统";
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className="h-10 w-10 text-white hover:bg-white/10"
          aria-label={`当前主题: ${getLabel()}`}
        >
          {getIcon()}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="bg-gray-800 border-gray-700">
        <DropdownMenuItem
          onClick={() => setTheme("light")}
          className="flex items-center gap-2 cursor-pointer text-white hover:bg-gray-700"
        >
          <Sun className="h-4 w-4" />
          浅色模式
          {theme === "light" && <span className="ml-auto text-blue-400">✓</span>}
        </DropdownMenuItem>
        <DropdownMenuItem
          onClick={() => setTheme("dark")}
          className="flex items-center gap-2 cursor-pointer text-white hover:bg-gray-700"
        >
          <Moon className="h-4 w-4" />
          深色模式
          {theme === "dark" && <span className="ml-auto text-blue-400">✓</span>}
        </DropdownMenuItem>
        <DropdownMenuItem
          onClick={() => setTheme("auto")}
          className="flex items-center gap-2 cursor-pointer text-white hover:bg-gray-700"
        >
          <Monitor className="h-4 w-4" />
          跟随系统
          {theme === "auto" && <span className="ml-auto text-blue-400">✓</span>}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
