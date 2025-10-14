"use client";

import { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { ScrollArea } from '@/components/ui/scroll-area';
import {
  MessageCircle,
  Send,
  Plus,
  Loader2,
  User,
  Bot,
  FolderOpen,
  ListTodo,
  X
} from 'lucide-react';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';
import { ContextSelectorDialog } from '@/components/ai/context/ContextSelectorDialog';
import { Project as ProjectType, Task as TaskType } from '@/types';
import { useTimezone } from '@/lib/hooks/useTimezone';

// 消息长度限制
const MAX_MESSAGE_LENGTH = 2000;

// 调试模式（只在开发环境启用）
const DEBUG = process.env.NODE_ENV === 'development';

interface Message {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  created_at: string;
}

interface Conversation {
  id: string;
  title: string;
  created_at: string;
  updated_at: string;
}

interface ConversationContext {
  id: string;
  context_type: 'project' | 'task';
  context_id: string;
  added_at: string;
  details?: {
    id: string;
    name: string;
    status?: string;
    priority?: string;
    project?: { id: string; name: string } | null;
  } | null;
}

export function AIConversation() {
  // 时区 Hook
  const { formatters } = useTimezone();

  // 对话相关状态
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [currentConversationId, setCurrentConversationId] = useState<string | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [contexts, setContexts] = useState<ConversationContext[]>([]);

  // 输入相关状态
  const [inputMessage, setInputMessage] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [messageVersion, setMessageVersion] = useState(0);

  // 上下文选择状态
  const [projects, setProjects] = useState<ProjectType[]>([]);
  const [tasks, setTasks] = useState<TaskType[]>([]);
  const [isContextDialogOpen, setIsContextDialogOpen] = useState(false);
  const [isAddingContexts, setIsAddingContexts] = useState(false);

  const scrollAreaRef = useRef<HTMLDivElement>(null);

  // 获取对话列表
  const fetchConversations = async () => {
    try {
      const response = await fetch('/api/ai/conversations');
      if (response.ok) {
        const data = await response.json();
        setConversations(data.conversations || []);
      }
    } catch (error) {
      console.error('获取对话列表失败:', error);
    }
  };

  // 获取项目列表
  const fetchProjects = async () => {
    try {
      const response = await fetch('/api/projects');
      if (response.ok) {
        const data = await response.json();
        setProjects(data.data?.projects || []);
      }
    } catch (error) {
      console.error('获取项目列表失败:', error);
    }
  };

  // 获取任务列表
  const fetchTasks = async (projectId?: string) => {
    try {
      const url = projectId ? `/api/tasks?projectId=${projectId}` : '/api/tasks';
      const response = await fetch(url);
      if (response.ok) {
        const data = await response.json();
        // 兼容不同的 API 返回格式
        setTasks(data.data?.tasks || data.tasks || data.data || []);
      }
    } catch (error) {
      console.error('获取任务列表失败:', error);
      setTasks([]); // 失败时设置为空数组，避免 undefined
    }
  };

  // 创建新对话
  const createConversation = async () => {
    try {
      setIsLoading(true);
      const response = await fetch('/api/ai/conversations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title: `新对话 - ${formatters.formatDateTime(new Date())}` })
      });

      if (response.ok) {
        const data = await response.json();
        setCurrentConversationId(data.conversation.id);
        await fetchConversations();
        toast.success('创建对话成功');
      }
    } catch {
      toast.error('创建对话失败');
    } finally {
      setIsLoading(false);
    }
  };

  // 获取对话消息
  const fetchMessages = useCallback(async (conversationId: string) => {
    try {
      const response = await fetch(`/api/ai/conversations/${conversationId}/messages`);
      if (response.ok) {
        const data = await response.json();
        setMessages(data.messages || []);
      }
    } catch (error) {
      console.error('获取消息失败:', error);
    }
  }, []);

  // 获取对话上下文
  const fetchContexts = useCallback(async (conversationId: string) => {
    try {
      const response = await fetch(`/api/ai/conversations/${conversationId}/contexts`);
      if (response.ok) {
        const data = await response.json();
        if (DEBUG) console.log('📂 获取到的上下文:', data.contexts);
        // 确保contexts是数组
        const contextsData = Array.isArray(data.contexts) ? data.contexts : [];
        setContexts(contextsData);
      }
    } catch (error) {
      console.error('获取上下文失败:', error);
      toast.error('获取上下文失败，请刷新页面重试');
    }
  }, []);

  // 批量添加上下文（带完善的错误处理）
  const batchAddContexts = async (selectedItems: { type: 'project' | 'task'; id: string }[]) => {
    if (!currentConversationId || selectedItems.length === 0) return;

    // 过滤掉已存在的上下文，避免重复添加
    const existingIds = new Set(
      contexts.map(ctx => `${ctx.context_type}:${ctx.context_id}`)
    );

    const newItems = selectedItems.filter(
      item => !existingIds.has(`${item.type}:${item.id}`)
    );

    if (newItems.length === 0) {
      toast.info('所选上下文已全部存在');
      return;
    }

    if (newItems.length < selectedItems.length) {
      const duplicateCount = selectedItems.length - newItems.length;
      toast.info(`已过滤 ${duplicateCount} 个重复项`);
    }

    setIsAddingContexts(true);
    try {
      // 为每个上下文单独处理错误
      const addPromises = newItems.map(async (item) => {
        try {
          const res = await fetch(`/api/ai/conversations/${currentConversationId}/contexts`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              contextType: item.type,
              contextId: item.id
            })
          });

          if (!res.ok) {
            const errorData = await res.json().catch(() => ({ error: '未知错误' }));
            return { success: false, item, error: errorData.error || '添加失败' };
          }
          return { success: true, item };
        } catch {
          return { success: false, item, error: '网络请求失败' };
        }
      });

      const results = await Promise.all(addPromises);
      const succeeded = results.filter(r => r.success);
      const failed = results.filter(r => !r.success);

      // 刷新上下文列表（即使部分失败也要刷新）
      await fetchContexts(currentConversationId);

      // 根据结果提供详细反馈
      if (failed.length === 0) {
        toast.success(`成功添加 ${succeeded.length} 个上下文`);
      } else if (succeeded.length > 0) {
        toast.warning(`成功添加 ${succeeded.length} 个，失败 ${failed.length} 个`);
        if (DEBUG) {
          console.error('添加失败的上下文:', failed);
        }
      } else {
        toast.error('所有上下文添加失败，请重试');
        if (DEBUG) {
          console.error('失败详情:', failed);
        }
      }
    } catch (error) {
      console.error('批量添加上下文异常:', error);
      toast.error('添加上下文失败，请重试');
    } finally {
      setIsAddingContexts(false);
    }
  };

  // 移除上下文
  const removeContext = async (contextId: string) => {
    if (!currentConversationId) return;

    try {
      const response = await fetch(`/api/ai/conversations/${currentConversationId}/contexts/${contextId}`, {
        method: 'DELETE'
      });

      if (response.ok) {
        await fetchContexts(currentConversationId);
        toast.success('移除上下文成功');
      }
    } catch {
      toast.error('移除上下文失败');
    }
  };

  // 发送消息
  const sendMessage = async () => {
    if (!currentConversationId || !inputMessage.trim()) return;

    // 验证消息长度
    if (inputMessage.length > MAX_MESSAGE_LENGTH) {
      toast.error(`消息长度不能超过${MAX_MESSAGE_LENGTH}字符`);
      return;
    }

    const currentVersion = messageVersion + 1;
    setMessageVersion(currentVersion);

    try {
      setIsSending(true);
      // 清理和转义输入
      const userMessage = inputMessage.trim();
      setInputMessage('');

      if (DEBUG) {
        console.log('📤 发送消息:', userMessage);
        console.log('📂 当前上下文:', contexts);
      }

      // 立即显示用户消息
      const tempId = 'temp-' + Date.now();
      setMessages(prev => [...prev, {
        id: tempId,
        role: 'user',
        content: userMessage,
        created_at: new Date().toISOString()
      }]);

      const response = await fetch(`/api/ai/conversations/${currentConversationId}/messages`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: userMessage, stream: false })
      });

      if (response.ok) {
        // eslint-disable-next-line @typescript-eslint/no-unused-vars
        const _data = await response.json();
        // 只有当前版本最新时才更新消息列表
        setMessageVersion(prev => {
          if (prev === currentVersion) {
            fetchMessages(currentConversationId);
          }
          return prev;
        });
      }
    } catch {
      toast.error('发送消息失败');
    } finally {
      setIsSending(false);
    }
  };

  // 初始化
  useEffect(() => {
    fetchConversations();
    fetchProjects();
    fetchTasks(); // 加载所有任务供 Dialog 使用
  }, []);

  // 选择对话时加载消息和上下文
  useEffect(() => {
    if (currentConversationId) {
      fetchMessages(currentConversationId);
      fetchContexts(currentConversationId);
    }
  }, [currentConversationId, fetchMessages, fetchContexts]);

  // 自动滚动到底部
  useEffect(() => {
    if (scrollAreaRef.current) {
      const scrollContainer = scrollAreaRef.current.querySelector('[data-radix-scroll-area-viewport]');
      if (scrollContainer) {
        scrollContainer.scrollTop = scrollContainer.scrollHeight;
      }
    }
  }, [messages]);

  // 缓存 initialSelected 映射结果，避免每次渲染都创建新数组
  const initialSelectedContexts = useMemo(
    () => contexts.map(ctx => ({
      type: ctx.context_type,
      id: ctx.context_id
    })),
    [contexts]
  );

  return (
    <div className="flex h-full gap-4">
      {/* 左侧：对话列表 */}
      <Card className="w-80 flex flex-col">
        <CardHeader className="flex-shrink-0 pb-3">
          <div className="flex items-center justify-between gap-2">
            <CardTitle className="text-lg flex-shrink-0">对话历史</CardTitle>
            <Button
              size="sm"
              onClick={createConversation}
              disabled={isLoading}
              className="flex-shrink-0"
            >
              <Plus className="h-4 w-4 mr-1" />
              新建
            </Button>
          </div>
        </CardHeader>
        <CardContent className="flex-1 p-0 overflow-hidden">
          <ScrollArea className="h-full px-4">
            <div className="space-y-2 pb-4">
              {conversations.map((conv: any) => (
                <div
                  key={conv.id}
                  onClick={() => setCurrentConversationId(conv.id)}
                  className={cn(
                    "p-3 rounded-lg cursor-pointer transition-colors",
                    currentConversationId === conv.id
                      ? "bg-blue-500 text-white"
                      : "bg-gray-700 hover:bg-gray-600 text-gray-300"
                  )}
                >
                  <div className="font-medium truncate">{conv.title}</div>
                  <div className="text-xs opacity-70 mt-1">
                    {formatters.formatDateTime(conv.updated_at)}
                  </div>
                </div>
              ))}
              {conversations.length === 0 && (
                <div className="text-center text-gray-500 py-8">
                  暂无对话记录
                </div>
              )}
            </div>
          </ScrollArea>
        </CardContent>
      </Card>

      {/* 右侧：对话内容 */}
      {currentConversationId ? (
        <Card className="flex-1 flex flex-col">
          {/* 上下文区域 */}
          <CardHeader className="flex-shrink-0 border-b border-gray-700">
            <div className="space-y-3">
              <CardTitle className="text-lg">对话上下文</CardTitle>

              {/* 当前上下文列表 */}
              {Array.isArray(contexts) && contexts.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {contexts.map((ctx: any) => {
                    const displayName = ctx.details?.name || `${ctx.context_type === 'project' ? '项目' : '任务'}: ${ctx.context_id.substring(0, 8)}`;

                    return (
                      <div
                        key={ctx.id}
                        className="flex items-center gap-2 px-3 py-1.5 bg-blue-500/20 text-blue-400 rounded-full text-sm"
                      >
                        {ctx.context_type === 'project' ? (
                          <FolderOpen className="h-3 w-3" />
                        ) : (
                          <ListTodo className="h-3 w-3" />
                        )}
                        <span className="font-medium">{displayName}</span>
                        <button
                          onClick={() => removeContext(ctx.id)}
                          className="hover:text-red-400 transition-colors ml-1"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* 添加上下文按钮 */}
              <Button
                variant="outline"
                size="sm"
                onClick={() => setIsContextDialogOpen(true)}
                className="w-full"
              >
                <Plus className="h-4 w-4 mr-2" />
                添加上下文
              </Button>
            </div>
          </CardHeader>

          {/* 消息区域 */}
          <CardContent className="flex-1 p-0 overflow-hidden flex flex-col">
            <ScrollArea className="flex-1 p-4" ref={scrollAreaRef}>
              <div className="space-y-4">
                {messages.map((msg: any) => (
                  <div
                    key={msg.id}
                    className={cn(
                      "flex gap-3",
                      msg.role === 'user' ? 'justify-end' : 'justify-start'
                    )}
                  >
                    {msg.role === 'assistant' && (
                      <div className="h-8 w-8 rounded-full bg-blue-500 flex items-center justify-center flex-shrink-0">
                        <Bot className="h-5 w-5 text-white" />
                      </div>
                    )}
                    <div
                      className={cn(
                        "max-w-[70%] rounded-lg p-3",
                        msg.role === 'user'
                          ? 'bg-blue-500 text-white'
                          : 'bg-gray-700 text-gray-100'
                      )}
                    >
                      <div className="whitespace-pre-wrap">{msg.content}</div>
                      <div className="text-xs opacity-70 mt-1">
                        {formatters.formatTime(msg.created_at)}
                      </div>
                    </div>
                    {msg.role === 'user' && (
                      <div className="h-8 w-8 rounded-full bg-gray-600 flex items-center justify-center flex-shrink-0">
                        <User className="h-5 w-5 text-white" />
                      </div>
                    )}
                  </div>
                ))}
                {isSending && (
                  <div className="flex gap-3 justify-start">
                    <div className="h-8 w-8 rounded-full bg-blue-500 flex items-center justify-center flex-shrink-0">
                      <Bot className="h-5 w-5 text-white" />
                    </div>
                    <div className="bg-gray-700 rounded-lg p-3">
                      <Loader2 className="h-5 w-5 animate-spin text-blue-400" />
                    </div>
                  </div>
                )}
              </div>
            </ScrollArea>

            {/* 输入区域 */}
            <div className="border-t border-gray-700 p-4">
              <div className="space-y-2">
                <div className="flex gap-2">
                  <Input
                    value={inputMessage}
                    onChange={(e) => setInputMessage(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && !e.shiftKey) {
                        e.preventDefault();
                        sendMessage();
                      }
                    }}
                    placeholder="输入消息..."
                    disabled={isSending}
                    className="flex-1"
                  />
                  <Button onClick={sendMessage} disabled={isSending || !inputMessage.trim()}>
                    {isSending ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Send className="h-4 w-4" />
                    )}
                  </Button>
                </div>
                <div className={cn(
                  "text-xs text-right",
                  inputMessage.length > MAX_MESSAGE_LENGTH ? "text-red-400" : "text-gray-500"
                )}>
                  {inputMessage.length} / {MAX_MESSAGE_LENGTH}
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      ) : (
        <Card className="flex-1 flex items-center justify-center">
          <div className="text-center text-gray-500">
            <MessageCircle className="h-16 w-16 mx-auto mb-4 opacity-50" />
            <p>选择一个对话或创建新对话开始聊天</p>
          </div>
        </Card>
      )}

      {/* 上下文选择 Dialog */}
      <ContextSelectorDialog
        open={isContextDialogOpen}
        onOpenChange={setIsContextDialogOpen}
        projects={projects}
        tasks={tasks}
        onConfirm={batchAddContexts}
        initialSelected={initialSelectedContexts}
        isLoading={isAddingContexts}
      />
    </div>
  );
}
