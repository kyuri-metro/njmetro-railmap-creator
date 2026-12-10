# 南京地铁吊板生成器 · Carbon 版 App 层逻辑规格

> **文档状态**：v1.0 · 2026-11-16
> **代码基准**：`njmetro-railmap-creator@0.4.2`（`package.json:2`），分支 `main`，commit `31268ad`
> **文档用途**：作为“从头制作 Carbon 版 `App.tsx`”的**唯一逻辑依据**。只描述“必须成立的逻辑与行为”，不描述现有视觉实现。
> **来源口径**：结论尽量标注 `文件:行`（均指上述 commit 的工作区文件）。无法从代码确认的写「**待确认**」，不做推测性补全。
> **本次范围变更（来自项目负责人）**：Carbon 版**放弃“字体翻转卡”这一 UI**（不做 3D 翻转/翻牌动画），但**保留字体检测功能与三态结果**，改为 Carbon 风格的简洁展示；详见 §8.4 与约束 **C73**。翻转卡属刻意移除，**不算 Carbon 版的行为缺陷**。
> **2026-11-17 范围变更**：Carbon 版**放弃“浏览器返回键关闭弹层”**，并**移除 @umamichi-ui 依赖**；§3.5/§6.1 中关于返回键的约束仅描述原版，Carbon 版不再适用。嵌套弹层（设置→自动保存）暂不保证焦点/滚动锁。详见 §10.4。

## 目录

1. 目的、边界与约定
2. 术语与状态模型
3. 信息架构与面板划分
4. 控件清单（逐面板）
5. 隐含约束与联动
6. 交互与键盘契约
7. 状态机与流程图
8. Carbon 重做建议结构
9. 验收清单（可直接判定）
10. 附录：来源索引、待确认清单、计数

---

## 1. 目的、边界与约定

### 1.1 本文档要解决的问题

把“当前 UI 的**逻辑规格**”与“当前 UI 的**视觉实现**”拆开。Carbon 版可以换掉一切外观，但下列内容必须逐条成立：

- 哪些面板/弹层存在、顺序、可见条件、响应式行为（§3）
- 每个控件的标签原文、取值范围、默认值、数据来源、提交时机、校验、禁用条件（§4）
- 控件之间隐含的联动、覆盖、静默失效（§5）
- 键盘与焦点契约（§6）
- 状态迁移（§7）
- 可直接判定的验收断言（§9）

### 1.2 必须继承、不得重写的层

Carbon 版**只允许重做 JSX 结构与控件外观**。下列模块视为“既有资产”，行为必须原样复用（可原样 import，不允许改写语义）：

| 层 | 文件 | 说明 |
| --- | --- | --- |
| 状态容器与历史 | `src/store.ts` | `redux-undo` 配置、两个 listener middleware |
| 状态与 reducer | `src/features/generatorSlice.ts` | 全部字段与归一化 |
| 历史分组 | `src/features/generatorUndoConfig.ts` | 800ms 同键合并、50 步上限 |
| 导入映射 | `src/features/generatorImport.ts` | YAML/内置线路 → state |
| 工作区动作 | `src/hooks/useGeneratorWorkspaceActions.ts` | 新建/导入/填充/恢复/导出 |
| 草稿与防抖 | `src/hooks/useDebouncedGeneratorField.ts`、`useGeneratorControlDrafts.ts` | 160ms 防抖 + 失焦提交 |
| 自动保存 | `src/autosaveStorage.ts`、`src/features/autosaveScheduler.ts` | 存储键、钳制、去重 |
| 离开保护 | `src/features/leaveGuard.ts` | 豁免标记 |
| YAML 编解码 | `src/stationListYaml.ts` | v1/v2/v3 解析与 v3 序列化 |
| 贯通运营 | `src/throughRunning.ts` | 校验、归一化、段映射、删除重映射 |
| 换乘归一化 | `src/normalizeTransfer.ts` | 空 id 丢弃、颜色兜底 |
| 线路色 | `src/njmetroLinePalette.ts`、`src/jianbanLineColors.ts` | 调色板查表 |
| 车型/画布 | `src/trainTypeLayout.ts` | 画布尺寸与总长联动 |
| 吊板 SVG | `src/components/{CurrentStationBadge,DirectionBadge,RouteBadge,LineIdBadge}.tsx`、`svgPositioning.tsx` | **产品输出**，不得改渲染结构 |
| 画布布局常量 | `src/routeBadgeLayout.ts`、`directionBadgeLayout.ts` 等 | 与 SVG 生成绑定 |

### 1.3 允许重做的层

- `src/App.tsx` 的布局 JSX 与面板划分（保留 §3 的语义结构）
- 全部表单控件、按钮、表格、菜单的**外观与组件选型**（Carbon）
- 弹层/菜单外壳（**前提**：§6 的行为契约与 §3.5 的标题/入口/关闭方式不变）
- 主题的外观实现（但记忆键、初值规则、切换语义不得变，见 C62）

### 1.4 判定标准

不以“像素一致”判定，而以 **§9 验收清单 + §5 约束**判定。视觉可以完全 Carbon 化；行为不一致即视为缺陷（**例外**：§8.4 明确移除的翻转卡）。

### 1.5 本文档的书写约定

- **控件 ID**：`T`=顶栏、`S`=说明/待办、`F`=字体检测、`G`=生成设置、`L`=站点列表、`P`=预览、`D`=弹层。
- **C 编号**：§5 的约束条目，全文可交叉引用（如 `C18`）。
- **I 编号**：§2.5 的不变量。
- `→` 表示“导致/写入”；`⟂` 表示“互斥/优先级覆盖”。
- 引号内中文为**用户可见文案原文**，Carbon 版必须逐字保留（除非本节标注“可改写”）。
- “待确认”= 现有代码无法给出唯一答案，或依赖当前未安装的 Carbon 包版本。

---

## 2. 术语与状态模型

### 2.1 Redux 形状（唯一真相源）

`RootState.generator` 由 `redux-undo` 包装为 `{ past, present, future }`（`src/store.ts:8-13`）。下表的“默认值”指 `present` 的初值（`src/features/generatorSlice.ts:80-106`）。

| 字段 | 类型 | 默认值 | 语义 | 来源 |
| --- | --- | --- | --- | --- |
| `stnList` | `StationItem[]` | 内置 3 号线站点（含换乘与类型） | 有序站点列表，顺序即线路顺序 | `generatorSlice.ts:80-86,93` |
| `currentStnId` | `string` | `大行宫` 的 id（找不到则首站） | 当前站 | `generatorSlice.ts:87-88,94` |
| `totalLength` | `number` | `6550` | 运行线逻辑长度（px，SVG 用户单位） | `generatorSlice.ts:95` |
| `direction` | `'l' \| 'r'` | `'l'` | 列车行进方向 | `generatorSlice.ts:96` |
| `lineId` | `string` | `'3'` | 线路编号（已 trim+大写） | `generatorSlice.ts:90,97` |
| `idColor` | `string` | `'#009a44'`（3 号线色，回退值同） | 线路标识色（色块/运行线/按钮条） | `generatorSlice.ts:98` |
| `idTextColor` | `string` | `'#ffffff'` | 线路号方块文字色 | `generatorSlice.ts:99` |
| `showStationTypeIcons` | `boolean` | `false` | 火车站/机场图标（测试） | `generatorSlice.ts:100` |
| `useCapsuleTransferMarkers` | `boolean` | `false` | 非当前换乘中间站用胶囊标记 | `generatorSlice.ts:101` |
| `flipFirstStationVertical` | `boolean` | `false` | 首站上下翻转（锯齿 parity） | `generatorSlice.ts:102` |
| `throughIconHeight` | `number` | `194.25` | 运行线到段端方块中心的竖直距离（正=上方） | `generatorSlice.ts:103`；`routeBadgeLayout.ts:87,94` |
| `trainType` | `'a' \| 'b' \| 'b-long' \| 'suburban-d'` | `'a'` | 车型（决定画布宽） | `generatorSlice.ts:104`；`trainTypeLayout.ts:3,7` |
| `throughRunning` | `ThroughRunningConfig \| null` | `null` | 贯通运营配置，非法即被置 null | `generatorSlice.ts:105` |

`StationItem`（`generatorSlice.ts:19-33`）：

| 字段 | 类型 | 约束 |
| --- | --- | --- |
| `id` | `string` | 列表内唯一；插入时为 `station-${crypto.randomUUID()}`（`App.tsx:285`） |
| `chName` | `string` | 允许空；不含换行；最终 trim（`StationTable.tsx:67,139-145`） |
| `enName` | `string` | 同上；渲染时 `toUpperCase()`（`CurrentStationBadge.tsx:60`） |
| `type` | `'none' \| 'railway' \| 'airport'` | 枚举外一律归一为 `none`（`stationListYaml.ts:233-239`） |
| `transfer` | `{id,color,textColor}[]` | 空 `id` 不落库；两色均为 `#rrggbb` 小写（`normalizeTransfer.ts:7-25`） |

`ThroughRunningConfig`（`throughRunning.ts:4-11`）：`segments: {lineId}[]`（≥2）+ `joinStationIds: string[]`（= 段数−1，严格递增、非两端）。

### 2.2 浏览器持久化键

| 键 | 内容 | 读/写位置 |
| --- | --- | --- |
| `site-theme` | `'light' \| 'dark'` | `useThemeMode.ts:5,13-17,67` |
| `njmetro-railmap-autosave-settings` | `{intervalSeconds, maxEntries, autoFillNjmetroLineColor}` | `autosaveStorage.ts:14,45-77` |
| `njmetro-railmap-autosave-entries` | `AutosaveEntry[]`（倒序、有上限） | `autosaveStorage.ts:15,79-138` |

### 2.3 历史（撤销/重做）语义

- 上限 **50 步**；`setCurrentStation` 被 `excludeAction` 排除出历史（`store.ts:8-13`）。
- **合并窗口 800ms**：同一 base key 的连续变更合并为一步（`generatorUndoConfig.ts:26,90-113`）。base key 规则：`patchStationName:{id}:{field}`、`updateStation:{id}`、标量动作按 action type（`generatorUndoConfig.ts:50-56,63-79`）。
- 被追踪的动作集合见 `generatorUndoConfig.ts:28-47`；`setTrainType` **不在**其中（见 C89：车型变更只进撤销历史，不进自动保存/离开保护的追踪集合）。
- 撤销/重做后：重新解析 `currentStnId`（若已不在列表则回退首站）→ 若变化则派发 `setCurrentStation` → 标脏自动保存 → 微任务同步草稿（`App.tsx:194-204`）。

### 2.4 非 Redux 的 UI 状态

| 状态 | 位置 | 影响 |
| --- | --- | --- |
| 站点编辑弹层对象 / 可见性 | `App.tsx:162-163,462-477` | 弹层内容与 `onExited` 清空 |
| 待删除站点 | `App.tsx:164` | 删除确认弹层 |
| 需聚焦的中文名站点 id | `App.tsx:165`；`StationTable.tsx:260-271` | 插入后聚焦并全选 |
| 主题模式 | `useThemeMode.ts:56` | `<html class="light/dark">` 与 `color-scheme` |
| 顶栏更多面板 | `App.tsx:176`；`AppTopbar.tsx:229-312` | 移动端 ActionSheet |
| 字体检测结果/状态 | `App.tsx:182-183` | §4.3 展示 |
| 各弹层开关 | `App.tsx:174-181`、`useGeneratorWorkspaceActions.ts:32-43` | 见 §3.5 |
| 控件草稿（总长/图标高度/线路编号） | `useGeneratorControlDrafts.ts:27-55` | 防抖提交，见 §4.4 |
| 预览快照 | `App.tsx:161` | `useDeferredValue(generator)` |
| 预览加载层 | `App.tsx:166` | 16ms 未进帧则显示（C68） |

### 2.5 必须成立的不变量（新实现可据此写断言）

- **I1** `currentStnId` 必须属于 `stnList`，或为空串（列表空时）。来源：`generatorSlice.ts:134-143`、`stationListYaml.ts:373-384`。
- **I2** `stnList` 内 `id` 唯一。来源：`stationListYaml.ts:124-138`、`App.tsx:285`。
- **I3** `throughRunning !== null` ⇒ 必须通过 `validateThroughRunning`。所有入口都过 `normalizeThroughRunning`。来源：`generatorSlice.ts:260-269`、`throughRunning.ts:72-86`。
- **I4** 每条 `transfer` 的 `color`、`textColor` 均为 `#rrggbb`（小写）。来源：`normalizeTransfer.ts:17-23`。
- **I5** `transfer` 中不存在空 `id`。来源：`normalizeTransfer.ts:11-15`、`App.tsx:58-59`。
- **I6** `station.type ∈ {none,railway,airport}`。来源：`generatorSlice.ts:25`、`stationListYaml.ts:233-239`。
- **I7** `totalLength ≥ 0` 且为整数；`throughIconHeight` 为有限数且 ≥ 0。来源：`useDebouncedGeneratorField.ts:6-12`、`trainTypeLayout.ts:57-67`、`stationListYaml.ts:296-298,314-316`。
- **I8** 写入 `lineId` 的值已 trim+大写；调色板查表时再归一一次（幂等）。来源：`useDebouncedGeneratorField.ts:31`、`njmetroLinePalette.ts:33-35`。
- **I9** 任何批量写入（导入/恢复/填充/新建）都必须经 `normalizeThroughRunning` 与 `normalizeTransferLines`。来源：`generatorImport.ts:9-30,34-66`、`generatorSlice.ts:245-252,263-269`。
- **I10** 自动保存只写“脏”状态，且启动时已绑定 store。来源：`main.tsx:16`、`autosaveScheduler.ts:26-43`。

---

## 3. 信息架构与面板划分

### 3.1 结构树（语义结构，Carbon 版需保留同等层级与可访问名称）

```text
main.app-layout
├─ header.app-topbar（sticky，z-index 10）
│   └─ .app-topbar-inner
│       ├─ 标题区：「南京地铁屏蔽门吊板生成器」+（Beta 测试版）隐藏文本 + “Beta”角标
│       ├─ 文件命令（fieldset，legend「文件」，桌面专用）：新建 / 导入▾ / 导出▾
│       ├─ 竖分隔线（装饰，桌面专用）
│       └─ 操作区：撤销 · 重做 · 设置 · 关于本生成器 · 主题切换 · 更多（仅窄屏）
├─ div.app-main（24px 上下内边距 + 页面 gutter；container-type: inline-size，name: app-layout）
│   └─ div.app-columns（grid，默认 1:1，容器 ≥1108px 时 540px + 1fr）
│       ├─ div.app-column-main
│       │   ├─ section「项目说明」（aria-label=项目说明）
│       │   ├─ section.panel「待办事项」
│       │   ├─ section.panel「字体检测」
│       │   ├─ section.panel「生成设置」
│       │   └─ section.panel「站点列表」
│       └─ aside.app-column-preview（aria-label=结果预览）
│           └─ section.panel「结果」
└─ 弹层（全部 portal 到 body，见 §3.5）
```

来源：`App.tsx:338-368,366-460`、`AppTopbar.tsx:139-227`、`base.css:15-39`、`topbar.css:185-197`。

### 3.2 顶栏

**目的**：全局文件命令（新建/导入/导出）、编辑历史、设置、关于、主题；窄屏收敛为“更多”。

**顺序与分组**（左→右）：标题（含 Beta）→ 文件命令 → 竖分隔 → 撤销、重做、设置、关于、主题、更多。

**可见条件**（`topbar.css:102-104,199-241`；`AppTopbar.tsx:160-224`）：

| 元素 | >720px | ≤720px |
| --- | --- | --- |
| 标题 + “Beta”角标 | 显示 | 显示；标题单行省略，`max-width: calc(100% - 168px)` |
| 文件命令（新建/导入/导出） | 显示 | **隐藏**（改入“更多”面板） |
| 竖分隔线 | 显示 | 隐藏 |
| 撤销 / 重做 | 显示 | 显示 |
| 设置 / 关于 | 显示（`app-topbar-action--desktop-only`） | **隐藏**（改入“更多”面板） |
| 主题切换 | 显示 | 显示（**不在**“更多”面板内） |
| 更多按钮 | 隐藏 | 显示（`aria-haspopup="dialog"`、`aria-expanded`） |

**跨断点收敛**：当窗口从 ≤720 变宽到 >720 时，“更多”面板自动关闭（`AppTopbar.tsx:123-135`）。

**顶栏的其他契约**：`header` 为 sticky、`overflow-x: clip`（保留 Beta 角标外溢）（`topbar.css:1-14`）；标题层级为 `h1`；Beta 角标 `aria-hidden="true"`，并在标题内提供 `visually-hidden` 的「（Beta 测试版）」文本（`AppTopbar.tsx:142-148`）。

### 3.3 主栏（5 个区块，固定顺序）

