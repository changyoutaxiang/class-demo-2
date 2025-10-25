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

  constructor(table: string, responses: TableResponses) {
    this._table = table
    this._responses = responses
  }

  select(_columns?: string) {
    // select 可能在 insert/update 之后调用
    // 但我们保持当前 operation，因为最终响应就是 insert/update 的结果
    // 只在不是 insert/update 时才设置为 select
    if (this._operation !== 'insert' && this._operation !== 'update' && this._operation !== 'delete') {
      this._operation = 'select'
    }
    return this
  }

  insert(_data: any) {
    // insert 后通常调用 select() 来获取插入的数据
    // 但我们先不改变 operation，等待后面的链式调用
    this._operation = 'insert'
    return this
  }

  update(_data: any) {
    this._operation = 'update'
    return this
  }

  delete() {
    this._operation = 'delete'
    return this
  }

  eq(_column: string, _value: any) {
    return this
  }

  in(_column: string, _values: any[]) {
    return this
  }

  ilike(_column: string, _pattern: string) {
    return this
  }

  order(_column: string, _options?: { ascending?: boolean }) {
    return this
  }

  limit(_count: number) {
    return this
  }

  range(_from: number, _to: number) {
    return this
  }

  single() {
    // single 只是修饰符，不改变 operation
    // 如果当前是 select，就使用 single
    // 否则保持原有的 operation（insert/update/delete）
    if (this._operation === 'select') {
      this._operation = 'single'
    }
    return this
  }

  maybeSingle() {
    if (this._operation === 'select') {
      this._operation = 'single'
    }
    return this
  }

  // 使 QueryBuilder 变为 thenable，使其可以被 await
  then(resolve: (value: MockResponse) => any, reject?: (reason: any) => any) {
    const response = this._getResponse(this._operation)
    return Promise.resolve(response).then(resolve, reject)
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
      const count = globalCallCount[key] || 0
      globalCallCount[key] = count + 1
      return response[count] || response[response.length - 1]
    }

    return response as MockResponse
  }
}

// 全局 Mock 状态
let mockResponses: TableResponses = {}
let mockAuthUser: any = null
let globalCallCount: { [key: string]: number } = {}

export function createSupabaseMock() {
  // 直接创建一个函数，而不是使用 vi.fn().mockImplementation
  const getUser = () => {
    // 如果 mockAuthUser 是 null，表示用户未登录
    if (mockAuthUser === null) {
      return Promise.resolve({
        data: { user: null },
        error: null,
      })
    }
    // 如果 mockAuthUser 是 undefined，使用默认测试用户
    if (mockAuthUser === undefined) {
      return Promise.resolve({
        data: { user: { id: 'u_test_001', email: 'tester@example.com' } },
        error: null,
      })
    }
    // 否则使用设置的用户
    return Promise.resolve({
      data: { user: mockAuthUser },
      error: null,
    })
  }

  const authMock = {
    getUser: vi.fn(getUser),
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
  globalCallCount = {}
}

/**
 * 获取当前 Mock 的实例
 */
export const supabaseMock = createSupabaseMock()
