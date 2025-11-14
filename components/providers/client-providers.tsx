'use client'

import { Suspense } from "react";
import { AuthProvider } from "@/contexts/auth-context";
import { PageContextProvider } from "@/contexts/page-context";
import { KeyboardShortcutsProvider } from "@/components/providers/keyboard-shortcuts-provider";

export function ClientProviders({ children }: { children: React.ReactNode }) {
  return (
    <AuthProvider>
      <PageContextProvider>
        <KeyboardShortcutsProvider>
          <Suspense fallback={
            <div className="h-screen flex items-center justify-center bg-[#0f172a]">
              <div className="text-white flex items-center gap-2">
                <div className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin" />
                <span className="text-sm">加载中...</span>
              </div>
            </div>
          }>
            {children}
          </Suspense>
        </KeyboardShortcutsProvider>
      </PageContextProvider>
    </AuthProvider>
  )
}