| # | 区块 | 目的 | 可见性 | 关键数据 | 来源 |
| --- | --- | --- | --- | --- | --- |
| 1 | 项目说明 | 声明受 RMG 启发、外链仓库/docs/更多工具、示例入口 | 始终 | 无 | `App.tsx:369-393` |
| 2 | 待办事项 | 公开待办；当前仅一项「暂无」 | 始终（静态） | 无 | `App.tsx:395-400` |
| 3 | 字体检测 | 说明检测原理 + 展示两款目标字体的检测结果 | 始终 | 字体检测本地状态 | `App.tsx:402-408` |
| 4 | 生成设置 | 全部全局生成参数（含贯通运营入口） | 始终 | `generator` 各标量 | `GeneratorSettingsPanel.tsx:73-211` |
| 5 | 站点列表 | 按线路填充入口 + 插入/反转工具栏 + 可编辑站点表 + 实时提示 | 始终 | `stnList`、`currentStnId` | `App.tsx:417-455`；`StationTable.tsx:366-501` |

**主栏其他契约**：

- 区块 1 末尾固定一段「查看示例」按钮（ghost），点击打开「参考样例」弹层（`App.tsx:389-391`）。
- 区块 5 的标题行右侧挂「按线路填充站点」菜单（`App.tsx:417-423`；`FillStationsByLineMenu.tsx:83-91`）。
- 区块 5 末尾固定一句提示：「右侧预览随表单与站点列表实时更新。」（`App.tsx:454`）。窄屏堆叠后该文案仍保留（“右侧”为原文，可保留不改写）。

### 3.4 预览栏

**目的**：实时展示三张吊板并提供下载/放大。

- 容器：`aside` + `aria-label="结果预览"`（`PreviewResultsPane.tsx:13`）。
- 桌面（>900px）：`position: sticky; top: 12px; max-height: calc(100vh - 24px); overflow-y: auto; overflow-x: clip`（`base.css:63-76`）。
- ≤900px：取消 sticky/限高，成为文档流中的整宽区块，其上以边框+间距分隔（`base.css:82-99`）。
- 加载层覆盖整个预览栏（`position: absolute; inset: 0`），文案「加载中」，`aria-live="polite" aria-busy="true"`（`PreviewResultsPane.tsx:15-19`；`preview-badges.css:5-25`）。
- 内容顺序固定：`结果` 标题 → 当前站吊板 → 方向吊板 → 线路图吊板（`PreviewResultsPane.tsx:20-34`）。
- 每个块的头部：`h3` 标题 + 「下载」+ 放大（`aria-label="查看 {title} 大图"`）；块间以分隔线相隔（`DownloadableBadgeCard.tsx:82-101`；`preview-badges.css:36-73`）。

### 3.5 弹层清单（打开入口、标题、关闭方式）

全部弹层使用统一 overlay id 常量（`overlay/overlayIds.ts:1-19`）；除“顶栏更多”外均为 `dialog` 语义（全屏弹层或确认弹层）。

| 弹层（overlay id） | 标题原文 | 打开入口 | 类型/桌面尺寸 | 关闭方式 | 来源 |
| --- | --- | --- | --- | --- | --- |
| `about` | 关于（About 模板） | 顶栏“关于本生成器” | About 弹层，≤48rem | 关闭按钮 / Esc 由弹层栈处理 | `AboutDialog.tsx:20-88`；`preview-badges.css:271-276` |
| `autosave-list` | 自动保存 | 设置 → 查看自动保存的内容 | 确认弹层，≤32rem | 关闭按钮 | `AutosaveListDialog.tsx:39-74` |
| `autosave-restore` | 恢复自动保存 | 点击某条自动保存 | 确认弹层 | 取消 / 继续 / Esc | `AppConfirmOverlays.tsx:209-229` |
| `badge-download` | 下载贴纸 | 预览卡「下载」 | 确认弹层，≤30rem | 取消 / 下载成功后自动关闭 | `BadgeDownloadDialog.tsx:83-155` |
| `example-modal` | 参考样例 | 项目说明 →「查看示例」 | 全屏弹层，≤56rem | 关闭（`关闭示例浮窗`） | `AppConfirmOverlays.tsx:181-207` |
| `kyuri-rmg` | 导入 RMG JSON 存档 / 导出 RMG JSON 存档 | 顶栏导入/导出菜单 | 全屏 iframe 弹层，≤960px | 关闭 | `KyuriRmgToolModal.tsx:86-115` |
| `kyuri-metro-studio` | 导入 Metro Studio 工程 | 顶栏导入菜单 | 全屏 iframe 弹层 | 关闭 | `KyuriMetroStudioToolModal.tsx:46-78` |
| `new-project-confirm` | 确认新建 | 顶栏“新建” | 确认弹层 | 取消 / 新建 | `AppConfirmOverlays.tsx:83-101` |
| `overwrite-stations` | 确认覆盖站点列表 | 按线路填充任一线路 | 确认弹层 | 取消 / 继续 | `AppConfirmOverlays.tsx:144-162` |
| `settings` | 设置 | 顶栏“设置” / 更多面板 | 确认弹层，≤28rem | 取消 / 保存 | `SettingsDialog.tsx:70-135` |
| `topbar-more-menu` | 顶栏更多 | 顶栏“更多”（≤720px） | 移动端 ActionSheet | 选中项 / 点外 / 返回 | `AppTopbar.tsx:229-312` |
| `station-form` | 编辑换乘与类型 | 行内铅笔按钮 | 全屏弹层，≤40rem | 关闭（`关闭弹窗`） | `StationFormModal.tsx:100-216` |
| `delete-station-confirm` | 确认删除站点 | 行内“x”按钮 | 确认弹层 | 取消 / 删除 | `AppConfirmOverlays.tsx:231-253` |
| `undetermined-train-type-notice` | 编组未定 | 简办线 16/18 填充后 | 确认弹层（单按钮） | 知道了 | `AppConfirmOverlays.tsx:164-179` |
| `yaml-import-confirm` | 确认导入 YAML | 选择 YAML 文件 / 工具回传 | 确认弹层 | 取消 / 继续 | `AppConfirmOverlays.tsx:103-121` |
| `yaml-import-error` | YAML 导入失败 | 任意解析失败 | 确认弹层（单按钮） | 知道了 | `AppConfirmOverlays.tsx:123-142` |
| `through-running` | 贯通运营 | 生成设置 →「贯通运营…」 | 全屏弹层，≤40rem | 取消 / 保存 / 关闭 | `ThroughRunningModal.tsx:114-196` |
| 动态 id（`…-svg-preview`） | `预览：{卡片标题}` | 预览卡放大按钮 | 全屏弹层，≤96rem 且高 ≤48rem/100dvh−2.5rem | 关闭（`关闭预览`） | `DownloadableBadgeCard.tsx:103-140`；`preview-badges.css:88-93` |

**弹层通用契约**（所有弹层都必须成立，Carbon 化时逐条验证）：

- **Esc 只关闭最上层**；关闭后焦点回到触发元素；打开时锁背景滚动且不产生横向位移（现状由 overlay 栈实现，依据 `docs/vibe-outputs/carbon-migration-assessment.md:257-261`，**待确认**：需以 `@umamichi-ui/common-components` 源码复核）。
- **浏览器返回键关闭最上层**（历史栈集成，同上，**待确认**）。
- **≤720px 弹层为全屏**，并带返回/关闭两条路径（`docs/vibe-outputs/carbon-migration-assessment.md:294-298`，**待确认**）。
- `StationFormModal` 依赖 `onExited` 在卸载后清空 `modalState`（`App.tsx:470,477`；`StationFormModal.tsx:104,110`）。Carbon 无等价回调，必须由适配层提供（见 §8.6）。

### 3.6 断点与响应式行为

**重要**：1108 是**容器查询**（相对 `.app-main` 宽度），其余是**视口媒体查询**。

| 条件 | 阈值定义 | 行为 | 来源 |
| --- | --- | --- | --- |
| `.app-main` 容器宽度 ≥1108px | `APP_LAYOUT_FIXED_SIDEBAR_MIN_WIDTH_PX=1108` | 左栏固定 `540px`，右栏 `1fr` | `base.css:34-39`；`breakpoints.ts:15-16` |
| 容器 <1108px（且视口 >900） | — | 左右各 `1fr`（1:1） | `base.css:24-32` |
| 视口 ≤900px | `COLUMNS_STACK_MAX_WIDTH_PX=900` | 双栏变单栏；预览取消 sticky/限高 | `base.css:82-99`；`breakpoints.ts:9-10` |
| 视口 ≤720px | `COMPACT_MAX_WIDTH_PX=720` | 顶栏紧凑（见 §3.2）；生成设置变 1 列；站点工具栏变 2 列；表头允许换行；`.app-main` 左右内边距 20px | `topbar.css:199-241`；`forms.css:51-59,191-212`；`dialogs.css:112-127` |
| 视口 ≥721px | `COMPACT_MAX_WIDTH_PX+1` | 弹层进入“桌面居中 + 固定宽度”分支 | `dialogs.css:1-5,129-133,224-228,311-319`；`preview-badges.css:88-93,271-276` |
| 视口 ≤420px | `DIALOG_NARROW_MAX_WIDTH_PX=420` | 弹层内两列字段变单列 | `dialogs.css:175-179,214-218`；`breakpoints.ts:12-13` |
| 视口 ≤640px | `NARROW_MAX_WIDTH_PX=640` | **当前无任何 CSS 规则命中**（仅常量 + 单元测试断言） | `breakpoints.ts:6-7`；`breakpoints.sync.test.ts:27`；见 §10.2 F1 |

其他响应式细节：

- 站点表列宽固定：中文名 28%、英文名 34%、换乘 auto、操作列 96px（`forms.css:235-249`）。
- 站点工具栏在 ≤720px 变为 2 列网格，插入按钮等宽，“反转列表”跨两列（`forms.css:191-212`）。
- 生成设置网格：>720 为 2 列（复选框跨两列），≤720 为 1 列（`forms.css:7-13,22-30,51-59`）。
- 顶栏标题在 ≤720 单行省略（`topbar.css:216-226`）。

### 3.7 不承载逻辑的元素（Carbon 版可自由重绘，但内容不可丢）

- “Beta”角标 + 隐藏的「（Beta 测试版）」文本（`AppTopbar.tsx:142-148`）。
- 待办事项列表项「暂无」（`App.tsx:397-399`）。
- 项目说明段落与外链：`RMG`、`GitHub 仓库`、`参考资料（docs/）`、`更多工具`（`App.tsx:370-392`）。
- 预览区提示「右侧预览随表单与站点列表实时更新。」（`App.tsx:454`）。

---

## 4. 控件清单（逐面板）

**列表说明**

- “Carbon 控件建议”是**选型建议**，不是最终 API 契约。本项目尚未安装 `@carbon/*`，本会话也没有 carbon-mcp，因此组件名/必填 props 一律以实际安装版本的 `node_modules/@carbon/react/**/*.d.ts` 为准；标「待确认」的项必须先核类型再写。
- “提交时机”的四种取值：**即时**（每次 onChange 立刻 dispatch，通常包在 `startTransition` 里）、**防抖 160ms**（+失焦立即提交）、**按钮**（只在显式主按钮时写状态）、**只读**。
- “数据来源”写 Redux 字段名；非 Redux 的注明来源文件。
- 标签逐字来自代码，不得改写成同义词。

### 4.1 顶栏（T）

| 控件 ID | 可见标签（原文） | Carbon 控件建议 | 可选值/范围 | 默认值 | 数据来源 | 提交时机 | 校验与归一化 | 禁用/隐藏条件 | 依赖字段 | 可访问名称 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| T01 | 新建 | `Button`（`kind="ghost"`、`hasIconOnly`、`iconDescription`、`renderIcon`） | — | — | 无（仅打开弹层） | 按钮 | 无 | 无；≤720px 隐藏 | — | `新建` |
| T02 | 导入 | 图标触发用 `IconButton` + 受控 `Menu`（`MenuButton` 只支持文本触发，**待确认**）；菜单 `aria-label="导入线路数据"` | 3 个菜单项 | — | 无 | 按钮（展开菜单） | 无 | ≤720px 隐藏；子项按 iframe 配置独立禁用 | `KYURI_RMG_IFRAME_ORIGIN`、`KYURI_METRO_STUDIO_IFRAME_ORIGIN` | `导入`（图标态）；菜单 `导入线路数据` |
| T03 | 从 YAML 文件导入… | `MenuItem` | — | — | 无 | 即时（点击即触发隐藏 file input） | `accept=".yml,.yaml,text/yaml,application/yaml"`；按 UTF-8 读取；读取前清空 `value` 以便重复选同一文件；`onerror` → 文案「读取文件失败。」 | 无 | T16 | 同文本 |
| T04 | 导入 RMG JSON 存档 | `MenuItem` | — | — | 无 | 即时（打开 `kyuri-rmg`，mode=import） | 未配置时 `disabled` + `title`「RMG 转换窗口未配置，无法使用此选项」 | iframe 地址为空则禁用 | `config/kyuriRmgIframe.ts` | 同文本 |
| T05 | 导入 Metro Studio 工程 | `MenuItem` | — | — | 无 | 即时（打开 `kyuri-metro-studio`） | 未配置时 `title`「Metro Studio 转换窗口未配置，无法使用此选项」 | 地址为空则禁用 | `config/kyuriMetroStudioIframe.ts` | 同文本 |
| T06 | 导出 | 同 T02（`aria-label="导出"`；菜单 `aria-label="导出线路数据"`） | 2 个菜单项 | — | 无 | 按钮（展开菜单） | 无 | ≤720px 隐藏 | RMG 配置 | `导出`；菜单 `导出线路数据` |
| T07 | 下载 YAML | `MenuItem` | — | — | 整个 `generator`（序列化） | 即时（生成 Blob 并下载） | 文件名固定 `railmap.yml`；内容见 §5 C46；成功调用 `markSavedExempt()` | 无 | 全部生成字段 | 同文本 |
| T08 | 导出 RMG JSON 存档 | `MenuItem` | — | — | `serializeRailmapYaml(generator)` 作为 iframe 入参 | 即时（打开 `kyuri-rmg`，mode=export） | iframe `ready` 后仅发送一次 `setKyuriYaml`（`thenConvert: true`）；成功后自动下载 `railmap-rmg.json` | 未配置则禁用 | RMG origin | 同文本 |
| T09 | 撤销 | `IconButton label="撤销"` | — | — | `past.length > 0`（`selectCanUndo`） | 即时 | 无 | `canUndo=false` 时 `disabled` | 历史栈 | `撤销` |
| T10 | 重做 | `IconButton label="重做"` | — | — | `future.length > 0`（`selectCanRedo`） | 即时 | 无 | `canRedo=false` 时 `disabled` | 历史栈 | `重做` |
| T11 | 设置 | `IconButton label="设置"` | — | — | 无 | 即时（打开 `settings`） | 无 | ≤720px 隐藏 | — | `设置` |
| T12 | 关于本生成器 | `IconButton label="关于本生成器"` | — | — | 无 | 即时（打开 `about`） | 无 | ≤720px 隐藏 | — | `关于本生成器` |
| T13 | 切换到浅色模式 / 切换到深色模式 | `IconButton`（`label` 随状态变化） | `light` / `dark` | 记忆值 → 系统偏好 → `light` | `themeMode`（`useThemeMode.ts:56`） | 即时 | 只允许两态；写 `site-theme`；改 `html.light/dark` + `color-scheme`；带过渡锁 | 无 | `prefers-color-scheme`、`site-theme` | 动态：`切换到浅色模式`（当前 dark）/`切换到深色模式`（当前 light） |
| T14 | 更多 | `IconButton`（`aria-haspopup="dialog"`、`aria-expanded`） | — | — | 无 | 即时（打开 `topbar-more-menu`） | 无 | >720px 隐藏 | 断点 | `更多` |
| T15 | 顶栏更多 | Carbon 无底部 ActionSheet，**建议保留自定义层或改 `Menu` 抽屉**（**待确认**） | 条目：新建；导入▾（从 YAML 文件导入…、导入 RMG JSON 存档、导入 Metro Studio 工程）；导出▾（下载 YAML、导出 RMG JSON 存档）；分隔；设置；关于 | 关闭 | 无 | 选中即执行并关闭 | 面板 `ariaLabel="顶栏更多"`；从 ≤720 变宽时自动关闭 | 仅 ≤720px | 断点 | `顶栏更多` |
| T16 | （隐藏）YAML 文件选择器 | 建议 `FileUploader`（可见、可聚焦）或保留 `input[type=file]` + 隐藏类 | 单文件 | — | 无 | change | 同 T03 | 视觉隐藏 | T03 | 无（现状不可达 → **建议补齐**） |

> T15 面板条目与桌面 T01/T02–T08/T11/T12 一一对应；差异只有两点：主题切换**不在**面板内（`AppTopbar.tsx:229-312`）；“更多”只在窄屏出现。

### 4.2 说明与待办（S）

| 控件 ID | 可见标签（原文） | Carbon 控件建议 | 可选值/范围 | 默认值 | 数据来源 | 提交时机 | 校验与归一化 | 禁用/隐藏条件 | 依赖字段 | 可访问名称 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| S01 | 查看示例 | `Button kind="ghost"` | — | — | 无 | 即时（打开 `example-modal`） | 无 | 无 | — | `查看示例` |
| S02 | RMG / GitHub 仓库 / 参考资料（docs/） / 更多工具 | `Link`（`target="_blank"`、`rel="noreferrer"`） | 3 个常量 URL + 1 个 docs 路径 | — | 常量（`App.tsx:51,373-388`） | 即时（导航） | 外链不可同源打开 | 无 | — | 链接文本本身 |
| S03 | 待办事项 / 暂无 | 静态标题 + `UnorderedList`（或不渲染列表） | — | — | 常量 | 只读 | 无 | 无 | — | 区块标题 `待办事项` |

