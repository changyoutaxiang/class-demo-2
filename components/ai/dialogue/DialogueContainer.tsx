'use client';

import { useState, useRef, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { ConversationMessage, AIDialogueResponse, TerminationDecision } from '@/types/ai-dialogue';
import { ChatMessage } from './ChatMessage';
import { QualityIndicators } from './QualityIndicators';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Send, Loader2, CheckCircle, AlertCircle, Clock, Sparkles } from 'lucide-react';
import { cn } from '@/lib/utils';
import { terminationAnalyzer } from '@/lib/ai/dialogue';

interface DialogueContainerProps {
  onProjectReady: (conversationId: string) => void;
  className?: string;
}

export function DialogueContainer({ className }: DialogueContainerProps) {
  const router = useRouter();
  const [messages, setMessages] = useState<ConversationMessage[]>([]);
  const [inputValue, setInputValue] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [currentResponse, setCurrentResponse] = useState<AIDialogueResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [lastFailedMessage, setLastFailedMessage] = useState<string | null>(null);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const handleSendMessage = async (messageOverride?: string) => {
    const messageContent = messageOverride || inputValue.trim();
    if (!messageContent || isLoading) return;

    const userMessage: ConversationMessage = {
      role: 'user',
      content: messageContent,
      timestamp: new Date().toISOString(),
    };

    setMessages((prev) => [...prev, userMessage]);
    if (!messageOverride) {
      setInputValue('');
    }
    setIsLoading(true);
    setError(null);

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 60000);

    const recentMessages = messages.slice(-6);
    const cleanMessages = recentMessages.map((msg: any) => ({
      role: msg.role,
      content: msg.content,
      timestamp: msg.timestamp,
    }));

    try {
      const response = await fetch('/api/ai/dialogue', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userMessage: userMessage.content,
          conversationId,
          conversationHistory: cleanMessages,
        }),
        signal: controller.signal,
        redirect: 'manual',
      });

      clearTimeout(timeoutId);

      if (response.type === 'opaqueredirect' || response.status === 401) {
        throw new Error('登录已过期，请刷新页面重新登录');
      }

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.error || `请求失败 (${response.status})`);
      }

      const data: AIDialogueResponse = await response.json();

      const assistantMessage: ConversationMessage = {
        role: 'assistant',
        content: data.assistantMessage,
        timestamp: new Date().toISOString(),
      };

      setMessages((prev) => [...prev, assistantMessage]);
      setConversationId(data.conversationId);
      setCurrentResponse(data);
      setLastFailedMessage(null);
    } catch (err: unknown) {
      clearTimeout(timeoutId);

      let errorMessage = '发送消息失败，请重试';

      try {
        if (err && typeof err === 'object') {
          if ('name' in err && err.name === 'AbortError') {
            errorMessage = '请求超时，请检查网络连接或稍后重试';
          } else if ('message' in err && typeof err.message === 'string') {
            if (err.message.includes('Failed to fetch')) {
              errorMessage = '网络连接失败，请检查您的网络';
            } else {
              errorMessage = String(err.message);
            }
          }
        } else if (typeof err === 'string') {
          errorMessage = err;
        }
      // eslint-disable-next-line @typescript-eslint/no-unused-vars
      } catch (parseError) {
        errorMessage = '发生未知错误，请重试';
      }

      setError(errorMessage);
      setLastFailedMessage(messageContent);
      setMessages((prev) => prev.slice(0, -1));
    } finally {
      setIsLoading(false);
      textareaRef.current?.focus();
    }
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSendMessage();
    }
  };

  const handleGenerateProject = () => {
    if (conversationId && messages.length > 0) {
      sessionStorage.setItem(`conversation_${conversationId}`, JSON.stringify(messages));
      router.push(`/ai/preview?conversationId=${conversationId}`);
    }
  };

  const progressPercentage = currentResponse
    ? terminationAnalyzer.getProgressPercentage(currentResponse.quality)
    : 0;

  const getDecisionBadge = (decision: TerminationDecision) => {
    switch (decision) {
      case 'ready':
        return (
          <Badge className="bg-green-600 hover:bg-green-700">
            <CheckCircle className="h-3 w-3 mr-1" />
            准备就绪
          </Badge>
        );
      case 'pause':
        return (
          <Badge className="bg-yellow-600 hover:bg-yellow-700">
            <Clock className="h-3 w-3 mr-1" />
            建议暂停
          </Badge>
        );
      case 'continue':
        return (
          <Badge className="bg-blue-600 hover:bg-blue-700">
            <AlertCircle className="h-3 w-3 mr-1" />
            继续完善
          </Badge>
        );
    }
  };

  return (
    <div className={cn('flex gap-6 h-full min-h-[700px]', className)}>
      <div className="flex-1 flex flex-col min-h-0 max-w-[calc(100%-21rem)]">
        <Card className="flex-1 bg-gray-900 border-gray-700 flex flex-col h-full">
          <CardContent className="flex-1 flex flex-col p-6 min-h-0">
            <div className="flex-1 overflow-y-auto mb-4 space-y-2 min-h-0">
              {messages.length === 0 && (
                <div className="flex flex-col items-center justify-center h-full text-center p-8">
                  <Sparkles className="h-16 w-16 text-purple-500 mb-4" />
                  <h3 className="text-xl font-semibold text-white mb-2">
                    开始创建你的项目
                  </h3>
                  <p className="text-gray-400 max-w-md">
                    告诉我你的项目想法，我会通过几轮对话帮你完善细节，
                    然后自动生成完整的项目结构。
                  </p>
                </div>
              )}

              {messages.map((message, index) => (
                <ChatMessage
                  key={`${message.role}-${index}`}
                  message={message}
                  isLatest={index === messages.length - 1}
                />
              ))}

              {isLoading && (
                <div className="flex items-center gap-2 text-gray-400 ml-12">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span className="text-sm">AI正在思考...</span>
                </div>
              )}

              <div ref={messagesEndRef} />
            </div>

            {error && (
              <Alert variant="destructive" className="mb-4">
                <AlertCircle className="h-4 w-4" />
                <AlertDescription>
                  <div className="flex items-center justify-between">
                    <span>{error}</span>
                    {lastFailedMessage && (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          const msg = lastFailedMessage;
                          setLastFailedMessage(null);
                          setError(null);
                          handleSendMessage(msg);
                        }}
                        disabled={isLoading}
                        className="ml-4"
                      >
                        重试
                      </Button>
                    )}
                  </div>
                </AlertDescription>
              </Alert>
            )}

            {currentResponse && currentResponse.suggestedQuestions && currentResponse.suggestedQuestions.length > 0 && (
              <div className="mb-4">
                <p className="text-sm text-gray-400 mb-2">💡 快速选择：</p>
                <div className="flex flex-wrap gap-2">
                  {currentResponse.suggestedQuestions.map((question, index) => (
                    <Button
                      key={index}
                      variant="outline"
                      size="sm"
                      className="text-xs bg-gray-800 hover:bg-gray-700 border-gray-600"
                      onClick={() => {
                        setInputValue(question);
                        textareaRef.current?.focus();
                      }}
                    >
                      {question}
                    </Button>
                  ))}
                </div>
              </div>
            )}

            <div className="flex gap-2">
              <Textarea
                ref={textareaRef}
                value={inputValue}
                onChange={(e) => setInputValue(e.target.value)}
                onKeyDown={handleKeyPress}
                placeholder={
                  messages.length === 0
                    ? '描述你的项目想法...'
                    : '继续描述项目细节，或回答AI的问题...'
                }
                className="flex-1 min-h-[60px] max-h-[120px] bg-gray-800 border-gray-700 text-white resize-none"
                disabled={isLoading}
              />
              <div className="flex flex-col gap-2">
                <Button
                  onClick={() => handleSendMessage()}
                  disabled={!inputValue.trim() || isLoading}
                  className="bg-blue-600 hover:bg-blue-700"
                >
                  {isLoading ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Send className="h-4 w-4" />
                  )}
                </Button>
                {currentResponse?.canGenerateProject && (
                  <Button
                    onClick={handleGenerateProject}
                    variant="outline"
                    className="bg-green-600 hover:bg-green-700 border-green-500 text-white"
                  >
                    <Sparkles className="h-4 w-4" />
                  </Button>
                )}
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="w-80 flex-shrink-0 flex flex-col gap-4 max-h-full overflow-y-auto">
        {currentResponse && (
          <>
            <QualityIndicators
              quality={currentResponse.quality}
              progressPercentage={progressPercentage}
            />

            <Card className="bg-gray-800 border-gray-700">
              <CardContent className="p-4">
                <div className="flex items-center justify-between mb-3">
                  <span className="text-sm font-medium text-white">对话状态</span>
                  {getDecisionBadge(currentResponse.terminationAnalysis.decision)}
                </div>

                {currentResponse.terminationAnalysis.decision === 'ready' && (
                  <Button
                    onClick={handleGenerateProject}
                    className="w-full bg-gradient-to-r from-purple-600 to-blue-600 hover:from-purple-700 hover:to-blue-700"
                  >
                    <Sparkles className="h-4 w-4 mr-2" />
                    生成项目
                  </Button>
                )}

                {currentResponse.terminationAnalysis.decision === 'continue' && (
                  <div className="text-xs text-gray-400 space-y-2">
                    <p>还有一些细节需要完善：</p>
                    {currentResponse.terminationAnalysis.qualityGaps?.slice(0, 2).map((gap: any) => (
                      <div key={gap.dimension} className="flex items-center justify-between">
                        <span className="capitalize">{gap.dimension}</span>
                        <span className="text-gray-500">
                          {gap.currentScore}/{gap.targetScore}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </>
        )}
      </div>
    </div>
  );
}