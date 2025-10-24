'use client'

/**
 * 关键文档模块 - 4 槽设计
 * 背景/进程/决策/价值 四个固定槽位
 */

import { FileText, Calendar, User, ExternalLink, Plus, AlertCircle } from 'lucide-react'
import { Card } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import Link from 'next/link'
import type { SandboxDocuments, SandboxDocument, DocumentSlot } from '@/types/project-sandbox'

interface DocumentsSectionProps {
  data: SandboxDocuments
  projectId?: string
}

export function DocumentsSection({ data, projectId }: DocumentsSectionProps) {
  return (
    <Card className="border-white/10 bg-slate-900/50 p-6 backdrop-blur-xl">
      <div className="mb-4 flex items-center justify-between">
        <h3 className="flex items-center gap-2 text-lg font-bold text-white">
          <FileText className="h-5 w-5" />
          关键文档
          <span className="text-sm font-normal text-slate-500">({data.totalDocuments})</span>
        </h3>
      </div>

      {/* 4 个固定槽位 */}
      <div className="grid gap-3 sm:grid-cols-2">
        {data.slots.map((slot) => (
          <DocumentSlotCard key={slot.type} slot={slot} projectId={projectId} />
        ))}
      </div>

      {/* 其他文档（如果有） */}
      {data.otherDocuments.length > 0 && (
        <div className="mt-4 border-t border-white/10 pt-4">
          <h4 className="mb-2 text-sm font-medium text-slate-400">其他文档</h4>
          <div className="space-y-2">
            {data.otherDocuments.slice(0, 3).map((doc) => (
              <DocumentCard key={doc.id} document={doc} />
            ))}
          </div>
        </div>
      )}
    </Card>
  )
}

// 文档槽位卡片
function DocumentSlotCard({ slot, projectId }: { slot: DocumentSlot; projectId?: string }) {
  // 直接检查 slot.document 以便 TypeScript 进行类型收窄
  if (slot.document) {
    // 有文档：亮起状态
    return (
      <Link href={slot.document.url || '#'} className="block">
        <div className="group relative overflow-hidden rounded-lg border border-white/10 bg-gradient-to-br from-white/5 to-transparent p-4 transition-all hover:border-white/20 hover:from-white/10">
          <div className="flex items-start gap-3">
            <span className="text-2xl">{slot.icon}</span>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2">
                <h5 className="text-sm font-bold text-white">{slot.label}</h5>
                <FileText className="h-3 w-3 text-emerald-500" />
              </div>
              <p className="mt-1 text-xs text-slate-400 line-clamp-2">{slot.document.title}</p>
              <div className="mt-2 flex items-center gap-2 text-xs text-slate-500">
                <Calendar className="h-3 w-3" />
                <span>
                  {new Date(slot.document.updatedAt).toLocaleDateString('zh-CN', {
                    month: 'short',
                    day: 'numeric',
                  })}
                </span>
              </div>
            </div>
          </div>
        </div>
      </Link>
    )
  }

  // 空槽：提示状态
  return (
    <div className="group relative overflow-hidden rounded-lg border border-dashed border-white/10 bg-slate-950/50 p-4 transition-all hover:border-white/20">
      <div className="flex items-start gap-3">
        <span className="text-2xl opacity-50">{slot.icon}</span>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <h5 className="text-sm font-medium text-slate-500">{slot.label}</h5>
            <AlertCircle className="h-3 w-3 text-amber-500" />
          </div>
          <p className="mt-1 text-xs text-slate-600">{slot.description}</p>
          <div className="mt-3">
            <Link
              href={projectId ? `/projects/${projectId}/notebooks?type=${slot.type}` : '/notebooks'}
            >
              <Button
                variant="ghost"
                size="sm"
                className="h-7 gap-1 px-2 text-xs text-slate-400 hover:text-white"
              >
                <Plus className="h-3 w-3" />
                补充文档
              </Button>
            </Link>
          </div>
        </div>
      </div>
    </div>
  )
}

// 简化的文档卡片（用于其他文档列表）
function DocumentCard({ document }: { document: SandboxDocument }) {
  const typeConfig = {
    notebook: {
      icon: FileText,
      color: 'text-blue-400',
      bg: 'border-blue-500/20 bg-blue-500/5',
    },
    file: {
      icon: FileText,
      color: 'text-green-400',
      bg: 'border-green-500/20 bg-green-500/5',
    },
    link: {
      icon: ExternalLink,
      color: 'text-purple-400',
      bg: 'border-purple-500/20 bg-purple-500/5',
    },
  }

  const config = typeConfig[document.type]
  const Icon = config.icon

  const content = (
    <div
      className={`flex items-start gap-2 rounded-lg border p-2 transition-all hover:scale-[1.01] ${config.bg}`}
    >
      <Icon className={`h-4 w-4 flex-shrink-0 ${config.color}`} />
      <div className="flex-1 min-w-0">
        <h5 className="text-xs font-medium text-white line-clamp-1">{document.title}</h5>
        <div className="mt-0.5 flex items-center gap-2 text-xs text-slate-600">
          <Calendar className="h-3 w-3" />
          <span>
            {new Date(document.updatedAt).toLocaleDateString('zh-CN', {
              month: 'short',
              day: 'numeric',
            })}
          </span>
        </div>
      </div>
    </div>
  )

  if (document.url) {
    return (
      <Link href={document.url} className="block">
        {content}
      </Link>
    )
  }

  return content
}
