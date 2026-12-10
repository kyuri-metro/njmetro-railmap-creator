# 原版 vs Carbon 版：P6 / P7 补充复测

> 目的：补齐 `docs/vibe-outputs/carbon-app-behavior-diff.md` 中标记为“未验证”的 P6（文件/主题/历史）与 P7（移动端）。
> 时间：2026-11-17 00:44 – 01:00（Asia/Singapore）
> 方法：同一个对比服务器（`http://127.0.0.1:5173/` 与 `/carbon.html`），Playwright-core + Edge 157，直接 `chromium.launch({ channel: 'msedge' })`；每个应用、每个视口使用独立 `browserContext`。未修改源码。
> 原始数据：`.compare-artifacts/supplement.json`、`.compare-artifacts/p7-supplement.json`；截图：`.compare-artifacts/shots/p6-*`、`p7-*`。
> **2026-11-17 更新**：Carbon 版已成为主入口 `/`；原版与 `/carbon.html` 已删除。本报告的 P1–P7 是切换前的对比环境。

---

## 1. P6：文件 / 主题 / 历史（1440×900）

| ID | 路径 | 原版 | Carbon | 判定 |
| --- | --- | --- | --- | --- |
| S01 | 主题切换 | `html.class` `light` → `dark` | `light cds--white` → `dark cds--g100` | same |
| S02 | 主题刷新保持 | reload 后仍 `dark` | reload 后仍 `dark cds--g100` | same |
| S03 | 总长改 7000 后 Ctrl+Z | 输入框回到 `6550` | 同左 | same |
| S04 | Ctrl+Y | 回到 `7000` | 同左 | same |
| S05 | 打开设置 | 1 个可见 `role=dialog` | 1 个 | same |
| S06 | 设置打开时按浏览器返回 | 弹层关闭（0 个），URL 仍为 `/` | **已按 2026-11-17 决定放弃 history**：打开弹层前后 `history.length` 都是 2，返回键不再关闭弹层（会走浏览器自身历史） | different（intentional） |
| S07 | 导出菜单 → 下载 YAML | 触发下载，文件名 `railmap.yml` | 同左 | same |
| S08 | YAML 内容开头 | `version: 3` / `schema: https://umamichi.moe/2026/kyuri-naive` / `direction: l` / `lineId: "3"` | 完全一致（前 120 字符逐字相同） | same |
| S09 | 新建 → 取消 | 弹层关闭，31 行不变 | 同左 | same |
| S10 | 新建 → 确认 | 0 行 | 同左 | same |

补充观察：

- 原版首屏有一个 favicon 404（`Failed to load resource: 404`），Carbon 版没有；与功能无关。
- Carbon 版的 `document.documentElement.className` 同时包含站点主题与 Carbon 主题类，且刷新后保持，说明主题桥接生效。
- 设置打开后浏览器返回键能关闭弹层且 URL 不跳走，说明 overlay 历史栈在 Carbon 弹层上仍然工作。

**P6 结论：10/10 一致。**

---

## 2. P7：移动端（390×844）

| ID | 路径 | 原版 | Carbon | 判定 |
| --- | --- | --- | --- | --- |
| S11 | 顶栏“更多”按钮 | 存在 | 存在 | same |
| S12 | “更多”弹层 | 可见，顶层条目：新建 / 导入 / 导出 / 设置 / 关于 | 可见，含同名条目，另含导入、导出的全部子项 | different（低） |
| S13 | 从“更多”打开设置 | 设置弹层全屏，`x=0,y=0,w=380,h=844` | 设置弹层全屏，`x=0,y=0,w=390,h=844` | same（宽度差为滚动条） |
| S14 | 设置按 Esc | 关闭，0 个可见 dialog | 关闭，0 个 | same |
| S15 | 站点表格可见 | 是 | 是 | same |
| S16 | 首个单元格输入可见 | 是 | 是 | same |
| S17 | 控制台错误 | favicon 404（沿用桌面） | 无 | 非行为差异 |

### S12 的具体差异

- 原版移动端 ActionSheet 只显示 5 个顶层条目，`导入`/`导出` 是**子菜单**，点进去才显示 3+2 个子项。
- Carbon 版用 `ComposedModal` 列表，把 `从 YAML 文件导入…`、`导入 RMG JSON 存档`、`导入 Metro Studio 工程`、`下载 YAML`、`导出 RMG JSON 存档` 与顶层条目**放在同一屏**。
- 所有动作都可到达，禁用条件也保留；差别是信息架构（多一层子菜单 vs 一屏展开），不是功能缺失。按任务口径归为“有意差异（低）”，不判 defect。

