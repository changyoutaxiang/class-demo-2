'use client'

/**
 * 关键文档模块
 * 显示项目相关的笔记本和文档列表
 */

import { FileText, Calendar, User, ExternalLink } from 'lucide-react'
import { Card } from '@/components/ui/card'
import Link from 'next/link'
import type { SandboxDocuments, SandboxDocument } from '@/types/project-sandbox'

interface DocumentsSectionProps {
  data: SandboxDocuments
}

export function DocumentsSection({ data }: DocumentsSectionProps) {
  // 空状态
  if (data.totalDocuments === 0) {
    return (
      <Card className="border-white/10 bg-slate-900/50 p-6 backdrop-blur-xl">
        <h3 className="mb-4 flex items-center gap-2 text-lg font-bold text-white">
          <FileText className="h-5 w-5" />
          关键文档
        </h3>
        <div className="flex flex-col items-center justify-center py-6 text-center">
          <FileText className="mb-3 h-10 w-10 text-slate-600" />
          <p className="text-sm text-slate-400">暂无相关文档</p>
        </div>
      </Card>
    )
  }

  return (
    <Card className="border-white/10 bg-slate-900/50 p-6 backdrop-blur-xl">
      <h3 className="mb-4 flex items-center gap-2 text-lg font-bold text-white">
        <FileText className="h-5 w-5" />
        关键文档
        <span className="ml-auto text-sm font-normal text-slate-500">{data.totalDocuments}</span>
      </h3>

      {/* 文档列表 */}
      <div className="space-y-2">
        {data.documents.map((doc) => (
          <DocumentCard key={doc.id} document={doc} />
        ))}
      </div>
    </Card>
  )
}

// 文档卡片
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
      className={`flex items-start gap-3 rounded-lg border p-3 transition-all hover:scale-[1.01] ${config.bg}`}
    >
      <Icon className={`h-5 w-5 flex-shrink-0 ${config.color}`} />

      <div className="flex-1 min-w-0">
        <h5 className="text-sm font-medium text-white line-clamp-2">{document.title}</h5>

        <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
          {document.category && (
            <span className="rounded bg-white/5 px-1.5 py-0.5">{document.category}</span>
          )}

          <div className="flex items-center gap-1">
            <Calendar className="h-3 w-3" />
            <span>
              {new Date(document.updatedAt).toLocaleDateString('zh-CN', {
                month: 'short',
                day: 'numeric',
              })}
            </span>
          </div>

          {document.author && (
            <div className="flex items-center gap-1">
              <User className="h-3 w-3" />
              <span>{document.author}</span>
            </div>
          )}
        </div>
      </div>

      {document.type === 'link' && (
        <ExternalLink className="h-4 w-4 flex-shrink-0 text-slate-500" />
      )}
    </div>
  )

  // 如果有 URL,包装为 Link
  if (document.url) {
    return (
      <Link href={document.url} className="block">
        {content}
      </Link>
    )
  }

  return content
}
