/**
 * 开发环境专用日志工具
 *
 * 在生产环境自动禁用所有日志输出
 */

/**
 * 开发环境日志 - 仅在 development 模式下输出
 */
export const devLog = (...args: any[]) => {
  if (process.env.NODE_ENV === 'development') {
    console.log(...args);
  }
};

/**
 * 开发环境警告 - 仅在 development 模式下输出
 */
export const devWarn = (...args: any[]) => {
  if (process.env.NODE_ENV === 'development') {
    console.warn(...args);
  }
};

/**
 * 开发环境错误 - 仅在 development 模式下输出
 */
export const devError = (...args: any[]) => {
  if (process.env.NODE_ENV === 'development') {
    console.error(...args);
  }
};

/**
 * 开发环境调试 - 仅在 development 模式下输出
 */
export const devDebug = (...args: any[]) => {
  if (process.env.NODE_ENV === 'development') {
    console.debug(...args);
  }
};
