import { redirect } from 'next/navigation';

/**
 * 根路由重定向到工作台
 * 仪表盘功能已被工作台替代
 */
export default function RootPage() {
  redirect('/workspace');
}
