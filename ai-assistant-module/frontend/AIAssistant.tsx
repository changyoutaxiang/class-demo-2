import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Navigation } from "@/components/ui/navigation";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { useProjects } from "@/hooks/useProjects";
import { useTasks } from "@/hooks/useTasks";
import { useNotes } from "@/hooks/useNotes";
import { Loader2, Bot, CheckSquare, Rocket, StickyNote, Sparkles } from "lucide-react";
import { useNavigate } from "react-router-dom";

type ContentType = 'task' | 'project' | 'note' | 'auto';

interface TaskResult {
  title: string;
  description: string;
  status: 'todo' | 'in_progress' | 'done';
  priority: 'high' | 'medium' | 'low';
  due_date: string | null;
}

interface ProjectResult {
  title: string;
  description: string;
  color: string;
}

interface NoteResult {
  title: string;
  content: string;
  tags: string[];
  is_favorite: boolean;
}

interface AutoResult {
  type: 'task' | 'project' | 'note';
  confidence: number;
  data: TaskResult | ProjectResult | NoteResult;
  reason: string;
}

const AIAssistant = () => {
  const [inputText, setInputText] = useState("");
  const [selectedType, setSelectedType] = useState<ContentType | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analysisResult, setAnalysisResult] = useState<any>(null);
  const [editableResult, setEditableResult] = useState<any>(null);
  const [selectedProject, setSelectedProject] = useState<string>("none");
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);

  const { toast } = useToast();
  const { projects, createProject } = useProjects();
  const { createTask } = useTasks();
  const { createNote } = useNotes();
  const navigate = useNavigate();

  const handleSectionChange = (section: string) => {
    navigate('/');
  };

  const handleQuickCreate = (type: 'project' | 'task' | 'note') => {
    // 可以根据type设置selectedType
    if (type === 'project') setSelectedType('project');
    else if (type === 'task') setSelectedType('task');
    else if (type === 'note') setSelectedType('note');
  };

  const typeButtons = [
    { 
      type: 'task' as ContentType, 
      label: '任务', 
      icon: CheckSquare, 
      description: '待办事项、任务分配、工作计划' 
    },
    { 
      type: 'project' as ContentType, 
      label: '项目', 
      icon: Rocket, 
      description: '项目计划、大型工作、长期目标' 
    },
    { 
      type: 'note' as ContentType, 
      label: '笔记', 
      icon: StickyNote, 
      description: '想法记录、知识笔记、灵感收集' 
    },
    { 
      type: 'auto' as ContentType, 
      label: 'AI', 
      icon: Bot, 
      description: '让AI智能判断最适合的类型' 
    }
  ];

  const handleAnalyze = async () => {
    if (!inputText.trim() || !selectedType) {
      toast({
        title: "请输入内容并选择类型",
        variant: "destructive"
      });
      return;
    }

    setIsAnalyzing(true);
    try {
      const { data, error } = await supabase.functions.invoke('ai-task-analyzer', {
        body: {
          text: inputText,
          type: selectedType
        }
      });

      if (error) {
        throw error;
      }

      if (!data.success) {
        throw new Error(data.error || 'AI分析失败');
      }

      setAnalysisResult(data.result);
      setEditableResult(data.result);
      
      // 智能匹配项目
      const result = data.result;
      const finalType = selectedType === 'auto' ? result.type : selectedType;
      
      if (finalType === 'task') {
        const taskData = selectedType === 'auto' ? result.data : result;
        const suggestedProject = taskData?.suggested_project;
        
        if (suggestedProject && projects.length > 0) {
          // 尝试匹配项目名称（模糊匹配）
          const matchedProject = projects.find(project => 
            project.title.toLowerCase().includes(suggestedProject.toLowerCase()) ||
            suggestedProject.toLowerCase().includes(project.title.toLowerCase())
          );
          
          if (matchedProject) {
            setSelectedProject(matchedProject.id);
            console.log(`自动匹配到项目: ${matchedProject.title}`);
          }
        }
      }
      
      toast({
        title: "分析完成",
        description: "AI已成功分析您的内容，请检查并确认信息。"
      });

    } catch (error) {
      console.error('AI analysis error:', error);
      toast({
        title: "分析失败",
        description: "AI分析过程中出现错误，请稍后重试。",
        variant: "destructive"
      });
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleCreate = async () => {
    if (!editableResult) return;

    try {
      const finalType = selectedType === 'auto' 
        ? editableResult.type || editableResult.data?.type 
        : selectedType;

      const data = selectedType === 'auto' 
        ? editableResult.data 
        : editableResult;

      switch (finalType) {
        case 'task':
          await createTask({
            title: data.title,
            description: data.description,
            status: data.status || 'todo',
            priority: data.priority || 'medium',
            due_date: data.due_date,
            project_id: selectedProject === "none" ? null : selectedProject || null
          });
          toast({
            title: "任务创建成功",
            description: `任务"${data.title}"已创建`
          });
          break;

        case 'project':
          await createProject({
            title: data.title,
            description: data.description,
            color: data.color || '#6366f1'
          });
          toast({
            title: "项目创建成功",
            description: `项目"${data.title}"已创建`
          });
          break;

        case 'note':
          await createNote({
            title: data.title,
            content: data.content,
            tags: data.tags || [],
            is_favorite: data.is_favorite || false
          });
          toast({
            title: "笔记创建成功",
            description: `笔记"${data.title}"已创建`
          });
          break;
      }

      // 重置表单
      setInputText("");
      setSelectedType(null);
      setAnalysisResult(null);
      setEditableResult(null);
      setSelectedProject("none");

    } catch (error) {
      console.error('Create error:', error);
      toast({
        title: "创建失败",
        description: "创建过程中出现错误，请稍后重试。",
        variant: "destructive"
      });
    }
  };

  const handleReset = () => {
    setInputText("");
    setSelectedType(null);
    setAnalysisResult(null);
    setEditableResult(null);
      setSelectedProject("none");
  };

  const renderResult = () => {
    if (!analysisResult || !editableResult) return null;

    // 如果AI响应有错误，尝试从raw_response中提取
    let actualResult = analysisResult;
    if (analysisResult.error && analysisResult.raw_response) {
      console.log('AI response had error, trying to extract from raw_response:', analysisResult.raw_response);
      // 尝试从raw_response中提取JSON
      const jsonMatch = analysisResult.raw_response.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        try {
          actualResult = JSON.parse(jsonMatch[0]);
          setAnalysisResult(actualResult);
          setEditableResult(actualResult);
        } catch (e) {
          console.error('Failed to extract JSON from raw response:', e);
        }
      }
    }

    const finalType = selectedType === 'auto' 
      ? actualResult.type || actualResult.data?.type 
      : selectedType;

    const data = selectedType === 'auto' 
      ? editableResult.data || editableResult
      : editableResult;

    switch (finalType) {
      case 'task':
        return (
          <Card className="shadow-soft">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-lg">
                <CheckSquare className="h-5 w-5" />
                任务信息
                {selectedType === 'auto' && (
                  <Badge variant="secondary" className="text-xs">
                    AI推荐 ({Math.round((analysisResult.confidence || 0) * 100)}%)
                  </Badge>
                )}
              </CardTitle>
              {selectedType === 'auto' && analysisResult.reason && (
                <CardDescription className="text-sm">{analysisResult.reason}</CardDescription>
              )}
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <Label htmlFor="task-title">任务标题</Label>
                <Input
                  id="task-title"
                  value={data.title || ""}
                  onChange={(e) => setEditableResult({
                    ...editableResult,
                    ...(selectedType === 'auto' ? {
                      data: { ...editableResult.data, title: e.target.value }
                    } : { title: e.target.value })
                  })}
                />
              </div>
              <div>
                <Label htmlFor="task-description">任务描述</Label>
                <Textarea
                  id="task-description"
                  value={data.description || ""}
                  onChange={(e) => setEditableResult({
                    ...editableResult,
                    ...(selectedType === 'auto' ? {
                      data: { ...editableResult.data, description: e.target.value }
                    } : { description: e.target.value })
                  })}
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 md:gap-4">
                <div>
                  <Label htmlFor="task-status">状态</Label>
                  <Select
                    value={data.status || "todo"}
                    onValueChange={(value) => setEditableResult({
                      ...editableResult,
                      ...(selectedType === 'auto' ? {
                        data: { ...editableResult.data, status: value }
                      } : { status: value })
                    })}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="todo">待办</SelectItem>
                      <SelectItem value="in_progress">进行中</SelectItem>
                      <SelectItem value="done">已完成</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label htmlFor="task-priority">优先级</Label>
                  <Select
                    value={data.priority || "medium"}
                    onValueChange={(value) => setEditableResult({
                      ...editableResult,
                      ...(selectedType === 'auto' ? {
                        data: { ...editableResult.data, priority: value }
                      } : { priority: value })
                    })}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="high">高</SelectItem>
                      <SelectItem value="medium">中</SelectItem>
                      <SelectItem value="low">低</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
                <div>
                  <Label htmlFor="task-due-date">截止日期</Label>
                  <Input
                    id="task-due-date"
                    type="date"
                    value={data.due_date || ""}
                    onChange={(e) => setEditableResult({
                      ...editableResult,
                      ...(selectedType === 'auto' ? {
                        data: { ...editableResult.data, due_date: e.target.value }
                      } : { due_date: e.target.value })
                    })}
                  />
                </div>
                {/* 显示额外信息 */}
                {data.additional_info && (
                  <div className="p-3 bg-blue-50 rounded-lg border border-blue-200">
                    <h4 className="font-medium text-blue-900 mb-1">额外信息</h4>
                    <p className="text-sm text-blue-700">{data.additional_info}</p>
                  </div>
                )}
                {/* 显示AI建议 */}
                {selectedType === 'auto' && analysisResult.suggestions && (
                  <div className="p-3 bg-amber-50 rounded-lg border border-amber-200">
                    <h4 className="font-medium text-amber-900 mb-1">AI建议</h4>
                    <p className="text-sm text-amber-700">{analysisResult.suggestions}</p>
                  </div>
                )}
                {projects.length > 0 && (
                  <div>
                    <Label htmlFor="task-project">关联项目（可选）</Label>
                    <Select value={selectedProject} onValueChange={setSelectedProject}>
                      <SelectTrigger>
                        <SelectValue placeholder="选择项目" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="none">无关联项目</SelectItem>
                        {projects.map((project) => (
                          <SelectItem key={project.id} value={project.id}>
                            {project.title}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                )}
            </CardContent>
          </Card>
        );

      case 'project':
        return (
          <Card className="shadow-soft">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-lg">
                <Rocket className="h-5 w-5" />
                项目信息
                {selectedType === 'auto' && (
                  <Badge variant="secondary" className="text-xs">
                    AI推荐 ({Math.round((analysisResult.confidence || 0) * 100)}%)
                  </Badge>
                )}
              </CardTitle>
              {selectedType === 'auto' && analysisResult.reason && (
                <CardDescription className="text-sm">{analysisResult.reason}</CardDescription>
              )}
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <Label htmlFor="project-title">项目标题</Label>
                <Input
                  id="project-title"
                  value={data.title || ""}
                  onChange={(e) => setEditableResult({
                    ...editableResult,
                    ...(selectedType === 'auto' ? {
                      data: { ...editableResult.data, title: e.target.value }
                    } : { title: e.target.value })
                  })}
                />
              </div>
              <div>
                <Label htmlFor="project-description">项目描述</Label>
                <Textarea
                  id="project-description"
                  value={data.description || ""}
                  onChange={(e) => setEditableResult({
                    ...editableResult,
                    ...(selectedType === 'auto' ? {
                      data: { ...editableResult.data, description: e.target.value }
                    } : { description: e.target.value })
                  })}
                />
              </div>
              <div>
                <Label htmlFor="project-color">项目颜色</Label>
                <Input
                  id="project-color"
                  type="color"
                  value={data.color || "#6366f1"}
                  onChange={(e) => setEditableResult({
                    ...editableResult,
                    ...(selectedType === 'auto' ? {
                      data: { ...editableResult.data, color: e.target.value }
                    } : { color: e.target.value })
                  })}
                />
              </div>
            </CardContent>
          </Card>
        );

      case 'note':
        return (
          <Card className="shadow-soft">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-lg">
                <StickyNote className="h-5 w-5" />
                笔记信息
                {selectedType === 'auto' && (
                  <Badge variant="secondary" className="text-xs">
                    AI推荐 ({Math.round((analysisResult.confidence || 0) * 100)}%)
                  </Badge>
                )}
              </CardTitle>
              {selectedType === 'auto' && analysisResult.reason && (
                <CardDescription className="text-sm">{analysisResult.reason}</CardDescription>
              )}
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <Label htmlFor="note-title">笔记标题</Label>
                <Input
                  id="note-title"
                  value={data.title || ""}
                  onChange={(e) => setEditableResult({
                    ...editableResult,
                    ...(selectedType === 'auto' ? {
                      data: { ...editableResult.data, title: e.target.value }
                    } : { title: e.target.value })
                  })}
                />
              </div>
              <div>
                <Label htmlFor="note-content">笔记内容</Label>
                <Textarea
                  id="note-content"
                  rows={6}
                  value={data.content || ""}
                  onChange={(e) => setEditableResult({
                    ...editableResult,
                    ...(selectedType === 'auto' ? {
                      data: { ...editableResult.data, content: e.target.value }
                    } : { content: e.target.value })
                  })}
                />
              </div>
              <div>
                <Label htmlFor="note-tags">标签</Label>
                <Input
                  id="note-tags"
                  value={(data.tags || []).join(", ")}
                  onChange={(e) => setEditableResult({
                    ...editableResult,
                    ...(selectedType === 'auto' ? {
                      data: { ...editableResult.data, tags: e.target.value.split(",").map(tag => tag.trim()) }
                    } : { tags: e.target.value.split(",").map(tag => tag.trim()) })
                  })}
                  placeholder="用逗号分隔多个标签"
                />
              </div>
              <div className="flex items-center space-x-2">
                <input
                  type="checkbox"
                  id="note-favorite"
                  checked={data.is_favorite || false}
                  onChange={(e) => setEditableResult({
                    ...editableResult,
                    ...(selectedType === 'auto' ? {
                      data: { ...editableResult.data, is_favorite: e.target.checked }
                    } : { is_favorite: e.target.checked })
                  })}
                />
                <Label htmlFor="note-favorite">收藏此笔记</Label>
              </div>
            </CardContent>
          </Card>
        );

      default:
        return null;
    }
  };

  return (
    <div className="min-h-screen">
      {/* 桌面端侧边栏 */}
      <div className="hidden lg:block lg:fixed lg:inset-y-0 lg:left-0 lg:z-50">
        <Navigation
          activeSection="ai-assistant"
          onSectionChange={handleSectionChange}
          onQuickCreate={handleQuickCreate}
          collapsed={sidebarCollapsed}
          onToggleCollapse={() => setSidebarCollapsed(!sidebarCollapsed)}
        />
      </div>
      
      {/* 移动端顶部导航栏 */}
      <div className="lg:hidden sticky top-0 z-50 bg-background border-b">
        <div className="flex items-center justify-between px-4 py-3">
          <div className="flex items-center gap-2 pl-12">
            <Sparkles className="h-5 w-5 text-primary" />
            <span className="font-semibold">AI助手</span>
          </div>
          <Navigation
            activeSection="ai-assistant"
            onSectionChange={handleSectionChange}
            onQuickCreate={handleQuickCreate}
            collapsed={true}
            onToggleCollapse={() => {}}
          />
        </div>
      </div>
      
      <main className={`transition-all duration-300 lg:${sidebarCollapsed ? 'ml-16' : 'ml-64'}`}>
        <div className="p-3 sm:p-6 space-y-4 sm:space-y-6">
          <div className="max-w-4xl mx-auto">
            <div className="text-center space-y-1 sm:space-y-2 mb-6 sm:mb-8 lg:block hidden">
              <h1 className="text-2xl sm:text-3xl font-bold flex items-center justify-center gap-2">
                <Sparkles className="h-6 w-6 sm:h-8 sm:w-8 text-primary" />
                AI任务分解器
              </h1>
              <p className="text-sm sm:text-base text-muted-foreground px-2">
                输入您的想法，AI将智能分析并帮您创建任务、项目或笔记
              </p>
            </div>

            <div className="space-y-4 sm:space-y-6">
          {/* 输入区域 */}
          <Card>
            <CardHeader className="pb-3 sm:pb-6">
              <CardTitle className="text-lg sm:text-xl">输入内容</CardTitle>
              <CardDescription className="text-sm">
                描述您想要创建的内容，可以是任务、项目想法或者笔记内容
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Textarea
                placeholder="例如：明天下午2点开会讨论新产品设计方案，需要准备PPT..."
                value={inputText}
                onChange={(e) => setInputText(e.target.value)}
                rows={4}
                className="w-full text-sm sm:text-base"
              />
            </CardContent>
          </Card>

          {/* 类型选择按钮 */}
          <Card>
            <CardHeader className="pb-3 sm:pb-6">
              <CardTitle className="text-lg sm:text-xl">选择内容类型</CardTitle>
              <CardDescription className="text-sm">
                选择您想要创建的内容类型，或让AI自动判断
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
                {typeButtons.map((button) => {
                  const Icon = button.icon;
                  return (
                    <Button
                      key={button.type}
                      variant={selectedType === button.type ? "default" : "outline"}
                      onClick={() => setSelectedType(button.type)}
                      className="h-auto p-3 sm:p-4 flex flex-col items-center space-y-1"
                    >
                      <Icon className="h-5 w-5 sm:h-6 sm:w-6" />
                      <span className="text-sm font-medium">{button.label}</span>
                    </Button>
                  );
                })}
              </div>
            </CardContent>
          </Card>

          {/* 分析按钮 */}
          <div className="flex justify-center px-4">
            <Button
              onClick={handleAnalyze}
              disabled={!inputText.trim() || !selectedType || isAnalyzing}
              size="lg"
              className="w-full max-w-md"
            >
              {isAnalyzing ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  AI分析中...
                </>
              ) : (
                <>
                  <Bot className="mr-2 h-4 w-4" />
                  开始AI分析
                </>
              )}
            </Button>
          </div>

          {/* 分析结果 */}
          {renderResult()}

          {/* 操作按钮 */}
          {analysisResult && (
            <div className="flex flex-col sm:flex-row gap-3 sm:gap-4 justify-center px-4">
              <Button onClick={handleCreate} size="lg" className="w-full sm:w-auto">
                <CheckSquare className="mr-2 h-4 w-4" />
                确认创建
              </Button>
              <Button onClick={handleReset} variant="outline" size="lg" className="w-full sm:w-auto">
                重新开始
              </Button>
            </div>
          )}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
};

export default AIAssistant;