### 4.3 字体检测（F）——**已按范围变更改为无翻转的简洁展示**

| 控件 ID | 可见标签（原文） | Carbon 控件建议 | 可选值/范围 | 默认值 | 数据来源 | 提交时机 | 校验与归一化 | 禁用/隐藏条件 | 依赖字段 | 可访问名称 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| F01 | 字体检测（区块标题）+ 说明段 | `TileGroup` / `StructuredList` / 简单 `ul`（**不得**再实现 3D 翻转或翻牌动画） | 2 项 | — | `fontDetectionResults`、`fontDetectionState`（`App.tsx:182-183`） | 挂载后自动检测一次，无手动触发/重试 | 容器 `aria-live="polite"`；检测中 `aria-busy="true"` | 无 | `fontSignature.ts` | `字体检测结果`（列表可访问名） |
| F02 | 微软雅黑 | `Tile` / `StructuredListRow`：主标题 + 字体族名 + 状态 | — | 检测中 | `targetFontSignatures['Microsoft YaHei']`（`fontSignature.ts:7`） | 自动（检测完成时更新） | 检测中→`正在检测`；完成且有签名→`已检测到`；否则`未检测到` | 无 | `fontDetectionState`、`result.detected` | `微软雅黑（Microsoft YaHei）：{状态}` |
| F03 | 方正黑体 | 同上 | — | 检测中 | `targetFontSignatures['FZHei-B01']`（`fontSignature.ts:8`） | 同上 | 同上 | 无 | 同上 | `方正黑体（FZHei-B01）：{状态}` |
| F04 | （状态文本）正在检测 / 已检测到 / 未检测到 | `Tag`（`type="gray"`/`green"`/`red"`）或 `IconIndicator`（`kind`：`in-progress`/`succeeded`/`failed`，**导出名待确认**）；**状态文本必须同时可见**，不能只靠颜色 | 3 态 | 正在检测 | `detectionState` + `result.detected`（`FontDetectionHubTiles.tsx:18-24`） | 自动 | 文案固定三值，不得改写 | 无 | 同 F02 | 组合进 F02/F03 的可访问名 |

> 原翻转卡还承载：`Microsoft YaHei`/`FZHei-B01` 原始字体族名（仅在翻到背面后可见）、状态色（绿 `#107c10`/红 `#e81123`，`motion-misc.css:52-58`）、以及 `font-hub-tile` 上的 `aria-label` 组合名（`FontDetectionHubTiles.tsx:53`）。新展示必须**默认同时可见**中文名、字体族名与状态文本；颜色可保留但只能作为辅助（§8.4）。

### 4.4 生成设置（G）

| 控件 ID | 可见标签（原文） | Carbon 控件建议 | 可选值/范围 | 默认值 | 数据来源 | 提交时机 | 校验与归一化 | 禁用/隐藏条件 | 依赖字段 | 可访问名称 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| G01 | 总长（px） | `TextInput`（`inputMode="numeric"`、`autoComplete="off"`、`spellCheck={false}`）；**不建议** `NumberInput`（会与 160ms 草稿语义打架，**待确认**） | 非负整数，无上限 | `6550` | `generator.totalLength` | 防抖 160ms + 失焦 | 输入时剔除所有非数字（`useDebouncedGeneratorField.ts:6`）；空串按 `0`；提交前与已提交值相同则不派发 | 无 | `trainType`（切换会改它，C08） | `总长（px）` |
| G02 | 列车行进方向 | `Select`（`labelText`、`id`） | `l` / `r` | `l` | `generator.direction` | 即时 | 只接受 `l`/`r` | 无 | — | `列车行进方向` |
| G03 | 车型 | `Select` + `SelectItem` | `A型` / `B型` / `B型（长线路图）` / `市域D型` | `A型`（`a`） | `generator.trainType` | 即时 | 值必须 ∈ `TRAIN_TYPES`；**副作用**：按画布宽度差调整 `totalLength`（C08） | 无 | `totalLength`、画布尺寸表 | `车型` |
| G04 | 线路编号 | `TextInput`（`autoComplete="off"`） | 任意字符串（通常 `1`–`19`、`S1`–`S9`） | `3` | `generator.lineId` | 防抖 160ms + 失焦 | 每次输入即 `trim().toUpperCase()`；允许空串；提交时与已提交值相同则不派发；提交后按开关自动填色（C09/C10） | 无 | `autoFillNjmetroLineColor`、调色板 | `线路编号` |
| G05 | 线路标识色 | **保留原生 `input[type=color]`**（Carbon 无 ColorPicker）；外层用 Carbon 的 `FormLabel`/`id` 关联 | `#rrggbb` | `#009a44`（3 号线色） | `generator.idColor` | 仅原生 `change`（取色结束） | 浏览器保证合法 hex；不监听 `input`，避免拖动过程重算 | 无 | 无（但会被 G04 覆盖，C74） | `线路标识色` |
| G06 | 线路编号字体色 | 同 G05 | `#rrggbb` | `#ffffff` | `generator.idTextColor` | 仅原生 `change` | 同上 | 无 | 会被 G04 覆盖 | `线路编号字体色` |
| G07 | 在火车站或机场站名前添加图标（测试） | `Checkbox`（`labelText`） | 勾选/未勾 | 未勾 | `generator.showStationTypeIcons` | 即时 | 布尔 | 无 | 站点 `type`、dings 字体 | 同文本 |
| G08 | 非当前换乘中间站使用胶囊标记 | `Checkbox` | 勾选/未勾 | 未勾 | `generator.useCapsuleTransferMarkers` | 即时 | 布尔 | 无 | `transfer`、是否当前/端点（C79） | 同文本 |
| G09 | 反转首站上下 | `Checkbox` | 勾选/未勾 | 未勾 | `generator.flipFirstStationVertical` | 即时 | 布尔 | 无 | 站序 parity、贯通分段（C78） | 同文本 |
| G10 | 贯通运营… / 编辑贯通运营… | `Button kind="tertiary"`（标签随状态变化） | — | `贯通运营…`（`throughRunning === null`） | `generator.throughRunning`（仅用于文案） | 即时（打开 `through-running`） | 无 | 无（即使站点 <3 也可打开，保存时才报错） | `stnList`（段/站候选） | 同文本 |
| G11 | 直通图标高度 | `TextInput`（`inputMode="decimal"`） | ≥0 的有限数（允许 1 位小数） | `194.25` | `generator.throughIconHeight` | 防抖 160ms + 失焦 | 输入时仅保留数字与最多 1 个小数点（`useDebouncedGeneratorField.ts:15-29`）；解析失败按 `0`；负数钳到 `0` | 无 | 仅在 `throughRunning` 有效时影响预览（C26） | `直通图标高度` |

### 4.5 站点列表（L）

| 控件 ID | 可见标签（原文） | Carbon 控件建议 | 可选值/范围 | 默认值 | 数据来源 | 提交时机 | 校验与归一化 | 禁用/隐藏条件 | 依赖字段 | 可访问名称 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| L01 | 之后插入 | `Button kind="tertiary"` | — | — | `stnList`、`currentStnId` | 即时 | 以当前站为基准；基准不存在则追加到末尾；新站 id=`station-${uuid}`；空字段；插入后当前站=新站 | 无（站点为空也可用，等价“追加”） | `currentStnId` | `之后插入` |
| L02 | 之前插入 | 同上 | — | — | 同上 | 即时 | 同上（插在基准之前） | 无 | `currentStnId` | `之前插入` |
| L03 | 最前插入 | 同上 | — | — | 同上 | 即时 | `unshift`；当前站=新站 | 无 | — | `最前插入` |
| L04 | 最后插入 | 同上 | — | — | 同上 | 即时 | `push`；当前站=新站 | 无 | — | `最后插入` |
| L05 | 反转列表 | `Button kind="tertiary"` | — | — | `stnList`、`throughRunning` | 即时（包 `startTransition`） | 只反转顺序；同时反转 `segments` 与 `joinStationIds`；不改 `currentStnId` | 无 | `throughRunning` | `反转列表` |
| L06 | 按线路填充站点 | `MenuButton`（文本触发） | 菜单项见 L07–L10 | — | 内置站点/预设数据 | 按钮（展开菜单） | 菜单 `aria-label="按线路填充站点"`；`scrollRootSelector=".app-main"` | 无 | 内置数据表 | `按线路填充站点` |
| L07 | 南京地铁现有线网（截止 2026.10） | 分组标题（`MenuItemGroup` 标题，或非交互行） | — | — | 常量 | 只读 | **不得**用可点条目伪装标题（现状是 disabled item，可顺带修正） | `disabled` | — | 同文本 |
| L08 | （动态）各已开通线路编号 + 色点 | `MenuItem`（label 可为节点） | `builtinOpenedLineIds` 全量 | — | 内置站点种子 + 调色板 | 即时（打开「确认覆盖站点列表」） | 色点取 `getNjmetroLineBackgroundColor(lineId) ?? #8c989f`；色点 `aria-hidden` | 无 | `builtinOpenedLineStations` | 线路编号文本 |
| L09 | 6-S1直通 | `MenuItem` | 单条预设 | — | `docs/6-s1 express/6-s1.yml`（`?raw`） | 即时（打开覆盖确认） | 走 YAML 预设路径（不是种子路径），见 C40；色点取 6 号线色 | 无 | `builtinOpenedYamlPresets` | `6-S1直通` |
| L10 | 简办动态演示线网（BV1Bw41127DF）及其线路项 | 分组标题 + `MenuItem` | `builtinJianbanLineIds` | — | 简办种子 + 简办参考色 | 即时（打开覆盖确认） | 标题带 `title`「站点设置和线路走向等有不确定性；请以官方最终公布为准。详见关于 / docs」 | 标题行 `disabled` | `builtinJianbanLineStations`、`jianbanLineColors` | 文本 |
| L11 | 中文名 | 单元格内 `TextArea`（`ref` 转发、`aria-label`），**不要用** `DataTable` | 任意字符串（可空） | 空串（新站） | `station.chName` | 防抖 160ms 实时提交 + 失焦最终提交 | 任何时刻剥离换行；失焦/Enter 时 `trim()`；空允许；无长度上限 | 无 | — | `{displayName} 中文名`（`displayName` = `chName.trim()`，为空则「未命名」） |
| L12 | 英文名 | 同上 | 任意字符串（可空） | 空串 | `station.enName` | 同上 | 同上 | 无 | — | `{displayName} 英文名` |
| L13 | （列头）换乘线路 | 只读 `Tag`/自定义 chip 容器（**不要**用 Carbon `Tag` 的语义色替代线路色） | 0..n 条 | — | `station.transfer` | 只读 | 无换乘显示 `-`；chip 显示 `line.id` 原样，底色 `line.color`、字色 `line.textColor` | 无 | `transfer` | 建议给列表/组一个可访问名（现状只有列头，**待确认**） |
| L14 | （行选中） | `TableRow` + `onClick`/`onFocus`；建议补键盘入口 | — | 当前站高亮 | `currentStnId` | 即时（点击行或聚焦输入框） | 任意行点击即选中；编辑/删除按钮阻止冒泡 | — | — | 现状行没有 `role="button"`（a11y 缺口，建议补） |
| L15 | 编辑换乘与类型 | `IconButton`（`label`） | — | — | 该行站点 | 即时（打开 `station-form`） | 无 | 无 | — | `编辑换乘与类型：{displayName}` |
| L16 | 删除站点 | `IconButton`（建议 `TrashCan` 图标；现状视觉字符是 `x`） | — | — | 该行站点 | 即时（打开 `delete-station-confirm`） | 无 | 无 | — | `删除站点：{displayName}` |
| L17 | 站点行操作 | 受控 `Menu`（`x`/`y`、`open`、`onClose`、`target`） | 2 项 | 关闭 | 右键的站 | 即时（右键打开） | 视口内 clamp（边距 8px）；点外 `mousedown`、`Esc`（捕获阶段）、`resize`、`.app-main` 滚动均关闭；建议补 `Shift+F10`/上下文菜单键入口 | 打开时才渲染 | — | 菜单 `aria-label="站点行操作"` |
| L18 | 之前插入 | `MenuItem` | — | — | 右键目标站 | 即时 | 以该站为基准插入；关闭菜单 | 无 | — | 同文本 |
| L19 | 之后插入 | `MenuItem` | — | — | 右键目标站 | 即时 | 同上 | 无 | — | 同文本 |

### 4.6 预览栏（P）

| 控件 ID | 可见标签（原文） | Carbon 控件建议 | 可选值/范围 | 默认值 | 数据来源 | 提交时机 | 校验与归一化 | 禁用/隐藏条件 | 依赖字段 | 可访问名称 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| P01 | 加载中 | 自定义遮罩 + `InlineLoading`/`Loading`（保留毛玻璃遮罩亦可） | — | 隐藏 | `previewLoading`（`App.tsx:166`） | 自动 | 出现条件：快照更新后 16ms 内未进入下一帧；下一帧到达即隐藏 | 仅在加载时显示 | 预览快照 | 容器 `aria-live="polite"`、`aria-busy="true"` |
| P02 | 当前站吊板 | `Tile`/`StructuredList` 包裹（卡片外壳可换，SVG 不动） | — | — | `previewGenerator`（延迟快照） | 只读（随状态重渲染） | SVG `role="img"`、`aria-label="当前站贴纸"`；无当前站时回退 | 无 | `stnList`、`currentStnId`、`idColor`、`trainType` | 卡片标题 + SVG 标签 |
| P03 | 方向吊板 | 同上 | — | — | 同上 | 只读 | `aria-label="方向牌"`（终点站分支为 `终点站方向牌`） | 无 | `direction`、`throughRunning` | 同上 |
| P04 | 线路图吊板 | 同上 | — | — | 同上 | 只读 | `aria-label="线路牌"` | 无 | `totalLength`、`throughIconHeight`、两个外观开关、`throughRunning` | 同上 |
| P05 | 下载 | `Button kind="primary"` | — | — | 无（取 DOM 内 `<svg>`） | 即时（打开 `badge-download`） | 找不到 SVG 时静默无操作 | 无 | 卡片 `fileName` | `下载` |
| P06 | （放大）查看大图 | `IconButton`（`label`） | — | — | 同上 | 即时（打开缩放弹层） | 打开瞬间序列化 SVG 作为**冻结快照**；缩放重置 100% | 无 SVG 时无操作 | 卡片标题、`fileName` | `查看 {title} 大图` |
| P07 | 缩放 | `Slider`（`labelText="缩放"`、`min=100`、`max=500`、`step=1`；或 `TextInput`+range 组合） | 100–500（%） | 100 | 本地状态 | 即时 | 按视口中心锚定滚动位置；显示 `{n}%` | 无 | — | `缩放` |
| P08 | （预览提示浮层） | 自定义 HTML 层 + `Toggletip`/`Popover` 可选（**待确认**）；不得进入 SVG 序列化 | 2 类：线路号方块署名、反转首站提示 | 隐藏 | 布局盒坐标 + 贯通/翻转状态 | 悬停显示（延迟 220ms 隐藏） | 仅当目标盒宽 > 0.5 才显示；指针事件仅在小圆点上 | 无 | `throughRunning`、`flipFirstStationVertical` | 署名层：`线路号方块生成器与 NPM 包`；提示层：整句提示文案 |

### 4.7 弹层（D）

