'use client';

import { createContext, useContext, useState, ReactNode } from 'react';

interface PageContextValue {
  currentProjectId: string | null;
  currentProjectName: string | null;
  currentTaskId: string | null;
  currentTaskName: string | null;
  setCurrentProject: (id: string | null, name?: string | null) => void;
  setCurrentTask: (id: string | null, name?: string | null) => void;
  clearContext: () => void;
}

const PageContext = createContext<PageContextValue | undefined>(undefined);

export function PageContextProvider({ children }: { children: ReactNode }) {
  const [currentProjectId, setCurrentProjectId] = useState<string | null>(null);
  const [currentProjectName, setCurrentProjectName] = useState<string | null>(null);
  const [currentTaskId, setCurrentTaskId] = useState<string | null>(null);
  const [currentTaskName, setCurrentTaskName] = useState<string | null>(null);

  const setCurrentProject = (id: string | null, name: string | null = null) => {
    setCurrentProjectId(id);
    setCurrentProjectName(name);
  };

  const setCurrentTask = (id: string | null, name: string | null = null) => {
    setCurrentTaskId(id);
    setCurrentTaskName(name);
  };

  const clearContext = () => {
    setCurrentProjectId(null);
    setCurrentProjectName(null);
    setCurrentTaskId(null);
    setCurrentTaskName(null);
  };

  return (
    <PageContext.Provider
      value={{
        currentProjectId,
        currentProjectName,
        currentTaskId,
        currentTaskName,
        setCurrentProject,
        setCurrentTask,
        clearContext,
      }}
    >
      {children}
    </PageContext.Provider>
  );
}

export function usePageContext() {
  const context = useContext(PageContext);
  if (context === undefined) {
    throw new Error('usePageContext must be used within PageContextProvider');
  }
  return context;
}