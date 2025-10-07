"use client";

import { useState, useEffect, useRef } from 'react';
import { useAIStore } from '@/store/aiStore';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { MessageCircle, Send, ThumbsUp, ThumbsDown, Database, Loader2, Clock, User, Bot, Filter } from 'lucide-react';
import { toast } from 'sonner';

interface ProjectQAProps {
  className?: string;
}

interface ProjectGroup {
  id: string;
  name: string;
  description?: string;
}

interface Project {
  id: string;
  name: string;
  description?: string;
  project_group_id: string;
}

interface Task {
  id: string;
  name: string;
  description?: string;
  project_id: string;
}

export function ProjectQA({ className }: ProjectQAProps) {
  const {
    conversations,
    isLoadingConversations,
    knowledgeStats,
    isLoadingKnowledgeStats,
    askQuestion,
    fetchConversations,
    rateResponse,
    fetchKnowledgeStats,
    syncKnowledgeBase
  } = useAIStore();

  const [question, setQuestion] = useState('');
  const [isAsking, setIsAsking] = useState(false);
  const scrollAreaRef = useRef<HTMLDivElement>(null);

  // 层级选择状态
  const [scopeLevel, setScopeLevel] = useState<'all' | 'project_group' | 'project' | 'task'>('all');
  const [selectedGroupId, setSelectedGroupId] = useState<string>('');
  const [selectedProjectId, setSelectedProjectId] = useState<string>('');
  const [selectedTaskId, setSelectedTaskId] = useState<string>('');

  // 数据状态
  const [projectGroups, setProjectGroups] = useState<ProjectGroup[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const [isLoadingOptions, setIsLoadingOptions] = useState(false);

  // 获取项目组列表
  const fetchProjectGroups = async () => {
    try {
      const response = await fetch('/api/project-groups');
      if (response.ok) {
        const data = await response.json();
        setProjectGroups(data);
      }
    } catch (error) {
      console.error('获取项目组失败:', error);
    }
  };

  // 获取项目列表
  const fetchProjects = async (groupId?: string) => {
    try {
      const url = groupId ? `/api/projects?groupId=${groupId}` : '/api/projects';
      const response = await fetch(url);
      if (response.ok) {
        const data = await response.json();
        setProjects(data.data || data);
      }
    } catch (error) {
      console.error('获取项目失败:', error);
    }
  };

  // 获取任务列表
  const fetchTasks = async (projectId?: string) => {
    try {
      const url = projectId ? `/api/tasks?projectId=${projectId}` : '/api/tasks';
      const response = await fetch(url);
      if (response.ok) {
        const data = await response.json();
        setTasks(data.data || data);
      }
    } catch (error) {
      console.error('获取任务失败:', error);
    }
  };

  useEffect(() => {
    // 初始化：获取对话历史和知识库统计
    const initializeData = async () => {
      try {
        await fetchConversations();
      } catch (error) {
        console.log('获取对话历史失败，可能数据库还未就绪:', error);
      }

      try {
        await fetchKnowledgeStats();
      } catch (error) {
        console.log('获取知识库统计失败，可能数据库还未就绪:', error);
      }

      // 获取基础数据
      await fetchProjectGroups();
    };

    initializeData();
  }, [fetchConversations, fetchKnowledgeStats]);

  // 层级选择变化时的处理
  useEffect(() => {
    if (scopeLevel === 'project_group' || scopeLevel === 'project' || scopeLevel === 'task') {
      fetchProjects();
    }
  }, [scopeLevel]);

  useEffect(() => {
    if (selectedGroupId && (scopeLevel === 'project' || scopeLevel === 'task')) {
      fetchProjects(selectedGroupId);
      setSelectedProjectId('');
      setSelectedTaskId('');
    }
  }, [selectedGroupId, scopeLevel]);

  useEffect(() => {
    if (selectedProjectId && scopeLevel === 'task') {
      fetchTasks(selectedProjectId);
      setSelectedTaskId('');
    }
  }, [selectedProjectId, scopeLevel]);

  // 层级选择变化时更新知识库统计
  useEffect(() => {
    const updateStats = async () => {
      try {
        const scopeParams = {
          scope_level: scopeLevel,
          project_group_id: selectedGroupId || undefined,
          project_id: selectedProjectId || undefined,
          task_id: selectedTaskId || undefined
        };
        await fetchKnowledgeStats(scopeParams);
      } catch (error) {
        console.log('更新知识库统计失败:', error);
      }
    };

    updateStats();
  }, [scopeLevel, selectedGroupId, selectedProjectId, selectedTaskId, fetchKnowledgeStats]);

  // 单独的重试机制，避免依赖循环
  useEffect(() => {
    const retryInterval = setInterval(() => {
      if (!knowledgeStats) {
        fetchKnowledgeStats().catch(error => {
          console.log('重试获取知识库统计失败:', error);
        });
      }
    }, 30000);

    return () => clearInterval(retryInterval);
  }, [knowledgeStats, fetchKnowledgeStats]);

  // 自动滚动到底部
  useEffect(() => {
    if (scrollAreaRef.current) {
      scrollAreaRef.current.scrollTop = scrollAreaRef.current.scrollHeight;
    }
  }, [conversations]);

  const handleAskQuestion = async () => {
    if (!question.trim() || isAsking) return;

    setIsAsking(true);
    const currentQuestion = question;
    setQuestion('');

    try {
      // 构建层级上下文参数
      const contextParams = {
        scope_level: scopeLevel,
        project_group_id: selectedGroupId || undefined,
        project_id: selectedProjectId || undefined,
        task_id: selectedTaskId || undefined
      };

      await askQuestion(currentQuestion, undefined, contextParams);
      toast.success('问题提交成功');
    } catch (error) {
      console.error('提问失败:', error);
      toast.error('提问失败，请重试');
      setQuestion(currentQuestion); // 恢复问题文本
    } finally {
      setIsAsking(false);
    }
  };

  const handleRating = async (conversationId: string, rating: number) => {
    try {
      await rateResponse(conversationId, rating);
      toast.success('评价已提交');
    } catch (error) {
      console.error('评价失败:', error);
      toast.error('评价失败');
    }
  };

  const handleSyncKnowledge = async () => {
    try {
      // 构建层级过滤参数
      const scopeParams = {
        scope_level: scopeLevel,
        project_group_id: selectedGroupId || undefined,
        project_id: selectedProjectId || undefined,
        task_id: selectedTaskId || undefined
      };

      const result = await syncKnowledgeBase(undefined, false, scopeParams);
      toast.success(`知识库同步成功，同步了 ${result.synced_count} 条记录`);
      // 同步成功后，使用相同的层级参数重新获取统计信息
      await fetchKnowledgeStats(scopeParams);
    } catch (error) {
      console.error('同步失败:', error);
      if (error instanceof Error && error.message.includes('PGRST205')) {
        toast.error('数据库表尚未就绪，请等待1-2分钟后重试');
      } else {
        toast.error('知识库同步失败');
      }
    }
  };

  const formatTime = (timeString: string) => {
    const date = new Date(timeString);
    return date.toLocaleTimeString('zh-CN', {
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  return (
    <div className={`flex flex-col h-full ${className}`}>
      {/* 知识库状态栏 */}
      <Card className="mb-4">
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between">
            <CardTitle className="text-lg flex items-center gap-2">
              <Database className="h-5 w-5" />
              知识库状态
            </CardTitle>
            <Button
              onClick={handleSyncKnowledge}
              size="sm"
              variant="outline"
              disabled={isLoadingKnowledgeStats}
            >
              {isLoadingKnowledgeStats ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                '同步知识库'
              )}
            </Button>
          </div>

          {/* 层级选择器 */}
          <div className="mt-4 p-4 bg-muted/50 rounded-lg">
            <div className="flex items-center gap-2 mb-3">
              <Filter className="h-4 w-4" />
              <span className="text-sm font-medium">问答范围设置</span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
              {/* 层级类型选择 */}
              <div className="space-y-2">
                <label className="text-xs text-muted-foreground">层级范围</label>
                <Select value={scopeLevel} onValueChange={(value: any) => {
                  setScopeLevel(value);
                  setSelectedGroupId('');
                  setSelectedProjectId('');
                  setSelectedTaskId('');
                }}>
                  <SelectTrigger className="h-8">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">全部数据</SelectItem>
                    <SelectItem value="project_group">项目组</SelectItem>
                    <SelectItem value="project">单个项目</SelectItem>
                    <SelectItem value="task">单个任务</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {/* 项目组选择 - 仅在选择项目组层级时显示 */}
              {scopeLevel === 'project_group' && (
                <div className="space-y-2">
                  <label className="text-xs text-muted-foreground">选择项目组</label>
                  <Select value={selectedGroupId} onValueChange={setSelectedGroupId}>
                    <SelectTrigger className="h-8">
                      <SelectValue placeholder="选择项目组" />
                    </SelectTrigger>
                    <SelectContent>
                      {projectGroups.map((group: any) => (
                        <SelectItem key={group.id} value={group.id}>
                          {group.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}

              {/* 项目层级：显示项目组选择器，然后是项目选择器 */}
              {scopeLevel === 'project' && (
                <>
                  <div className="space-y-2">
                    <label className="text-xs text-muted-foreground">选择项目组</label>
                    <Select value={selectedGroupId} onValueChange={setSelectedGroupId}>
                      <SelectTrigger className="h-8">
                        <SelectValue placeholder="选择项目组" />
                      </SelectTrigger>
                      <SelectContent>
                        {projectGroups.map((group: any) => (
                          <SelectItem key={group.id} value={group.id}>
                            {group.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  {selectedGroupId && (
                    <div className="space-y-2">
                      <label className="text-xs text-muted-foreground">选择项目</label>
                      <Select value={selectedProjectId} onValueChange={setSelectedProjectId}>
                        <SelectTrigger className="h-8">
                          <SelectValue placeholder="选择项目" />
                        </SelectTrigger>
                        <SelectContent>
                          {projects.filter(p => p.project_group_id === selectedGroupId).map((project: any) => (
                            <SelectItem key={project.id} value={project.id}>
                              {project.name}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  )}
                </>
              )}

              {/* 任务层级：显示项目组→项目→任务的三级选择器 */}
              {scopeLevel === 'task' && (
                <>
                  <div className="space-y-2">
                    <label className="text-xs text-muted-foreground">选择项目组</label>
                    <Select value={selectedGroupId} onValueChange={setSelectedGroupId}>
                      <SelectTrigger className="h-8">
                        <SelectValue placeholder="选择项目组" />
                      </SelectTrigger>
                      <SelectContent>
                        {projectGroups.map((group: any) => (
                          <SelectItem key={group.id} value={group.id}>
                            {group.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  {selectedGroupId && (
                    <div className="space-y-2">
                      <label className="text-xs text-muted-foreground">选择项目</label>
                      <Select value={selectedProjectId} onValueChange={setSelectedProjectId}>
                        <SelectTrigger className="h-8">
                          <SelectValue placeholder="选择项目" />
                        </SelectTrigger>
                        <SelectContent>
                          {projects.filter(p => p.project_group_id === selectedGroupId).map((project: any) => (
                            <SelectItem key={project.id} value={project.id}>
                              {project.name}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  )}
                  {selectedProjectId && (
                    <div className="space-y-2">
                      <label className="text-xs text-muted-foreground">选择任务</label>
                      <Select value={selectedTaskId} onValueChange={setSelectedTaskId}>
                        <SelectTrigger className="h-8">
                          <SelectValue placeholder="选择任务" />
                        </SelectTrigger>
                        <SelectContent>
                          {tasks.filter(t => t.project_id === selectedProjectId).map((task: any) => (
                            <SelectItem key={task.id} value={task.id}>
                              {task.name}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  )}
                </>
              )}
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {knowledgeStats ? (
            <div className="flex gap-4 text-sm">
              <Badge variant="secondary">
                总条目: {knowledgeStats.total_entries}
              </Badge>
              {Object.entries(knowledgeStats.source_breakdown).map(([type, count]) => (
                <Badge key={type} variant="outline">
                  {type}: {count}
                </Badge>
              ))}
            </div>
          ) : (
            <div className="text-sm text-muted-foreground">
              {isLoadingKnowledgeStats ? (
                <div className="flex items-center gap-2">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  正在加载知识库统计...
                </div>
              ) : (
                <div className="flex flex-col gap-2">
                  <div className="flex items-center gap-2">
                    <Database className="h-4 w-4 opacity-50" />
                    <span>知识库正在初始化中...</span>
                  </div>
                  <div className="text-xs space-y-1">
                    <p>• 系统将自动同步项目、任务和记事本数据</p>
                    <p>• 数据库表已创建，等待PostgREST缓存刷新</p>
                    <p>• 通常需要等待1-2分钟，或点击"同步知识库"手动尝试</p>
                  </div>
                </div>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      {/* 对话区域 */}
      <Card className="flex-1 flex flex-col">
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2">
            <MessageCircle className="h-5 w-5" />
            项目智能问答
          </CardTitle>
        </CardHeader>
        <CardContent className="flex-1 flex flex-col">
          {/* 对话历史 */}
          <ScrollArea
            className="flex-1 mb-4 pr-4"
            ref={scrollAreaRef}
          >
            <div className="space-y-4">
              {conversations.length === 0 ? (
                <div className="text-center text-muted-foreground py-8">
                  <MessageCircle className="h-12 w-12 mx-auto mb-4 opacity-50" />
                  <p>还没有对话记录</p>
                  <p className="text-sm">问我关于项目的任何问题吧！</p>
                </div>
              ) : (
                conversations.map((conversation: any) => (
                  <div key={conversation.id} className="space-y-3">
                    {/* 用户问题 */}
                    <div className="flex gap-3">
                      <div className="flex-shrink-0">
                        <div className="w-8 h-8 rounded-full bg-blue-100 flex items-center justify-center">
                          <User className="h-4 w-4 text-blue-600" />
                        </div>
                      </div>
                      <div className="flex-1">
                        <div className="bg-blue-50 rounded-lg p-3">
                          <p className="text-sm">{conversation.user_question}</p>
                        </div>
                        <div className="flex items-center gap-2 mt-1 text-xs text-muted-foreground">
                          <Clock className="h-3 w-3" />
                          {formatTime(conversation.created_at)}
                        </div>
                      </div>
                    </div>

                    {/* AI回答 */}
                    <div className="flex gap-3">
                      <div className="flex-shrink-0">
                        <div className="w-8 h-8 rounded-full bg-green-100 flex items-center justify-center">
                          <Bot className="h-4 w-4 text-green-600" />
                        </div>
                      </div>
                      <div className="flex-1">
                        <div className="bg-gray-50 rounded-lg p-3">
                          <p className="text-sm whitespace-pre-wrap">{conversation.ai_response}</p>
                        </div>

                        {/* 知识源 */}
                        {conversation.context_sources.length > 0 && (
                          <div className="mt-2">
                            <p className="text-xs text-muted-foreground mb-1">参考来源:</p>
                            <div className="flex flex-wrap gap-1">
                              {conversation.context_sources.map((source: any, index: number) => (
                                <Badge
                                  key={index}
                                  variant="outline"
                                  className="text-xs"
                                >
                                  {source.source_type}: {source.title}
                                </Badge>
                              ))}
                            </div>
                          </div>
                        )}

                        {/* 评价按钮 */}
                        <div className="flex items-center gap-2 mt-2">
                          <span className="text-xs text-muted-foreground">这个回答有帮助吗？</span>
                          <Button
                            size="sm"
                            variant={conversation.response_rating === 5 ? "default" : "outline"}
                            className="h-6 px-2"
                            onClick={() => handleRating(conversation.id, 5)}
                          >
                            <ThumbsUp className="h-3 w-3" />
                          </Button>
                          <Button
                            size="sm"
                            variant={conversation.response_rating === 1 ? "default" : "outline"}
                            className="h-6 px-2"
                            onClick={() => handleRating(conversation.id, 1)}
                          >
                            <ThumbsDown className="h-3 w-3" />
                          </Button>
                          {conversation.processing_time && (
                            <span className="text-xs text-muted-foreground ml-auto">
                              {(conversation.processing_time / 1000).toFixed(1)}s
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                ))
              )}

              {/* 加载指示器 */}
              {isLoadingConversations && (
                <div className="flex gap-3">
                  <div className="flex-shrink-0">
                    <div className="w-8 h-8 rounded-full bg-green-100 flex items-center justify-center">
                      <Bot className="h-4 w-4 text-green-600" />
                    </div>
                  </div>
                  <div className="flex-1">
                    <div className="bg-gray-50 rounded-lg p-3">
                      <div className="flex items-center gap-2">
                        <Loader2 className="h-4 w-4 animate-spin" />
                        <span className="text-sm">AI正在思考中...</span>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </ScrollArea>

          {/* 输入区域 */}
          <div className="flex gap-2">
            <Input
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder="问我关于项目的任何问题..."
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  handleAskQuestion();
                }
              }}
              disabled={isAsking}
            />
            <Button
              onClick={handleAskQuestion}
              disabled={!question.trim() || isAsking}
            >
              {isAsking ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Send className="h-4 w-4" />
              )}
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}