| 控件 ID | 可见标签（原文） | Carbon 控件建议 | 可选值/范围 | 默认值 | 数据来源 | 提交时机 | 校验与归一化 | 禁用/隐藏条件 | 依赖字段 | 可访问名称 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| D01 | 设置（弹层） | `Modal`/`ComposedModal`（`modalHeading="设置"`、`size`、`selectorPrimaryFocus`） | 主按钮「保存」、次按钮「取消」 | 关闭 | — | 保存=先把 D02–D04 写入 localStorage 再关闭；取消=直接关闭（不保存） | 打开时总是从 localStorage 重新载入草稿 | 无 | — | 标题即名称 |
| D02 | 自动保存间隔（秒） | `TextInput type="number"`（或 `NumberInput`）`min=30` `max=3600` `step=1` | 30–3600 整数 | `300` | `njmetro-railmap-autosave-settings.intervalSeconds` | 按钮（保存/查看列表） | 先 `parsePositiveInt`（非法→默认 300），再 `clamp 30..3600` 截断；回写归一化值 | 无 | — | `自动保存间隔（秒）` |
| D03 | 最大自动保存项 | 同上 `min=1` `max=50` `step=1` | 1–50 整数 | `10` | 同上 `.maxEntries` | 按钮 | 非法→默认 10，再 `clamp 1..50` | 无 | — | `最大自动保存项` |
| D04 | 输入线路号后自动填充南京地铁线路色 | `Checkbox` | 勾选/未勾 | 勾选 | 同上 `.autoFillNjmetroLineColor` | 按钮（保存） | 非布尔值回落默认 `true` | 无 | 影响 G04、D15 | 同文本 |
| D05 | 查看自动保存的内容 | `Button kind="secondary"` | — | — | — | 即时 | **先保存设置**再打开 `autosave-list`（避免丢改动） | 无 | D02–D04 | 同文本 |
| D06 | 自动保存（弹层） | `Modal` | 单按钮「关闭」 | — | `readAutosaveEntries()` | 打开时读取 | 条目按 `savedAt` 倒序；空 → 「暂无自动保存记录。」 | 无 | — | 标题 `自动保存` |
| D07 | （条目）时间 + 摘要 | 整行可点的 `Button`（建议仍是 button，不要 div） | 0..n 条 | — | 条目 `savedAt`/`summary` | 即时（打开 `autosave-restore`） | 时间用 `zh-CN` 本地化（年/月/日/时/分/秒） | 无 | — | 时间 + 摘要文本 |
| D08 | 下载贴纸（弹层） | `Modal` | 主按钮「下载」、次按钮「取消」 | 关闭 | — | 下载 | 打开时重置：高度 800、格式 png、署名未勾、非导出中 | 下载：未勾署名或导出中禁用；取消：导出中禁用 | D09–D11 | 标题 `下载贴纸` |
| D09 | 高度（默认800） | `TextInput type="number"` `min=1` `step=1` `placeholder="800"` | ≥1 整数（无上限） | `800` | 本地状态 | 按钮（下载） | 空/非法/<1 → 800；`Math.trunc`；>4096 走分块光栅（C64） | 无 | — | `高度（默认800）` |
| D10 | 格式 | `Select` | `SVG` / `PNG` / `JPEG` / `WebP` | `PNG` | 本地状态 | 按钮（下载） | WebP 在 canvas 探测失败时 `disabled`；JPEG 扩展名落 `.jpg` | WebP 选项可能禁用 | 浏览器能力探测 | `格式` |
| D11 | 下载后，我发布本图片时附上 本生成器链接 | `Checkbox`（label 内含 `Link`） | 勾选/未勾 | 未勾 | 本地状态 | 即时 | 未勾选时下载按钮 `disabled` | — | — | 整句文本 |
| D12 | 编辑换乘与类型（弹层） | `ComposedModal`（全屏，≤720 自动全屏） | 关闭按钮 `关闭弹窗` | — | — | 字段即时写入（**无保存/取消**） | 打开即用当前站快照；初始焦点在 D13 | 无 | — | 标题 `编辑换乘与类型` |
| D13 | type（站点类型） | `Select` + `SelectItem` | `无`(none) / `火车站`(railway) / `机场`(airport) | 该站 `type` | `station.type` | 即时 | 枚举外回落 `none` | 无 | — | `type（站点类型）` |
| D14 | transfer（换乘线路） | `Table` 原语（列：线路编号/标识色/字体色/删除）+ 空态行「暂无换乘线路」 | 0..n | 空 | `station.transfer` | 即时 | 每次改动都走 `normalizeTransferLines(…, {fallbackColor:'#8c989f'})`；空 `id` 行被丢弃 | 无 | — | 表格标题即名称 |
| D15 | （换乘）线路编号 | `TextInput`（`labelText` 建议 `换乘线路 N 的编号`，现状缺；**待确认**） | 任意字符串（placeholder「例如：2 或 S1」） | `''`（新增行） | `transfer[i].id` | 即时 | 存储原样（**不做** trim/大写）；查色时 `trim().toUpperCase()`；空串不落库 | 无 | 自动填色开关 | 建议 `换乘线路 N 的编号` |
| D16 | （换乘）标识色 | 保留原生 `input[type=color]` | `#rrggbb` | `#8c989f` | `transfer[i].color` | 即时 | 非法 → `#8c989f` | 无 | 会被 D15 覆盖（开关开时） | `换乘线路 N 的标识色` |
| D17 | （换乘）字体色 | 同上 | `#rrggbb` | `#ffffff` | `transfer[i].textColor` | 即时 | 非法 → 该线路号调色板前景色 → `#ffffff` | 无 | 会被 D15 覆盖 | `换乘线路 N 的字体色` |
| D18 | 删除第 N 条换乘线路 | `IconButton`（建议 `TrashCan`） | 单条 | — | `transfer[i]` | 即时 | 无二次确认 | 无 | — | `删除第 N 条换乘线路` |
| D19 | 添加换乘线路 | `Button kind="secondary"` | — | 新增行 `{id:'',color:'#8c989f',textColor:'#ffffff'}` | `transfer` | 即时 | 新行在填写编号前不会落库（C14） | 无 | — | `添加换乘线路` |
| D20 | 删除（弹层内） | `Button kind="danger"` | — | — | 该站 | 即时：删除并关闭弹层 | **无二次确认**（与 L16 不同，C31） | `!allowDelete` 时禁用；App 恒传 `true` | — | `删除` |
| D21 | 贯通运营（弹层） | `ComposedModal` | 主按钮「保存」、次按钮「取消」 | — | `throughRunning` | 保存 | 保存前 `validateThroughRunning`；失败显示错误且不关闭；取消丢弃全部草稿 | 无 | `stnList` | 标题 `贯通运营` |
| D22 | 启用贯通运营 | `Checkbox` | 勾选/未勾 | `throughRunning !== null` | 本地草稿 | 保存 | 未勾时保存 = 写入 `null` | 无 | — | 同文本 |
| D23 | 第 N 段线路编号 | `TextInput` | 受支持线路号（`S0`–`S9` 或 `1`–`99`） | 新增段为 `''` | 草稿 `segments[i].lineId` | 保存 | 保存时 `trim()`；`resolveLineNumber` 为 null → 错误「不支持的线路编号：X」 | 无 | — | `第 N 段线路编号` |
| D24 | 接续站（段 N 与段 N+1） | `Select` + `SelectItem` | 候选=非首非末的所有站 | 中间站（`Math.floor(len/2)`） | 草稿 `joinStationIds[i]` | 保存 | 校验存在、非端点、严格递增；重复接续站在删除重映射时合并 | 仅当 `i < joinStationIds.length` 时渲染 | `stnList` | `接续站（段 N 与段 N+1）` |
| D25 | 添加一段 | `Button kind="tertiary"` | — | — | 草稿 | 即时（仅改草稿） | 追加 `{lineId:''}` + 追加接续站（最后一个候选或复用末项） | 无 | — | `添加一段` |
| D26 | 删除此段 | `Button kind="tertiary"` | — | — | 草稿 | 即时（仅改草稿） | 仅在「段数>2」且是**最后一段**时可用 | 条件不满足即不渲染 | — | `删除此段` |
| D27 | 确认新建 | `Modal`（`danger` 视品牌决策） | 「取消」/「新建」 | — | — | 主按钮 | 主按钮 → `getEmptyGeneratorState()` + 清历史；正文：新建将创建空白线路图（无站点，保留默认线路编号与生成设置），覆盖当前编辑内容，并清空撤销历史，无法撤销至操作前。 | 无 | — | 标题 `确认新建` |
| D28 | 确认导入 YAML | `Modal` | 「取消」/「继续」 | — | `pendingRailmapImport` | 主按钮 | 主按钮 → 映射为 state + 清历史；正文：导入将覆盖当前站点列表、线路编号、标识色、线路编号字体色与生成设置（总长、方向等），并清空撤销历史，无法撤销至导入前。 | 无 | — | 标题 `确认导入 YAML` |
| D29 | YAML 导入失败 | `Modal`（或 `InlineNotification`） | 「知道了」 | — | `yamlImportError` | 按钮 | 正文=解析错误原文 | 无 | — | 标题 `YAML 导入失败` |
| D30 | 确认覆盖站点列表 | `Modal` | 「取消」/「继续」 | — | `pendingBuiltinFill` | 主按钮 | 主按钮 → 填充 + 清历史；正文：此操作将会覆盖站点列表，并清空撤销历史，无法撤销至覆盖前。 | 无 | 网络/线路选择 | 标题 `确认覆盖站点列表` |
| D31 | 编组未定 | `Modal` | 「知道了」 | — | — | 按钮 | 正文：简办视频中编组未定，已填充站点但未更改车型。 | 无 | — | 标题 `编组未定` |
| D32 | 参考样例 | `ComposedModal`（全屏） | 关闭 `关闭示例浮窗` | — | 3 张静态图 | 按钮 | 图片 `alt`=标题；说明「以下图片来自 public/assets，仅用于版式参考，并非当前表单的实时输出。」 | 无 | — | 标题 `参考样例` |
| D33 | 恢复自动保存 | `Modal` | 「取消」/「继续」 | — | `pendingAutosaveEntry` | 主按钮 | 正文：`将用 {summary}（{本地化时间}）覆盖当前编辑内容，并清空撤销历史。`；解析失败 → 关闭本弹层并弹 D29 | 无 | — | 标题 `恢复自动保存` |
| D34 | 确认删除站点 | `Modal` | 「取消」/「删除」（danger） | — | `pendingDeleteStation` | 主按钮 | 有站名 → `确定删除站点「{chName.trim()}」吗？`；否则 → `确定删除该站点吗？` | 无 | — | 标题 `确认删除站点` |
| D35 | 关于 | `AboutModal`（Carbon for IBM Products，**待确认**）或自定义 `ComposedModal` | 关闭 | — | `package.json.version` | 按钮 | 内容：应用名、版本、`（Beta 测试版）`、标语、©2026、致谢/反馈两节、5 条外链（网站/源代码/变更日志/参考资料/问题反馈） | 无 | — | 标题 `关于` |
| D36 | 导入/导出 RMG JSON 存档 | `ComposedModal` + `iframe` | 关闭 | — | `kyuriYamlForExport` | 按钮 | iframe `title="Kyuri naive ↔ RMG"`；查询串 `?hideOutput=1&flow=` 取 `rmg-to-kyuri` 或 `kyuri-to-rmg`；仅接受匹配 origin 与 `source` 的 `postMessage`；失败 `alert(message)` | 无 | iframe origin | 标题即名称 |
| D37 | 导入 Metro Studio 工程 | 同 D36 | 关闭 | — | — | 按钮 | `flow=metro-studio-to-kyuri`；成功 → 回传 YAML 走导入流程；失败 `alert` | 无 | iframe origin | 标题即名称 |
| D38 | 预览缩放（弹层） | `ComposedModal`（全屏、`fill`） | 关闭 `关闭预览` | — | 冻结 SVG 快照 | 滑杆即时；下载按钮打开 D08 | 100–500%；内容来自打开瞬间的序列化结果，**不随编辑更新** | 无 | P06 | 标题 `预览：{卡片标题}` |

> 合计：T 16 + S 3 + F 4 + G 11 + L 19 + P 8 + D 38 = **99 个控件**（逐行可数，见 §10.3）。

---

## 5. 隐含约束与联动

> 每条格式：**触发条件 → 结果**，末尾给来源。编号 C01 起，编号在全文稳定（§9 会引用）。
> “静默”指无提示、无弹层，用户只能从结果看出。

### 5.1 文本与数值归一化

- **C01 线路编号的输入过滤**：触发 = 在 G04 键入任意字符 → 结果 = 草稿立即变为 `trim().toUpperCase()`，即首尾空格被吃掉、字母变大写（中间空格保留）。（`useDebouncedGeneratorField.ts:31,54`；`useGeneratorControlDrafts.ts:47-55`）
- **C02 线路编号的提交去重**：触发 = 防抖到期或失焦，且解析值 === 已提交值 → 结果 = **不派发** action；草稿被重置为 `String(committed)`；失焦提交会清掉计时器。（`useDebouncedGeneratorField.ts:79-90,110-113`）
- **C03 外部改写的草稿回灌**：触发 = `generator.totalLength/throughIconHeight/lineId` 被外部改变（撤销/恢复/填充/导入）且该字段当前不脏 → 结果 = 草稿被重置为新值；若用户正在编辑（dirty）则**不覆盖草稿**。（`useDebouncedGeneratorField.ts:73-77`；`useGeneratorControlDrafts.ts:57-61`）
- **C04 总长过滤与空值**：触发 = G01 输入 → 结果 = 仅保留 `0-9`，空串按 `0`，无上限、无小数、不做范围钳制。（`useDebouncedGeneratorField.ts:6`；`useGeneratorControlDrafts.ts:34`）
- **C05 直通图标高度过滤**：触发 = G11 输入 → 结果 = 仅保留数字与**至多一个**小数点（第二个点及其后丢弃）；解析非有限数按 `0`；负数钳到 `0`；允许 `0`；允许前导 `0`。（`useDebouncedGeneratorField.ts:9-29`）
- **C06 总长默认与初值语义**：新会话默认 `6550`；“新建”后仍是 `6550`（不是 0），因为 `getEmptyGeneratorState` 复用 `initialState` 的标量。（`generatorSlice.ts:95,118-132`）
- **C07 方向只有两值**：`setDirection` 仅接受 `l`/`r`，UI 用下拉限制，无其他入口。（`generatorSlice.ts:152-154`；`GeneratorSettingsPanel.tsx:90-104`）
- **C08 车型切换强制改总长**：触发 = G03 选择不同车型 → 结果 = `totalLength = max(0, trunc(totalLength) + (新车型route宽 − 旧车型route宽))`，**同时**把 `trainType` 改掉；条件 = 前后车型相同则只做 `max(0, trunc())`。（`trainTypeLayout.ts:56-68`；`generatorSlice.ts:192-196`）
  - 画布 route 宽：A=7412、B=4602、B-long=7934、市域D=5120（`trainTypeLayout.ts:23-48`）。
  - 反向不成立：改 G01 不会改车型（C77）。

### 5.2 线路色与换乘

- **C09 线路号 → 调色板色自动填充**：触发 = 派发 `setLineId` 且 `readAutosaveSettings().autoFillNjmetroLineColor === true` → 结果 = 若该行号在调色板中，`idColor` 与 `idTextColor` 被**直接覆盖**；若查不到，**保留原色**（不清空、不回退）。（`generatorSlice.ts:155-173`）
- **C10 自动填色的生效时机**：设置开关只在**保存设置**时写 localStorage；reducer 每次 dispatch 都现读 localStorage，因此“勾了但没点保存”不生效。（`generatorSlice.ts:159`；`autosaveStorage.ts:39-77`；`SettingsDialog.tsx:46-57`）
- **C11 调色板识别范围**：仅 `1`–`9`、`11`、`1x`（10–19）、`S0`–`S9`；其它（如 `20`、`S10`、空串、`6-S1`）查不到色。（`njmetroLinePalette.ts:13-31`）
- **C12 不支持的线路编号的呈现**：触发 = `lineId` 无法解析为线号 → 结果 = 预览中的线路号方块**不渲染**（返回 null），其余版式照常；`throughRunning` 里出现不支持的段线号 → 整个配置校验失败（C18）。（`LineIdBadge.tsx:19-28`；`lineIdBadgeMetrics.ts:7-19`；`throughRunning.ts:63-67`）
- **C13 换乘编号 → 色自动填充（表单内）**：触发 = 在 D15 改动编号且开关为真 → 结果 = 用 `trim().toUpperCase()` 查调色板，命中则覆盖 `color` 与 `textColor`，未命中保留；**存储的 `id` 不 trim、不大写**（原样保存）。（`StationFormModal.tsx:57-84`）
- **C14 空换乘编号不落库**：触发 = 任意一次 D14/D17/D19 改动触发归一化 → 结果 = 所有 `id.trim()===''` 的行被丢弃。表现：新增空白行在未填编号前会“消失”，填了编号后立刻出现。（`normalizeTransfer.ts:11-15`；`App.tsx:58-59,307-320`）
- **C15 换乘颜色兜底**：触发 = `color` 不是 `#rrggbb` → 结果 = 表单路径填 `#8c989f`（`sanitizeTransfer` 传入的 fallback）；`textColor` 非法时先用“该线路号调色板前景色”，再退 `#ffffff`。（`normalizeTransfer.ts:17-23`；`App.tsx:58-59`）
- **C16 颜色只能整块提交**：触发 = G05/G06 取色器拖动 → 结果 = 拖动过程**不派发**，仅在原生 `change`（确认/关闭取色器）时提交一次；提交后线路主题 CSS 变量随 `idColor` 重算。（`GeneratorSettingsPanel.tsx:28-55`；`App.tsx:158`；`useLineThemePalette.ts:5-9`）
- **C17 换乘 chip 是纯展示**：chip 文本为 `line.id` 原样、底色/字色来自数据；不可在表格内编辑（编辑入口只在 D12）。（`StationTable.tsx:445-465`）

### 5.3 贯通运营

