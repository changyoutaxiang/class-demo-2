/**
 * Embedding LRU 缓存实现
 * 减少重复 API 调用，提升性能
 */

import type {
  EmbeddingResult,
  EmbeddingCacheKey,
  EmbeddingCacheValue,
} from '../types/embedding.types';

/**
 * LRU Cache 节点
 */
class CacheNode {
  constructor(
    public key: string,
    public value: EmbeddingCacheValue,
    public prev: CacheNode | null = null,
    public next: CacheNode | null = null
  ) {}
}

/**
 * LRU 缓存实现
 * 使用双向链表 + Map 实现 O(1) 的读写性能
 */
export class EmbeddingCache {
  private cache: Map<string, CacheNode>;
  private head: CacheNode;
  private tail: CacheNode;
  private maxSize: number;
  private ttl: number; // Time to live (毫秒)
  private hits: number = 0;
  private misses: number = 0;
  private cleanupTimer?: NodeJS.Timeout;

  constructor(maxSize: number = 1000, ttl: number = 24 * 60 * 60 * 1000) {
    this.maxSize = maxSize;
    this.ttl = ttl;
    this.cache = new Map();

    // 创建虚拟头尾节点
    this.head = new CacheNode('head', {
      result: {} as EmbeddingResult,
      timestamp: 0,
      hit_count: 0,
    });
    this.tail = new CacheNode('tail', {
      result: {} as EmbeddingResult,
      timestamp: 0,
      hit_count: 0,
    });

    this.head.next = this.tail;
    this.tail.prev = this.head;
  }

  /**
   * 生成缓存键
   */
  private generateKey(cacheKey: EmbeddingCacheKey): string {
    // 归一化文本（忽略空白差异）
    const normalizedText = cacheKey.text
      .toLowerCase()
      .replace(/\s+/g, ' ')
      .trim();

    return `${cacheKey.provider}:${cacheKey.model}:${this.hashCode(normalizedText)}`;
  }

