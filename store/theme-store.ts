import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export type Theme = 'dark' | 'light' | 'auto';

interface ThemeState {
  theme: Theme;
  fontSize: 'small' | 'medium' | 'large';

  // Actions
  setTheme: (theme: Theme) => void;
  setFontSize: (size: 'small' | 'medium' | 'large') => void;
  resetToDefaults: () => void;
}

const defaultState = {
  theme: 'dark' as Theme,
  fontSize: 'medium' as const,
};

export const useThemeStore = create<ThemeState>()(
  persist(
    (set) => ({
      ...defaultState,

      setTheme: (theme) => {
        set({ theme });
      },

      setFontSize: (fontSize) => {
        set({ fontSize });
      },

      resetToDefaults: () => {
        set(defaultState);
      },
    }),
    {
      name: 'theme-preferences',
      // Remove onRehydrateStorage to avoid SSR issues
    }
  )
);

