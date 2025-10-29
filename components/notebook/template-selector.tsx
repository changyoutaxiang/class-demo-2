'use client'

import { useState, useEffect, useCallback, useMemo } from 'react'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Badge } from '@/components/ui/badge'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { NotebookTemplate } from '@/types/template'
import { FileText, Users, Code, AlertCircle, Target, BookOpen, Archive, TrendingUp } from 'lucide-react'
import { useToast } from '@/hooks/use-toast'

interface TemplateSelectorProps {
  open: boolean
  onClose: () => void
  onSelect: (template: NotebookTemplate) => void
  projectId?: string
  taskId?: string
}

const templateIcons: Record<string, React.ReactNode> = {
  meeting: <Users className="w-4 h-4" />,
  technical_spec: <Code className="w-4 h-4" />,
  problem_solving: <AlertCircle className="w-4 h-4" />,
  decision_record: <Target className="w-4 h-4" />,
  project_overview: <FileText className="w-4 h-4" />,
  risk_log: <AlertCircle className="w-4 h-4" />,
  lesson_learned: <BookOpen className="w-4 h-4" />,
  progress_report: <TrendingUp className="w-4 h-4" />,
}

const templateTypeLabels: Record<string, string> = {
  meeting: '会议纪要',
  technical_spec: '技术方案',
  problem_solving: '问题解决',
  decision_record: '决策记录',
  project_overview: '项目概览',
  risk_log: '风险日志',
  lesson_learned: '经验教训',
  progress_report: '进度报告',
}