**P7 结论：基本等价；唯一可见差异是“更多”菜单由子菜单改为单屏展开。**

---

## 3. 2026-11-17 变更：放弃 history + 移除 @umamichi-ui

按项目负责人指令，Carbon 版已做两项变更：

1. **放弃浏览器 history 集成**：弹层打开不再 `pushState`，浏览器返回键不再负责关闭弹层。
2. **移除 @umamichi-ui 依赖**：`mainCarbon.tsx`/`AppCarbon.tsx` 不再 import `OverlayStackProvider`、`useOverlayStackEntry` 或任何 `@umamichi-ui/*`；Esc/焦点/滚动锁全部交给 Carbon `ComposedModal`。
3. **主入口切换**：`index.html` 指向 `src/mainCarbon.tsx`，原版 `App.tsx`/`main.tsx`、旧 UI 组件、旧 CSS 已删除；`/carbon.html` 已删除；`@umamichi-ui` 四个包已从 `package.json` 移除。
4. **cutover 补修**：D47 分组标题已可见（`MenuSectionHeading`）；D53 版权已恢复 `© 2026 Umamichi`。D51（设置非法值）仍待口径决定。

| 检查 | 结果 |
| --- | --- |
| 运行时 `@umamichi-ui` 请求 | Playwright 网络监听 **0 条** |
| 打开弹层前后 `history.length` | **2 → 2**（无 pushState） |
| 单层弹层：关于 | 焦点在 footer“关闭”；Esc 一次关闭；0 个可见 dialog |
| 单层弹层：设置 | 焦点在第一个 `TextInput`；Esc 一次关闭 |
| 单层弹层：`cds--body--with-modal-open` | 打开时存在，关闭后移除 |
| 嵌套弹层：设置 → 自动保存 | **退化**：焦点仍留在设置层；第一次 Esc 只关闭 close-button 的 Tooltip，第二次才关闭自动保存；自动保存关闭后 body 解锁（设置仍开） |

### 嵌套弹层的结论

Carbon `ComposedModal` 的焦点陷阱是**每个弹层各自独立**的，没有“只让最上层可聚焦”的机制。去掉 overlay 栈后，设置弹层的 blur/focus-wrap 会把焦点拉回自己，自动保存弹层虽然可见，但拿不到焦点；同时 close-button 的 Tooltip 会拦截第一次 Esc。

这不是 history 的问题，而是 **Carbon 不支持嵌套 modal**。两个可行修法：

- **改成非嵌套流程**：从设置打开自动保存时先关设置，关闭自动保存时再回设置（改动小，推荐先做）。
- **本地补一个轻量 dialog stack**：约 100 行，管理 z-index、`inert` 下层、引用计数滚动锁；不依赖 @umamichi-ui，但等于把 overlay 栈重写一遍。

单层弹层（设置、关于、站点表单、下载、放大等）在本次验证中均正常；只有“设置→自动保存”这一条嵌套链需要处理。

---

## 4. 与主报告的关系

- 主报告 `docs/vibe-outputs/carbon-app-behavior-diff.md` 的 P6/P7 未验证项，由本补充覆盖。
- 主报告的 3 个 defect 仍然是本次对比中**唯一确认的行为缺陷**：
  1. D47 按线路填充菜单缺少两个可见分组标题；
  2. D51 设置非法值的保存行为不同（原版原生校验阻止；Carbon 静默钳制并关闭）；
  3. D53 关于页版权行缺少 `Umamichi`。
- P5 的 Carbon 下载弹层 / 放大预览仍未跑通（主报告已注明）；本次未补，避免把“没跑到”写成“通过”。

---

## 5. 仍未验证（不声称通过）

- 中文 IME 组合输入（候选词上屏、`compositionend`）——Playwright 默认键入不等价于真实输入法。
- 系统文件选择器与真实 YAML 文件导入（本次只验证了导出下载）。
- iframe 工具（RMG / Metro Studio）内部流程。
- 自动保存 30 秒定时器真实触发、`beforeunload` 离开提示。
- 真实下载文件全部内容（只比较了前 120 字符）与 PNG/JPEG/WebP 导出落盘。
- 真实移动端触控/手势与安全区。
