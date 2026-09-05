export type SparkState = { status: 'idle' | 'loading' | 'done' | 'error'; values: number[] }

/** 容量上限：行情页长驻刷新场景下防止 Map 无限增长 */
const MAX_ENTRIES = 200

/** 模块级共享：行情表 20+ SparklineCell 实例复用同一份缓存，避免整页并发打爆后端。
 * 超限时按插入顺序淘汰最早条目（Map 迭代序即插入序）。 */
class CappedMap extends Map<string, SparkState> {
  override set(key: string, value: SparkState): this {
    super.set(key, value)
    if (this.size > MAX_ENTRIES) {
      const oldest = this.keys().next().value
      if (oldest !== undefined) super.delete(oldest)
    }
    return this
  }
}

export const sparklineCache = new CappedMap()