- **C18 校验规则（全部命中即失败）**：①段数 <2 →「贯通运营至少需要两段线路。」；②接续站数 ≠ 段数−1 →「接续站数量须比段数少 1。」；③站点数 <3 →「贯通运营至少需要三个站点。」；④接续站 id 不存在 →「接续站不存在：{id}」；⑤接续站位于首站或末站 →「接续站不能是线路两端。」；⑥接续站索引非严格递增 →「接续站须沿站序严格递增。」；⑦段线号不支持 →「不支持的线路编号：{id}」。（`throughRunning.ts:34-70`）
- **C19 非法即静默失效**：触发 = 写入/恢复/删除/反转后配置校验失败 → 结果 = `throughRunning = null`，无提示；因此“某次删除站点会把贯通运营整体清掉”。（`throughRunning.ts:72-86`；`generatorSlice.ts:231-243,252,257,263-269`）
- **C20 段线号 trim、接续站原样**：归一化只对 `segments[].lineId` 做 `trim()`，接续站 id 数组原样复制。（`throughRunning.ts:82-85`）
- **C21 删除接续站的重映射**：触发 = 删除的站正好是某接续站 → 结果 = 用**后一站**替换，后一站不存在/已被删则用**前一站**；替换后若产生重复接续站则合并（保留首次出现的段线号）；合并后段数 <2 → 整体置 `null`；若删的不是接续站 → 仅重新校验（可能因站数不足而置 null）。（`throughRunning.ts:307-353`）
- **C22 反转列表联动**：触发 = L05 → 结果 = `segments` 与 `joinStationIds` 都反转（等价于线路方向翻转），站点 id/当前站不变。（`throughRunning.ts:29-32`；`generatorSlice.ts:254-259`）
- **C23 弹层草稿默认值**：触发 = 打开 D21 且当前无配置 → 结果 = 草稿固定为 `[{6},{S1}]` + 接续站取 `stnList[Math.floor(len/2)]`，回退 `stnList[1]`，再回退 `''`；已有配置则直接载入。（`ThroughRunningModal.tsx:20-26,41-48`）
- **C24 段的增删限制**：触发 = D25 → 结果 = 追加空线号段 + 一个接续站（最后一个候选站或复用末个 join）；触发 = D26 → 结果 = **只有**“段数 >2 且是最后一段”才能删，删掉末尾段与末尾接续站。（`ThroughRunningModal.tsx:72-92`）
- **C25 保存才校验**：触发 = D21 保存 → 结果 = 未启用则写 `null` 并关闭；启用则先校验，失败显示单行错误文本、弹层不关；成功则 `trim()` 后写回并关闭。关闭弹层（取消/右上角）丢弃全部草稿。（`ThroughRunningModal.tsx:94-112,194`）
- **C26 贯通运营改变三处预览**：①方向吊板的“往”线路号与终点站改为“下一站所属段”；②线路图运行线整体下移 36，段端方块画在站点上方 `throughIconHeight` 处；③两张吊板都追加一句贯通提示文案（含“乘坐…无需下车换乘”后缀，终点站时省略后缀）。（`DirectionBadge.tsx:225-244,375-384`；`RouteBadge.tsx:583-614,727-826`；`routeBadgeLayout.ts:84-91`；`throughRunning.ts:225-294`）
- **C27 接续站归属规则**：接续站属于**前一段**（用于分段提示与“段端单/双块”判定）；方向吊板“往接续站”时仍算正在接近的那一段。（`throughRunning.ts:115-147`；`RouteBadge.tsx:727-810`）

### 5.4 站点列表编辑

- **C28 插入位置语义**：触发 = L01/L02 → 结果 = 以 `basisStationId ?? currentStnId` 为基准；基准在列表中不存在（含列表为空）→ 退化为 `push` 到末尾；L03=`unshift`、L04=`push`；插入后 `currentStnId` = 新站 id。（`App.tsx:284-297`；`generatorSlice.ts:200-215`）
- **C29 插入后的焦点**：触发 = 任意插入成功 → 结果 = 新站的中文名输入框获得焦点并**全选**文本；聚焦是“一次性”的（消费后清空标记）。（`App.tsx:296`；`StationTable.tsx:260-271`）
- **C30 删除后的当前站**：触发 = 删除的是当前站或当前站 id 已不存在 → 结果 = 回退到列表首站；列表空 → `''`。（`generatorSlice.ts:231-244,134-140`）
- **C31 两处删除的确认差异**：表格行删除（L16）**必须**二次确认；站点编辑弹层内的 D20 **不确认**，点即删除并关闭弹层。（`App.tsx:438-440,526-532` vs `App.tsx:471-474`）
- **C32 站名归一化**：触发 = 站名输入任何改动 → 结果 = 立即剥离 `\r?\n`；失焦/Enter 时再 `trim()` 并回写草稿；空名合法（展示为「未命名」）；不校验唯一性、不限制长度。（`StationTable.tsx:67-69,139-145`；`App.tsx:322-335`；`StationTable.tsx:409`）
- **C33 站名提交节奏**：每 160ms 把当前草稿提交一次（受 IME 抑制），失焦**立即**再提交一次；若值与 store 相同则 reducer 内不写入。（`StationTable.tsx:128-137,209-217`；`generatorSlice.ts:223-230`）
- **C34 IME 契约**：合成期间不排 live 提交；`compositionend` 时取 `currentTarget.value`、剥离换行、排一次 160ms 提交；`keydown` 若 `isComposing` 或 `keyCode===229` 直接返回（否则 Enter/Esc 会打断选词）。（`StationTable.tsx:98-99,156-159,190-200,201-208`）
- **C35 Enter/Esc 语义**：Enter → `preventDefault` + `blur()`（等于“提交并离开”）；Esc → `preventDefault`、把草稿还原为**聚焦时**的值并立即写回 store、设 `skipBlurCommit`、再 `blur()`（因此 blur 不会把取消的值又写一遍）。（`StationTable.tsx:147-154,156-172,209-217`）
- **C36 编辑弹层是即时写入**：触发 = D13–D19 任意改动 → 结果 = 立刻 `dispatch(updateStation(...))`，**没有保存/取消**；写入时以“store 里的实时站点”为基底合并 `type` 与归一化后的 `transfer`，因此不会把弹层打开期间别处改过的站名覆盖回旧值。（`App.tsx:307-320`；`StationFormModal.tsx:49-55`）
- **C37 行选中不产生撤销步**：触发 = 点击行/聚焦输入框 → 结果 = `setCurrentStation` 被 `excludeAction` 排除出历史，但**会**标脏自动保存并清除“已保存豁免”。（`store.ts:8-13,17-22,24-37`；`generatorUndoConfig.ts:28-47` 含 `setCurrentStation.type`）

### 5.5 新建 / 导入 / 内置填充

- **C38 三者都清空撤销历史**：新建、YAML 导入、内置填充、自动保存恢复，全部走“`restoreGeneratorState` + `clearHistory`”，因此**无法撤销回操作前**；弹层文案也明说这一点。（`useGeneratorWorkspaceActions.ts:45-51,106-114,165-168,170-186`；`AppConfirmOverlays.tsx:90-92,110-112,151-153,216-220`）
- **C39 “新建”不是空白一切**：结果 = 站点清空、`currentStnId=''`、`throughRunning=null`，但 `lineId`/`idColor`/`idTextColor`/`totalLength`/`direction`/`trainType`/3 个外观开关全部**沿用默认初值**（不是沿用当前编辑值）。（`generatorSlice.ts:117-132`；`useGeneratorWorkspaceActions.ts:165-168`）
- **C40 内置填充的两条路径**：触发 = 选择已开通网络中命中 YAML 预设的项（当前仅 `6-S1直通`）→ 走“解析预设 YAML → 映射”路径：**完全采用 YAML 内的** lineId/颜色/字体色/生成设置/贯通运营，并清历史；触发 = 选择其余已开通线路或简办线路 → 走“种子站点”路径。（`useGeneratorWorkspaceActions.ts:121-158`；`builtinOpenedYamlPresets.ts:12-25`）
- **C41 种子路径的字段规则**：结果 = `lineId` 改为所选线路；`idColor`/`idTextColor` 取该线调色板色（简办线先查官方色、再查 16/18 虚拟参考色），查不到保留原值；`currentStnId` = 首站；`throughRunning = null`；站点换乘由“同名站出现在哪些线路”推导，且**排除本线**。（`generatorImport.ts:34-66`；`builtinStationSeedRuntime.ts:28-82`；`jianbanLineColors.ts:22-27`）
- **C42 种子路径的车型联动**：触发 = 所选线路在车型表中有已知车型 → 结果 = `trainType` 改为该车型，并按 C08 的差值规则调整 `totalLength`；线号未知（如简办 16/18）→ 车型与总长**都保持原值**。（`generatorImport.ts:45-51`；`njmetroLineTrainTypes.ts:14-61`）
- **C43 编组未定提示只属于种子路径**：触发 = 种子路径填充的线号是 `16`/`18` → 结果 = 填充完成后弹「编组未定」；YAML 预设路径不会弹（早退）。（`useGeneratorWorkspaceActions.ts:155-157`；`njmetroLineTrainTypes.ts:37-42`）
- **C44 YAML 导入是“先解析、后确认”**：触发 = 选择文件或工具回传 YAML → 结果 = 先 `parseRailmapYaml`；失败 → 直接弹「YAML 导入失败」，**不改状态**；成功 → 暂存 + 弹「确认导入 YAML」，用户点“继续”才写入。（`useGeneratorWorkspaceActions.ts:73-83,106-114`）
- **C45 YAML 导入覆盖的字段全集**：站点列表、`currentStnId`、`totalLength`、`direction`、`lineId`、`idColor`、`idTextColor`、`showStationTypeIcons`、`useCapsuleTransferMarkers`、`flipFirstStationVertical`、`throughIconHeight`、`trainType`、`throughRunning`。（`generatorImport.ts:9-30`）
- **C46 导出 YAML 的形状**：固定 `version: 3`、`schema: https://umamichi.moe/2026/kyuri-naive`，根级 `direction`、`currentStnId`、`lineId`、`color`、`textColor`，`njMetroSettings{totalLength,showStationTypeIcons,useCapsuleTransferMarkers,flipFirstStationVertical,throughIconHeight,trainType}`，`stations[]`（`name:[{zh},{en}]`、`type`、`transfer[{lineId,color,textColor}]`），可选 `throughRunning`；`color/textColor` 非法时写 `#000000`；以 2 空格缩进、`lineWidth: 0`，末尾补一个换行。（`stationListYaml.ts:433-461,386-396,37-46`）
- **C47 版本差异与必填项**：v1 → 忽略文件里的文本色，统一写 `#ffffff`（线路号与每条换乘）；v2 → 根级 `lineIdTextColor` 必填且必须是 `#RRGGBB`，每条换乘 `textColor` 也必填；v3 → 根级 `textColor` 必填，`schema` 可省略但若存在必须等于规范值（允许 `http://` 写法归一）。缺 `stations`/版本非 1-3/`stations` 为空数组，都是硬错误。（`stationListYaml.ts:100-112,496-516,526-532,573-604,245-252`）
- **C48 缺省外观字段不继承编辑器**：触发 = 文件缺少 3 个外观布尔 → 结果 = 一律按 `false`；缺 `throughIconHeight` → 默认 `194.25`；缺 `trainType` → 默认 `a`；缺 `totalLength` → 沿用当前编辑器的总长。（`stationListYaml.ts:307-317`；`stationListYaml.ts:332-371`）
- **C49 顶层数组 = 旧版站点数组**：触发 = YAML 根是数组 → 结果 = 按 v1 解析站点，其余字段（lineId/颜色/总长…）全部沿用当前编辑器，`throughRunning = null`，并走 v1 的“文本色 = 白”。（`stationListYaml.ts:465-487`）
- **C50 导入时的当前站三级回退**：触发 = 文件里的 `currentStnId` 不在新站点列表中 → 结果 = 先试“导入前编辑器的当前站 id”，仍不在则用首站；列表为空则 `''`。（`stationListYaml.ts:373-384`；`stationListYaml.ts:550-554`）
- **C51 站点 id 的来源**：插入 = `station-{uuid}`；YAML 导入 = 文件 id 经 `sanitizeId`（去空白、只留字母数字`-_`、截断 64）后唯一化（重复追加 `-1/-2`）；无 id 时用英文名/中文名 slug，再退 `station-{index}`。（`App.tsx:285`；`stationListYaml.ts:114-138`）
- **C52 站点类型归一**：枚举外值一律 `none`；内置种子按站名白名单推断 `railway`/`airport`。（`stationListYaml.ts:233-239`；`builtinStationSeedRuntime.ts:14-26`）

### 5.6 自动保存与离开保护

- **C53 默认值与钳制**：默认 `intervalSeconds=300`、`maxEntries=10`、`autoFillNjmetroLineColor=true`；读取与写入都 `clamp`：间隔 `30..3600` 且 `trunc`，上限 `1..50` 且 `trunc`；非有限数回落默认值。（`autosaveStorage.ts:17-37,53-62,68-77`）
- **C54 设置弹层的“非法输入”不是钳制**：先 `parsePositiveInt`（`trunc(Number(trim))`，非正/非法 → 各自默认值），再交给 `writeAutosaveSettings` 钳制；归一化后的值**回填**到输入框。（`SettingsDialog.tsx:18-22,46-57`）
- **C55 只有“脏”才写**：触发 = 定时器触发但 `dirty=false` → 结果 = 什么都不写；脏标记由被追踪动作（含 `setCurrentStation`）设置。另：调度器**没有** `beforeunload`/`visibilitychange` 的 flush，关闭页面前未到点的脏状态会丢失（仅有离开提示，不会保存）。（`autosaveScheduler.ts:17-19,26-27`；`store.ts:15-22`）
- **C56 去重与截断**：触发 = 新快照的 YAML 与**最新一条**完全相同 → 结果 = 不新增；否则新条目置顶、`slice(0, maxEntries)`，条目按 `savedAt` 倒序读取。（`autosaveStorage.ts:121-138,79-115`）
- **C57 摘要格式**：`{lineId} 号线 · {站数} 站`（原文如此，`lineId` 后直接跟“号线”空格点）。（`autosaveScheduler.ts:23-24`）
- **C58 改间隔会“重新计时”**：触发 = 保存设置或恢复后更新调度器 → 结果 = 清掉旧 `setInterval` 并新建，**已过去的时间不会累积**；改最大条数不会裁剪已有条目（只在下次写入时截断）。（`autosaveScheduler.ts:45-51,59-62`；`autosaveStorage.ts:121-138`）
- **C59 恢复自动保存**：触发 = 在 D06 点某条 → 弹 D33；点“继续” → 用**当前编辑器**作为 fallback 解析该条 YAML；失败 → 关闭 D33 并弹 D29，状态不变；成功 → 关闭 D33、关闭设置/列表弹层、应用状态、清历史。（`useGeneratorWorkspaceActions.ts:160-186`；`App.tsx:188-192`）
- **C60 离开提示条件**：`shouldWarnOnLeave = past.length > 0 && !saveExempt`；触发 = 导出 YAML 成功 → 结果 = 设豁免（不再提示），但**不清空历史**；任何被追踪动作 / 撤销 / 重做 / 清历史 → 结果 = 清除豁免。（`leaveGuard.ts:5-13`；`store.ts:24-37`；`useGeneratorWorkspaceActions.ts:70`）
- **C61 恢复后的草稿同步**：触发 = 应用恢复状态 → 结果 = 先 `syncControlDraftsFromGenerator`，再 `startTransition` 内 `restore` + `clearHistory`；撤销/重做后用微任务再同步一次，避免旧草稿反写。（`useGeneratorWorkspaceActions.ts:45-51`；`App.tsx:194-204`）

### 5.7 主题

- **C62 主题记忆与初值**：触发 = 首次挂载 → 结果 = 读 `site-theme`；不是 `light/dark` 时跟随 `prefers-color-scheme`；写 `<html class="light|dark">` + `style.colorScheme`；切换时写 localStorage、加 `theme-transition-lock` 类并连续两次 `requestAnimationFrame` 后移除。（`useThemeMode.ts:5-53,55-72`）
- **C63 两套“主题”互不相干**：站点主题（light/dark）≠ 线路主题色（`--theme-100..900` 由 `idColor` 派生）。切换站点主题不改变吊板任何颜色；改 `idColor` 也不改变站点深浅。（`useThemeMode.ts:39-53`；`useLineThemePalette.ts:5-9`）

### 5.8 导出与预览

- **C64 导出高度解析**：空/非法/<1 → `800`；否则 `trunc` 取整；**无上限**；导出宽度按 `viewBox` 等比缩放；单块光栅画布上限 4096，超过则分块渲染再拼。（`badgeExport.ts:25-37,39-48,291-304`）
- **C65 格式与命名**：`SVG`/`PNG`/`JPEG`/`WebP`；WebP 需 canvas `toDataURL('image/webp')` 探测成功，否则选项禁用；SVG 导出在文件头写固定注释；光栅先铺白底，JPEG/WebP 质量 0.92；文件名去掉 `.svg` 后缀，JPEG 落 `.jpg`。（`badgeExport.ts:3-4,8-20,157-183,306-339`；`BadgeDownloadDialog.tsx:23-28`）
- **C66 署名勾选是硬门槛**：未勾选时下载按钮禁用，点击 handler 也直接 return；导出中两个按钮都禁用；光栅失败 `alert('导出失败，请重试。')` 且弹层保持打开；成功才关闭。（`BadgeDownloadDialog.tsx:48-81,141-153`）
- **C67 放大预览是冻结快照**：触发 = 打开 D38 → 结果 = 当场 `XMLSerializer` 序列化当前 SVG；之后编辑数据不会更新弹层内容；缩放 100–500%，按视口中心锚定滚动。（`DownloadableBadgeCard.tsx:63-75,115-139`）
- **C68 预览是延迟快照**：触发 = `generator` 变化 → 结果 = 预览用 `useDeferredValue`，可能落后一帧以上；若快照更新后 16ms 内未进下一帧，显示加载层，进帧即撤。（`App.tsx:161,166`；`usePreviewLoadingOverlay.ts:3,9-36`）
- **C69 预览提示层不是 SVG 的一部分**：署名/翻转提示是叠在 SVG 上的 HTML 层，**不进入**下载与放大（放大只序列化 `svg`）。（`PreviewHintRingOverlay.tsx:15`；`DownloadableBadgeCard.tsx:57-74`）

