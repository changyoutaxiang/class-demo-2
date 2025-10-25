import { create } from 'zustand';
import { persist } from 'zustand/middleware';

interface ThemeState {
  fontSize: 'small' | 'medium' | 'large';

  // Actions
  setFontSize: (size: 'small' | 'medium' | 'large') => void;
  resetToDefaults: () => void;
}

const defaultState = {
  fontSize: 'medium' as const,
};

export const useThemeStore = create<ThemeState>()(
  persist(
    (set) => ({
      ...defaultState,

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

