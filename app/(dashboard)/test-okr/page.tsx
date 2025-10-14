"use client";

import { useState } from 'react';
import ProjectCardNeo, { type ProjectCardSummary } from '@/components/projects/project-card-neo';

/**
 * OKR 交互测试页面
 * 用于验证点击关键结果后的奖杯图标和高亮效果
 */
export default function TestOKRPage() {
  const [testData, setTestData] = useState<ProjectCardSummary>({
    id: 'test-project-1',
    name: '测试项目 - OKR 交互',
    href: '#',
    isFeatured: false,
    priority: 'high',
    status: 'in_progress',
    progress: {
      timeProgress: 45,
      taskProgress: 60,
      taskCompleted: 3,
      taskTotal: 5,
      budgetUsed: 5000,
      budgetTotal: 10000
    },
    inProgressTasks: [
      { id: 'task-1', title: '测试任务1', status: 'in_progress', url: '#' },
      { id: 'task-2', title: '测试任务2', status: 'in_progress', url: '#' }
    ],
    risks: [],
    documents: [],
    okrObjective: '提升用户满意度到95%以上',
    okrKeyResults: [
      {
        id: 'kr-1',
        title: '完成核心功能开发',
        metric: '功能数',
        current: 5,
        target: 10,
        isAchieved: false // 初始状态：未达成
      },
      {
        id: 'kr-2',
        title: '用户反馈响应时间<24小时',
        metric: '小时',
        current: 18,
        target: 24,
        isAchieved: false
      },
      {
        id: 'kr-3',
        title: 'Bug修复率达到100%',
        metric: '百分比',
        current: 85,
        target: 100,
        isAchieved: true // 初始状态：已达成（用于对比）
      }
    ]
  });

  const handleToggleKeyResultAchieved = (krId: string, isAchieved: boolean) => {
    console.log('🎯 切换关键结果状态:', { krId, isAchieved });

    setTestData(prev => ({
      ...prev,
      okrKeyResults: prev.okrKeyResults.map(kr =>
        kr.id === krId ? { ...kr, isAchieved } : kr
      )
    }));
  };

  return (
    <div className="container mx-auto p-8 space-y-8">
      <div className="space-y-4">
        <h1 className="text-3xl font-bold text-white">OKR 交互测试页面</h1>
        <p className="text-slate-400">
          点击任意关键结果（R），观察是否出现：
        </p>
        <ul className="list-disc list-inside text-slate-400 space-y-2">
          <li>🏆 <strong>奖杯图标</strong>（带脉冲动画）</li>
          <li>✨ <strong>文字高亮</strong>（琥珀色，加粗）</li>
          <li>🌟 <strong>背景渐变</strong>（琥珀色渐变 + 发光效果）</li>
        </ul>
        <div className="bg-yellow-500/10 border border-yellow-500/30 rounded-lg p-4">
          <p className="text-yellow-300 text-sm">
            💡 提示：第3个关键结果（"Bug修复率"）初始状态为已达成，可以用来对比效果
          </p>
        </div>
      </div>

      <div className="max-w-md">
        <ProjectCardNeo
          data={testData}
          onClick={() => console.log('点击卡片')}
          onToggleKeyResultAchieved={handleToggleKeyResultAchieved}
          onViewDashboard={() => console.log('查看仪表板')}
          onAddTask={() => console.log('添加任务')}
          onToggleFeatured={() => console.log('切换重点状态')}
          onEdit={() => console.log('编辑项目')}
        />
      </div>

      <div className="space-y-2">
        <h2 className="text-xl font-semibold text-white">当前状态（实时更新）：</h2>
        <div className="bg-slate-800 rounded-lg p-4 font-mono text-sm">
          {testData.okrKeyResults.map((kr, index) => (
            <div key={kr.id} className="flex items-center gap-2 py-1">
              <span className={kr.isAchieved ? 'text-amber-400' : 'text-slate-500'}>
                {kr.isAchieved ? '🏆' : '⭕'}
              </span>
              <span className={kr.isAchieved ? 'text-amber-200' : 'text-slate-300'}>
                KR{index + 1}: {kr.title}
              </span>
              <span className={kr.isAchieved ? 'text-green-400' : 'text-slate-500'}>
                ({kr.isAchieved ? '已达成' : '未达成'})
              </span>
            </div>
          ))}
        </div>
      </div>

      <div className="bg-blue-500/10 border border-blue-500/30 rounded-lg p-4">
        <h3 className="text-blue-300 font-semibold mb-2">🔍 调试信息</h3>
        <p className="text-slate-400 text-sm">打开浏览器控制台查看点击事件日志</p>
      </div>
    </div>
  );
}
