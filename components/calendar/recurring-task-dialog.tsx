'use client';

import React from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';

interface RecurringTaskDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function RecurringTaskDialog({ open, onOpenChange }: RecurringTaskDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>创建重复任务</DialogTitle>
        </DialogHeader>
        <div className="p-4">
          <p>重复任务功能开发中...</p>
        </div>
      </DialogContent>
    </Dialog>
  );
}
