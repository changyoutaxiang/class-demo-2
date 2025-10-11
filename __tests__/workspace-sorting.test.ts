/**
 * 工作台任务排序逻辑测试
 *
 * 测试艾森豪威尔矩阵中的任务排序规则：
 * 1. 完成日期优先（近的在前）
 * 2. 完成日期相同时，按创建日期（早的在前）
 * 3. 创建日期也相同时，保持稳定排序
 */

import { describe, it, expect } from 'vitest'

describe('工作台任务排序逻辑', () => {
  it('应该按完成日期排序（近的在前）', () => {
    const tasks = [
      { dueDate: '2025-10-15', createdAt: '2025-10-01', name: '任务A' },
      { dueDate: '2025-10-10', createdAt: '2025-10-01', name: '任务B' },
      { dueDate: '2025-10-12', createdAt: '2025-10-01', name: '任务C' },
    ]

    const sorted = tasks.sort((a, b) => {
      const dueDateCompare = new Date(a.dueDate).getTime() - new Date(b.dueDate).getTime()
      if (dueDateCompare !== 0) return dueDateCompare

      const createdAtCompare = new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
      if (createdAtCompare !== 0) return createdAtCompare

      return 0
    })

    expect(sorted[0].name).toBe('任务B') // 2025-10-10
    expect(sorted[1].name).toBe('任务C') // 2025-10-12
    expect(sorted[2].name).toBe('任务A') // 2025-10-15
  })

  it('完成日期相同时，应该按创建日期排序（早的在前）', () => {
    const tasks = [
      { dueDate: '2025-10-10', createdAt: '2025-10-03', name: '任务A' },
      { dueDate: '2025-10-10', createdAt: '2025-10-01', name: '任务B' },
      { dueDate: '2025-10-10', createdAt: '2025-10-02', name: '任务C' },
    ]

    const sorted = tasks.sort((a, b) => {
      const dueDateCompare = new Date(a.dueDate).getTime() - new Date(b.dueDate).getTime()
      if (dueDateCompare !== 0) return dueDateCompare

      const createdAtCompare = new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
      if (createdAtCompare !== 0) return createdAtCompare

      return 0
    })

    expect(sorted[0].name).toBe('任务B') // 创建于 2025-10-01
    expect(sorted[1].name).toBe('任务C') // 创建于 2025-10-02
    expect(sorted[2].name).toBe('任务A') // 创建于 2025-10-03
  })

  it('完成日期和创建日期都相同时，应该保持稳定排序', () => {
    const tasks = [
      { dueDate: '2025-10-10', createdAt: '2025-10-01', name: '任务A' },
      { dueDate: '2025-10-10', createdAt: '2025-10-01', name: '任务B' },
      { dueDate: '2025-10-10', createdAt: '2025-10-01', name: '任务C' },
    ]

    const sorted = tasks.sort((a, b) => {
      const dueDateCompare = new Date(a.dueDate).getTime() - new Date(b.dueDate).getTime()
      if (dueDateCompare !== 0) return dueDateCompare

      const createdAtCompare = new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
      if (createdAtCompare !== 0) return createdAtCompare

      return 0
    })

    // 保持原有顺序（稳定排序）
    expect(sorted[0].name).toBe('任务A')
    expect(sorted[1].name).toBe('任务B')
    expect(sorted[2].name).toBe('任务C')
  })

  it('复杂场景：混合排序规则', () => {
    const tasks = [
      { dueDate: '2025-10-15', createdAt: '2025-10-01', name: '任务A' },
      { dueDate: '2025-10-10', createdAt: '2025-10-03', name: '任务B' },
      { dueDate: '2025-10-10', createdAt: '2025-10-01', name: '任务C' },
      { dueDate: '2025-10-12', createdAt: '2025-10-02', name: '任务D' },
      { dueDate: '2025-10-10', createdAt: '2025-10-02', name: '任务E' },
    ]

    const sorted = tasks.sort((a, b) => {
      const dueDateCompare = new Date(a.dueDate).getTime() - new Date(b.dueDate).getTime()
      if (dueDateCompare !== 0) return dueDateCompare

      const createdAtCompare = new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
      if (createdAtCompare !== 0) return createdAtCompare

      return 0
    })

    // 期望顺序：
    // 1. 任务C (2025-10-10, 2025-10-01)
    // 2. 任务E (2025-10-10, 2025-10-02)
    // 3. 任务B (2025-10-10, 2025-10-03)
    // 4. 任务D (2025-10-12, 2025-10-02)
    // 5. 任务A (2025-10-15, 2025-10-01)
    expect(sorted[0].name).toBe('任务C')
    expect(sorted[1].name).toBe('任务E')
    expect(sorted[2].name).toBe('任务B')
    expect(sorted[3].name).toBe('任务D')
    expect(sorted[4].name).toBe('任务A')
  })

  it('过期任务排序：过期时间越早，越紧急', () => {
    const now = new Date('2025-10-08')
    const tasks = [
      { dueDate: '2025-10-05', createdAt: '2025-10-01', name: '过期3天' },
      { dueDate: '2025-10-07', createdAt: '2025-10-01', name: '过期1天' },
      { dueDate: '2025-10-03', createdAt: '2025-10-01', name: '过期5天' },
      { dueDate: '2025-10-09', createdAt: '2025-10-01', name: '未过期' },
    ]

    const sorted = tasks.sort((a, b) => {
      const dueDateCompare = new Date(a.dueDate).getTime() - new Date(b.dueDate).getTime()
      if (dueDateCompare !== 0) return dueDateCompare

      const createdAtCompare = new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
      if (createdAtCompare !== 0) return createdAtCompare

      return 0
    })

    // 过期最早的排在最前面
    expect(sorted[0].name).toBe('过期5天')
    expect(sorted[1].name).toBe('过期3天')
    expect(sorted[2].name).toBe('过期1天')
    expect(sorted[3].name).toBe('未过期')
  })
})
