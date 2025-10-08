/**
 * Supabase Client Mock 工具
 */

import { vi } from 'vitest'

type MockResponse = {
  data: any
  error: any
}

type TableResponses = {
  [key: string]: {
    select?: MockResponse | MockResponse[]
    insert?: MockResponse
    update?: MockResponse
    delete?: MockResponse
    single?: MockResponse
  }
}

class QueryBuilder {
  private _table: string
  private _responses: TableResponses
  private _operation: string = 'select'
  private _callCount: { [key: string]: number } = {}

  constructor(table: string, responses: TableResponses) {
    this._table = table
    this._responses = responses
  }

  select(columns?: string) {
    this._operation = 'select'
    return this
  }

  insert(data: any) {
    this._operation = 'insert'
    return this
  }

  update(data: any) {
    this._operation = 'update'
    return this
  }

  delete() {
    this._operation = 'delete'
    return this
  }

  eq(column: string, value: any) {
    return this
  }

  in(column: string, values: any[]) {
    return this
  }

  ilike(column: string, pattern: string) {
    return this
  }

  order(column: string, options?: { ascending?: boolean }) {
    return this
  }

  limit(count: number) {
    return this
  }

  range(from: number, to: number) {
    return this
  }

  single() {
    return this._getResponse('single')
  }

  maybeSingle() {
    return this._getResponse('single')
  }

  then(resolve: (value: MockResponse) => any) {
    const response = this._getResponse(this._operation)
    return Promise.resolve(response).then(resolve)
  }

  private _getResponse(operation: string): MockResponse {
    const tableResponses = this._responses[this._table]
    
    if (!tableResponses) {
      return { data: null, error: null }
    }

    const response = tableResponses[operation as keyof typeof tableResponses]
    
    if (!response) {
      return { data: null, error: null }
    }

    // 支持队列式响应（用于多次调用）
    if (Array.isArray(response)) {
      const key = `${this._table}_${operation}`
      const count = this._callCount[key] || 0
      this._callCount[key] = count + 1
      return response[count] || response[response.length - 1]
    }

    return response as MockResponse
  }
}

// 全局 Mock 状态
let mockResponses: TableResponses = {}
let mockAuthUser: any = null

export function createSupabaseMock() {
  const authMock = {
    getUser: vi.fn().mockImplementation(() => {
      if (mockAuthUser === null) {
        return Promise.resolve({
          data: { user: { id: 'u_test_001', email: 'tester@example.com' } },
          error: null,
        })
      }
      return Promise.resolve({
        data: { user: mockAuthUser },
        error: null,
      })
    }),
    signIn: vi.fn(),
    signOut: vi.fn(),
  }

  const mock = {
    auth: authMock,
    from: vi.fn((table: string) => {
      return new QueryBuilder(table, mockResponses)
    }),
  }

  return mock
}

/**
 * 设置表的响应数据
 */
export function setTableResponses(table: string, responses: any) {
  mockResponses[table] = responses
}

/**
 * 设置认证用户
 */
export function setMockAuthUser(user: any) {
  mockAuthUser = user
}

/**
 * 重置所有 Mock
 */
export function resetSupabaseMock() {
  mockResponses = {}
  mockAuthUser = undefined
}

/**
 * 获取当前 Mock 的实例
 */
export const supabaseMock = createSupabaseMock()
