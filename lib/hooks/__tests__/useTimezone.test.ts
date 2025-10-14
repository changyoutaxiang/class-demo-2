import { describe, it, expect, beforeEach, vi, afterEach } from 'vitest'
import { renderHook, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { useTimezone } from '../useTimezone'
import React from 'react'

// Mock fetch API
const mockFetch = vi.fn()
global.fetch = mockFetch as any

function createWrapper() {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: {
        retry: false,
      },
    },
  })
  const Wrapper = ({ children }: { children: React.ReactNode }) =>
    React.createElement(QueryClientProvider, { client: queryClient }, children)
  Wrapper.displayName = 'TestWrapper'
  return Wrapper
}

describe('useTimezone Hook', () => {
  beforeEach(() => {
    mockFetch.mockClear()
    // Mock default timezone preference
    mockFetch.mockResolvedValue({
      ok: true,
      json: async () => ({
        data: {
          timezone_mode: 'auto',
          timezone_value: null,
          timezone_updated_at: new Date().toISOString(),
        },
      }),
    })
  })

  afterEach(() => {
    mockFetch.mockReset()
  })

  describe('formatters', () => {
    it('should provide formatDateTime method', async () => {
      const { result } = renderHook(() => useTimezone(), {
        wrapper: createWrapper(),
      })

      await waitFor(() => {
        expect(result.current.formatters).toBeDefined()
        expect(result.current.formatters.formatDateTime).toBeInstanceOf(Function)
      })

      const testDate = '2024-10-15T10:30:00Z'
      const formatted = result.current.formatters.formatDateTime(testDate)

      expect(formatted).toBeDefined()
      expect(typeof formatted).toBe('string')
      expect(formatted).toMatch(/2024/)
      expect(formatted).toMatch(/10/)
    })

    it('should provide formatDate method', async () => {
      const { result } = renderHook(() => useTimezone(), {
        wrapper: createWrapper(),
      })

      await waitFor(() => {
        expect(result.current.formatters.formatDate).toBeInstanceOf(Function)
      })

      const testDate = '2024-10-15T10:30:00Z'
      const formatted = result.current.formatters.formatDate(testDate)

      expect(formatted).toBeDefined()
      expect(typeof formatted).toBe('string')
      expect(formatted).toMatch(/2024/)
    })

    it('should provide formatTime method', async () => {
      const { result } = renderHook(() => useTimezone(), {
        wrapper: createWrapper(),
      })

      await waitFor(() => {
        expect(result.current.formatters.formatTime).toBeInstanceOf(Function)
      })

      const testDate = '2024-10-15T10:30:00Z'
      const formatted = result.current.formatters.formatTime(testDate)

      expect(formatted).toBeDefined()
      expect(typeof formatted).toBe('string')
      expect(formatted).toMatch(/\d{2}:\d{2}/)
    })

    it('should provide formatRelative method', async () => {
      const { result } = renderHook(() => useTimezone(), {
        wrapper: createWrapper(),
      })

      await waitFor(() => {
        expect(result.current.formatters.formatRelative).toBeInstanceOf(Function)
      })

      const now = new Date()
      const fiveMinutesAgo = new Date(now.getTime() - 5 * 60 * 1000)
      const formatted = result.current.formatters.formatRelative(fiveMinutesAgo.toISOString())

      expect(formatted).toBeDefined()
      expect(typeof formatted).toBe('string')
    })

    it('should handle Date objects', async () => {
      const { result } = renderHook(() => useTimezone(), {
        wrapper: createWrapper(),
      })

      await waitFor(() => {
        expect(result.current.formatters).toBeDefined()
      })

      const testDate = new Date('2024-10-15T10:30:00Z')
      const formatted = result.current.formatters.formatDateTime(testDate)

      expect(formatted).toBeDefined()
      expect(typeof formatted).toBe('string')
    })

    it('should handle ISO string dates', async () => {
      const { result } = renderHook(() => useTimezone(), {
        wrapper: createWrapper(),
      })

      await waitFor(() => {
        expect(result.current.formatters).toBeDefined()
      })

      const testDate = '2024-10-15T10:30:00.000Z'
      const formatted = result.current.formatters.formatDateTime(testDate)

      expect(formatted).toBeDefined()
      expect(typeof formatted).toBe('string')
    })

    it('should handle invalid dates gracefully', async () => {
      const { result } = renderHook(() => useTimezone(), {
        wrapper: createWrapper(),
      })

      await waitFor(() => {
        expect(result.current.formatters).toBeDefined()
      })

      const invalidDate = 'invalid-date'
      const formatted = result.current.formatters.formatDateTime(invalidDate)

      expect(formatted).toBe('Invalid Date')
    })
  })

  describe('timezone preference', () => {
    it('should load timezone preference from API', async () => {
      const { result } = renderHook(() => useTimezone(), {
        wrapper: createWrapper(),
      })

      await waitFor(() => {
        expect(result.current.preference).toBeDefined()
        expect(result.current.preference?.timezone_mode).toBe('auto')
      })
    })

    it('should handle manual timezone mode', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          data: {
            timezone_mode: 'manual',
            timezone_value: 'America/New_York',
            timezone_updated_at: new Date().toISOString(),
          },
        }),
      })

      const { result } = renderHook(() => useTimezone(), {
        wrapper: createWrapper(),
      })

      await waitFor(() => {
        expect(result.current.preference?.timezone_mode).toBe('manual')
        expect(result.current.preference?.timezone_value).toBe('America/New_York')
      })
    })

    it('should provide currentTimezone getter', async () => {
      const { result } = renderHook(() => useTimezone(), {
        wrapper: createWrapper(),
      })

      await waitFor(() => {
        expect(result.current.currentTimezone).toBeDefined()
        expect(typeof result.current.currentTimezone).toBe('string')
      })
    })
  })

  describe('updatePreference', () => {
    it('should update timezone preference', async () => {
      const { result } = renderHook(() => useTimezone(), {
        wrapper: createWrapper(),
      })

      // Mock PUT request
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          data: {
            timezone_mode: 'manual',
            timezone_value: 'Europe/London',
            timezone_updated_at: new Date().toISOString(),
          },
        }),
      })

      await waitFor(() => {
        expect(result.current.updatePreference).toBeInstanceOf(Function)
      })

      await result.current.updatePreference({
        timezone_mode: 'manual',
        timezone_value: 'Europe/London',
      })

      await waitFor(() => {
        expect(result.current.preference?.timezone_mode).toBe('manual')
        expect(result.current.preference?.timezone_value).toBe('Europe/London')
      })
    })
  })

  describe('loading and error states', () => {
    it('should handle loading state', () => {
      mockFetch.mockImplementationOnce(
        () => new Promise(resolve => setTimeout(resolve, 100))
      )

      const { result } = renderHook(() => useTimezone(), {
        wrapper: createWrapper(),
      })

      expect(result.current.isLoading).toBe(true)
    })

    it('should handle API errors gracefully', async () => {
      mockFetch.mockRejectedValueOnce(new Error('API Error'))

      const { result } = renderHook(() => useTimezone(), {
        wrapper: createWrapper(),
      })

      await waitFor(() => {
        // Should still provide formatters even on error
        expect(result.current.formatters).toBeDefined()
        expect(result.current.formatters.formatDateTime).toBeInstanceOf(Function)
      })
    })
  })

  describe('timezone formatting differences', () => {
    it('should format same UTC time differently for different timezones', async () => {
      // Test with UTC+8 (Asia/Shanghai)
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          data: {
            timezone_mode: 'manual',
            timezone_value: 'Asia/Shanghai',
            timezone_updated_at: new Date().toISOString(),
          },
        }),
      })

      const { result: resultShanghai } = renderHook(() => useTimezone(), {
        wrapper: createWrapper(),
      })

      await waitFor(() => {
        expect(resultShanghai.current.preference?.timezone_value).toBe('Asia/Shanghai')
      })

      const testDate = '2024-10-15T00:00:00Z' // UTC midnight
      const formattedShanghai = resultShanghai.current.formatters.formatTime(testDate)

      // UTC+8 should show 08:00
      expect(formattedShanghai).toMatch(/08:00/)
    })
  })

  describe('edge cases', () => {
    it('should handle null/undefined dates', async () => {
      const { result } = renderHook(() => useTimezone(), {
        wrapper: createWrapper(),
      })

      await waitFor(() => {
        expect(result.current.formatters).toBeDefined()
      })

      const formattedNull = result.current.formatters.formatDateTime(null as any)
      const formattedUndefined = result.current.formatters.formatDateTime(undefined as any)

      expect(formattedNull).toBe('Invalid Date')
      expect(formattedUndefined).toBe('Invalid Date')
    })

    it('should handle empty string dates', async () => {
      const { result } = renderHook(() => useTimezone(), {
        wrapper: createWrapper(),
      })

      await waitFor(() => {
        expect(result.current.formatters).toBeDefined()
      })

      const formatted = result.current.formatters.formatDateTime('')

      expect(formatted).toBe('Invalid Date')
    })

    it('should handle very old dates', async () => {
      const { result } = renderHook(() => useTimezone(), {
        wrapper: createWrapper(),
      })

      await waitFor(() => {
        expect(result.current.formatters).toBeDefined()
      })

      const veryOldDate = '1900-01-01T00:00:00Z'
      const formatted = result.current.formatters.formatDateTime(veryOldDate)

      expect(formatted).toBeDefined()
      expect(formatted).toMatch(/1900/)
    })

    it('should handle future dates', async () => {
      const { result } = renderHook(() => useTimezone(), {
        wrapper: createWrapper(),
      })

      await waitFor(() => {
        expect(result.current.formatters).toBeDefined()
      })

      const futureDate = '2099-12-31T23:59:59Z'
      const formatted = result.current.formatters.formatDateTime(futureDate)

      expect(formatted).toBeDefined()
      expect(formatted).toMatch(/2099/)
    })
  })
})