### 5.9 字体检测

- **C70 检测状态机**：挂载即 `checking`，异步完成后 `done`；期间 `results` 先用 `fallbackFontDetectionResults`（`widths=null, detected=false`）；组件卸载时取消（避免 setState）。（`App.tsx:182-183,218-237,52-57`）
- **C71 检测方法**：在隐藏 iframe 里等 `document.fonts.ready`，用 canvas 按 `400 2048px` 测 `0/1/4/8` 四个字宽，与签名逐字比对，容差 30；拿不到 iframe/canvas 一律 `detected=false`。（`fontSignature.ts:1-9,31-67,69-109`）
- **C72 三态文案与可访问性**：`检测中 → 正在检测`；`done && detected → 已检测到`；否则 `未检测到`；容器 `aria-busy`、`aria-live="polite"`；单项可访问名 `{中文名}（{fontFamily}）：{状态}`。（`FontDetectionHubTiles.tsx:18-24,52-53,81-91`）
- **C73 翻转卡已被刻意移除（范围变更）**：Carbon 版**不得**再实现 3D 翻转/翻牌/交错翻转动画/翻转前后两面；字体检测区块改为“列表 + 名称 + 字体族 + 状态标签”。**判定口径：这不是行为缺陷，不得据此报 bug**。但以下信息不得丢：①中文标题（微软雅黑/方正黑体）②原始 `fontFamily`（`Microsoft YaHei`/`FZHei-B01`）③三态状态文本。原实现中 ①在正面、②③在背面（需翻转才可见），新实现要求**同时默认可见**（信息量不减，可发现性提高）。原 `FLIP_STAGGER_MS=200` 的错峰延迟与 `prefers-reduced-motion` 降级随之作废。（旧实现：`FontDetectionHubTiles.tsx:11,34-50,63-75`；`motion-misc.css:20-80`）

### 5.10 设置之间的冲突、互斥与优先级

- **C74 线路编号 ⟂ 手选颜色**：后写者胜。开关开启时，任何 `setLineId` 都会覆盖 `idColor`/`idTextColor`；因此“先选色 → 再改线号”会丢手选色，“先改线号 → 再选色”则保留手选。Carbon 版必须保持同一优先级（不得改成“只在颜色未被手动改过时填充”）。（`generatorSlice.ts:155-173`；`GeneratorSettingsPanel.tsx:123-142`）
- **C75 换乘编号 ⟂ 换乘色**：同上，D15 的每次输入都会覆盖 D16/D17（开关开且命中调色板时）。（`StationFormModal.tsx:57-84`）
- **C76 车型 ⟂ 总长**：车型优先——切车型强制改总长；改总长从不改车型。反向补偿不存在，来回切换会因取整/钳 0 产生累积误差（例如总长很小连续切到更窄画布）。（`trainTypeLayout.ts:56-68`）
- **C77 线路编号 ⟂ 车型**：改 G04 **不会**改车型（只有内置填充会，C42）。这是已知的“不一致但既定”的行为，Carbon 版不得擅自补联动。（`generatorSlice.ts:155-173` vs `generatorImport.ts:45-51`）
- **C78 反转首站 ⟂ 分段提示**：仅当“翻转后冲突归零”才提示，且提示目标值 = `!当前值`；只要翻转后仍有冲突就不提示（避免来回打转）。（`segmentTransferFlipHint.ts:39-67`；`FlipFirstStationHintOverlay.tsx:19-20`）
- **C79 胶囊标记 ⟂ 当前站/端点样式**：胶囊只作用于“有换乘 + 非当前站 + 非端点”的中间站；当前站红圈、端点双圈优先，胶囊不生效。（`RouteBadge.tsx:482-485,516-521,525-530`）
- **C80 站类型图标 ⟂ 站名压缩**：开关只决定是否加图标；站名被水平压缩时图标单独测宽、不随汉字一起压扁（实现细节，但 Carbon 版若复用 SVG 组件则自动继承）。（`RouteBadge.tsx:47-58,77-139`）
- **C81 贯通运营 ⟂ 主线路编号**：有贯通时方向吊板的“往”用**段**线号与该段终点，主 `lineId` 只在“下一站不属于任何段/终端站”时回退；线路图段端方块的底色/字色仍用主 `idColor`/`idTextColor`（不按段线号取色）。（`DirectionBadge.tsx:225-232`；`RouteBadge.tsx:746,785-792`）
- **C82 自动保存两项互相独立**：间隔与最大条数各自约束，改一个不影响另一个；二者都不触发立即写入（写入仍由定时器 + 脏标记决定）。（`autosaveScheduler.ts:59-62`）
- **C83 站点主题 ⟂ 吊板配色**：见 C63；此外吊板背景/线条/站点圈大量硬编码（白底、`#d9d9d9` 非活动线、`#ff0000` 当前站），不受任何主题影响。（`RouteBadge.tsx:579,648-649,705-709`；`CurrentStationBadge.tsx:36-37`）

### 5.11 空态与降级

- **C84 站点列表为空**：四个插入按钮仍可用（等价“追加/置前”）；表格 tbody 为空、无空态提示；预览仍渲染三张 SVG。行内“未命名”规则仅对存在的站生效。（`generatorSlice.ts:200-215`；`StationTable.tsx:406-496`）
- **C85 当前站缺失时的文案降级**：当前站吊板 → 中文「不存在或未定义」/英文「Bucunzai Huo Weidingyi」；方向吊板的两处站名同理；表格行名 →「未命名」。（`CurrentStationBadge.tsx:26-32`；`DirectionBadge.tsx:260-261`；`StationTable.tsx:409`）
- **C86 无换乘的展示**：表格里显示 `-`；线路图不画换乘图标与换乘线号条。（`StationTable.tsx:463-465`；`RouteBadge.tsx:506-512,532-546`）
- **C87 自动保存列表为空**：显示「暂无自动保存记录。」，不渲染列表。（`AutosaveListDialog.tsx:50-52`）
- **C88 未配置转换工具**：工具弹层组件直接返回 `null`（即使“打开”了也不渲染），对应的菜单项禁用。（`KyuriRmgToolModal.tsx:82-84`；`KyuriMetroStudioToolModal.tsx:42-44`）



### 5.12 历史追踪的边界（容易漏掉的非对称）

- **C89 车型切换不入“自动保存/离开保护”追踪**：`setTrainType` **不在** `trackedMutationTypes` 中，因此切车型**不会**标脏自动保存、也**不会**清除“已保存豁免”；但 `redux-undo` 的过滤只排除 `setCurrentStation`，所以车型变更**仍会**进入撤销历史（且因为没有 base key，不会被 800ms 合并）。（`generatorUndoConfig.ts:28-56`；`store.ts:8-13,17-22`）Carbon 版不得“顺手修复”成追踪或排除，除非同步修改 AutoSave 与 Undo 两侧并更新本文档。

---

## 6. 交互与键盘契约

### 6.1 全局键盘

| 触发 | 条件 | 结果 | 来源 |
| --- | --- | --- | --- |
| `Ctrl/Cmd+Z`（不含 Shift） | `canUndo` 为真 | `preventDefault` + 撤销 | `App.tsx:122-143` |
| `Ctrl/Cmd+Z` | `canUndo` 为假 | 直接返回，**不** `preventDefault`（保留浏览器原生行为） | `App.tsx:135-139` |
| `Ctrl/Cmd+Y` 或 `Ctrl/Cmd+Shift+Z` | `canRedo` 为真 | `preventDefault` + 重做 | `App.tsx:145-152` |
| 上述任一 | 事件目标为 `input`/`textarea`/`select`/`contentEditable` | **不处理**（让浏览器做文本框原生撤销） | `App.tsx:109-120,260-264` |
| `Escape` | 任意目标（**包括文本输入框**） | 先走“工作区弹层分层关闭”（下表），命中即 return；未命中则继续到编辑目标判断并 return | `App.tsx:253-265` |

**Esc 分层顺序（工作区层，自上而下只关一层）**（`App.tsx:83-107`）：

1. `isNewProjectConfirmOpen` → 关闭「确认新建」
2. `isOverwriteStationsConfirmOpen` → 关闭「确认覆盖站点列表」
3. `isYamlImportConfirmOpen` → 关闭「确认导入 YAML」
4. `yamlImportError` → 关闭「YAML 导入失败」
5. `isUndeterminedTrainTypeNoticeOpen` → 关闭「编组未定」

> 弹层栈自身还有一层 Esc（只关最上层 overlay），与上表**同时存在**。Carbon 版必须保证“一次 Esc 只关一层、不重入”，不要两层都处理同一弹层（现状依据 `docs/vibe-outputs/carbon-migration-assessment.md:257-261,271-277`，**待确认**需以包源码复核）。

**局部 Esc（优先于全局，因在冒泡路径更早执行）**：

- 站点名/英文名 textarea：Esc = 取消编辑（还原聚焦时的值）+ 失焦，且抑制 blur 再提交（C35）。
- 行右键菜单：window 捕获阶段监听，`stopPropagation` 后只关菜单（`StationTable.tsx:302-307`）。
- 弹层内：由弹层栈处理（关闭最上层）。

### 6.2 指针与触控

| 交互 | 结果 | 来源 |
| --- | --- | --- |
| 点击表格任意行 | 选中该站为当前站 | `StationTable.tsx:411-417` |
| 点击行内输入框 | 阻止冒泡（但 `focus` 仍会选中该站） | `StationTable.tsx:182-189` |
| 行内铅笔 / “x” | 阻止冒泡，分别打开站点编辑弹层 / 删除确认 | `StationTable.tsx:469-490` |
| 行上右键 | 在指针位置打开“站点行操作”菜单 | `StationTable.tsx:249-258,416` |
| 菜单外 `mousedown` / 菜单内点击 | 关闭菜单 / 执行并关闭 | `StationTable.tsx:291-300,341-360` |
| 窗口 `resize`、`.app-main` 滚动 | 关闭右键菜单 | `StationTable.tsx:309-316` |
| 预览提示小圆点 hover | 显示署名/提示浮层；移出后 220ms 隐藏 | `PreviewHintRingOverlay.tsx:5,33-44` |
| 顶栏“更多” | 打开移动端 ActionSheet | `AppTopbar.tsx:215-224` |
| 长按 | 未实现（无长按菜单；**待确认**是否需要在 Carbon 版补） | — |

### 6.3 焦点契约

| 场景 | 期望行为 | 来源/状态 |
| --- | --- | --- |
| 插入站点后 | 新站中文名输入框 `focus()` + `select()` | `App.tsx:296`；`StationTable.tsx:260-271` |
| 打开「编辑换乘与类型」 | 初始焦点在 `type（站点类型）` 下拉 | `StationFormModal.tsx:110` |
| 打开「贯通运营」 | 初始焦点在「启用贯通运营」复选框 | `ThroughRunningModal.tsx:124,139-147` |
| 关闭任意弹层 | 焦点回到触发元素 | 由 overlay 栈提供（**待确认**） |
| 弹层内 Tab | 焦点陷阱，不逃逸到背景 | 由 overlay 栈提供（**待确认**） |
| 表格行 | **没有**键盘激活入口（纯 `tr onClick`） | `StationTable.tsx:411-417`（a11y 缺口，建议 Carbon 版补 Enter/Space 或行内按钮） |
| 右键菜单 | 仅鼠标触发，无 `Shift+F10`/上下文菜单键入口 | `StationTable.tsx:249-258`（a11y 缺口） |

### 6.4 中文输入（IME）与文本编辑

- 合成中（`isComposing` 或 `keyCode===229`）不处理 Enter/Esc，避免截断选词（`StationTable.tsx:98-99,156-159`）。
- 合成期间不排 live 提交；`compositionend` 后按当前值排一次（`StationTable.tsx:190-200`）。
- 任何时刻粘贴/输入产生的换行都被剥离（`\r?\n`），因此单元格**永远单行**（`StationTable.tsx:69`）。
- 单元格高度随内容自动增长（`scrollHeight` + `field-sizing: content`，`StationTable.tsx:71-74,115-119`；`forms.css:343`）。**待确认**：Chromium 之外 `field-sizing` 支持度，Carbon 版若换 `TextArea` 需保留 JS 兜底。

### 6.5 移动端（≤720px）

- 顶栏切换为“更多”面板（T15）；文件命令与设置/关于移入面板，主题切换仍在顶栏（§3.2）。
- 全屏弹层为边缘到边缘 + 返回按钮（**待确认**，见 §3.5）。
- 站点表格**不**变成卡片：仍是 `table-layout: fixed` 的四列表格，列宽按 28%/34%/auto/96px 压缩（`forms.css:227-249`）。
- 站点工具栏变为 2 列按钮网格，“反转列表”独占一行（`forms.css:191-212`）。
- 生成设置变单列（`forms.css:51-59`）。
- 浏览器返回键关闭最上层弹层（**待确认**）。

### 6.6 浏览器级

| 行为 | 条件 | 结果 | 来源 |
| --- | --- | --- | --- |
| 关闭/刷新页面 | `shouldWarnOnLeave` 为真 | `beforeunload` 弹原生确认（`preventDefault` + `returnValue=''`） | `App.tsx:239-251`；`leaveGuard.ts:13-14` |
| 选择 YAML 文件 | 任意时刻 | 读文件前清空 input value，允许重复选同一文件 | `useGeneratorWorkspaceActions.ts:85-88` |
| 外链 | 全部外链 | `target="_blank"` + `rel="noreferrer"`（工具弹层内为 `noopener noreferrer`） | `App.tsx:373-388`；`LineIdBlockAttributionOverlay.tsx:24,30` |
| iframe 消息 | 仅接受“origin 完全匹配 + `source` 匹配”的消息 | 其余丢弃 | `useIframeToolMessages.ts:34-51` |
| 工具失败 | `result.ok === false` 且带 `message` | `window.alert(message)`（建议 Carbon 版换 `InlineNotification`/`ToastNotification`） | `KyuriRmgToolModal.tsx:75-77`；`KyuriMetroStudioToolModal.tsx:35-37` |

---

## 7. 状态机与流程图

### 7.1 应用启动

```mermaid
flowchart TD
  A["main.tsx 挂载"] --> B["startAutosaveScheduler(store)<br/>读 localStorage 设置并 setInterval"]
  A --> C["Provider + OverlayStackProvider 渲染 App"]
  C --> D["useThemeMode：读 site-theme / prefers-color-scheme"]
  D --> E["html.light|dark + colorScheme"]
  C --> F["useEffect：字体检测 idle→checking"]
  F --> G["detectTargetFonts（隐藏 iframe + canvas 签名）"]
  G --> H["checking→done，写入 results"]
  C --> I["注册 beforeunload / keydown"]
  C --> J["初始 present：3 号线 + 大行宫 + 6550 + l + a"]
  J --> K["预览：useDeferredValue + 16ms 加载层"]
```

来源：`main.tsx:16-26`；`useThemeMode.ts:55-72`；`App.tsx:182-183,218-251`；`generatorSlice.ts:80-106`。

### 7.2 编辑（文本/开关/选择）与撤销

```mermaid
flowchart TD
  A["用户输入"] --> B{"控件类型"}
  B -->|"G01/G04/G11"| C["草稿 transform（过滤/trim/大写）"]
  C --> D["160ms 防抖 或 失焦"]
  D --> E{"解析值 ≠ 已提交值?"}
  E -->|"否"| F["草稿重置为已提交值，无 action"]
  E -->|"是"| G["startTransition 派发 setter"]
  B -->|"开关/下拉/颜色"| G
  G --> H["redux-undo 记入历史<br/>（800ms 同键合并，上限 50）"]
  H --> I["listener：isGeneratorMutationAction → markAutosaveDirty"]
  I --> J["leaveGuard listener：clearSavedExempt"]
  G --> K["预览：deferred 快照"]
  L["Ctrl/Cmd+Z / Y"] --> M["undo / redo"]
  M --> N["重解析 currentStnId（失效→首站）"]
  N --> O["必要时 setCurrentStation（不入历史）"]
  O --> P["markAutosaveDirty + 微任务同步草稿"]
```

来源：`useDebouncedGeneratorField.ts:79-113`；`store.ts:8-22`；`generatorUndoConfig.ts:26,90-113`；`App.tsx:194-216,253-282`。

### 7.3 导入 / 内置填充 / 恢复（三条入口共用“恢复”语义）

```mermaid
flowchart TD
  S["入口"] --> A{"来源"}
  A -->|"YAML 文件 / 工具回传"| B["parseRailmapYaml"]
  A -->|"内置已开通含预设"| P1["parse 预设 YAML"]
  A -->|"内置其余线"| P2["读取种子站点"]
  A -->|"自动保存条目"| R1["用户点条目 → 恢复确认"]
  B --> C{"ok?"}
  C -->|"否"| E["弹 YAML 导入失败（状态不变）"]
  C -->|"是"| D["暂存 + 确认导入 YAML"]
  D -->|"取消"| Z["丢弃暂存"]
  D -->|"继续"| F["railmapImportToGeneratorState"]
  P1 --> F
  P2 --> G["builtinLineToGeneratorState"]
  P2 --> H{"线号 16/18?"}
  H -->|"是"| H1["填充后弹 编组未定"]
  R1 -->|"继续"| I["解析条目 YAML"]
  I -->|"失败"| E
  I -->|"成功"| F
  F --> J["syncControlDraftsFromGenerator"]
  G --> J
  J --> K["restoreGeneratorState + clearHistory"]
  K --> L["关闭相关弹层；canUndo=false"]
```

