import { usePlannerStore } from '@/lib/stores/ai-planner-store';
import { User, Sparkles } from 'lucide-react';
import { format } from 'date-fns';
import { zhCN } from 'date-fns/locale';

/**
 * 对话历史组件
 *
 * 功能:
 * - 显示用户和AI的对话历史
 * - 区分不同角色的消息样式
 * - 显示时间戳和轮次信息
 */
export function ConversationView() {
  const { conversation } = usePlannerStore();

  if (conversation.length === 0) {
    return (
      <div className="flex items-center justify-center h-32 text-gray-500">
        <p className="text-sm">暂无对话历史</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {conversation.map((message, index) => {
        const isUser = message.role === 'user';
        const timestamp = new Date(message.timestamp);
        const roundInfo = message.metadata?.questionRound;

        return (
          <div
            key={index}
            className={`flex gap-3 ${isUser ? 'flex-row-reverse' : 'flex-row'}`}
          >
            {/* 头像 */}
            <div
              className={`flex-shrink-0 w-8 h-8 rounded-full flex items-center justify-center ${
                isUser
                  ? 'bg-blue-500/20 text-blue-400'
                  : 'bg-purple-500/20 text-purple-400'
              }`}
            >
              {isUser ? (
                <User className="h-4 w-4" />
              ) : (
                <Sparkles className="h-4 w-4" />
              )}
            </div>

            {/* 消息内容 */}
            <div className={`flex-1 ${isUser ? 'text-right' : 'text-left'}`}>
              <div className="flex items-center gap-2 mb-1">
                <span className="text-xs text-gray-500">
                  {isUser ? '你' : 'AI助手'}
                </span>
                <span className="text-xs text-gray-600">
                  {format(timestamp, 'HH:mm:ss', { locale: zhCN })}
                </span>
                {roundInfo !== undefined && (
                  <span className="text-xs px-1.5 py-0.5 rounded bg-purple-500/20 text-purple-400">
                    第{roundInfo + 1}轮
                  </span>
                )}
              </div>

              <div
                className={`inline-block max-w-[85%] rounded-lg px-4 py-2 ${
                  isUser
                    ? 'bg-blue-500/10 text-white border border-blue-500/30'
                    : 'bg-purple-500/10 text-white border border-purple-500/30'
                }`}
              >
                <p className="text-sm whitespace-pre-wrap break-words">
                  {message.content}
                </p>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
