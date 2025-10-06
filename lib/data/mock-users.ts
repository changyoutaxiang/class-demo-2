import { User, UserSkill } from '@/types/user'

// 模拟用户数据
// 注意：ID格式与Supabase中的UUID保持一致
export const mockUsers: User[] = [
  {
    id: '00000000-0000-0000-0000-000000000001',
    name: '张伟',
    email: 'zhangwei@example.com',
    avatar: 'https://api.dicebear.com/7.x/avataaars/svg?seed=zhangwei',
    role: 'admin',
    status: 'active',
    department: '技术部',
    position: '技术总监',
    skills: [
      { name: 'React', level: 'expert', years_of_experience: 5 },
      { name: 'TypeScript', level: 'expert', years_of_experience: 5 },
      { name: '项目管理', level: 'advanced', years_of_experience: 6 },
    ],
    hourly_rate: 200,
    max_weekly_hours: 40,
    created_at: '2024-01-01T00:00:00Z',
    updated_at: '2024-01-01T00:00:00Z',
  },
  {
    id: '00000000-0000-0000-0000-000000000002',
    name: '李娜',
    email: 'lina@example.com',
    avatar: 'https://api.dicebear.com/7.x/avataaars/svg?seed=lina',
    role: 'manager',
    status: 'active',
    department: '产品部',
    position: '产品经理',
    skills: [
      { name: '产品设计', level: 'expert', years_of_experience: 4 },
      { name: '用户研究', level: 'advanced', years_of_experience: 4 },
      { name: 'Figma', level: 'advanced', years_of_experience: 3 },
    ],
    hourly_rate: 180,
    max_weekly_hours: 40,
    created_at: '2024-01-01T00:00:00Z',
    updated_at: '2024-01-01T00:00:00Z',
  },
  {
    id: '00000000-0000-0000-0000-000000000003',
    name: '王强',
    email: 'wangqiang@example.com',
    avatar: 'https://api.dicebear.com/7.x/avataaars/svg?seed=wangqiang',
    role: 'member',
    status: 'active',
    department: '技术部',
    position: '前端工程师',
    skills: [
      { name: 'React', level: 'advanced', years_of_experience: 3 },
      { name: 'Vue', level: 'intermediate', years_of_experience: 2 },
      { name: 'CSS', level: 'advanced', years_of_experience: 4 },
    ],
    hourly_rate: 150,
    max_weekly_hours: 40,
    created_at: '2024-01-01T00:00:00Z',
    updated_at: '2024-01-01T00:00:00Z',
  },
  {
    id: '00000000-0000-0000-0000-000000000004',
    name: '刘芳',
    email: 'liufang@example.com',
    avatar: 'https://api.dicebear.com/7.x/avataaars/svg?seed=liufang',
    role: 'member',
    status: 'active',
    department: '技术部',
    position: '后端工程师',
    skills: [
      { name: 'Node.js', level: 'expert', years_of_experience: 4 },
      { name: 'Python', level: 'advanced', years_of_experience: 3 },
      { name: '数据库', level: 'advanced', years_of_experience: 4 },
    ],
    hourly_rate: 160,
    max_weekly_hours: 40,
    created_at: '2024-01-01T00:00:00Z',
    updated_at: '2024-01-01T00:00:00Z',
  },
  {
    id: '00000000-0000-0000-0000-000000000005',
    name: '陈敏',
    email: 'chenmin@example.com',
    avatar: 'https://api.dicebear.com/7.x/avataaars/svg?seed=chenmin',
    role: 'member',
    status: 'active',
    department: '设计部',
    position: 'UI/UX设计师',
    skills: [
      { name: 'UI设计', level: 'expert', years_of_experience: 5 },
      { name: 'Figma', level: 'expert', years_of_experience: 4 },
      { name: '用户体验', level: 'advanced', years_of_experience: 5 },
    ],
    hourly_rate: 140,
    max_weekly_hours: 40,
    created_at: '2024-01-01T00:00:00Z',
    updated_at: '2024-01-01T00:00:00Z',
  },
  {
    id: '00000000-0000-0000-0000-000000000006',
    name: '赵磊',
    email: 'zhaolei@example.com',
    avatar: 'https://api.dicebear.com/7.x/avataaars/svg?seed=zhaolei',
    role: 'member',
    status: 'active',
    department: '技术部',
    position: '全栈工程师',
    skills: [
      { name: 'React', level: 'advanced', years_of_experience: 3 },
      { name: 'Node.js', level: 'advanced', years_of_experience: 3 },
      { name: 'DevOps', level: 'intermediate', years_of_experience: 2 },
    ],
    hourly_rate: 170,
    max_weekly_hours: 40,
    created_at: '2024-01-01T00:00:00Z',
    updated_at: '2024-01-01T00:00:00Z',
  },
  {
    id: '00000000-0000-0000-0000-000000000007',
    name: '孙婷',
    email: 'sunting@example.com',
    avatar: 'https://api.dicebear.com/7.x/avataaars/svg?seed=sunting',
    role: 'member',
    status: 'active',
    department: '测试部',
    position: '测试工程师',
    skills: [
      { name: '自动化测试', level: 'advanced', years_of_experience: 3 },
      { name: '性能测试', level: 'intermediate', years_of_experience: 2 },
      { name: 'Selenium', level: 'advanced', years_of_experience: 3 },
    ],
    hourly_rate: 130,
    max_weekly_hours: 40,
    created_at: '2024-01-01T00:00:00Z',
    updated_at: '2024-01-01T00:00:00Z',
  },
  {
    id: '00000000-0000-0000-0000-000000000008',
    name: '周杰',
    email: 'zhoujie@example.com',
    avatar: 'https://api.dicebear.com/7.x/avataaars/svg?seed=zhoujie',
    role: 'member',
    status: 'on_leave',
    department: '技术部',
    position: '前端工程师',
    skills: [
      { name: 'React', level: 'intermediate', years_of_experience: 2 },
      { name: 'JavaScript', level: 'advanced', years_of_experience: 3 },
    ],
    hourly_rate: 140,
    max_weekly_hours: 40,
    created_at: '2024-01-01T00:00:00Z',
    updated_at: '2024-01-01T00:00:00Z',
  },
  {
    id: '00000000-0000-0000-0000-000000000009',
    name: '吴洋',
    email: 'wuyang@example.com',
    avatar: 'https://api.dicebear.com/7.x/avataaars/svg?seed=wuyang',
    role: 'viewer',
    status: 'active',
    department: '产品部',
    position: '产品助理',
    skills: [
      { name: '需求分析', level: 'beginner', years_of_experience: 1 },
      { name: 'Axure', level: 'beginner', years_of_experience: 1 },
    ],
    hourly_rate: 100,
    max_weekly_hours: 40,
    created_at: '2024-01-01T00:00:00Z',
    updated_at: '2024-01-01T00:00:00Z',
  },
  {
    id: '00000000-0000-0000-0000-000000000010',
    name: '郑丽',
    email: 'zhengli@example.com',
    avatar: 'https://api.dicebear.com/7.x/avataaars/svg?seed=zhengli',
    role: 'member',
    status: 'active',
    department: '技术部',
    position: '移动端工程师',
    skills: [
      { name: 'React Native', level: 'advanced', years_of_experience: 3 },
      { name: 'Flutter', level: 'intermediate', years_of_experience: 2 },
      { name: 'iOS', level: 'intermediate', years_of_experience: 2 },
    ],
    hourly_rate: 165,
    max_weekly_hours: 40,
    created_at: '2024-01-01T00:00:00Z',
    updated_at: '2024-01-01T00:00:00Z',
  },
]

// 根据ID获取用户
export function getUserById(userId: string): User | undefined {
  return mockUsers.find(user => user.id === userId)
}

// 根据邮箱获取用户
export function getUserByEmail(email: string): User | undefined {
  return mockUsers.find(user => user.email === email)
}

// 获取活跃用户
export function getActiveUsers(): User[] {
  return mockUsers.filter(user => user.status === 'active')
}

// 根据角色获取用户
export function getUsersByRole(role: User['role']): User[] {
  return mockUsers.filter(user => user.role === role)
}

// 根据部门获取用户
export function getUsersByDepartment(department: string): User[] {
  return mockUsers.filter(user => user.department === department)
}

// 搜索用户（按名字或邮箱）
export function searchUsers(query: string): User[] {
  const lowerQuery = query.toLowerCase()
  return mockUsers.filter(
    user =>
      user.name.toLowerCase().includes(lowerQuery) ||
      user.email.toLowerCase().includes(lowerQuery)
  )
}
