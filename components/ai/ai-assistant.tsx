"use client";

import { useState, useRef, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Bot,
  User,
  Send,
  Loader2,
  CheckCircle,
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  XCircle,
  MessageCircle,
  Sparkles,
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  Clock,
  Target,
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  AlertCircle
} from "lucide-react";
import { toast } from "sonner";

interface Message {
  id: string;
  type: 'user' | 'assistant';
  content: string;
  timestamp: Date;
  command?: {
    type: string;
    confidence: number;
    explanation: string;
  };
  result?: any;
}

interface AIAssistantProps {
  projectId?: string;
  className?: string;
}

export function AIAssistant({ projectId, className }: AIAssistantProps) {
  const [messages, setMessages] = useState<Message[]>([
    {
      id: '1',
      type: 'assistant',
      content: '您好！我是AI助手，可以帮助您通过自然语言管理项目和任务。\n\n例如：\n• "创建一个高优先级的登录功能任务"\n• "将数据库设计任务标记为已完成"\n• "显示所有阻塞的任务"\n• "创建一个新项目叫移动端开发"\n\n请告诉我您想要做什么！',
      timestamp: new Date()
    }
  ]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const scrollAreaRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    // 滚动到底部
    if (scrollAreaRef.current) {
      scrollAreaRef.current.scrollTop = scrollAreaRef.current.scrollHeight;
    }
  }, [messages]);

  const handleSendMessage = async () => {
    if (!input.trim() || loading) return;

    const userMessage: Message = {
      id: Date.now().toString(),
      type: 'user',
      content: input.trim(),
      timestamp: new Date()
    };

    setMessages(prev => [...prev, userMessage]);
    setInput('');
    setLoading(true);

    try {
      const response = await fetch('/api/ai/natural-language', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          message: userMessage.content,
          projectId
        })
      });

      if (!response.ok) {
        throw new Error('AI 请求失败');
      }

      const data = await response.json();

      const assistantMessage: Message = {
        id: (Date.now() + 1).toString(),
        type: 'assistant',
        content: getResponseMessage(data),
        timestamp: new Date(),
        command: data.command,
        result: data.result
      };

      setMessages(prev => [...prev, assistantMessage]);

      // 如果是成功的操作，显示成功提示
      if (data.result?.success) {
        toast.success(data.result.message || '操作完成');
      }
    } catch (error) {
      console.error('Error sending message:', error);
      const errorMessage: Message = {
        id: (Date.now() + 1).toString(),
        type: 'assistant',
        content: '抱歉，处理您的请求时出现了错误。请稍后重试。',
        timestamp: new Date()
      };
      setMessages(prev => [...prev, errorMessage]);
      toast.error('AI 助手暂时不可用');
    } finally {
      setLoading(false);
    }
  };

  const getResponseMessage = (data: unknown): string => {
    const { command, result } = data as any;

    if (result?.error) {
      return `❌ ${result.error}`;
    }

    if (result?.success) {
      let message = `✅ ${result.message}\n\n`;

      // 根据命令类型添加额外信息
      if (command.type === 'create_task' && result.task) {
        message += `任务详情：\n• 名称：${result.task.name}\n• 状态：${result.task.status}\n• 优先级：${result.task.priority}`;
      } else if (command.type === 'create_project' && result.project) {
        message += `项目详情：\n• 名称：${result.project.name}\n• 状态：${result.project.status}\n• 优先级：${result.project.priority}`;
      } else if (command.type === 'query_status' && result.tasks) {
        if (result.tasks.length > 0) {
          message += `任务列表：\n${result.tasks.map((task: any, index: number) =>
            `${index + 1}. ${task.name} - ${task.status} ${task.priority ? `(${task.priority})` : ''}`
          ).join('\n')}`;
        } else {
          message += '没有找到匹配的任务。';
        }
      }

      return message;
    }

    // 🔧 优化：对 general_help 类型返回友好的对话内容
    if (command?.type === 'general_help') {
      return `您好！😊 我可以帮您：

• 创建任务和项目
• 查询任务状态
• 更新任务信息

您可以试试：
"创建一个高优先级的登录功能任务"
"显示所有待办任务"
"查看项目进度"`;
    }

    return command?.explanation || '我理解了您的请求，但无法执行。';
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSendMessage();
    }
  };

  const getCommandIcon = (type: string) => {
    switch (type) {
      case 'create_task':
        return <Target className="h-4 w-4" />;
      case 'update_task':
        return <CheckCircle className="h-4 w-4" />;
      case 'query_status':
        return <MessageCircle className="h-4 w-4" />;
      case 'create_project':
        return <Sparkles className="h-4 w-4" />;
      default:
        return <Bot className="h-4 w-4" />;
    }
  };

  const getCommandColor = (confidence: number) => {
    if (confidence >= 0.8) return 'bg-green-500';
    if (confidence >= 0.6) return 'bg-yellow-500';
    return 'bg-red-500';
  };

  return (
    <Card className={`bg-[#1e293b] border-[#475569] ${className}`}>
      <CardHeader>
        <CardTitle className="text-white flex items-center gap-2">
          <Bot className="h-5 w-5" />
          AI 助手
          {projectId && (
            <Badge variant="outline" className="text-gray-300 border-gray-600">
              项目上下文
            </Badge>
          )}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* 消息列表 */}
        <div
          ref={scrollAreaRef}
          className="h-[400px] overflow-y-auto space-y-4"
        >
          {messages.map((message: any) => (
            <div
              key={message.id}
              className={`flex gap-3 ${
                message.type === 'user' ? 'justify-end' : 'justify-start'
              }`}
            >
              <div
                className={`flex gap-3 max-w-[80%] ${
                  message.type === 'user' ? 'flex-row-reverse' : ''
                }`}
              >
                {/* 头像 */}
                <div
                  className={`flex-shrink-0 w-8 h-8 rounded-full flex items-center justify-center ${
                    message.type === 'user'
                      ? 'bg-[#3b82f6]'
                      : 'bg-[#475569]'
                  }`}
                >
                  {message.type === 'user' ? (
                    <User className="h-4 w-4 text-white" />
                  ) : (
                    <Bot className="h-4 w-4 text-white" />
                  )}
                </div>

                {/* 消息内容 */}
                <div
                  className={`p-3 rounded-lg ${
                    message.type === 'user'
                      ? 'bg-[#3b82f6] text-white'
                      : 'bg-[#0f172a] border border-[#475569] text-gray-300'
                  }`}
                >
                  <div className="whitespace-pre-wrap text-sm">
                    {message.content}
                  </div>

                  {/* 命令信息 */}
                  {message.command && (
                    <div className="mt-2 pt-2 border-t border-gray-600">
                      <div className="flex items-center gap-2 text-xs">
                        {getCommandIcon(message.command.type)}
                        <span className="text-gray-400">
                          {message.command.explanation}
                        </span>
                        <div
                          className={`w-2 h-2 rounded-full ${getCommandColor(
                            message.command.confidence
                          )}`}
                        />
                        <span className="text-gray-500">
                          {Math.round(message.command.confidence * 100)}%
                        </span>
                      </div>
                    </div>
                  )}

                  {/* 时间戳 */}
                  <div className="mt-1 text-xs text-gray-500">
                    {message.timestamp.toLocaleTimeString()}
                  </div>
                </div>
              </div>
            </div>
          ))}

          {/* 加载状态 */}
          {loading && (
            <div className="flex justify-start">
              <div className="flex gap-3">
                <div className="flex-shrink-0 w-8 h-8 rounded-full bg-[#475569] flex items-center justify-center">
                  <Bot className="h-4 w-4 text-white" />
                </div>
                <div className="bg-[#0f172a] border border-[#475569] p-3 rounded-lg">
                  <div className="flex items-center gap-2">
                    <Loader2 className="h-4 w-4 animate-spin text-[#3b82f6]" />
                    <span className="text-gray-400 text-sm">AI 正在思考...</span>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* 输入区域 */}
        <div className="flex gap-2">
          <Input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyPress={handleKeyPress}
            placeholder="输入您的指令..."
            disabled={loading}
            className="flex-1 bg-[#0f172a] border-[#475569] text-white placeholder-gray-400"
          />
          <Button
            onClick={handleSendMessage}
            disabled={!input.trim() || loading}
            size="icon"
            className="bg-[#3b82f6] hover:bg-[#2563eb]"
          >
            {loading ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Send className="h-4 w-4" />
            )}
          </Button>
        </div>

        {/* 快捷指令 */}
        <div className="space-y-2">
          <p className="text-xs text-gray-400">快捷指令：</p>
          <div className="flex flex-wrap gap-2">
            {[
              '显示所有待办任务',
              '创建一个测试任务',
              '查看项目进度',
              '显示阻塞的任务'
            ].map((command: any) => (
              <Button
                key={command}
                variant="outline"
                size="sm"
                onClick={() => setInput(command)}
                disabled={loading}
                className="text-xs bg-[#0f172a] border-[#475569] text-gray-400 hover:bg-[#475569] hover:text-white"
              >
                {command}
              </Button>
            ))}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}