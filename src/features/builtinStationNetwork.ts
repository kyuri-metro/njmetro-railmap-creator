/**
 * 内置线路数据的两套网络标识。
 *
 * 原定义在旧的 `components/FillStationsByLineMenu.tsx` 中；cutover 后该组件已删除，
 * 这里保留为独立业务类型，避免 Carbon 入口对旧 UI 组件产生（即使是 type-only 的）依赖。
 */
export type BuiltinStationNetwork = 'opened' | 'jianban';