来源：`useGeneratorWorkspaceActions.ts:45-51,73-114,121-158,170-186`；`generatorImport.ts:9-66`；`AppConfirmOverlays.tsx:103-162,209-229`。

### 7.4 自动保存

```mermaid
flowchart TD
  T["setInterval：activeSettings.intervalSeconds"] --> D{"dirty?"}
  D -->|"否"| N["什么都不做"]
  D -->|"是"| S["serializeRailmapYaml(present)"]
  S --> C{"与最新条目 YAML 相同?"}
  C -->|"是"| N
  C -->|"否"| W["append：新条目置顶，slice(0,maxEntries)"]
  W --> L["写 localStorage entries；dirty=false"]
  U["保存设置 / 恢复后 updateAutosaveSchedulerSettings"] --> R["清旧 interval + 新建（重新计时）"]
```

来源：`autosaveScheduler.ts:26-62`；`autosaveStorage.ts:121-138`。

### 7.5 导出

```mermaid
flowchart TD
  A["点卡片下载"] --> B["打开下载贴纸弹层（重置：800 / png / 未勾署名）"]
  B --> C{"已勾署名?"}
  C -->|"否"| D["下载按钮禁用"]
  C -->|"是"| E["解析高度：空/非法/<1 → 800"]
  E --> F{"格式"}
  F -->|"SVG"| G["clone + width/height + 注释 → 下载 .svg"]
  F -->|"PNG/JPEG/WebP"| H["宽高按 viewBox 等比；>4096 分块"]
  H --> I["canvas 白底 + drawImage → toBlob(质量 .92)"]
  I -->|"失败"| J["alert 导出失败；弹层保持"]
  I -->|"成功"| K["下载 baseName.ext；关闭弹层"]
  G --> K
  K --> L["导出 YAML 时另 markSavedExempt（仅 YAML 导出）"]
```

来源：`BadgeDownloadDialog.tsx:37-81`；`badgeExport.ts:27-48,291-339`；`useGeneratorWorkspaceActions.ts:58-71`。

---

## 8. Carbon 重做建议结构

### 8.1 总策略

**保留数据内核与交互内核，只重写“视图层”**：Redux/slice/hooks/YAML/autosave/undo/throughRunning/SVG 一律复用；把 `App.tsx` 拆成“面板组件 + 弹层组件 + 一个 layout 壳”。

理由（与仓库既有评估一致）：现有行为契约集中在 hooks 与 overlay 行为上，控件替换的收益（a11y、一致尺寸、label 语义）最高，而外壳替换的回归面最大（`docs/vibe-outputs/carbon-migration-assessment.md:381-400`）。

### 8.2 建议组件拆分

| 建议文件/组件 | 对应现有 | 职责 |
| --- | --- | --- |
| `AppShell` | `App.tsx:337-460` | 布局、面板顺序、断点、预览栏与主栏关系 |
| `Topbar` | `AppTopbar.tsx` | 标题/Beta、文件命令、撤销重做、主题、更多 |
| `IntroPanel` | `App.tsx:369-393` | 说明 + 外链 + 示例入口 |
| `TodoPanel` | `App.tsx:395-400` | 静态待办 |
| `FontDetectionPanel` | `App.tsx:402-408` + `FontDetectionHubTiles.tsx` | **无翻转**的列表/状态展示（§8.4） |
| `GeneratorSettingsPanel` | 同名组件 | 11 个字段（G01–G11） |
| `StationListPanel` | `App.tsx:417-455` + `StationTable.tsx` + `FillStationsByLineMenu.tsx` | 填充菜单、工具栏、表格、右键菜单 |
| `PreviewPane` / `BadgeCard` | `PreviewResultsPane.tsx` + `DownloadableBadgeCard.tsx` | 预览卡、下载、放大、加载层 |
| `Overlays` 目录 | `AppConfirmOverlays.tsx` + 各 Dialog | 统一弹层适配层（含 `onExited` 等价语义） |

**不要在 Carbon 版里重新实现**：`useDebouncedGeneratorField`、`useGeneratorControlDrafts`、`usePreviewLoadingOverlay`、`useThemeMode`、`useGeneratorWorkspaceActions`、`autosaveScheduler`、`leaveGuard`。它们承载 §5 的大量细节。

### 8.3 控件映射（Carbon 组件 + 关键 props 建议）

> 所有组件名/必填 props 以安装版类型定义为准（**待确认**）：本项目未安装 `@carbon/*`。以下只保证“语义对应”，不保证 prop 拼写。

| 区域 | 现有控件 | Carbon 组件 | 关键 props（语义） |
| --- | --- | --- | --- |
| 所有图标按钮 | 顶栏/行内/下载/放大 | `IconButton` | `label`（必填，= 可访问名）、`kind`（`ghost`/`primary`）、`size="sm"`、`align`、`onClick` |
| 文本触发按钮 | 新建、插入、反转、添加换乘、添加一段 | `Button` | `kind`（`primary`/`secondary`/`tertiary`/`danger`/`ghost`）、`size`、`disabled`、`renderIcon` |
| 文本输入 | G01/G04/G11、D09、D15、D23 | `TextInput` | `id`、`labelText`（或 `hideLabel` + `aria-label`）、`value`、`onChange`、`onBlur`、`inputMode`、`autoComplete="off"`、`spellCheck={false}`、`invalid`/`invalidText`、`warn`/`warnText`、`placeholder` |
| 下拉 | G02/G03、D10、D13、D24 | `Select` + `SelectItem` | `id`、`labelText`、`value`、`onChange`、`disabled`、`invalidText` |
| 复选 | G07–G09、D04、D11、D22 | `Checkbox` | `id`、`labelText`（可含 `Link` 节点）、`checked`、`onChange(_evt, {checked})` |
| 表格内单行文本 | L11/L12 | `TextArea`（`ref` 转发到原生 textarea）或原生 textarea + Carbon token | `id`、`labelText`/`aria-label`、`rows={1}`、`onChange`、`onBlur`、`onKeyDown`（保留 Enter/Esc/IME 逻辑）、`ref` |
| 表格 | 站点表 | **`Table` 原语**（`TableContainer`/`Table`/`TableHead`/`TableRow`/`TableHeader`/`TableBody`/`TableCell`）；**不要** `DataTable` | `size="sm"`、`useZebraStyles={false}`、行 `onClick`/`onContextMenu` |
| 右键菜单 | L17–L19 | 受控 `Menu` + `MenuItem` | `open`、`x`、`y`、`onClose`、`target`、`label`；仍由 `onContextMenu` 打开 |
| 顶栏下拉 | T02/T06、L06 | 图标触发：`IconButton` + 受控 `Menu`；文本触发：`MenuButton` | `label`、`kind`、`menuAlignment`、`open`、`onClose` |
| 弹层（确认类） | D01/D27–D34、D08 | `Modal` 或 `ComposedModal` | `open`、`onRequestClose`/`onClose`、`modalHeading`、`modalLabel`、`primaryButtonText`、`secondaryButtonText`、`danger`、`size`、`selectorPrimaryFocus`、`preventCloseOnClickOutside`、`hasScrollingContent` |
| 弹层（全屏/内容类） | D12/D21/D32/D36–D38 | `ComposedModal`（+ 自定义全屏 CSS） | 同上 + `fullWidth`/自定义尺寸；**必须补** `onExited` 等价（见 §8.6） |
| 字体检测 | F01–F04 | `TileGroup`+`Tile`，或 `StructuredList`；状态用 `Tag` 或 `IconIndicator` | 列表 `aria-label`、`aria-live`、`aria-busy`；状态 `kind`/`type` + **可见文本** |
| 加载 | P01 | `InlineLoading`（`status="active"`、`description="加载中"`、`small`）保留自定义遮罩 | — |
| 缩放 | P07 | `Slider` | `id`、`labelText="缩放"`、`min=100`、`max=500`、`step=1`、`value`、`onChange({value})` |
| 通知 | `window.alert` 3 处、YAML 错误 | `InlineNotification` / `ToastNotification` | `kind`（`error`/`warning`/`info`/`success`）、`title`、`subtitle`、`lowContrast`、`hideCloseButton` |
| 外链 | S02、D11、D35 | `Link` | `href`、`target="_blank"`、`rel`、`visited` |
| 主题 | 全局 | `Theme`（`theme="white"\|"g10"\|"g90"\|"g100"`）或仅在 `html` 挂主题类 | 弹层/菜单 portal 到 body 时必须同样吃到主题（见 §8.7） |

### 8.4 字体检测：翻转卡移除后的目标形态（**范围变更**）

**决策**：Carbon 版**不做**翻转卡——不做 3D `rotateX`、不做正反两面、不做 200ms 错峰延迟。这是**有意的设计取舍**，不是实现缺失；验收时不得据此开缺陷单，也不得为了“对齐旧版”而把翻转加回来。

**为什么可以安全移除**：

- 翻转卡承载的信息只有三项：中文名、字体族名、检测状态。
- 旧实现里这三项**并不总是同时可见**（正面只有中文名 + “正在检测”，反面才有状态与字体族名），用户必须 hover/翻转才能读到状态（`FontDetectionHubTiles.tsx:63-75`）。
- 检测是**一次性、无交互、无重试**的只读信息（`App.tsx:218-237`），没有“点击查看详情”的额外能力被砍掉。

**目标形态（Carbon 风格，简洁）**：

```text
字体检测
通过浏览器测得的字形宽度检查目标字体是否存在，避免预览与导出在不同设备上静默回退。
────────────────────────────────────────────────
微软雅黑   Microsoft YaHei      [ 正在检测 ]
方正黑体   FZHei-B01           [ 未检测到 ]
────────────────────────────────────────────────
```

- 每个字体一行（或一个 `Tile`）：左列中文名（主）+ 字体族名（次），右列状态。
- 状态三值固定：`正在检测`（检测中）、`已检测到`、`未检测到`。
- 容器：`aria-label="字体检测结果"`、`aria-live="polite"`、检测中 `aria-busy="true"`。
- 单项可访问名沿用组合格式：`{中文名}（{fontFamily}）：{状态}`。
- 颜色仅作辅助：检测中=中性灰，已检测到=成功色，未检测到=错误色；**文字必须始终可读**。
- 允许用 Carbon `Tag type="gray|green|red"`，或用 `IconIndicator`/`ShapeIndicator`（`kind`：`in-progress|succeeded|failed`）+ 文本；导出名需按安装版本核对（**待确认**）。
- 不允许：hover 才显示状态、点击展开、动画延迟揭示信息。

**信息保留清单（验收必须逐项打勾）**：

| 旧翻转卡的信息 | 旧实现位置 | 新形态要求 |
| --- | --- | --- |
| 中文名「微软雅黑」「方正黑体」 | 正面 `.font-hub-tile__title` | 默认可见（主标签） |
| 原始字体族名 `Microsoft YaHei` / `FZHei-B01` | 背面 `.font-hub-tile__back-title` | 默认可见（次标签） |
| 状态「正在检测」 | 正面 `.font-hub-tile__status` | 默认可见 |
| 状态「已检测到」/「未检测到」 | 背面 `.font-hub-tile__status` | 默认可见（检测完成后即时切换） |
| 单项可访问名（组合字符串） | `<li aria-label>` | 保留同等信息量 |
| 列表级 `aria-live`/`aria-busy` | `<ul>` | 保留 |
| 状态色（绿/红） | CSS `data-detected` | 可选保留，但不得作为唯一状态载体 |
| 翻转动画/错峰 200ms | `FLIP_STAGGER_MS`、`motion-misc.css` | **明确移除**，无替代动画要求 |

### 8.5 必须保留为自定义实现的 UI

| UI | 原因 |
| --- | --- |
| 三张吊板 SVG 与其导出管线 | 产品输出，逐字节/逐像素敏感；Carbon 无对应 |
| 换乘 chip、任意 hex 色块 | Carbon `Tag` 只有语义色，无法表达线路色（`docs/vibe-outputs/carbon-migration-assessment.md:332-334`） |
| 原生 `input[type=color]` | Carbon 无 ColorPicker（同文档 §3 适配矩阵） |
| 预览提示浮层（署名/翻转提示） | 需要按 SVG 盒坐标定位、且**不能**进入序列化（C69） |
| 站点单元格的自动增高/IME/Enter/Esc | Carbon `TextArea` 可用但其内边距与 `field-sizing` 需实测（**待确认**） |
| 移动端 ActionSheet（若继续保留） | Carbon 无底部 Sheet；若改 `Menu` 抽屉也要保留条目与关闭语义（T15） |

### 8.6 弹层适配要点（最容易回归的部分）

1. **Esc 只能关一层**：不要在 Carbon `Modal` 与既有 overlay 栈之间双重处理；二者只能有一方负责（推荐：保留壳，Carbon 只做内容）。
2. **`onExited`**：`StationFormModal` 依赖它在卸载后清空 `modalState`（`App.tsx:470,477`）。Carbon `Modal` 无此回调 → 适配层需在关闭动画结束（或 `transitionend`）后回调，否则会残留“已关闭但仍挂载”的状态。
3. **`initialFocusRef`**：Carbon 只认 CSS 选择器（`selectorPrimaryFocus`）→ 给目标元素加 `data-modal-primary-focus` 或改用选择器（**待确认**）。
4. **返回键**：打开弹层入历史栈、返回关闭最上层；Carbon 无集成（**待确认**现状实现细节）。
5. **移动端全屏**：`≤720px` 必须仍为边缘到边缘，不得退化成居中卡片。
6. **滚动锁**：只能有一套，避免“页面锁两次/解锁一次”导致无法滚动。

### 8.7 主题桥接

- 站点主题仍是 `html.light|dark`；Carbon 主题是容器类（`cds--white`/`cds--g100` 等）。二者必须在**同一个函数**里一起切换，否则 portal 到 body 的弹层/菜单会出现“页面深色、弹层浅色”。
- `applyThemeMode` 现状已写 `colorScheme`；Carbon reset 也可能写 `color-scheme`，注意先后顺序（后写者胜）。
- 建议建立 token 映射（`--site-*` → `--cds-*`），让自绘部分（chip、浮层、遮罩）也吃到 Carbon token，避免两套变量漂移。
- **字体不在 token 桥接范围内**：实测无法用 `--cds-font-sans` 覆盖（见 §8.8），不要把它写进映射表。
- **不要**把 `<Theme>` 只包在 `#root` 内就结束——弹层/菜单是 portal。

### 8.8 字体（已实测的 Carbon 事实，覆盖旧假设）

**实测条件**：`sass@1.108.2` 编译 `@carbon/react@1.120.0`。

**实测结论**：

- `$css--emit-type-custom-props: true` **不会**产出 `--cds-font-sans`；Carbon 组件的 `font-family` 仍是字面量 `IBM Plex Sans`（编译产物中 **26 处**）。
- 因此**不要**采用“覆盖 `--cds-font-sans` 让组件继承站点中文字体栈”的方案——该变量不存在，覆盖不生效。
- 该结论**证伪**了 `docs/vibe-outputs/carbon-migration-assessment.md:249` 中列为“需 Spike 验证”的方案 2；本文档与实测为准。

**可行路线只有两条（二选一，并在 PR 里写明选了哪条）**：

1. **接受 IBM Plex**：Carbon 控件使用 Plex，中文按系统回退；好处是零覆盖、零维护，坏处是与现有站点（中文优先系统栈）中英混排节奏不一致。仍需 `$css--font-face: false`（避免 Vite 解析 `~@ibm/plex`）。
2. **受控 `.cds--*` 覆盖**：在**单一作用域**（如给 App 根加 `.carbon-scope`）内只覆盖 `font-family`，集中一处、注明原因、列入审查；不得散落到各组件，也不得使用 `!important` 层层加码。

**两条路线都不得触碰的**：吊板 SVG 的字体（`sansZhFontStack`、`sansLatinFontStack`、`njmetroDingsFontStack`，见 `fontStacks.ts`、`CurrentStationBadge.tsx:11-21`、`RouteBadge.tsx:4`）。那是导出产物的一部分，Carbon 字体策略与它无关。

### 8.9 交互内核的复用方式

- **防抖/草稿**：直接复用 `useDebouncedGeneratorField`，Carbon `TextInput` 是受控组件，`value={field.draft}`、`onChange={e => field.onDraftChange(e.target.value)}`、`onBlur={field.onBlur}` 即可；**不要**换成 Carbon `NumberInput` 的 step 语义（会改变空值/前导零/小数点的行为）。
- **站点名单元格**：保留 `StationCellInput` 的全部 ref/IME/autosize 逻辑，仅替换外层元素与样式类。
- **颜色字段**：保留 `LineColorField` 的“非受控 + 只监听 change”实现，Carbon 只提供 label/布局。
- **撤销重做/离开保护**：不要在新壳里重新实现快捷键或 `beforeunload`，直接复用 `App.tsx:218-282` 的两个 effect（可抽成 `useAppShortcuts`）。
- **预览**：保留 `useDeferredValue` + `usePreviewLoadingOverlay`；不要改成“同步渲染”或“loading state 由请求驱动”。

