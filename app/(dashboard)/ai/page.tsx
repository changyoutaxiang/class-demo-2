import { redirect } from 'next/navigation'

/**
 * AI中心重定向页面
 * 将访问 /ai 的用户重定向到 AI助手页面
 *
 * 这确保了:
 * - 旧书签和外部链接继续工作
 * - 避免404错误,提供更好的用户体验
 * - Next.js返回308永久重定向,SEO友好
 */
export default function AIPage() {
  redirect('/ai/assistant')
}