export function TemplateSelector({ open, onClose, onSelect, projectId, taskId }: TemplateSelectorProps) {
  const [templates, setTemplates] = useState<NotebookTemplate[]>([])
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const [loading, setLoading] = useState(true)
  const [selectedTemplate, setSelectedTemplate] = useState<NotebookTemplate | null>(null)
  const [notebookTitle, setNotebookTitle] = useState('')
  const [variables, setVariables] = useState<Record<string, string>>({})
  const { toast } = useToast()

  useEffect(() => {
    if (open) {
      fetchTemplates()
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])

  const fetchTemplates = async () => {
    try {
      setLoading(true)
      const response = await fetch('/api/notebook-templates')
      if (response.ok) {
        const data = await response.json()
        setTemplates(data)
      } else {
        throw new Error('获取模板失败')
      }
    } catch (error) {
      console.error('获取模板失败:', error)
      toast({
        title: '获取模板失败',
        description: '请稍后重试',
        variant: 'destructive'
      })
    } finally {
      setLoading(false)
    }
  }

  const handleTemplateSelect = useCallback((template: NotebookTemplate) => {
    setSelectedTemplate(template)
    setNotebookTitle(template.name)
    // 初始化变量
    if (template.variables) {
      const initialVars: Record<string, string> = {}
      // eslint-disable-next-line @typescript-eslint/no-unused-vars
      Object.entries(template.variables).forEach(([key, value]) => {
        initialVars[key] = ''
      })
      setVariables(initialVars)
    }
  }, [])

  const handleCreateFromTemplate = async () => {
    if (!selectedTemplate || !notebookTitle) {
      toast({
        title: '请填写标题',
        variant: 'destructive'
      })
      return
    }

    try {
      // 如果是空白模板，直接创建记事本
      if (selectedTemplate.id === 'blank') {
        const response = await fetch('/api/notebooks', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            title: notebookTitle,
            content: '',
            type: null,  // 不设置类型，让它使用默认值
            project_id: projectId,
            task_id: taskId
          })
        })

        if (response.ok) {
          const notebook = await response.json()
          toast({
            title: '创建成功',
            description: '已创建空白记事本'
          })
          onSelect(selectedTemplate)
          handleClose()
          // 打开新创建的记事本进行编辑
          window.location.href = `/notebooks/${notebook.id}`
        } else {
          throw new Error('创建失败')
        }
      } else {
        // 从模板创建
        const response = await fetch('/api/notebooks/from-template', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            templateId: selectedTemplate.id,
            title: notebookTitle,
            projectId,
            taskId,
            variables
          })
        })

        if (response.ok) {
          const notebook = await response.json()
          toast({
            title: '创建成功',
            description: '已从模板创建记事本'
          })
          onSelect(selectedTemplate)
          handleClose()
          // 打开新创建的记事本进行编辑
          window.location.href = `/notebooks/${notebook.id}`
        } else {
          throw new Error('创建失败')
        }
      }
    } catch (error) {
      console.error('创建记事本失败:', error)
      toast({
        title: '创建失败',
        description: '请稍后重试',
        variant: 'destructive'
      })
    }
  }

  const handleClose = useCallback(() => {
    setSelectedTemplate(null)
    setNotebookTitle('')
    setVariables({})
    onClose()
  }, [onClose])

  // ✅ 修复无限循环: 创建稳定的事件处理器
  const handleTitleChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    setNotebookTitle(e.target.value)
  }, [])

  const handleBack = useCallback(() => {
    setSelectedTemplate(null)
  }, [])

  const handleCreateBlank = useCallback(() => {
    setSelectedTemplate({
      id: 'blank',
      name: '空白记事本',
      description: '创建一个全新的空白记事本',
      content: '',
      variables: {},
      is_system: true,
      usage_count: 0,
      created_at: new Date().toISOString()
    } as NotebookTemplate)
    setNotebookTitle('新建记事本')
  }, [])

  const systemTemplates = templates.filter(t => t.is_system)
  const customTemplates = templates.filter(t => !t.is_system)

  // 为系统模板创建 Map
  const systemTemplateClickHandlers = useMemo(() => {
    const handlers = new Map<string, () => void>()
    systemTemplates.forEach((template) => {
      handlers.set(template.id, () => handleTemplateSelect(template))
    })
    return handlers
  }, [systemTemplates, handleTemplateSelect])

  // 为自定义模板创建 Map
  const customTemplateClickHandlers = useMemo(() => {
    const handlers = new Map<string, () => void>()
    customTemplates.forEach((template) => {
      handlers.set(template.id, () => handleTemplateSelect(template))
    })
    return handlers
  }, [customTemplates, handleTemplateSelect])

  // 为变量输入创建 Map
  const variableChangeHandlers = useMemo(() => {
    if (!selectedTemplate?.variables) return new Map()

    const handlers = new Map<string, (e: React.ChangeEvent<HTMLInputElement>) => void>()
    Object.keys(selectedTemplate.variables).forEach((key) => {
      handlers.set(key, (e) => {
        setVariables(prev => ({ ...prev, [key]: e.target.value }))
      })
    })
    return handlers
  }, [selectedTemplate?.variables])

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="max-w-4xl max-h-[80vh]">
        <DialogHeader>
          <DialogTitle>选择记事本模板</DialogTitle>
          <DialogDescription>
            选择一个模板快速创建记事本，或直接创建空白记事本
          </DialogDescription>
        </DialogHeader>

        {!selectedTemplate ? (
          <Tabs defaultValue="system" className="w-full">
            <TabsList className="grid w-full grid-cols-2">
              <TabsTrigger value="system">系统模板</TabsTrigger>
              <TabsTrigger value="custom">自定义模板</TabsTrigger>
            </TabsList>

            <TabsContent value="system">
              <ScrollArea className="h-[400px] w-full">
                <div className="grid grid-cols-2 gap-4 p-4">
                  {systemTemplates.map((template: any) => (
                    <Card
                      key={template.id}
                      className="cursor-pointer hover:border-primary transition-colors"
                      onClick={systemTemplateClickHandlers.get(template.id)}
                    >
                      <CardHeader className="pb-3">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            {templateIcons[template.type]}
                            <CardTitle className="text-base">{template.name}</CardTitle>
                          </div>
                          <Badge variant="secondary">
                            {templateTypeLabels[template.type]}
                          </Badge>
                        </div>
                      </CardHeader>
                      <CardContent>
                        <CardDescription className="text-sm">
                          {template.description}
                        </CardDescription>
                        {template.usage_count > 0 && (
                          <p className="text-xs text-muted-foreground mt-2">
                            已使用 {template.usage_count} 次
                          </p>
                        )}
                      </CardContent>
                    </Card>
                  ))}
                </div>
              </ScrollArea>
            </TabsContent>

            <TabsContent value="custom">
              <ScrollArea className="h-[400px] w-full">
                {customTemplates.length === 0 ? (
                  <div className="flex flex-col items-center justify-center h-[300px] text-muted-foreground">
                    <Archive className="w-12 h-12 mb-4" />
                    <p>暂无自定义模板</p>
                  </div>
                ) : (
                  <div className="grid grid-cols-2 gap-4 p-4">
                    {customTemplates.map((template: any) => (
                      <Card
                        key={template.id}
                        className="cursor-pointer hover:border-primary transition-colors"
                        onClick={customTemplateClickHandlers.get(template.id)}
                      >
                        <CardHeader className="pb-3">
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2">
                              {templateIcons[template.type]}
                              <CardTitle className="text-base">{template.name}</CardTitle>
                            </div>
                            <Badge variant="secondary">
                              {templateTypeLabels[template.type]}
                            </Badge>
                          </div>
                        </CardHeader>
                        <CardContent>
                          <CardDescription className="text-sm">
                            {template.description}
                          </CardDescription>
                          {template.usage_count > 0 && (
                            <p className="text-xs text-muted-foreground mt-2">
                              已使用 {template.usage_count} 次
                            </p>
                          )}
                        </CardContent>
                      </Card>
                    ))}
                  </div>
                )}
              </ScrollArea>
            </TabsContent>
          </Tabs>
        ) : (
          <div className="space-y-4">
            <div className="flex items-center gap-2 p-3 bg-muted rounded-lg">
              {templateIcons[selectedTemplate.type]}
              <span className="font-medium">{selectedTemplate.name}</span>
              <Badge variant="secondary" className="ml-auto">
                {templateTypeLabels[selectedTemplate.type]}
              </Badge>
            </div>

            <div>
              <Label htmlFor="title">记事本标题</Label>
              <Input
                id="title"
                value={notebookTitle}
                onChange={handleTitleChange}
                placeholder="输入记事本标题"
                className="mt-1"
              />
            </div>

            {selectedTemplate.variables && Object.keys(selectedTemplate.variables).length > 0 && (
              <div>
                <Label>模板变量（可选）</Label>
                <ScrollArea className="h-[200px] w-full mt-2">
                  <div className="space-y-3 pr-4">
                    {Object.entries(selectedTemplate.variables).map(([key, label]) => (
                      <div key={key}>
                        <Label htmlFor={key} className="text-sm">
                          {label as string}
                        </Label>
                        <Input
                          id={key}
                          value={variables[key] || ''}
                          onChange={variableChangeHandlers.get(key)}
                          placeholder={`输入${label}`}
                          className="mt-1"
                        />
                      </div>
                    ))}
                  </div>
                </ScrollArea>
              </div>
            )}
          </div>
        )}

        <DialogFooter>
          {selectedTemplate ? (
            <>
              <Button variant="outline" onClick={handleBack}>
                返回
              </Button>
              <Button onClick={handleCreateFromTemplate}>
                创建记事本
              </Button>
            </>
          ) : (
            <>
              <Button variant="outline" onClick={handleClose}>
                取消
              </Button>
              <Button variant="outline" onClick={handleCreateBlank}>
                创建空白记事本
              </Button>
            </>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}