### 8.10 反模式（Carbon 版不要做）

1. 用 `DataTable` 托管站点表（会破坏“始终可编辑 + 行右键 + 自动增高”）。
2. 用 Carbon `Tag` 的语义色替代线路色。
3. 为“视觉一致”把 `totalLength`、`throughIconHeight` 改成 `NumberInput` 的步进式受控值（会改变 C04/C05 的空值与小数语义）。
4. 在输入框内劫持 `Ctrl/Cmd+Z`（会破坏 C34/C35 的撤销预期）。
5. 把贯通运营的“非法即 null”改成“保留上次有效值”（会破坏 C19，导致预览与数据不一致）。
6. 为“体验更好”在 `setLineId` 时同时改 `trainType`（会破坏 C77）。
7. 把字体检测改成翻转卡或“点击展开”（违反 C73）。
8. 在尚未验证类型定义的情况下凭记忆写 Carbon import（本项目无 carbon-mcp，必须 `tsc` 兜底）。

---

## 9. 验收清单（Given/When/Then）

> 每条都可直接在 Carbon 版上观察/操作验证；括号内为对应约束或章节。

1. **A01** Given 首次加载，Then `stnList` 为 3 号线内置站、当前站为「大行宫」、`lineId=3`、`totalLength=6550`、`direction=l`、`trainType=A型`、`idColor` 为 3 号线色。（§2.1）
2. **A02** Given 桌面宽度，Then 顶栏从左到右为：标题+Beta、新建、导入、导出、分隔、撤销、重做、设置、关于、主题。（§3.2）
3. **A03** Given 视口 ≤720px，Then 文件命令、分隔线、设置、关于隐藏，“更多”出现；主题切换仍在顶栏；把窗口拉宽到 >720 时“更多”面板自动关闭。（T14/T15）
4. **A04** Given 无历史，Then 撤销禁用；执行一次编辑后撤销可用；撤销后重做可用。（T09/T10）
5. **A05** Given 焦点在页面空白处，When 按 `Ctrl/Cmd+Z`，Then 撤销一步；Given 焦点在任一输入框，When 按同一组合键，Then **不**触发应用撤销。（§6.1）
6. **A06** Given 同时打开“确认新建”和“删除站点确认”，When 按 Esc，Then 只关闭最上层那一个；再按一次才关另一个。（§6.1）
7. **A07** Given 中文输入法正在选词，When 按 Enter，Then 不提交、不失焦；选词结束后按 Enter，Then 失焦并按 trim 后的值提交。（C34/C35）
8. **A08** Given 中文名输入框有未提交内容，When 按 Esc，Then 恢复为聚焦时的值且不失焦提交。（C35）
9. **A09** Given 任意行，When 点击“之后插入”，Then 新空站插在该行后、成为当前站、中文名输入框获得焦点且文本全选。（C28/C29）
10. **A10** Given 当前站是第 2 站，When 删除它并确认，Then 当前站变为首站。（C30）
11. **A11** Given 表格行“x”，Then 必须二次确认（文案含站名）；Given 站点编辑弹层内“删除”，Then 立即删除且不弹确认。（C31）
12. **A12** Given 已配置贯通运营，When 点击“反转列表”，Then 站点顺序、段顺序、接续站顺序同时反转，当前站不变。（C22）
13. **A13** Given 在表格右下角右键，Then 菜单完整出现在视口内（不裁切）；滚动主区域或改变窗口大小，Then 菜单关闭。（L17）
14. **A14** Given 总长输入框，When 输入 `12ab3`，Then 输入框显示 `123`；清空后 160ms，Then 总长变 0。（C04）
15. **A15** Given 线路编号输入 `s1`，Then 输入框立即显示 `S1`，且（开关开时）标识色/字体色变为 S1 的调色板色。（C01/C09）
16. **A16** Given 关闭“自动填充”并保存设置，When 改线路编号，Then 颜色不变。（C09/C10）
17. **A17** Given 自动填充开启，When 先手选标识色再改线路编号，Then 手选色被覆盖；When 先改编号再手选色，Then 手选色保留。（C74）
18. **A18** Given 拖动取色器，Then 拖动过程中预览不重算；松开（change）后只提交一次。（C16）
19. **A19** Given 总长 6550、车型 A，When 切到 B，Then 总长减少 2810（7412→4602）；When 切回 A，Then 恢复 6550。（C08）
20. **A20** Given 修改总长，Then 车型不变。（C77）
21. **A21** Given 贯通运营弹层，Then 段数 <2、接续站数与段数不匹配、站点 <3、接续站在两端、接续站非递增、段线号非法，六类情形分别给出对应错误文案且弹层不关闭。（C18/C25）
22. **A22** Given 贯通运营弹层，When 点“取消”，Then 配置与之前完全一致（草稿丢弃）。（C25）
23. **A23** Given 已配置接续站 X，When 删除 X 并确认，Then 接续站自动改为 X 的后一站（没有则前一站）；若合并后只剩一段，Then 贯通运营整体清空且无提示。（C21/C19）
24. **A24** Given 已启用贯通，Then 线路图出现段端线号方块与贯通提示文案；方向吊板的“往”显示下一站所属段的终点站。（C26）
25. **A25** Given 贯通启用中，When 删除站点使校验失败，Then 配置静默变 null，预览恢复为无贯通。（C19）
26. **A26** Given 点击“新建”并确认，Then 站点清空、当前站为空、撤销不可用，且线路编号/颜色/总长/车型/三个开关为**默认值**（不是当前编辑值）。（C39/C38）
27. **A27** Given 选择 YAML 文件，Then 先出现「确认导入 YAML」且正文与 D28 完全一致；取消后状态不变。（C44）
28. **A28** Given v2 YAML 缺少根级 `lineIdTextColor`，Then 弹「YAML 导入失败」，状态不变。（C47）
29. **A29** Given v3 YAML 的 `schema` 是别的值，Then 弹失败并说明期望值。（C47）
30. **A30** Given 点“下载 YAML”，Then 下载文件名为 `railmap.yml`，内容 `version: 3`、含 `schema`、`color`、`textColor`、`njMetroSettings`、`stations`。（C46）
31. **A31** Given 选择「6-S1直通」，Then 线路编号为 6、贯通运营按预设生效（不是空）。（C40）
32. **A32** Given 选择简办 16 号线，Then 填充站点后弹「编组未定」，车型与总长保持原值。（C42/C43）
33. **A33** Given 任一内置填充确认后，Then 当前站为首站、撤销不可用。（C41/C38）
34. **A34** Given 首次打开设置，Then 间隔 300、上限 10、自动填充勾选；输入 5 并保存后再打开，Then 显示 30（钳制）。（C53/C54）
35. **A35** Given 间隔设为 30s 且不做任何编辑，Then 30s 后不产生新条目；编辑后等 30s，Then 新增一条且摘要为 `3 号线 · N 站` 格式。（C55/C57）
36. **A36** Given 自动保存列表点某条并确认恢复，Then 设置弹层与列表弹层都关闭、撤销不可用、内容为所选条目。（C59）
37. **A37** Given 恢复时该条 YAML 已损坏，Then 弹「YAML 导入失败」且当前编辑内容不变。（C59）
38. **A38** Given 有未保存编辑，When 刷新页面，Then 出现离开确认；若先“下载 YAML”再刷新，Then 不出现。（C60）
39. **A39** Given 下载贴纸弹层，When 高度留空/输入 `abc`/`0`，Then 导出高度为 800；输入 `1200`，Then 导出高度 1200。（C64）
40. **A40** Given 浏览器不支持 WebP，Then 格式中的 WebP 禁用；选 JPEG 导出，Then 文件扩展名为 `.jpg`。（C65）
41. **A41** Given 未勾“下载后…附上本生成器链接”，Then 下载按钮禁用；勾选后可下载；导出过程中“取消/下载”都禁用。（C66）
42. **A42** Given 打开某卡放大，Then 显示打开瞬间的内容；之后修改站点名，Then 放大弹层内容不变；滑杆范围 100–500。（C67）
43. **A43** Given 快速连续编辑，Then 预览最多落后一帧；重绘超过 16ms 时出现「加载中」，下一帧消失。（C68）
44. **A44** Given 字体检测区块，Then 打开时显示「正在检测」，完成后每项显示「已检测到」或「未检测到」；区块**没有**翻转/翻牌/点击展开交互；中文名、字体族名、状态三者同时可见。（C70/C72/C73）
45. **A45** Given 视口 ≤900px，Then 主栏与预览栏上下堆叠且预览不再 sticky；Given 容器 ≥1108px，Then 左栏固定 540px。（§3.6）
46. **A46** Given 站点列表为空，Then 四个插入按钮仍可用（插入到末尾/最前）；三张预览仍渲染且当前站显示「不存在或未定义」。（C84/C85）

---

## 10. 附录

### 10.1 主要来源文件

| 文件 | 行数（文件总行） | 本文引用重点 |
| --- | ---: | --- |
| `src/App.tsx` | 552 | 面板组合、快捷键、弹层编排 |
| `src/features/generatorSlice.ts` | 294 | 字段、初值、全部 reducer 归一化 |
| `src/features/generatorImport.ts` | 67 | YAML/内置 → state |
| `src/features/generatorUndoConfig.ts` | 114 | 合并窗口与追踪集合 |
| `src/features/leaveGuard.ts` | 14 | 离开保护 |
| `src/store.ts` | 50 | undoable 配置、两个 listener |
| `src/hooks/useGeneratorWorkspaceActions.ts` | 220 | 新建/导入/填充/恢复/导出 |
| `src/hooks/useDebouncedGeneratorField.ts` | 119 | 160ms 防抖与归一化 |
| `src/hooks/useGeneratorControlDrafts.ts` | 64 | 三个草稿字段 |
| `src/hooks/useThemeMode.ts` | 72 | 主题记忆 |
| `src/hooks/usePreviewLoadingOverlay.ts` | 36 | 16ms 加载层 |
| `src/autosaveStorage.ts` | 139 | 键、钳制、去重 |
| `src/features/autosaveScheduler.ts` | 72 | 定时写入 |
| `src/stationListYaml.ts` | 653 | v1/v2/v3 解析、v3 序列化 |
| `src/throughRunning.ts` | 353 | 校验/归一化/段映射/删除重映射 |
| `src/normalizeTransfer.ts` | 33 | 换乘归一化 |
| `src/njmetroLinePalette.ts` | 55 | 调色板 |
| `src/trainTypeLayout.ts` | 68 | 车型画布与总长联动 |
| `src/badgeExport.ts` | 340 | 高度/格式/分块导出 |
| `src/components/*.tsx` | 约 4.3k | 全部面板与弹层 |

### 10.2 待确认清单

| # | 待确认项 | 影响 | 建议核实方式 |
| --- | --- | --- | --- |
| F1 | `NARROW_MAX_WIDTH_PX=640` 在 `breakpoints.ts:6-7` 声明，`breakpoints.sync.test.ts:27` 断言 CSS 含 `max-width: 640px`，但 `src/styles/*.css` 中**没有任何 640 规则**（已 grep 全仓） | 同步测试可能已失效；Carbon 版不要凭空造 640 布局 | 在可运行环境跑 `vitest`；或确认是否曾删除该规则 |
| F2 | Carbon 组件名/必填 props/`IconIndicator` 导出名 | 直接决定能否编译 | 安装 `@carbon/react` 后以 `.d.ts` + `tsc` 为准（本会话无 carbon-mcp、包未安装） |
| F3 | overlay 栈的“返回键关闭/焦点归还/滚动锁/移动端全屏”细节来自 `docs/vibe-outputs/carbon-migration-assessment.md`，非源码直读 | §3.5/§6.3 的行为契约精度 | 读 `node_modules/@umamichi-ui/common-components/dist/overlay/*` |
| F4 | 移动端 ActionSheet 是否保留 | T15 的实现路线 | 设计决策（Carbon 无对应组件） |
| F5 | About 是否改用 `@carbon/ibm-products` 的 AboutModal | D35 依赖与体积 | 评估引入成本后再定 |
| F6 | Carbon `Table` + 自动增高 `TextArea` 的实际行高/内边距表现 | L11/L12 的可用性 | Spike + 截图对比 |
| F7 | `field-sizing: content` 的跨浏览器支持 | 单元格自动增高 | 目标浏览器实测；保留 JS 兜底 |
| F8 | 页面关闭前是否应 flush 自动保存 | 现状只在定时器写入，关闭前**不 flush**；用户可能丢失最后一个间隔内的改动（有 `beforeunload` 提示但不会保存） | 产品决策：Carbon 版是否补 flush-on-hide |
| F9 | 站点行/右键菜单的键盘入口是否补齐 | §6.3 的既知 a11y 缺口 | 建议补齐（Enter/Space 选中、`Shift+F10` 打开菜单） |
| F10 | 旧的字体翻转卡是否有外部截图基线/文案引用 | 验收时避免误判为回归 | 全仓搜索 `font-hub`/翻转截图 |

### 10.3 计数与自检

| 项 | 值 |
| --- | --- |
| 章节（H2，不含“目录”标题） | 10（H2 共 11，含目录） |
| 二级小节（H3） | 61 |
| 控件行 | 99（T 16 + S 3 + F 4 + G 11 + L 19 + P 8 + D 38） |
| 约束条 | 89（C01–C89） |
| 不变量 | 10（I1–I10） |
| 验收断言 | 46（A01–A46） |
| 待确认项 | 10（F1–F10） |
| 状态机图 | 5 |

### 10.4 变更记录

| 日期 | 变更 | 来源 |
| --- | --- | --- |
| 2026-11-16 | 初版：从 `31268ad` 提取 App 层逻辑规格 | 本文档 |
| 2026-11-16 | **范围变更**：Carbon 版移除字体翻转卡，保留字体检测与三态；新增 C73、§8.4、A44、F10 | 项目负责人指令 |
| 2026-11-17 | **范围变更**：Carbon 版放弃浏览器返回键关闭弹层；移除 @umamichi-ui 依赖；嵌套弹层（设置→自动保存）暂不保证焦点/滚动锁 | 项目负责人指令 |
| 2026-11-17 | **主入口切换**：删除原版 `App.tsx`/`main.tsx`/旧 UI/旧 CSS；`index.html` 指向 `src/mainCarbon.tsx`；`@umamichi-ui` 从 package.json 移除 | 项目负责人指令 |
| 2026-11-17 | cutover 补修：D47 分组标题可见、D53 版权恢复；D51 待口径决定 | 项目负责人指令 |
| 2026-11-17 | UI 调整：亮色改 g10；表单按 Carbon longer forms 间距；站点表改托管式 DataTable（限制排序/选择）；换乘用紧凑 Tag；移除工具栏插入按钮；贯通运营改内联渐进式；左右栏加分隔线 | 项目负责人指令 |
| 2026-11-17 | 视觉参数 Carbon 化：字号/行高/字重/字距改用 `--cds-<type-token>-*`；颜色改用 `--cds-*`；间距改用 `--cds-spacing-*`；正文/等宽字体改用 Carbon 字体栈 | 项目负责人指令 |
| 2026-11-19 | 定向重做：左栏加宽至 640px，标准 `md` DataTable 铺满左栏；行高 40px；`…` 菜单放设置/删除；批量选择删除；IBM Products `SidePanel`/`AboutModal`；Carbon type classes；预览下载 primary | 项目负责人指令 |
| 2026-11-19 | 间距统一：页面左右 24px（Carbon 桌面 grid margin）、栏 gutter 48px、预览卡间距 32px；分隔线贯穿 main 全高；短表单恢复 Carbon 两列/自然宽度 | 项目负责人指令 |
| 2026-11-19 | 去站点表白底：移除 TableContainer 的 title/description/decorator（header 不渲染），反转按钮移入工具条；table toolbar/tbody 透明；字体检测改 StructuredList；显示选项改 CheckboxGroup；表单/预览容器改 Stack；删除不再使用的自定义 CSS | 项目负责人指令 |
| 2026-11-19 | 自定义 CSS 删除实验：成功删除表格固定列宽/table-layout、Dialog 特殊宽度、折线菜单锚点 CSS（Carbon 默认仍可用）；保留顶栏布局、可见分组标题、产品 SVG/提示层、表格透明 override（Carbon 无对应设施或删除会造成视觉/功能回退） | 项目负责人指令 |
| 2026-11-20 | 原生 `input[type=color]` 不再使用自定义样式；线号归属提示改为 Carbon `Popover` + `PopoverContent`（保留提示圆环定位与 Product SVG 隔离），删除 tooltip/tooltip-line/link 自定义 CSS | 项目负责人指令 |

### 10.5 与既有评估文档的关系

仓库已有 `docs/vibe-outputs/carbon-migration-assessment.md`（可行性/成本/风险）。本文档**不重复**其结论，只提供“行为规格”。两者冲突时：

- 涉及 **Carbon API / 体积 / 工期** → 以评估文档与实测为准。
- 涉及 **UI 行为与不变量** → 以本文档为准（本文档逐条给了 `文件:行`）。
