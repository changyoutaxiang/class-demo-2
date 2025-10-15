'use client'

/**
 * AI 场景顾问模块
 * 提供对话式 AI 助理,帮助进行业务解读与临场问答
 */

import { useState } from 'react'
import { Bot, Send, Sparkles, Loader2 } from 'lucide-react'
import { Card } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { Badge } from '@/components/ui/badge'
import type { SandboxAI } from '@/types/project-sandbox'

interface SandboxAIChatProps {
  data: SandboxAI
  projectId: string
}

interface Message {
  role: 'user' | 'assistant'
  content: string
  sources?: string[]
}

export function SandboxAIChat({ data, projectId }: SandboxAIChatProps) {
  const [messages, setMessages] = useState<Message[]>([])
  const [input, setInput] = useState('')
  const [isLoading, setIsLoading] = useState(false)

  // 发送消息
  const handleSend = async () => {
    if (!input.trim() || isLoading) return

    const userMessage = input.trim()
    setInput('')

    // 添加用户消息
    setMessages((prev) => [...prev, { role: 'user', content: userMessage }])
    setIsLoading(true)

    try {
      // 调用 AI 问答 API
      const response = await fetch('/api/ai/qa', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          question: userMessage,
          scope_level: 'project',
          scope_id: projectId,
          context: data.context,
        }),
      })

      if (!response.ok) {
        throw new Error('AI 响应失败')
      }

      const result = await response.json()

      // 添加 AI 回复
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          content: result.answer || '抱歉,我无法回答这个问题。',
          sources: result.sources || [],
        },
      ])
    } catch (error) {
      console.error('AI chat error:', error)
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          content: '抱歉,AI 服务暂时不可用,请稍后再试。',
        },
      ])
    } finally {
      setIsLoading(false)
    }
  }

  // 使用推荐问题
  const handlePromptClick = (question: string) => {
    setInput(question)
  }

  // 处理键盘事件
  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      handleSend()
    }
  }

  return (
    <Card className="border-white/10 bg-slate-900/50 backdrop-blur-xl">
      <div className="border-b border-white/10 p-4">
        <h3 className="flex items-center gap-2 text-lg font-bold text-white">
          <Bot className="h-5 w-5 text-purple-400" />
          AI 场景顾问
        </h3>
        <p className="mt-1 text-xs text-slate-400">基于项目数据的智能问答助手</p>
      </div>

      <div className="p-4">
        {/* 对话区域 */}
        <div className="mb-4 max-h-[400px] space-y-3 overflow-y-auto">
          {messages.length === 0 ? (
            // 欢迎信息
            <div className="rounded-lg border border-purple-500/20 bg-purple-500/10 p-4 text-center">
              <Sparkles className="mx-auto mb-2 h-8 w-8 text-purple-400" />
              <p className="text-sm text-purple-400">
                你好!我是你的 AI 项目顾问,可以帮你分析项目状况、解答疑问。
              </p>
              <p className="mt-2 text-xs text-slate-400">
                点击下方推荐问题或输入你的问题开始对话
              </p>
            </div>
          ) : (
            // 消息列表
            messages.map((msg, index) => (
              <div
                key={index}
                className={`rounded-lg p-3 ${
                  msg.role === 'user'
                    ? 'ml-8 border border-blue-500/30 bg-blue-500/10 text-white'
                    : 'mr-8 border border-purple-500/30 bg-purple-500/10 text-white'
                }`}
              >
                <div className="mb-1 flex items-center gap-2 text-xs">
                  {msg.role === 'user' ? (
                    <span className="text-blue-400">你</span>
                  ) : (
                    <Bot className="h-3 w-3 text-purple-400" />
                  )}
                </div>
                <p className="whitespace-pre-wrap text-sm">{msg.content}</p>

                {/* 引用来源 */}
                {msg.sources && msg.sources.length > 0 && (
                  <div className="mt-2 border-t border-white/10 pt-2">
                    <p className="mb-1 text-xs text-slate-400">数据来源:</p>
                    <div className="flex flex-wrap gap-1">
                      {msg.sources.map((source, i) => (
                        <Badge
                          key={i}
                          variant="outline"
                          className="border-white/10 text-xs"
                        >
                          {source}
                        </Badge>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            ))
          )}

          {/* 加载指示器 */}
          {isLoading && (
            <div className="mr-8 flex items-center gap-2 rounded-lg border border-purple-500/30 bg-purple-500/10 p-3">
              <Loader2 className="h-4 w-4 animate-spin text-purple-400" />
              <span className="text-sm text-purple-400">AI 正在思考...</span>
            </div>
          )}
        </div>

        {/* 推荐问题 */}
        {messages.length === 0 && data.prompts.length > 0 && (
          <div className="mb-4 space-y-2">
            <p className="text-xs text-slate-400">推荐问题:</p>
            <div className="flex flex-wrap gap-2">
              {data.prompts.map((prompt) => (
                <button
                  key={prompt.id}
                  onClick={() => handlePromptClick(prompt.question)}
                  className="rounded-lg border border-white/10 bg-white/5 px-3 py-1.5 text-xs text-slate-300 transition-all hover:border-purple-500/30 hover:bg-purple-500/10 hover:text-purple-400"
                >
                  {prompt.question}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* 输入区域 */}
        <div className="flex gap-2">
          <Textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="输入你的问题... (Enter 发送, Shift+Enter 换行)"
            disabled={isLoading}
            className="min-h-[80px] resize-none border-white/10 bg-white/5 text-white placeholder:text-slate-500"
          />
          <Button
            onClick={handleSend}
            disabled={!input.trim() || isLoading}
            size="icon"
            className="h-[80px] w-12 flex-shrink-0 bg-purple-600 hover:bg-purple-700"
          >
            {isLoading ? (
              <Loader2 className="h-5 w-5 animate-spin" />
            ) : (
              <Send className="h-5 w-5" />
            )}
          </Button>
        </div>
      </div>
    </Card>
  )
}
