'use client';

import { useState } from 'react';
import { DraggableBubble } from './draggable-bubble';
import { QuickCreateBubble } from './quick-create-bubble';
import { QuickCreatePanel } from './quick-create-panel';
import { ContentType } from '@/types/quick-create';
import { usePageContext } from '@/contexts/page-context';

interface QuickCreateContainerProps {
  className?: string;
}

export function QuickCreateContainer({ className }: QuickCreateContainerProps) {
  const [isPanelOpen, setIsPanelOpen] = useState(false);
  const [contentType, setContentType] = useState<ContentType>('auto');
  const { currentProjectId, currentProjectName } = usePageContext();

  const handleOpenPanel = (type: ContentType) => {
    setContentType(type);
    setIsPanelOpen(true);
  };

  const handleClosePanel = () => {
    setIsPanelOpen(false);
  };

  return (
    <>
      <DraggableBubble className={className}>
        <QuickCreateBubble onOpenPanel={handleOpenPanel} />
      </DraggableBubble>

      {isPanelOpen && (
        <QuickCreatePanel
          type={contentType}
          isOpen={isPanelOpen}
          onClose={handleClosePanel}
          contextProjectId={currentProjectId}
          contextProjectName={currentProjectName}
        />
      )}
    </>
  );
}