  /**
   * 简单的哈希函数（Java String.hashCode 移植）
   */
  private hashCode(str: string): string {
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
      const char = str.charCodeAt(i);
      hash = (hash << 5) - hash + char;
      hash = hash & hash; // Convert to 32bit integer
    }
    return Math.abs(hash).toString(36);
  }

  /**
   * 移除节点
   */
  private removeNode(node: CacheNode): void {
    if (node.prev) node.prev.next = node.next;
    if (node.next) node.next.prev = node.prev;
  }

  /**
   * 添加到头部
   */
  private addToHead(node: CacheNode): void {
    node.next = this.head.next;
    node.prev = this.head;

    if (this.head.next) {
      this.head.next.prev = node;
    }
    this.head.next = node;
  }

  /**
   * 移动到头部（最近使用）
   */
  private moveToHead(node: CacheNode): void {
    this.removeNode(node);
    this.addToHead(node);
  }

  /**
   * 移除尾部（最久未使用）
   */
  private removeTail(): CacheNode | null {
    if (!this.tail.prev || this.tail.prev === this.head) {
      return null;
    }

    const node = this.tail.prev;
    this.removeNode(node);
    return node;
  }

  /**
   * 检查是否过期
   */
  private isExpired(node: CacheNode): boolean {
    const now = Date.now();
    return now - node.value.timestamp > this.ttl;
  }

  /**
   * 获取缓存值
   */
  get(cacheKey: EmbeddingCacheKey): EmbeddingResult | null {
    const key = this.generateKey(cacheKey);
    const node = this.cache.get(key);

    if (!node) {
      this.misses++;
      return null;
    }

    // 检查是否过期
    if (this.isExpired(node)) {
      this.cache.delete(key);
      this.removeNode(node);
      this.misses++;
      return null;
    }

    // 更新访问信息
    node.value.hit_count++;
    this.moveToHead(node);
    this.hits++;

    return node.value.result;
  }

  /**
   * 设置缓存值
   */
  set(cacheKey: EmbeddingCacheKey, result: EmbeddingResult): void {
    const key = this.generateKey(cacheKey);
    const existingNode = this.cache.get(key);

    if (existingNode) {
      // 更新现有节点
      existingNode.value = {
        result,
        timestamp: Date.now(),
        hit_count: existingNode.value.hit_count,
      };
      this.moveToHead(existingNode);
    } else {
      // 创建新节点
      const newNode = new CacheNode(key, {
        result,
        timestamp: Date.now(),
        hit_count: 0,
      });

      this.cache.set(key, newNode);
      this.addToHead(newNode);

      // 超过容量，移除最久未使用的
      if (this.cache.size > this.maxSize) {
        const removed = this.removeTail();
        if (removed) {
          this.cache.delete(removed.key);
        }
      }
    }
  }

  /**
   * 删除缓存值
   */
  delete(cacheKey: EmbeddingCacheKey): boolean {
    const key = this.generateKey(cacheKey);
    const node = this.cache.get(key);

    if (!node) {
      return false;
    }

    this.removeNode(node);
    this.cache.delete(key);
    return true;
  }

  /**
   * 清空缓存
   */
  clear(): void {
    this.cache.clear();
    this.head.next = this.tail;
    this.tail.prev = this.head;
    this.hits = 0;
    this.misses = 0;
  }

  /**
   * 获取缓存大小
   */
  size(): number {
    return this.cache.size;
  }

  /**
   * 获取缓存统计
   */
  stats() {
    const total = this.hits + this.misses;
    const hitRate = total > 0 ? this.hits / total : 0;

    return {
      size: this.cache.size,
      maxSize: this.maxSize,
      hits: this.hits,
      misses: this.misses,
      hitRate: Math.round(hitRate * 10000) / 100, // 百分比，保留2位小数
      total,
    };
  }

  /**
   * 清理过期条目
   */
  cleanup(): number {
    let removed = 0;
    const keysToRemove: string[] = [];

    // 收集过期的键
    for (const [key, node] of this.cache.entries()) {
      if (this.isExpired(node)) {
        keysToRemove.push(key);
      }
    }

    // 删除过期条目
    for (const key of keysToRemove) {
      const node = this.cache.get(key);
      if (node) {
        this.removeNode(node);
        this.cache.delete(key);
        removed++;
      }
    }

    return removed;
  }

  /**
   * 获取热门条目（按访问次数排序）
   */
  getTopItems(count: number = 10): Array<{
    text_hash: string;
    hit_count: number;
    age_hours: number;
  }> {
    const items = Array.from(this.cache.values())
      .map((node) => ({
        text_hash: node.key.split(':')[2] || '', // 提取文本哈希部分
        hit_count: node.value.hit_count,
        age_hours: Math.round((Date.now() - node.value.timestamp) / (1000 * 60 * 60)),
      }))
      .sort((a, b) => b.hit_count - a.hit_count)
      .slice(0, count);

    return items;
  }

  /**
   * 重置统计信息
   */
  resetStats(): void {
    this.hits = 0;
    this.misses = 0;
  }

  /**
   * 启动自动清理
   */
  startAutoCleanup(intervalMs: number = 60 * 60 * 1000): void {
    this.stopAutoCleanup(); // 先停止旧的

    this.cleanupTimer = setInterval(() => {
      const removed = this.cleanup();
      if (removed > 0) {
        console.log(`[Embedding Cache] Cleaned up ${removed} expired entries`);
      }
    }, intervalMs);

    // Node.js 环境：允许进程退出
    if (this.cleanupTimer.unref) {
      this.cleanupTimer.unref();
    }
  }

  /**
   * 停止自动清理
   */
  stopAutoCleanup(): void {
    if (this.cleanupTimer) {
      clearInterval(this.cleanupTimer);
      this.cleanupTimer = undefined;
    }
  }

  /**
   * 销毁缓存（完全清理）
   */
  destroy(): void {
    this.stopAutoCleanup();
    this.clear();
  }
}

// ============================================================================
// 单例实例
// ============================================================================

/**
 * 全局缓存实例
 */
export const embeddingCache = new EmbeddingCache(
  Number(process.env.EMBEDDING_CACHE_MAX_SIZE) || 1000,
  Number(process.env.EMBEDDING_CACHE_TTL) || 24 * 60 * 60 * 1000
);

/**
 * 仅在服务端自动启动清理
 */
if (typeof window === 'undefined') {
  embeddingCache.startAutoCleanup();

  // 进程退出时清理
  if (typeof process !== 'undefined') {
    process.on('beforeExit', () => {
      embeddingCache.destroy();
    });
  }
}
