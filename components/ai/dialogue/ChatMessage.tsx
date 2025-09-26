'use client';

import { ConversationMessage } from '@/types/ai-dialogue';
import { cn } from '@/lib/utils';
import { Bot, User } from 'lucide-react';
import { format, isValid } from 'date-fns';
import { zhCN } from 'date-fns/locale';
import { useMemo, memo } from 'react';

interface ChatMessageProps {
  message: ConversationMessage;
  isLatest?: boolean;
}

export const ChatMessage = memo(function ChatMessage({ message, isLatest = false }: ChatMessageProps) {
  const isUser = message.role === 'user';

  const formattedTime = useMemo(() => {
    const date = typeof message.timestamp === 'string'
      ? new Date(message.timestamp)
      : message.timestamp;

    return isValid(date) ? format(date, 'HH:mm', { locale: zhCN }) : '--:--';
  }, [message.timestamp]);

  return (
    <div
      className={cn(
        'flex gap-3 mb-4 animate-in fade-in slide-in-from-bottom-2',
        isUser ? 'justify-end' : 'justify-start'
      )}
    >
      {!isUser && (
        <div className="flex-shrink-0">
          <div className="h-8 w-8 rounded-full bg-gradient-to-br from-purple-500 to-blue-500 flex items-center justify-center">
            <Bot className="h-5 w-5 text-white" />
          </div>
        </div>
      )}

      <div
        className={cn(
          'flex flex-col max-w-[80%]',
          isUser ? 'items-end' : 'items-start'
        )}
      >
        <div
          className={cn(
            'rounded-2xl px-4 py-3 shadow-sm',
            isUser
              ? 'bg-blue-600 text-white rounded-br-none'
              : 'bg-gray-800 text-gray-100 rounded-bl-none border border-gray-700'
          )}
        >
          <div className="whitespace-pre-wrap break-words text-sm leading-relaxed">
            {message.content}
          </div>
        </div>

        <div className="mt-1 px-2">
          <span className="text-xs text-gray-500">
            {formattedTime}
          </span>
        </div>
      </div>

      {isUser && (
        <div className="flex-shrink-0">
          <div className="h-8 w-8 rounded-full bg-gradient-to-br from-green-500 to-emerald-500 flex items-center justify-center">
            <User className="h-5 w-5 text-white" />
          </div>
        </div>
      )}
    </div>
  );
});