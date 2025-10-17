import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export type Theme = 'dark' | 'light' | 'auto';
export type ColorScheme = 'blue' | 'green' | 'purple' | 'orange' | 'red';

interface ThemeState {
  theme: Theme;
  colorScheme: ColorScheme;
  fontSize: 'small' | 'medium' | 'large';
  compactMode: boolean;
  highContrast: boolean;
  animations: boolean;

  // Actions
  setTheme: (theme: Theme) => void;
  setColorScheme: (scheme: ColorScheme) => void;
  setFontSize: (size: 'small' | 'medium' | 'large') => void;
  setCompactMode: (compact: boolean) => void;
  setHighContrast: (high: boolean) => void;
  setAnimations: (enabled: boolean) => void;
  resetToDefaults: () => void;
}

const defaultState = {
  theme: 'dark' as Theme,
  colorScheme: 'blue' as ColorScheme,
  fontSize: 'medium' as const,
  compactMode: false,
  highContrast: false,
  animations: true,
};

export const useThemeStore = create<ThemeState>()(
  persist(
    (set) => ({
      ...defaultState,

      setTheme: (theme) => {
        set({ theme });
      },

      setColorScheme: (colorScheme) => {
        set({ colorScheme });
      },

      setFontSize: (fontSize) => {
        set({ fontSize });
      },

      setCompactMode: (compactMode) => {
        set({ compactMode });
      },

      setHighContrast: (highContrast) => {
        set({ highContrast });
      },

      setAnimations: (animations) => {
        set({ animations });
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

