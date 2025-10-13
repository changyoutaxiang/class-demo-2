/**
 * 响应式断点常量
 *
 * 用于统一管理整个应用的断点值，确保 CSS 和 JavaScript 逻辑一致
 *
 * @example
 * ```typescript
 * import { BREAKPOINTS } from "@/lib/constants/breakpoints";
 *
 * const mediaQuery = window.matchMedia(`(max-width: ${BREAKPOINTS.MOBILE_MAX}px)`);
 * ```
 */
export const BREAKPOINTS = {
  /** 移动端最大宽度（px）- iPhone 16 Pro Max 以 430px 逻辑宽度为基准 */
  MOBILE_MAX: 768,

  /** 平板最大宽度（px）*/
  TABLET_MAX: 1024,

  /** 桌面端最小宽度（px）*/
  DESKTOP_MIN: 1025,
} as const;

/**
 * 媒体查询字符串生成器
 */
export const mediaQueries = {
  mobile: `(max-width: ${BREAKPOINTS.MOBILE_MAX}px)`,
  tablet: `(min-width: ${BREAKPOINTS.MOBILE_MAX + 1}px) and (max-width: ${BREAKPOINTS.TABLET_MAX}px)`,
  desktop: `(min-width: ${BREAKPOINTS.DESKTOP_MIN}px)`,
} as const;
