/**
 * 日历配置 - 周末和节假日管理
 */

export interface Holiday {
  date: string; // YYYY-MM-DD
  name: string;
  type: 'public' | 'company' | 'custom';
}

// 2025年中国法定节假日
export const CHINA_HOLIDAYS_2025: Holiday[] = [
  // 元旦
  { date: '2025-01-01', name: '元旦', type: 'public' },

  // 春节
  { date: '2025-01-28', name: '春节', type: 'public' },
  { date: '2025-01-29', name: '春节', type: 'public' },
  { date: '2025-01-30', name: '春节', type: 'public' },
  { date: '2025-01-31', name: '春节', type: 'public' },
  { date: '2025-02-01', name: '春节', type: 'public' },
  { date: '2025-02-02', name: '春节', type: 'public' },
  { date: '2025-02-03', name: '春节', type: 'public' },
  { date: '2025-02-04', name: '春节', type: 'public' },

  // 清明节
  { date: '2025-04-04', name: '清明节', type: 'public' },
  { date: '2025-04-05', name: '清明节', type: 'public' },
  { date: '2025-04-06', name: '清明节', type: 'public' },

  // 劳动节
  { date: '2025-05-01', name: '劳动节', type: 'public' },
  { date: '2025-05-02', name: '劳动节', type: 'public' },
  { date: '2025-05-03', name: '劳动节', type: 'public' },
  { date: '2025-05-04', name: '劳动节', type: 'public' },
  { date: '2025-05-05', name: '劳动节', type: 'public' },

  // 端午节
  { date: '2025-05-31', name: '端午节', type: 'public' },
  { date: '2025-06-01', name: '端午节', type: 'public' },
  { date: '2025-06-02', name: '端午节', type: 'public' },

  // 中秋节、国庆节
  { date: '2025-10-01', name: '国庆节', type: 'public' },
  { date: '2025-10-02', name: '国庆节', type: 'public' },
  { date: '2025-10-03', name: '国庆节', type: 'public' },
  { date: '2025-10-04', name: '国庆节', type: 'public' },
  { date: '2025-10-05', name: '国庆节', type: 'public' },
  { date: '2025-10-06', name: '中秋节', type: 'public' },
  { date: '2025-10-07', name: '国庆节', type: 'public' },
  { date: '2025-10-08', name: '国庆节', type: 'public' },
];

// 自定义节假日存储
let customHolidays: Holiday[] = [];

/**
 * 检查是否为周末
 */
export function isWeekend(date: Date): boolean {
  const day = date.getDay();
  return day === 0 || day === 6; // 0 = 周日, 6 = 周六
}

/**
 * 检查是否为节假日
 */
export function isHoliday(date: Date, holidays?: Holiday[]): boolean {
  const dateStr = formatDateToYYYYMMDD(date);
  const allHolidays = [...CHINA_HOLIDAYS_2025, ...customHolidays, ...(holidays || [])];
  return allHolidays.some(h => h.date === dateStr);
}

/**
 * 检查是否为非工作日
 */
export function isNonWorkingDay(date: Date, holidays?: Holiday[]): boolean {
  return isWeekend(date) || isHoliday(date, holidays);
}

/**
 * 获取下一个工作日
 */
export function getNextWorkingDay(date: Date, holidays?: Holiday[]): Date {
  const nextDay = new Date(date);
  nextDay.setDate(nextDay.getDate() + 1);

  while (isNonWorkingDay(nextDay, holidays)) {
    nextDay.setDate(nextDay.getDate() + 1);
  }

  return nextDay;
}

/**
 * 计算工作日数量
 */
export function calculateWorkingDays(
  startDate: Date,
  endDate: Date,
  holidays?: Holiday[]
): number {
  let count = 0;
  const current = new Date(startDate);

  while (current <= endDate) {
    if (!isNonWorkingDay(current, holidays)) {
      count++;
    }
    current.setDate(current.getDate() + 1);
  }

  return count;
}

/**
 * 根据工作日计算结束日期
 */
export function calculateEndDateByWorkingDays(
  startDate: Date,
  workingDays: number,
  holidays?: Holiday[]
): Date {
  const endDate = new Date(startDate);
  let daysAdded = 0;

  while (daysAdded < workingDays) {
    endDate.setDate(endDate.getDate() + 1);
    if (!isNonWorkingDay(endDate, holidays)) {
      daysAdded++;
    }
  }

  return endDate;
}

/**
 * 格式化日期为 YYYY-MM-DD
 */
function formatDateToYYYYMMDD(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * 添加自定义节假日
 */
export function addCustomHoliday(holiday: Holiday) {
  customHolidays.push({ ...holiday, type: 'custom' });
}

/**
 * 移除自定义节假日
 */
export function removeCustomHoliday(date: string) {
  customHolidays = customHolidays.filter(h => h.date !== date);
}

/**
 * 获取所有节假日
 */
export function getAllHolidays(): Holiday[] {
  return [...CHINA_HOLIDAYS_2025, ...customHolidays];
}

/**
 * 获取指定月份的节假日
 */
export function getMonthHolidays(year: number, month: number): Holiday[] {
  const allHolidays = getAllHolidays();
  const monthStr = String(month).padStart(2, '0');
  const yearMonth = `${year}-${monthStr}`;

  return allHolidays.filter(h => h.date.startsWith(yearMonth));
}

/**
 * 生成甘特图的周末和节假日标记数据
 */
export function generateGanttCalendarMarkers(
  startDate: Date,
  endDate: Date
): {
  weekends: Date[];
  holidays: Array<{ date: Date; name: string }>;
} {
  const weekends: Date[] = [];
  const holidays: Array<{ date: Date; name: string }> = [];
  const allHolidays = getAllHolidays();
  const current = new Date(startDate);

  while (current <= endDate) {
    if (isWeekend(current)) {
      weekends.push(new Date(current));
    }

    const dateStr = formatDateToYYYYMMDD(current);
    const holiday = allHolidays.find(h => h.date === dateStr);
    if (holiday) {
      holidays.push({
        date: new Date(current),
        name: holiday.name
      });
    }

    current.setDate(current.getDate() + 1);
  }

  return { weekends, holidays };
}