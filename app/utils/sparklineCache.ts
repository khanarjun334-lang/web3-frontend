export type SparkState = { status: 'idle' | 'loading' | 'done' | 'error'; values: number[] }

/** 模块级共享：行情表 20+ SparklineCell 实例复用同一份缓存，避免整页并发打爆后端 */
export const sparklineCache = new Map<string, SparkState>()
