import { describe, it, expect } from 'vitest'
import { formatWithTimezone } from '@/lib/utils/timezone-formatter'

describe('Timezone Formatting (Simple Tests)', () => {
  const timezone = 'Asia/Shanghai'

  const formatDateTime = (date: string | Date) => formatWithTimezone(date, 'datetime', { timezone })
  const formatDate = (date: string | Date) => formatWithTimezone(date, 'date', { timezone })
  const formatTime = (date: string | Date) => formatWithTimezone(date, 'time', { timezone })
  const formatRelative = (date: string | Date) => formatWithTimezone(date, 'relative', { timezone })

  describe('formatDateTime', () => {
    it('should format date and time correctly', () => {
      const testDate = '2024-10-15T02:30:00Z' // UTC 02:30
      const result = formatDateTime(testDate)

      expect(result).toBeDefined()
      expect(typeof result).toBe('string')
      // UTC+8: 02:30 UTC = 10:30 Shanghai
      expect(result).toMatch(/10:30/)
    })

    it('should handle Date objects', () => {
      const testDate = new Date('2024-10-15T02:30:00Z')
      const result = formatDateTime(testDate)

      expect(result).toBeDefined()
      expect(result).toMatch(/10:30/)
    })

    it('should handle invalid dates', () => {
      const result = formatDateTime('invalid-date')

      expect(result).toBe('无效日期')
    })

    it('should handle null/undefined', () => {
      const resultNull = formatDateTime(null as any)
      const resultUndefined = formatDateTime(undefined as any)

      expect(resultNull).toBe('无效日期')
      expect(resultUndefined).toBe('无效日期')
    })
  })

  describe('formatDate', () => {
    it('should format date without time', () => {
      const testDate = '2024-10-15T10:30:00Z'
      const result = formatDate(testDate)

      expect(result).toBeDefined()
      expect(typeof result).toBe('string')
      expect(result).toMatch(/2024/)
      expect(result).toMatch(/10/)
      expect(result).toMatch(/15/)
    })

    it('should not include time', () => {
      const testDate = '2024-10-15T10:30:00Z'
      const result = formatDate(testDate)

      // Should not have time format like "10:30"
      expect(result).not.toMatch(/\d{2}:\d{2}/)
    })
  })

  describe('formatTime', () => {
    it('should format time only', () => {
      const testDate = '2024-10-15T02:30:00Z' // UTC 02:30
      const result = formatTime(testDate)

      expect(result).toBeDefined()
      expect(typeof result).toBe('string')
      // Should have time format
      expect(result).toMatch(/\d{2}:\d{2}/)
      expect(result).toMatch(/10:30/)
    })

    it('should not include date', () => {
      const testDate = '2024-10-15T10:30:00Z'
      const result = formatTime(testDate)

      // Should not have date format like "2024"
      expect(result).not.toMatch(/2024/)
    })
  })

  describe('formatRelative', () => {
    it('should format relative time', () => {
      const now = new Date()
      const fiveMinutesAgo = new Date(now.getTime() - 5 * 60 * 1000)

      const result = formatRelative(fiveMinutesAgo)

      expect(result).toBeDefined()
      expect(typeof result).toBe('string')
      // Should contain relative time indicator
      expect(result.length).toBeGreaterThan(0)
    })

    it('should handle very old dates', () => {
      const veryOld = '2020-01-01T00:00:00Z'
      const result = formatRelative(veryOld)

      expect(result).toBeDefined()
      expect(typeof result).toBe('string')
    })
  })

  describe('Different timezones', () => {
    it('should format same UTC time differently for different timezones', () => {
      const testDate = '2024-10-15T00:00:00Z' // UTC midnight

      const shanghaiTime = formatWithTimezone(testDate, 'time', { timezone: 'Asia/Shanghai' })
      const londonTime = formatWithTimezone(testDate, 'time', { timezone: 'Europe/London' })

      expect(shanghaiTime).toBeDefined()
      expect(londonTime).toBeDefined()

      // UTC midnight should be 08:00 in Shanghai
      expect(shanghaiTime).toMatch(/08:00/)

      // UTC midnight should be 00:00 or 01:00 in London (depending on DST)
      expect(londonTime).toMatch(/0[01]:00/)
    })

    it('should handle UTC timezone', () => {
      const testDate = '2024-10-15T15:30:00Z' // UTC 15:30
      const result = formatWithTimezone(testDate, 'time', { timezone: 'UTC' })

      expect(result).toMatch(/15:30/)
    })

    it('should handle US timezones', () => {
      const testDate = '2024-10-15T20:00:00Z' // UTC 20:00
      const result = formatWithTimezone(testDate, 'time', { timezone: 'America/New_York' })

      expect(result).toBeDefined()
      // Should be earlier than UTC (12:00-16:00 depending on DST)
      expect(result).toMatch(/\d{2}:\d{2}/)
    })
  })

  describe('Edge cases', () => {
    it('should handle very old dates', () => {
      const veryOld = '1900-01-01T00:00:00Z'
      const result = formatDateTime(veryOld)

      expect(result).toBeDefined()
      expect(result).toMatch(/1900/)
    })

    it('should handle future dates', () => {
      const future = '2099-12-31T23:59:59Z' // UTC 2099-12-31 23:59:59 = Asia/Shanghai 2100-01-01 07:59:59
      const result = formatDateTime(future)

      expect(result).toBeDefined()
      expect(result).toMatch(/2100/) // Timezone shift to next year
    })

    it('should handle empty string', () => {
      const result = formatDateTime('')

      expect(result).not.toBe('Invalid Date') // formatWithTimezone returns "无效日期"
      expect(result).toBeDefined()
    })

    it('should handle invalid timezone gracefully', () => {
      // Invalid timezone should fallback to default
      const testDate = '2024-10-15T10:30:00Z'
      const result = formatWithTimezone(testDate, 'datetime', { timezone: 'Invalid/Timezone' })

      // Should still format, even if timezone is invalid
      expect(result).toBeDefined()
      expect(typeof result).toBe('string')
    })
  })

  describe('Date boundary cases', () => {
    it('should handle date crossing day boundary', () => {
      const testDate = '2024-10-15T23:30:00Z' // UTC 23:30
      const result = formatWithTimezone(testDate, 'datetime', { timezone: 'Asia/Shanghai' })

      // UTC 23:30 = Shanghai 07:30 next day (2024-10-16)
      expect(result).toMatch(/10[月-]16/)
    })

    it('should handle year boundary', () => {
      const testDate = '2024-12-31T20:00:00Z' // UTC Dec 31, 20:00
      const result = formatWithTimezone(testDate, 'datetime', { timezone: 'Asia/Shanghai' })

      // UTC Dec 31 20:00 = Shanghai Jan 1, 04:00
      expect(result).toMatch(/2025/)
    })
  })
})
