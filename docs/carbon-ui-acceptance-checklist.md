# Carbon 版 UI 验收清单

面向维护者的手工 / 自动化验收标准。本文只写「什么算通过」，不记录某次验收结论，也不引用任何本地截图产物。

- 对应实现：`src/AppCarbon.tsx`、`src/mainCarbon.tsx`、`src/styles/carbon-app.css`、`src/styles/carbon.scss`
- 相关规格：`docs/vibe-outputs/carbon-app-logical-spec.md`、`docs/vibe-outputs/carbon-app-behavior-diff.md`
- 条目总数：68 条（编号 A1–N4），另附冒烟最小集 8 条

---

## 1. 范围与断点

| 术语 | 判定条件 | 说明 |
| --- | --- | --- |
| 桌面 | 视口宽度 ≥ 769px | 左右双栏、三张 Tabs、右栏常驻预览 |
| 移动 | 视口宽度 ≤ 768px | 单栏、四张 Tabs、预览仅在第 4 步 |
| 顶栏紧凑 | 视口宽度 ≤ 768px | 顶栏收起文件组 / 设置 / 关于，改为「更多」面板 |
| 顶栏桌面组 | 视口宽度 ≥ 769px | 显示新建 / 导入 / 导出 / 设置 / 关于 |

断点统一为移动端 ≤768px、桌面端 ≥769px；断点两侧的顶栏、栏布局与表格列宽必须同步切换（见 B3）。

---

## 2. 通用前置

1. 环境：Node + npm；`npm install` 后 `npm run dev`（Vite，默认 `http://localhost:5173/`）；需要生产构建时用 `npm run build` + `npm run preview`。
2. 单测基线：`npm test`（Vitest）；构建校验：`npm run build`（含 `tsc -b`）。
3. 每次验收前清理浏览器存储（DevTools → Application → Local Storage），涉及键：
   - `njmetro-railmap-current-workspace-v1`（自动存档）
   - `site-theme`（主题记忆值）
   - `njmetro-railmap-preferences`（设置项偏好）
   - `njmetro-recent-colors`（最近使用颜色）
   - `njmetro-workspace-columns`（左右分栏比例，若存在）
4. 浏览器矩阵：Chromium 最新版（主）；WebKit / Safari（移动端）；Firefox（用于 WebP 不可用分支）。
5. 每条判定：该条「预期」全部满足才记为通过；记录视口宽度、浏览器版本、是否 dev 构建、是否带查询参数。
6. 可访问性基线（全条目通用，不单列）：交互元素有可访问名称；键盘可达；弹层打开时焦点进入弹层、Esc 只关最上层；文字对比度不依赖颜色单独传达状态。

---

## 3. 启动与主题首帧

### A1 冷启动首屏结构与空态
**验证方式：自动化（Playwright 断言）；空态文案观感人工确认一次**

- **前置**：无痕窗口，localStorage 为空；dev 服务已启动。
- **操作**：分别在 1440×900 与 390×844 视口打开 `/`，等待 2s 至稳定。
- **预期**：
  - 顶栏出现标题「南京地铁屏蔽门吊板生成器」，桌面显示 Beta 角标；撤销 / 重做按钮初始为禁用态。
  - 桌面：左栏三张 Tab（站点列表 / 线路参数 / 显示与导出）+ 右栏三张预览卡；页面本身不出现整页纵向滚动条。
  - 移动：单栏四张 Tab（站点列表 / 线路参数 / 显示与导出 / 预览），无右栏。
  - 站点表为空态，文案为「暂无站点。使用以下按钮添加第一个站点」；下方存在空心「添加第一个站点」按钮，点击后新增一行空站点；第 1 步 Tab 行右侧仍存在「添加站点」入口。
  - 控制台无 `error`；字体检测遗留的 `[font-signature]` 日志属正常信息，不计为失败。
- **失败时重点排查**：`index.html`、`src/mainCarbon.tsx`、`src/AppCarbon.tsx`（`AppShell`、`WorkspaceTabs`）、`src/styles/carbon-app.css`（`.carbon-tabs-shell`、`.carbon-columns`）。

### A2 主题首帧（记忆值 / 系统偏好）
**验证方式：半自动（断言 `html` 类名 + 首帧截图或 trace 人工比对）**

- **前置**：分别准备三种状态：无 `site-theme`；`site-theme=dark`；`site-theme=light`。另需切换系统 `prefers-color-scheme` 各一次。
- **操作**：硬刷新页面，观察首帧（第一帧绘制）到稳定的过程。
- **预期**：
  - 无记忆值时：主题等于系统偏好（dark 偏好 → 深色；否则浅色）。
  - 有记忆值时：记忆值优先于系统偏好，稳定后 `html` 同时具备 `dark` 与 `cds--g100`（深色）或 `light` 与 `cds--g10`（浅色），`html[style*="color-scheme"]` 与主题一致。
  - 不出现无样式白屏、布局跳动（顶栏 / 分栏位置在首帧后不位移）、明显的整页颜色反转闪烁。
  - 已知实现约束：`index.html` 静态写死 `class="light cds--g10"`，深色偏好下存在一次浅色首帧的机会窗口。验收判定以「稳定后主题正确 + 无布局跳动」为准；若要求「首帧即深色」，需在 `index.html` 增加预置脚本，属实现变更而非本篇判定口径。
- **失败时重点排查**：`index.html`、`src/hooks/useThemeMode.ts`、`index.html`、`src/styles/carbon.scss`。

### A3 主题切换与浮层同步
**验证方式：半自动（断言类名与 portal 节点主题类；视觉人工确认）**

- **前置**：A1 已完成；深色与浅色各一次。
- **操作**：点击顶栏主题按钮（浅色时标签「切换到深色模式」，深色时「切换到浅色模式」）；在打开状态下依次检查 Toggletip（字体检测）、Menu（导入 / 导出 / 设置）、确认弹层、移动端 SidePanel（更多 / 设置）、Toast 浮层。
- **预期**：
  - 点击后页面与所有 portal 到 `body` 的浮层同时切换，不出现「页面深色、浮层浅色」的错配。
  - 按钮可访问名称随状态变化，图标随状态切换。
  - 切换后刷新页面，主题保持（记忆键 `site-theme` 写入成功）。
  - 切换过程不产生明显闪烁或过渡卡顿；页面不出现横向滚动。
- **失败时重点排查**：`src/hooks/useThemeMode.ts`（`applyThemeMode`、过渡锁）、`index.html`（首屏 bootstrap）、`src/styles/carbon-app.css`。

### A4 自动存档恢复
**验证方式：自动化**

- **前置**：完成至少一次编辑（例如把线路编号改为 `S9`、添加 2 个站点）。
- **操作**：等待 ≥ 1s 后刷新页面。
- **预期**：
  - 站点列表、当前站、线路编号、标识色、总长、方向、显示选项与刷新前一致。
  - 恢复后撤销 / 重做按钮为禁用态（历史被清空）。
  - localStorage 中 `njmetro-railmap-current-workspace-v1` 存在且 `version` 为 1。
- **失败时重点排查**：`src/features/workspacePersistence.ts`、`src/AppCarbon.tsx`（首屏恢复 effect、`store.subscribe` 200ms 落盘）、`src/features/generatorSlice.ts`（`restoreGeneratorState`）。

### A5 工作区数据损坏与诊断下载
**验证方式：自动化**

- **前置**：在 DevTools 写入非法存档：
  `localStorage.setItem('njmetro-railmap-current-workspace-v1', '{"version":1,"state":{"stnList":[{"id":"broken"}]}}')`
- **操作**：刷新页面；观察弹层与下载。
- **预期**：
  - 不白屏、不抛未捕获异常；应用以默认状态启动。
  - 弹出「工作区数据无法读取」，正文说明原因。
  - 原始内容被备份到 `njmetro-railmap-invalid-workspace-v1`。
  - 点击「下载当前状态」得到 JSON，包含 `reason`、`rawWorkspace` 和当前 `currentState`。
  - 正文中的「GitHub issue」是可点击链接，指向仓库 issues 页面。
- **失败时重点排查**：`src/features/workspacePersistence.ts`、`src/AppCarbon.tsx`（恢复 effect、诊断弹层、`downloadDiagnostic`）。

### A6 旧版自动保存存档下载
**验证方式：自动化**

- **前置**：在 DevTools 写入至少一条旧版记录：
  `localStorage.setItem('njmetro-railmap-autosave-entries', JSON.stringify([{id:'x',savedAt:Date.now(),yaml:'version: 3\nlineId: "3"\n',summary:'3 号线 · 1 站'}]))`
- **操作**：打开设置菜单（桌面）或移动端设置页，点击「下载旧版自动保存存档」；在浮窗点击「下载存档」。
- **预期**：
  - 弹出「旧版自动保存存档」浮窗，显示记录数量与最新时间。
  - 下载得到 `njmetro-legacy-autosave.zip`。
  - ZIP 中的文件按 `savedAt` + `summary` 命名，例如 `2026-12-11T07-28-00-000Z_3-号线-1-站.yaml` 与同名 `.json`；另含可选的 `autosave-settings.json`。
  - 没有旧记录时显示空提示，「下载存档」禁用。
- **失败时重点排查**：`src/features/legacyAutosave.ts`、`src/AppCarbon.tsx`（设置菜单、`downloadLegacyAutosave`）。

---

## 4. Tabs 与步骤导航

### B1 桌面 Tabs 数量与默认步
**验证方式：自动化**

- **前置**：视口 ≥ 769px；无痕会话。
- **操作**：观察 Tab 列表；依次点击三张 Tab。
- **预期**：
  - Tab 数量恰为 3，顺序为「站点列表 / 线路参数 / 显示与导出」，无「预览」Tab。
  - 默认选中第 1 张；点击切换后内容区与选中指示同步，URL 不变化。
  - 每张 Tab 的图标（List / SettingsAdjust / View）与文本同时存在；悬停出现 Tooltip 且首个 Tooltip 不被容器左边缘裁切。
- **失败时重点排查**：`src/AppCarbon.tsx`（`WorkspaceTabs`、`isMobileLayout` 初值与 `matchMedia`）、`src/styles/carbon-app.css`（`.carbon-step-tabs`）。

### B2 移动 Tabs 数量与第 4 步预览
**验证方式：自动化**

- **前置**：视口 ≤ 768px（建议 390×844）；无痕会话。
- **操作**：观察 Tab 列表；点击第 4 张 Tab。
- **预期**：
  - Tab 数量恰为 4，第 4 张为「预览」（Screen 图标）。
  - 第 4 步内容为预览区（三张吊板卡片）与下载栏；前 3 步均不渲染预览区。
  - 桌面右栏预览区在移动端不存在（不出现两份预览 DOM）。
- **失败时重点排查**：`src/AppCarbon.tsx`（`isMobileLayout ? <IconTab label="预览">`、`currentStep === 3` 分支、`previewPane`）、`src/styles/carbon-app.css`（`.carbon-mobile-preview`）。

### B3 跨断点收敛与 768/769 边界
**验证方式：半自动（脚本改视口 + 断言；边界面需人工确认）**

- **前置**：先移动视口（≤768）切到第 4 步；再桌面视口（≥769）；最后取 740px 观察顶栏。
- **操作**：用 DevTools 响应式模式逐步改变宽度；观察 Tab 数量、当前步、顶栏按钮组。
- **预期**：
  - 移动第 4 步 → 放大到桌面：自动回到第 3 步（显示与导出），不出现空白内容区。
  - 桌面 → 缩小到移动：保持当前步序号，第 4 张 Tab 出现。
  - 768px 上下：≤768 时顶栏文件组 / 设置 / 关于隐藏、出现「更多」；≥769 时相反。断点切换时不得同时出现「更多」与桌面文件组，也不得出现重复的导入 / 导出入口。
  - 断点切换后无残留浮层（在 ≤768 打开的「更多」面板在放宽到 ≥769 时自动关闭）。
- **失败时重点排查**：`src/AppCarbon.tsx`（`useEffect` 中的 `activeStep > 2` 收敛、顶栏 768px `matchMedia`）、`src/styles/carbon-app.css`（768/769 媒体查询）。

### B4 步骤导航按钮
**验证方式：自动化**

- **前置**：移动视口（4 步），确保可走到最后一步。
- **操作**：在第 1 步只观察「下一步」；逐步前进到第 4 步；再逐步后退。
- **预期**：
  - 按钮为双行文本：上行「上一步 / 下一步」，下行为目标步骤名（如「下一步」+「线路参数」）。
  - 第 1 步无「上一步」；最后一步无「下一步」。
  - 点击导航按钮与点击 Tab 效果一致（同一 `activeStep`），内容区不闪白。
  - 导航按钮位于当前步骤内容底部、与内容之间有分隔线，不被浮动下载栏遮挡。
- **失败时重点排查**：`src/AppCarbon.tsx`（`renderStepNav`、`stepLabels`、`maxStep`）、`src/styles/carbon-app.css`（`.carbon-step-nav`）。

---

## 5. 滚动容器

### C1 移动端单一纵向滚动容器
**验证方式：半自动（脚本断言可滚动容器数量；拖动手感人工）**

- **前置**：移动视口；站点已填充一条线路（如 1 号线）使内容超出一屏。
- **操作**：在第 1 / 2 / 3 步各上下滚动，并横向滑动站点表。
- **预期**：
  - 同一时刻只有一个纵向可滚动容器承担页面滚动，不出现内外两层纵向滚动条（常见回归：Panel 内层再出滚动条）。
  - 滚到列表底部时最后一行不被浮动下载栏永久遮挡（下载栏仅第 4 步出现，见 F2）。
  - 站点表在窄屏可横向滚动，且不会把整个页面撑出横向滚动条。
  - 顶栏保持吸顶，滚动时不与内容重叠遮挡。
- **失败时重点排查**：`src/styles/carbon-app.css`（`#workspace-left > div`、`.carbon-tabs-shell`、`.carbon-station-table-scroll`、768/769 媒体查询）。

### C2 桌面双栏独立滚动与分栏拖拽
**验证方式：半自动**

- **前置**：桌面视口 1440×900；已填充较长站点列表。
- **操作**：分别滚动左栏与右栏；拖动左右栏之间的分隔条；刷新页面。
- **预期**：
  - 左栏与右栏各自出现纵向滚动条，`body` 不产生整页纵向滚动。
  - 分隔条可拖动，左右最小宽度受限（左栏不低于 360px，右栏不低于 320px）；拖到边界后不塌陷。
  - 拖拽结束后刷新页面，比例被记住。
  - 有弹层打开时拖拽被禁用（光标恢复默认、拖不动）。
- **失败时重点排查**：`src/AppCarbon.tsx`（`useDefaultLayout`、`Group/Panel/Separator`、`disabled={isOverlayOpen}`）、`src/styles/carbon-app.css`（`.carbon-split-handle`、`@media (min-width: 769px)`）。

### C3 覆盖层期间滚动锁定
**验证方式：人工**

- **前置**：桌面或移动均可。
- **操作**：打开「编辑换乘与类型」弹层、移动端「更多」面板、确认弹层，分别在背景滚轮 / 触摸滚动。
- **预期**：
  - 背景不可滚动，弹层自身可滚动（内容超长时）。
  - 打开 / 关闭不造成页面横向位移（滚动条槽位处理得当）。
  - 关闭后回到原滚动位置，不跳到顶部。
- **失败时重点排查**：`src/AppCarbon.tsx`（`CarbonDialog`、`SidePanel`）、`src/styles/carbon-app.css`（`scrollbar-gutter`）。

---

## 6. 线路图当前站卡片

### D1 当前站卡片跟随当前站
**验证方式：自动化（断言预览 SVG 文本与卡片存在）**

- **前置**：已填充一条含 ≥6 站的线路；桌面视口。
- **操作**：在站点表中依次点击第 2、第 5 个站点。
- **预期**：
  - 「线路图吊板」预览中，强调色卡片内中文名与英文名对应当前站（英文名为大写）。
  - 只有一张当前站卡片；被点击行 `aria-current="true"` 且背景为主题选中色。
  - 「当前站吊板」「方向吊板」同步反映新当前站（方向吊板按方向取下一站）。
  - 切换当前站不产生新的撤销步骤（见 K4）。
- **失败时重点排查**：`src/components/RouteBadge.tsx`（`currentIndex`、`CurrentStationCard`）、`src/features/generatorSlice.ts`（`setCurrentStation`）、`src/AppCarbon.tsx`（行点击 `onSelect`）。

### D2 当前站卡片视觉规格
**验证方式：半自动（断言填充色 / 文本颜色；细节人工）**

- **前置**：D1 已完成。
- **操作**：放大页面到 150% 观察当前站卡片；导出该 SVG 后单独打开比对。
- **预期**：
  - 卡片为深蓝色底（`#142966`）+ 白色中英文文字，圆角矩形，带一条与站点标记相连的竖向连接块。
  - 连接块中轴与站点圆形中心对齐，横向偏差小于 0.5 SVG 用户单位；连接端落在站点圆心高度。
  - 卡片宽度随站名文本自适应，文本水平居中，中文在上、英文在下。
  - 预览内卡片与导出 SVG 中卡片位置、字号、颜色一致。
- **失败时重点排查**：`src/components/RouteBadge.tsx`、`src/badge/route/layout.ts`（`currentCard` 的 `accent` / 内边距 / 连接块高度）。

### D3 卡片上下交替与「反转首站上下」
**验证方式：半自动**

- **前置**：≥6 站线路；桌面视口。
- **操作**：记录第 1/2/3/4 站为当前站时卡片在上方还是下方；勾选「反转首站上下」（第 3 步 → 显示选项）后重复。
- **预期**：
  - 默认：偶数序位（第 1、3、5 站）卡片在上方，奇数序位在下方，交替排列且不互相重叠。
  - 勾选后整体互换，不出现卡片压住线路或越出画布。
  - 长站名 + 卡片在上方时，卡片不超出 SVG 画布顶部。
- **失败时重点排查**：`src/components/RouteBadge.tsx`（`placeAbove`、`getVerticalCardConstraints`、`anchor`）、`src/components/svgPositioning.tsx`。

### D4 长站名与站点类型图标
**验证方式：人工**

- **前置**：准备超长中文站名（≥10 字）与超长英文名；另准备一个 `type=railway` 或 `airport` 的站点并设为当前站。
- **操作**：观察当前站卡片；切换「在火车站或机场站名前添加图标」开关。
- **预期**：
  - 长中文/英文名通过压缩或字距调整落在卡片内，不溢出卡片边界、不被裁切。
  - 开启图标后，火车站/机场站名前出现对应图标，图标与文字基线对齐；关闭后图标消失。
  - SVG 中不出现文字重叠或图标压字。
- **失败时重点排查**：`src/components/RouteBadge.tsx`（`CurrentStationCardTextBlock`、`RouteZhNameRow`）、`src/badge/route/text.ts`、`src/badge/common/canvas.ts`。

---

## 7. 预览输出选择

### E1 默认全选三张输出
**验证方式：自动化**

- **前置**：无痕会话；桌面视口。
- **操作**：打开页面，观察三张预览卡右上角勾选框。
- **预期**：
  - 「当前站吊板」「方向吊板」「线路图吊板」三张卡片的勾选框默认全部勾选。
  - 勾选框有可访问名称（`选择当前站吊板` 等），可键盘聚焦与切换。
  - 勾选框不与卡片标题重叠（标题过长时省略而不盖住勾选框）。
- **失败时重点排查**：`src/AppCarbon.tsx`（`PreviewSelectionProvider` 初值、`CarbonBadgeCard`）、`src/styles/carbon-app.css`（`.carbon-badge-card__select`）。

### E2 取消勾选、按钮禁用与选择保持
**验证方式：自动化**

- **前置**：E1 已完成。
- **操作**：依次取消「方向吊板」「当前站吊板」，观察下载栏；再全部取消；然后在桌面切换 Tab、在移动切到第 4 步再切回。
- **预期**：
  - 取消勾选立即生效：打印按钮与「以格式下载」在无任何勾选时均为禁用态。
  - 部分勾选时，两个按钮可用，且下载 / 打印只处理勾选项数量（见 F5 / F6）。
  - 切换 Tab 或进入 / 离开第 4 步后勾选状态保持（不重置为全选）。
  - 刷新页面后勾选状态重置为全选（当前实现不持久化该状态，属预期）。
- **失败时重点排查**：`src/AppCarbon.tsx`（`PreviewSelectionContext`、`CarbonDownloadBar` 中 `fileCount === 0` 禁用条件）。

### E3 预览加载遮罩与骨架
**验证方式：人工（难以稳定复现，需在低性能设备或 CPU 节流下观察）**

- **前置**：桌面视口；已填充长线路（≥25 站）；DevTools Performance 面板开启 6× CPU 节流。
- **操作**：快速连续修改总长滑块的数值并立即释放；观察右栏。
- **预期**：
  - 重绘超过一帧时出现加载层（三张骨架卡），下一帧到达后消失。
  - 加载层不导致布局跳动；不遮挡顶栏与下载栏。
  - 加载期间不出现空白预览区或半张 SVG。
- **失败时重点排查**：`src/hooks/usePreviewLoadingOverlay.ts`、`src/AppCarbon.tsx`（`CarbonPreviewPane`）、`src/styles/carbon-app.css`（`.carbon-preview__loading`）。

---

## 8. 下载与打印

### F1 桌面下载栏位置与常驻
**验证方式：自动化**

- **前置**：桌面视口；任意步骤。
- **操作**：在三张 Tab 间切换，观察下载栏位置。
- **预期**：
  - 下载栏恒定显示，不随步骤切换出现 / 消失。
  - 定位为视口右下角浮层（固定定位），不随左栏滚动移动，也不遮挡右栏第三张卡片的关键内容。
  - 下载栏内顺序为：打印图标按钮（`打印所选吊板`）→「以格式下载」主按钮（带下载图标）。
- **失败时重点排查**：`src/AppCarbon.tsx`（`AppShell` 中 `{!isMobileLayout ? downloadBar : null}`）、`src/styles/carbon-app.css`（`.carbon-download-bar--floating` 与 `@media (min-width: 769px)` 段）。

### F2 移动端下载栏只在预览步骤出现（必须）
**验证方式：自动化（断言节点存在性 + 可见性）**

- **前置**：移动视口（建议 390×844）；无痕会话。
- **操作**：依次停留第 1、2、3 步；再切到第 4 步；再切回第 3 步。
- **预期**：
  - 第 1–3 步：页面中不存在下载栏（`carbon-download-bar` 未挂载，而不只是被隐藏）；打印按钮与「以格式下载」均不可见、不可聚焦、不可被 Tab 键命中。
  - 第 4 步：下载栏出现，定位为右下角悬浮，位于预览之后、不遮挡步骤导航按钮。
  - 从第 4 步切回第 3 步后下载栏再次消失。
  - 桌面端不出现该「按步骤显隐」的行为（对照 F1）。
- **失败时重点排查**：`src/AppCarbon.tsx`（`downloadBar={isMobileLayout ? downloadBar : null}` 与第 4 个 `TabPanel` 内 `{downloadBar}`）、`src/styles/carbon-app.css`（`.carbon-download-bar--floating`、`.carbon-mobile-preview`）。

### F3 单文件下载（SVG）
**验证方式：自动化（监听 download 事件并校验文件名 / 内容头）**

- **前置**：只勾选「当前站吊板」；桌面或移动第 4 步。
- **操作**：点击「以格式下载」→ 选择 `SVG`。
- **预期**：
  - 直接下载单文件，文件名 `current-station-badge.svg`（方向吊板为 `direction-badge.svg`，线路图吊板为 `route-badge.svg`）。
  - 文件可被浏览器独立打开，内容为完整 SVG，带项目注释与 800px 基准高度（按倍数换算）。
  - 不弹出压缩包、不出现多余文件。
- **失败时重点排查**：`src/AppCarbon.tsx`（`handleDownload` 的 `fileCount === 1` 分支）、`src/badgeExport.ts`（`downloadBadgeSvg`）、`previewOutputs` 中的 `fileName`。

### F4 单文件下载（PNG / JPEG / WebP）
**验证方式：半自动（下载产物需人工打开比对）**

- **前置**：F3 已完成；另在 Firefox 中重复一次。
- **操作**：分别以 `PNG`、`JPEG`、`WebP` 下载同一张卡片。
- **预期**：
  - 生成位图，扩展名分别为 `.png` / `.jpg`（JPEG 用 `jpg`）/ `.webp`；图像内容与预览一致、白底、无透明裁剪异常。
  - 图像高度等于 `800 × 放大倍数`（四舍五入后取整）；宽度按原始宽高比缩放。
  - 浏览器不支持 WebP 时（如部分 Firefox 构建），WebP 菜单项为禁用态且不可点击。
- **失败时重点排查**：`src/badgeExport.ts`（`downloadBadgeRaster`、`webpRasterExportSupported`）、`src/AppCarbon.tsx`（`badgeFormatOptions`、`outputFileExtension`）。

### F5 多选打包 ZIP
**验证方式：半自动**

- **前置**：勾选任意 2 张或 3 张输出。
- **操作**：以 `SVG` 下载一次；再以 `PNG` 下载一次。
- **预期**：
  - 生成单个 `njmetro-badges.zip`，内含与勾选数量一致的文件，文件名与 F3 一致（PNG 时为对应 `.png`）。
  - 勾选 2 张时不包含第 3 张。
  - 压缩包可正常解压，SVG 可打开、位图无损坏。
- **失败时重点排查**：`src/AppCarbon.tsx`（`handleDownload` 的多文件分支、动态 `import('jszip')`）、`src/badgeExport.ts`（`exportSvgToRasterBlob`、`triggerBlobDownload`）。

### F6 打印所选吊板
**验证方式：人工（需系统打印预览）**

- **前置**：勾选 2 张以上输出；桌面与移动各一次。
- **操作**：点击打印图标按钮，在打印预览中查看页数与内容。
- **预期**：
  - 打开系统打印对话框，页面数等于勾选数量，每页一张吊板，不包含页面 UI。
  - 页面方向 / 边距不裁切 SVG；白底、无页眉页脚残留项目文本。
  - 取消打印后原页面不受影响，不残留隐藏 iframe 或额外滚动条。
  - 存在字体缺失警告时先走 G4 的确认弹层。
- **失败时重点排查**：`src/AppCarbon.tsx`（`handlePrint`、`printSvgMarkup`）。

### F7 下载过程状态与防重复提交
**验证方式：半自动（CPU 节流 + 事件计数）**

- **前置**：勾选 3 张输出；DevTools 开启 6× CPU 节流；桌面视口。
- **操作**：点击「以格式下载」→ `PNG`，并在 1s 内连续点击按钮。
- **预期**：
  - 处理中按钮进入禁用态；处理超过 500ms 时右上角出现信息 Toast「正在准备下载」。
  - 文件开始下载后出现成功 Toast「下载已开始」，约 3s 自动消失；可手动关闭。
  - 连续点击不产生重复文件、不叠加多个 Toast。
  - Toast 不遮挡顶栏，移动端不遮挡下载栏按钮。
- **失败时重点排查**：`src/AppCarbon.tsx`（`isBusy`、`preparingTimerRef`、`markDownloadStarted`）、`src/styles/carbon-app.css`（`.carbon-download-toast`）。

### F8 下载放大倍数与导出尺寸
**验证方式：半自动（断言请求/产物的像素高度）**

- **前置**：桌面视口，位于第 3 步（显示与导出）。
- **操作**：在「下载放大倍数」中输入 `2`、清空、输入 `abc`、输入 `0`、输入 `1.5`，每次输入后下载一次 SVG 或 PNG。
- **预期**：
  - 合法值（`0.5` / `1` / `1.5` / `2` / `3` 或自定义正数）生效：导出高度 = `round(800 × 倍数)`。
  - 空值、非数字、`0` 或负数回退为 1（高度 800），不抛错、不产生 0 尺寸文件。
  - 该值不写入自动存档；刷新页面后回到 `1`。
  - 第 4 步（移动预览）中不出现倍数输入框（仅在第 3 步的「下载设置」里）。
- **失败时重点排查**：`src/AppCarbon.tsx`（`exportScaleDraft`、`parseExportScale`、`exportHeight`）、`src/badgeExport.ts`（`DEFAULT_EXPORT_HEIGHT`）。

### F9 导出失败路径
**验证方式：人工（需故障注入）**

- **前置**：可在 DevTools 中临时把某个预览容器的 `svg` 节点删除，或让 canvas 导出抛错。
- **操作**：删除某张已勾选卡片内的 `svg` 后执行下载 / 打印。
- **预期**：
  - 找不到对应 SVG 时不产生损坏文件；打印跳过该页；下载若得到空集合则操作静默结束，不抛未捕获异常（控制台无 `Uncaught`）。
  - 位图导出失败时出现 `alert('导出失败，请重试。')`，按钮恢复可用。
  - 操作结束后 `isBusy` 复位，可再次尝试。
- **失败时重点排查**：`src/AppCarbon.tsx`（`getSvgElement`、`handleDownload`、`handlePrint`、`finally` 分支）、`src/badgeExport.ts`。

---

## 9. 字体检测

### G1 正常路径（字体可用）
**验证方式：自动化（宿主已安装两款字体时；CI 需固定字体环境）**

- **前置**：宿主已安装「微软雅黑」与「方正黑体」；无 `?debug-missing-fonts` 参数；桌面视口。
- **操作**：打开页面，等待检测完成（约数百毫秒）；点击顶栏字体状态图标。
- **预期**：
  - 检测期间按钮可访问名称为「字体检测：检测中」，结果为卡片状态「正在检测」，列表 `aria-busy="true"`。
  - 完成后按钮可访问名称为「字体检测：正常」，图标为字体图标；Toggletip 内两张卡片分别显示「微软雅黑 / Microsoft YaHei：已检测到」「方正黑体 / FZHei-B01：已检测到」，状态标签为绿色。
  - 右栏不出现「字体检测未通过」警告条；下载 / 打印不弹字体确认弹层。
  - 中文名、字体族名、状态文本三者同时可见，不依赖颜色单独传达状态。
- **失败时重点排查**：`src/fontSignature.ts`（签名表与容差）、`src/AppCarbon.tsx`（`FontStatusProvider`、`FontDetectionList`）、`README.md` 的字体策略说明。

### G2 `?debug-missing-fonts=1` 强制缺失
**验证方式：自动化（仅 dev 构建）**

- **前置**：`npm run dev`（`import.meta.env.DEV` 为真）；使用 `http://localhost:5173/?debug-missing-fonts=1`。
- **操作**：打开页面等待检测完成；展开顶栏字体状态 Toggletip；观察右栏；执行一次下载。
- **预期**：
  - 控制台出现 `[font-signature] debug-missing-fonts=1: all target fonts are forced to be treated as missing.`。
  - 两项结果均为「未检测到」，标签为红色；顶栏图标进入警告态（`carbon-topbar__font-status--warning`），可访问名称为「字体检测：有异常」。
  - 右栏顶部出现低对比度警告条，标题「字体检测未通过」，正文列出两个字体族名。
  - 点击下载 / 打印时先弹出「字体可能缺失」确认弹层，正文列出未检测到的字体，按钮为「取消」+「仍要下载」/「仍要打印」；确认后继续执行，取消后不产生文件。
  - 去掉查询参数并刷新后恢复为正常检测结果。
  - 生产构建（`npm run build` + `npm run preview`）带该参数时应被忽略，仍按真实检测结果展示。
- **失败时重点排查**：`src/fontSignature.ts`（`shouldForceMissingFonts`）、`src/AppCarbon.tsx`（`requestExport`、`confirmFontWarning`）、`README.md`「调试：模拟字体缺失」。

### G3 移动端字体状态的可见性
**验证方式：半自动**

- **前置**：移动视口；带 `?debug-missing-fonts=1` 的 dev 页面。
- **操作**：观察顶栏；进入第 4 步；执行下载。
- **预期**：
  - 顶栏字体状态按钮在 ≤768px 隐藏（`display: none`），不得出现只有图标、点不到的残留按钮。
  - 第 4 步预览顶部仍显示「字体检测未通过」警告条。
  - 下载 / 打印仍会先弹字体确认弹层，弹层在移动端为全屏且按钮可点。
- **失败时重点排查**：`src/styles/carbon-app.css`（`.carbon-topbar__font-status` 的 ≤768 规则）、`src/AppCarbon.tsx`（`CarbonPreviewPane` 的警告条、`CarbonDownloadBar`）。

### G4 导出前的字体确认语义
**验证方式：自动化**

- **前置**：G2 已完成，处于缺失状态。
- **操作**：先取消一次；再触发并确认一次；再触发打印并确认。
- **预期**：
  - 取消后不产生下载文件、不打开打印对话框，弹层关闭且焦点回到触发按钮。
  - 确认后执行对应动作一次，不重复触发。
  - 弹层标题固定为「字体可能缺失」，不含「已安装」等与状态矛盾的文案。
- **失败时重点排查**：`src/AppCarbon.tsx`（`pendingExportAction`、`CarbonConfirmDialog`）、`src/AppCarbon.tsx` 中 `CarbonDialog` 的焦点与关闭逻辑。

---

## 10. 新建 / YAML 导入 / 线路填充确认

### H1 新建确认与清空
**验证方式：自动化**

- **前置**：已有站点与自定义参数；已产生若干撤销历史。
- **操作**：点击顶栏「新建」（移动端：更多 → 新建）。
- **预期**：
  - 弹出「确认新建」，正文说明会清空路线并覆盖自动存档、此操作无法撤销；按钮为「取消」+「新建」（危险色）。
  - 取消：状态、撤销历史、存档均不变。
  - 确认：站点清空、当前站为空、参数回到默认组合（线路编号默认值、默认色、方向、车型、显示选项），撤销 / 重做禁用（历史清空），自动存档被覆盖。
  - 弹层可用 Esc 关闭，关闭视为取消。
- **失败时重点排查**：`src/AppCarbon.tsx`（`newProjectConfirm`）、`src/hooks/useGeneratorWorkspaceActions.ts`（`confirmNewProject`、`applyRestoredState`）、`src/features/generatorSlice.ts`（`getEmptyGeneratorState`）。

### H2 YAML 导入：成功路径
**验证方式：自动化（fixture YAML）**

- **前置**：准备一个含 ≥3 站、含线路编号与颜色的合法 YAML；先手动改出与文件不同的当前状态。
- **操作**：顶栏「导入」→「从 YAML 文件导入…」，选择文件；在确认弹层点「继续」。
- **预期**：
  - 选择文件后立即弹出「确认导入 YAML」，正文说明将覆盖站点列表、线路编号、标识色、字体色与生成设置，并清空撤销历史。
  - 继续后：站点列表、当前站、线路编号、两种颜色、总长、方向等与文件一致；撤销 / 重做禁用；自动存档同步更新。
  - 再次选择同一个文件仍能触发（file input 每次使用后清空）。
  - 移动端入口：更多 → 从 YAML 文件导入…，行为一致。
- **失败时重点排查**：`src/hooks/useGeneratorWorkspaceActions.ts`（`handleYamlFileChange`、`confirmYamlStationImport`）、`src/stationListYaml.ts`、`src/features/generatorImport.ts`。

### H3 YAML 导入：失败路径
**验证方式：自动化（畸形 fixture）**

- **前置**：准备非 YAML、结构合法但缺字段、字段类型错误三类坏文件。
- **操作**：逐个导入。
- **预期**：
  - 三类都弹出「YAML 导入失败」，正文为具体原因，只有「知道了」一个按钮。
  - 关闭后当前站点列表与参数完全不变（不出现半套数据）。
  - 控制台无未捕获异常。
- **失败时重点排查**：`src/stationListYaml.ts`（`parseRailmapYaml` 的错误分支）、`src/hooks/useGeneratorWorkspaceActions.ts`（`applyYamlTextForImport`、`yamlImportError`）。

### H4 线路填充确认（内置线路）
**验证方式：自动化**

- **前置**：已有自定义站点；桌面顶栏搜索框可用（移动端搜索框在顶栏）。
- **操作**：在「搜索并导入线路」中输入 `1`，选择「1（现有线网）」；分别测试取消与替换；再测一条简办线路。
- **预期**：
  - 选中后立即弹出「确认替换站点列表」，正文含所选线路标签，说明会覆盖列表并清空撤销历史；按钮为「取消」+「替换」。
  - 取消：站点列表与历史不变。
  - 替换：站点列表变为该线路预设，线路编号 / 颜色随之更新，可撤销状态为禁用（历史清空），自动存档更新。
  - 选择框在填充后清空回占位符（不残留已选项）。
  - 拆分测试：移动端顶栏搜索框存在且可用；第 1 步内的说明段落存在。
- **失败时重点排查**：`src/AppCarbon.tsx`（`CarbonLineSearch`、`fillLineOptions`）、`src/hooks/useGeneratorWorkspaceActions.ts`（`requestBuiltinStationOverwrite`、`confirmBuiltinStationOverwrite`）、`src/builtinOpenedLineStations.ts`、`src/builtinJianbanLineStations.ts`。

### H5 「编组未定」提示
**验证方式：半自动**

- **前置**：确认存在被判定为「编组未定」的简办线路（如 16 / 18 号线）。
- **操作**：用该类线路执行一次线路填充并确认替换。
- **预期**：
  - 填充完成后额外弹出「编组未定」，正文说明「已填充站点但未更改车型」，只有一个「知道了」按钮。
  - 关闭后站点已填充、车型保持填充前的值。
  - 若某线路不属于该集合，则不出现该提示。
- **失败时重点排查**：`src/njmetroLineTrainTypes.ts`（`isUndeterminedTrainTypeLineId`）、`src/hooks/useGeneratorWorkspaceActions.ts`、`src/AppCarbon.tsx`（`undeterminedTrainTypeNotice`）。

---

## 11. 站点添加菜单

### I1 菜单条目与顺序
**验证方式：自动化**

- **前置**：第 1 步（站点列表）；桌面与移动各一次。
- **操作**：点击 Tab 行右侧「添加站点」图标按钮。
- **预期**：
  - 菜单弹出并锚定在按钮下方；按钮 `aria-haspopup="menu"`、`aria-expanded` 随开合变化。
  - 菜单项顺序为：添加到当前站前 / 添加到当前站后 / 分隔线 / 添加到开头 / 添加到结尾。
  - 点击任一菜单项后菜单关闭并立即执行；点击空白处或 Esc 关闭且不插入。
  - 菜单不超出视口左右边界（窄屏时被 clamp）。
- **失败时重点排查**：`src/AppCarbon.tsx`（`StationAddMenu`、`Menu` 的 `x/y` 计算）、`src/styles/carbon-app.css`（`.carbon-tab-actions`）。

### I2 插入语义（前 / 后 / 首 / 尾）
**验证方式：自动化**

- **前置**：≥4 站，当前站为第 3 站。
- **操作**：依次执行四种插入；每次插入后检查列表顺序与当前站。
- **预期**：
  - 添加到当前站前：新站落在第 3 站之前；添加到当前站后：新站落在第 3 站之后。
  - 添加到开头 / 结尾：分别为列表首位 / 末位。
  - 四种情况均以空字段新建站，且插入后当前站变为新站（表格高亮随之移动）。
  - 列表显示名称为「未命名」（中文名为空时）。
  - 若通过非 localhost 的 HTTP 地址（非安全上下文）访问，`crypto.randomUUID` 不可用会导致插入失败——这属于环境要求，不是通过标准；验收应在 `localhost` 或 HTTPS 下进行。
- **失败时重点排查**：`src/AppCarbon.tsx`（`insertStationRow`）、`src/features/generatorSlice.ts`（`insertStation` 的位置分支）。

### I3 空列表与右键菜单插入的一致性
**验证方式：自动化**

- **前置**：先执行一次「新建」得到空列表；再填充一条线路。
- **操作**：空列表时打开添加菜单选择「添加到当前站前」；填充后在某行右键 →「在前插入」/「在右插入」。
- **预期**：
  - 空列表时「前 / 后」插入退化为追加，站点正常出现并成为当前站，不报错。
  - 右键菜单中出现「在前插入」「在右插入」，行为与添加菜单一致（以该行为基准）。
  - 右键菜单位置在指针处且不超出视口；点外部关闭。
- **失败时重点排查**：`src/AppCarbon.tsx`（`CarbonStationTable` 的 `onContextMenu`、`Menu`）、`src/features/generatorSlice.ts`（`basisIndex === -1` 分支）。

---

## 12. 站点编辑、删除与批量操作

### J1 编辑弹层进入与焦点
**验证方式：自动化**

- **前置**：≥2 站。
- **操作**：点击某行「编辑」图标；观察弹层与焦点。
- **预期**：
  - 弹出「编辑换乘与类型」，展示中文名、英文名、站点类型、换乘线路区。
  - 打开时焦点进入弹层内的首个目标控件（站点类型下拉），Esc 只关闭该弹层。
  - 弹层底部为「删除站点」（危险色）+「提交」（主色）。
  - 移动端弹层为全屏，内容可滚动，按钮可达。
- **失败时重点排查**：`src/AppCarbon.tsx`（`CarbonStationFormDialog`、`selectorPrimaryFocus`）、`src/styles/carbon-app.css`（`.carbon-dialog__container` 的 ≤768 规则）。

### J2 草稿隔离：编辑期间不写入状态
**验证方式：半自动**

- **前置**：J1 已打开弹层；右栏可见预览。
- **操作**：修改中文名与英文名，但不提交；同时观察右栏预览与站点表。
- **预期**：
  - 弹层输入变化时，站点表与三张预览保持不变（不实时联动）。
  - 撤销 / 重做按钮状态不因弹层内输入而变化。
  - 关闭弹层（提交）后一次性生效，表格与预览同时更新。
- **失败时重点排查**：`src/AppCarbon.tsx`（`CarbonStationFormDialog` 的 `patchDraft` 与 `handleSubmit`）、`src/hooks/useGeneratorDraftsContext.tsx`。

### J3 提交语义与撤销步数
**验证方式：半自动**

- **前置**：J2 已完成。
- **操作**：修改中文名与英文名后分别用「提交」、关闭图标、Esc、点击遮罩外部四种方式关闭；每次关闭后按一次撤销。
- **预期**：
  - 四种关闭方式都会提交草稿（当前实现没有「取消」语义）；若产品要求「取消不保存」，需先改实现，本条以现状为判定口径。
  - 一次撤销即可回到修改前的中文名 + 英文名（同一站点的连续更新在 800ms 窗口内合并为一步）。
  - 撤销后表格与预览同步回滚，弹层若已关闭则保持关闭。
- **失败时重点排查**：`src/AppCarbon.tsx`（`handleSubmit`、`handleStationMetaChange`、`CarbonDialog` 的 `onClose`）、`src/features/generatorUndoConfig.ts`（`updateStation` 的 baseKey）。

### J4 换乘线路增删与自动填色
**验证方式：自动化**

- **前置**：设置中「输入线路号后自动填充南京地铁线路色」为开（默认开）。
- **操作**：在编辑弹层中「添加换乘线路」，输入 `2`；再添加一条输入 `S1`；修改其中一条的标识色与字体色；删除一条。
- **预期**：
  - 新增换乘行默认编号为空、标识色灰色、字体色白色。
  - 输入已知线路号后标识色 / 字体色自动取南京地铁调色板值；未知编号保持原色。
  - 关闭弹层后，站点表的换乘徽章按线路色与字体色渲染，多个徽章可换行不挤压文字。
  - 删除换乘行后提交，徽章同步减少。
  - 关闭偏好开关后，输入线路号不再自动改色。
- **失败时重点排查**：`src/AppCarbon.tsx`（`updateTransferLine`、`normalizeTransferLines` 调用、`carbon-transfer-badge` 样式）、`src/njmetroLinePalette.ts`、`src/appPreferences.ts`。

### J5 单条删除确认
**验证方式：自动化**

- **前置**：≥3 站。
- **操作**：点击某行删除图标（或编辑弹层里的「删除站点」）；先取消，再确认。
- **预期**：
  - 弹出「确认删除站点」，正文包含该站中文名（未命名时用「该站点」措辞），按钮为「取消」+「删除」（危险色）。
  - 取消：站点保留，当前站不变。
  - 确认：该站消失；若删除的是当前站，当前站自动落到有效站点上；预览同步。
  - 一次撤销可恢复该站及其位置。
- **失败时重点排查**：`src/AppCarbon.tsx`（`pendingDeleteStation`、`deleteStationConfirm`）、`src/features/generatorSlice.ts`（`deleteStation`、`fallbackCurrentId`）。

### J6 批量选择与批量删除
**验证方式：半自动（注意撤销步数）**

- **前置**：≥5 站。
- **操作**：勾选 3 行 → 工具栏出现「已选择 3 项」→ 点「删除」→ 确认；随后连续撤销。
- **预期**：
  - 未选择时站点表工具栏不占高度；选择后工具栏出现，含「批量复制」「删除」「取消」与计数文案。
  - 全选表头复选框可选全部 / 取消全部，文案为「全选」/「取消全选」。
  - 确认弹层标题「确认批量删除站点」，正文含数量；取消不影响任何行。
  - 确认后 3 行同时消失；当前站若被删则自动修正。
  - 撤销：当前实现对每个站点各派发一次删除，因此需要逐步撤销才能全部恢复；若要求整体一步恢复，应先改 `handleBatchDelete` 的派发方式。
- **失败时重点排查**：`src/AppCarbon.tsx`（`CarbonStationTable` 的 `TableBatchActions`、`deleteStationConfirmBatch`、`StationTableHost.handleBatchDelete`）、`src/styles/carbon-app.css`（`.carbon-station-toolbar:not(:has(.cds--batch-actions--active))`）。

### J7 复制本站 / 粘贴
**验证方式：自动化**

- **前置**：≥4 站；某站已有中文名、英文名与换乘线路。
- **操作**：右键该行 →「复制本站」；再右键另一行 →「在前粘贴」；再试「在后粘贴」；另测勾选两行 →「批量复制」→ 粘贴。
- **预期**：
  - 未复制任何站点时，「在前粘贴」「在后粘贴」为禁用态。
  - 复制后粘贴产生副本（中文名、英文名、类型、换乘线路一致，站点 id 不同），位置符合「前 / 后」。
  - 批量复制多行粘贴时顺序与源顺序一致（「前」为升序插入，「后」为逆序派发以保证顺序正确）。
  - 副本不窃取当前站以外状态；刷新后剪贴缓冲区清空（内存态）。
- **失败时重点排查**：`src/AppCarbon.tsx`（`copiedStationsRef`、`duplicateStationRows`）。

### J8 站点类型设置（右键）
**验证方式：自动化**

- **前置**：J7 已完成。
- **操作**：右键某行 →「站点类型」分别选择「火车站」「机场」「无」；打开该站编辑弹层核对。
- **预期**：
  - 菜单中「无 / 火车站 / 机场」为单选组，当前值有选中态。
  - 选择后立即写回（一次撤销可回退），编辑弹层中的「站点类型」显示相同值。
  - 开启「在火车站或机场站名前添加图标」后，预览中该站名前出现对应图标。
- **失败时重点排查**：`src/AppCarbon.tsx`（`MenuItemRadioGroup`、`stationTypeOptions`、`onSetStationType`）、`src/features/generatorSlice.ts`（`updateStation`）、`src/components/RouteBadge.tsx`。

### J9 行选中高亮与表格可读性
**验证方式：半自动（断言 `aria-current`；视觉人工）**

- **前置**：≥5 站。
- **操作**：点击不同行；点击行内勾选框与编辑按钮；切到暗色模式再看一次。
- **预期**：
  - 点击行切换当前站，`aria-current="true"` 只出现在一行，背景为主题选中色。
  - 点击勾选框或行内按钮不改变当前站（事件被拦截）。
  - 中文名空值显示「未命名」；无换乘显示「—」；换乘徽章不换行压字。
  - 窄屏时表格可横向滚动，中文名列不被压缩到不可读。
- **失败时重点排查**：`src/AppCarbon.tsx`（行 `onClick` 的 `closest('input, label')` 判断、`aria-current`）、`src/styles/carbon-app.css`（`aria-current` 选中色、表格列宽）。

---

## 13. 撤销 / 重做

### K1 按钮可用态
**验证方式：自动化**

- **前置**：无痕会话。
- **操作**：观察初始按钮；做一次编辑；撤销；再做编辑后重做。
- **预期**：
  - 初始：撤销、重做均禁用（`disabled`，不可聚焦触发）。
  - 编辑后：撤销可用、重做禁用。
  - 撤销后：撤销可能变禁用（历史耗尽），重做可用。
  - 新编辑会清空重做栈，重做按钮回到禁用。
- **失败时重点排查**：`src/store.ts`、`src/hooks.ts`（`selectCanUndo` / `selectCanRedo`）、`src/AppCarbon.tsx`（顶栏按钮）。

### K2 快捷键与输入框豁免
**验证方式：自动化**

- **前置**：已产生可撤销的编辑。
- **操作**：在页面空白处按 `Ctrl+Z`、`Ctrl+Shift+Z`、`Ctrl+Y`（macOS 用 `Cmd`）；再把焦点放进线路编号输入框，重复上述快捷键。
- **预期**：
  - 空白处：撤销 / 重做执行，且不触发浏览器默认撤销。
  - 输入框内：不触发应用级撤销（保留浏览器原生文本撤销），也不改变输入框内容。
  - 无可撤销内容时按快捷键不报错、不改变界面。
- **失败时重点排查**：`src/AppCarbon.tsx`（`isEditingTextTarget`、全局 `keydown` effect、`handleUndoRedoShortcut`）。

### K3 连续输入合并为一步
**验证方式：半自动（计时）**

- **前置**：桌面视口；焦点在「线路编号」。
- **操作**：连续快速输入 `1234`（每次输入间隔 < 500ms），失焦；再逐字输入 `5678` 但每次间隔 > 1.5s；分别撤销。
- **预期**：
  - 快速输入：一次撤销回到输入前（同键 800ms 窗口内合并）。
  - 慢速输入：需要多次撤销才能逐个回退。
  - 撤销后输入框显示回滚后的值（不是残留草稿）。
- **失败时重点排查**：`src/features/generatorUndoConfig.ts`（`GENERATOR_UNDO_GROUP_MS`、`groupBy`）、`src/hooks/useDebouncedGeneratorField.ts`。

### K4 当前站切换不入历史
**验证方式：自动化**

- **前置**：≥4 站。
- **操作**：记录撤销可用状态；点击不同行切换当前站 3 次；再点撤销。
- **预期**：
  - 切换当前站不产生新的撤销步骤（`setCurrentStation` 被排除）。
  - 撤销后当前站仍为有效站点：若被撤销的编辑删除了当前站，当前站自动落到列表中仍存在的站点（不出现空当前站或失效 id）。
  - 撤销后表格高亮与三张预览同步更新。
- **失败时重点排查**：`src/store.ts`（`excludeAction(setCurrentStation.type)`）、`src/AppCarbon.tsx`（`applyHistoryNavigation`、`resolvePreferredCurrentStationId`）、`src/features/generatorSlice.ts`。

### K5 导入 / 新建后历史清空
**验证方式：自动化**

- **前置**：已有可撤销历史。
- **操作**：分别执行一次「新建」确认、一次 YAML 导入确认、一次线路填充确认。
- **预期**：
  - 三种操作完成后撤销 / 重做均为禁用（`clearHistory`）。
  - 撤销 / 重做不会把状态带回导入前（不会“半恢复”）；若出现，说明历史未清空。
- **失败时重点排查**：`src/hooks/useGeneratorWorkspaceActions.ts`（`applyRestoredState` 中的 `UndoActionCreators.clearHistory`）。

### K6 撤销与草稿控件同步
**验证方式：自动化**

- **前置**：第 3 步（显示与导出）可见总长滑块与数值输入。
- **操作**：拖动总长滑块到明显不同值并释放；点撤销两次。
- **预期**：
  - 撤销后滑块位置与数字输入框同步回退到历史值，不出现「滑块已回退、输入框仍显示旧草稿」。
  - 撤销后再输入不会把旧草稿当成新编辑提交。
- **失败时重点排查**：`src/AppCarbon.tsx`（`queueMicrotask` 中的 `syncControlDraftsFromGenerator`）、`src/hooks/useGeneratorControlDrafts.ts`、`src/hooks/useDebouncedGeneratorField.ts`（`dirtyRef`、`resetFromCommitted`）。

---

## 14. 线路参数（第 2 步）

### L1 线路编号草稿
**验证方式：自动化**

- **前置**：第 2 步；无痕会话。
- **操作**：输入 `s 1 `（含空格与小写），不立即失焦；等待 300ms；再按 Tab 失焦；最后清空输入框。
- **预期**：
  - 输入即时归一化为大写去空格（显示 `S1`）；约 160ms 后提交，预览线路号随之更新。
  - 失焦立即提交，不必等待防抖。
  - 清空后提交为空串，预览线路号区为空/占位，不报错。
  - 撤销一次回到上一有效值。
- **失败时重点排查**：`src/hooks/useGeneratorControlDrafts.ts`、`src/hooks/useDebouncedGeneratorField.ts`（`normalizeLineIdDraft`、`CONTROL_DEBOUNCE_MS`）、`src/features/generatorSlice.ts`（`setLineId`）。

### L2 标识色 / 字体色选择器与自动填色
**验证方式：半自动**

- **前置**：第 2 步；设置中自动填色开关先开后关各测一次。
- **操作**：点击「标识色」色块打开取色器，拖动色相后关闭；再通过预设色板选一个颜色；重复检查「字体色」；最后修改线路编号为已知线路（如 `3`）。
- **预期**：
  - 取色器以浮层出现在字段下方，包含色板、色相条、预设色与「关闭」按钮；点击外部或 Esc 关闭并提交。
  - 提交后字段显示新 hex（大写），预览线路号方块底色 / 字色同步。
  - 最近使用颜色写入本地存储并在下次打开时出现在预设区（最多 8 个）。
  - 自动填色开启时，输入已知线路号会覆盖两种颜色；关闭时保持手选值。
  - 选择器不超出视口，窄屏下宽度不溢出。
- **失败时重点排查**：`src/AppCarbon.tsx`（`ColorPickerField`、`LineColorPair`）、`src/appPreferences.ts`、`src/features/generatorSlice.ts`（`setLineId` 的填色副作用）。

### L3 列车行进方向
**验证方式：自动化**

- **前置**：≥5 站，当前站居中。
- **操作**：把「列车行进方向」从「左」改为「右」；再改回。
- **预期**：
  - 线路图吊板中箭头方向、已走区间着色的方向随之翻转；终点站标识移到另一端。
  - 方向吊板中的目标站相应变化。
  - 一次撤销即可回退。
- **失败时重点排查**：`src/AppCarbon.tsx`（方向 `Dropdown`）、`src/components/RouteBadge.tsx`、`src/components/DirectionBadge.tsx`。

### L4 贯通运营启用与内联编辑
**验证方式：自动化**

- **前置**：≥4 站；第 2 步。
- **操作**：勾选「启用贯通运营」；修改第 1 段线路编号并失焦；增删接续段与接续站；取消勾选。
- **预期**：
  - 站点数 < 3 时复选框禁用，并显示「至少需要三个站点才能启用贯通运营。」。
  - 启用后内联出现提示「按站序从首站到末站排列各段；相邻段之间选择接续站。」、每段卡片（段号输入 + 接续站下拉）、「添加一段」按钮。
  - 段号失焦提交；接续站选择立即提交；段数为 3 段以上时最后一段出现「删除此段」，删除后恢复为 2 段且按钮消失。
  - 取消勾选：贯通配置清空，预览回到非贯通版式，第 3 步的「接续标志距离系数」字段消失。
- **失败时重点排查**：`src/AppCarbon.tsx`（`setThroughEnabled`、`CarbonThroughRunningEditor`）、`src/features/throughRunning.ts`、`src/features/generatorSlice.ts`（`setThroughRunning`）。

### L5 非法贯通草稿不写入
**验证方式：自动化**

- **前置**：L4 已启用贯通。
- **操作**：把第 1 段线路编号清空；把接续站换成与相邻段冲突的站点（若可构造）；观察提示与预览。
- **预期**：
  - 出现 `role="alert"` 的错误文案，说明具体原因。
  - 非法草稿只体现在输入框，不写入状态：预览维持上一次有效配置，不出现断裂/重叠版式。
  - 修正为合法值后错误消失并提交。
- **失败时重点排查**：`src/features/throughRunning.ts`（`validateThroughRunning`）、`src/AppCarbon.tsx`（`commit` 的 error 分支）、`src/features/generatorSlice.ts`（`normalizeThroughRunning`）。

---

## 15. 显示与导出（第 3 步）

### M1 运行线总长草稿
**验证方式：自动化**

- **前置**：第 3 步；≥5 站。
- **操作**：用滑块拖到新值并释放；在数字输入框输入 `99999` 后按回车；输入非数字字符；清空。
- **预期**：
  - 拖动过程中预览按节奏更新，释放后提交；范围 0–10000，步长 50；超范围被钳制到 10000。
  - 数字输入只接受数字，非数字被过滤；回车 / 失焦 / `keyup` 提交。
  - 清空按 0 提交；单位为 px 的辅助文案存在。
  - 撤销可回退到上一值（见 K6）。
- **失败时重点排查**：`src/AppCarbon.tsx`（`TotalLengthField`、`useGeneratorControlDrafts` 的 `transformInput`）、`src/hooks/useDebouncedGeneratorField.ts`（`parseTotalLengthDraft`）。

### M2 吊板车型与总长联动
**验证方式：半自动**

- **前置**：记录当前总长值。
- **操作**：依次切换「吊板车型」的四个选项；每次切回。
- **预期**：
  - 预览画布尺寸变化（吊板长度变化），线路图版式按新画布重排。
  - 切换车型会按画布宽度差调整总长（数值可能随之改变），这属于预期联动；刷新后组合保持（自动存档）。
  - 车型切换可撤销。
- **失败时重点排查**：`src/badge/common/canvas.ts`、`src/features/generatorSlice.ts`（`setTrainType`）、`src/AppCarbon.tsx`（车型 `Dropdown`）。

### M3 接续标志距离系数
**验证方式：半自动**

- **前置**：L4 已启用贯通（否则该字段不显示）。
- **操作**：输入 `1.5` 后失焦；输入 `0`、`abc`、`-2`；按回车提交。
- **预期**：
  - 只在贯通启用时出现，标签为「接续标志距离系数」，辅助文案「1 = 默认距离」。
  - 合法正数按系数换算提交，预览中接续标志位置随之改变。
  - 非法值（`0`、非数字、负数）失焦后回填为当前有效系数，不写入状态。
  - 撤销可回退。
- **失败时重点排查**：`src/AppCarbon.tsx`（`ThroughMarkerScaleField`、`formatThroughIconScale`）、`src/badge/route/layout.ts`（`DEFAULT_THROUGH_ICON_HEIGHT`）。

### M4 下载放大倍数（第 3 步入口）
**验证方式：半自动**

- **前置**：第 3 步「下载设置」。
- **操作**：展开下拉，检查选项；输入自定义值 `2` 后按 Enter。
- **预期**：
  - 可选项为 0.5 / 1 / 1.5 / 2 / 3，并允许自定义值；辅助文案「原始高度为800，影响下载图片尺寸」。
  - 自定义值立即生效（不做防抖），与 F8 的导出尺寸一致。
  - 输入框与下拉面板不超出视口（`autoAlign`）。
- **失败时重点排查**：`src/AppCarbon.tsx`（`exportScaleOptions`、`ComboBox` 的 `allowCustomValue`）。

### M5 显示选项三项
**验证方式：自动化**

- **前置**：≥4 站，含一个换乘中间站与一个火车站/机场站。
- **操作**：依次切换「在火车站或机场站名前添加图标」「非当前换乘中间站使用胶囊标记」「反转首站上下」。
- **预期**：
  - 三项各自独立生效，预览与导出同步变化。
  - 图标项带辅助文案「不支持导出 SVG」；勾选后导出的 SVG 中确实不带图标（与文案一致）。
  - 每项可撤销；刷新后保持（自动存档）。
  - 关闭所有项后回到默认版式，无残留样式。
- **失败时重点排查**：`src/AppCarbon.tsx`（`CheckboxGroup`）、`src/features/generatorSlice.ts`、`src/components/RouteBadge.tsx`。

---

## 16. 暗色模式

### N1 吊板不受主题影响
**验证方式：半自动（取色断言 + 人工观感）**

- **前置**：任意线路数据；桌面视口。
- **操作**：在浅色 / 深色下分别观察三张预览卡，并各导出一次。
- **预期**：
  - 三张吊板始终为白底、产品色（线路色、文字黑/白），不被站点主题染色。
  - 卡片外壳（边框、背景）随主题变化，但 SVG 本体不变。
  - 暗色下 SVG 边缘无透出深色底导致的“白底缺角”。
- **失败时重点排查**：`src/styles/carbon-app.css`（`.carbon-badge-preview svg.badge-svg`）、`src/components/*Badge.tsx` 中的固定色值。

### N2 表格与选中态可读性
**验证方式：人工**

- **前置**：≥10 站，含多枚换乘徽章。
- **操作**：暗色下观察站点表、批量工具栏、工具栏吸顶、空态、行悬停与选中。
- **预期**：
  - 表头 / 单元格 / 分隔线对比度可读，不出现浅色残留背景条。
  - 当前站行选中色在暗色下有足够对比，且悬停时仍有区分。
  - 换乘徽章底色 = 线路色、字色 = 线路字色，在暗色下同样成立（不跟随主题反转）。
  - 批量工具栏出现 / 消失不导致表格高度跳变。
- **失败时重点排查**：`src/styles/carbon-app.css`（`.carbon-station-table`、`aria-current` 选中色、`--cds-layer-selected*` 使用处）。

### N3 浮层与表单控件主题一致
**验证方式：人工**

- **前置**：暗色模式。
- **操作**：依次打开编辑弹层、确认弹层、取色器、字体 Toggletip、导入菜单、移动端「更多 / 设置」面板、Toast；操作下拉、复选框、滑块、文本输入。
- **预期**：
  - 所有浮层背景 / 文本 / 边框与页面同属一个主题，无“白底黑字浮层”。
  - 取色器内部（第三方 SketchPicker）背景被覆盖为主题色，文字可读。
  - 焦点轮廓（focus ring）在两种主题下均清晰可见。
  - 弹层遮罩层在暗色下仍能区分层级。
- **失败时重点排查**：`index.html`、`src/hooks/useThemeMode.ts`、`src/styles/carbon-app.css`（`.carbon-color-popover`、`.carbon-font-toggletip`、`.carbon-dialog`）、`src/hooks/useThemeMode.ts`。

### N4 主题持久化与系统偏好
**验证方式：自动化**

- **前置**：清空 `site-theme`。
- **操作**：切换主题 → 刷新 → 检查 `site-theme`；清空该键后切换系统偏好 → 刷新。
- **预期**：
  - 手选主题写入 `site-theme`，刷新后保持，且不再被系统偏好覆盖。
  - 无记忆值时跟随系统偏好；系统偏好为 dark 时稳定后为深色。
  - `html` 上的主题类与 `color-scheme` 始终成对一致（`light`+`cds--g10` 或 `dark`+`cds--g100`）。
- **失败时重点排查**：`src/hooks/useThemeMode.ts`（`getInitialThemeMode`）、`index.html`。

---

## 17. 自动化落地建议

### 17.1 可直接自动化（Playwright 建议）

A1、A4、B1、B2、B4、D1、E1、E2、F1、F2、F3、G1、G2、G4、H1、H2、H3、H4、I1、I2、I3、J1、J4、J5、J7、J8、K1、K2、K4、K5、K6、L1、L3、L4、L5、M1、M5、N4。

建议定位策略（实现中已具备的稳定锚点）：

- 顶栏按钮：`aria-label`（`新建` / `导入` / `导出` / `撤销` / `重做` / `设置` / `关于本生成器` / `更多` / `切换到深色模式`）。
- Tabs：`aria-label="编辑步骤"` 内的 `IconTab` 文本。
- 预览卡容器 id：`carbon-preview-current`、`carbon-preview-direction`、`carbon-preview-route`；勾选框 id 为对应 `<id>-selected`。
- 弹层：优先按标题文本断言（`确认新建` / `确认导入 YAML` / `确认替换站点列表` / `编辑换乘与类型` / `确认删除站点` / `确认批量删除站点` / `字体可能缺失`），避免依赖 Carbon 内部类名。
- 存储键与调试参数：`njmetro-railmap-current-workspace-v1`、`site-theme`、`njmetro-railmap-preferences`、`?debug-missing-fonts=1`。
- 下载断言：拦截 `download` 事件，校验建议文件名（`current-station-badge.svg` 等）与 `njmetro-badges.zip`。

### 17.2 半自动（脚本做断言，人做观感）

A2、A3、B3、C1、C2、D2、D3、F4、F5、F7、F8、G3、H5、J2、J3、J6、J9、K3、M2、M3、M4、N1。

这类条目通常需要「像素尺寸 / 断言 + 视觉确认」或依赖时序，建议在自动化脚本里保留硬性断言（元素存在性、数值、高度、禁用态），把颜色偏差、排版微调留给人工。

### 17.3 必须人工

C3、D4、E3、F6、F9、N2、N3。

打印对话框、故障注入、长文本排版、暗色对比度这类无法在无头环境稳定判定的项，必须人工执行并在验收记录中写明浏览器与版本。

### 17.4 与现有测试的关系

仓库现有 Vitest 单测覆盖纯逻辑（`src/features/generatorSlice.test.ts`、`src/features/generatorImport.test.ts`、`src/stationListYaml.test.ts`、`src/features/throughRunning.test.ts`、`src/hooks/useDebouncedGeneratorField.test.ts`、`src/features/generatorUndoConfig.test.ts` 等），可作为「数据层」回归；本篇条目属 UI 层，需要额外引入端到端框架（当前仓库未配置 E2E）。

---

## 18. 冒烟最小集（8 条）

正式验收前跑这 8 条；任一条失败即视为本轮不可发布。

| # | 对应条目 | 一句话检查 |
| --- | --- | --- |
| 1 | A1 | 冷启动无控制台错误，桌面三 Tab / 移动四 Tab，空态文案可见 |
| 2 | A3 + A4 | 切主题与刷新后主题、存档均正确恢复 |
| 3 | B2 + F2 | 移动第 4 步有预览与下载栏；第 1–3 步下载栏不存在 |
| 4 | C1 | 移动端只有一个纵向滚动条，站点表可横向滚动 |
| 5 | D1 | 点击行后线路图当前站卡片与高亮同步 |
| 6 | E1 + E2 | 默认全选，全部取消后下载 / 打印均禁用 |
| 7 | F3 | 单张 SVG 下载文件名与内容正确 |
| 8 | G2 + G4 | `?debug-missing-fonts=1` 下警告条、警告态、导出确认弹层全链路成立 |

补充可选检查（不计入冒烟集）：H4 线路填充确认 + 历史清空、K2 撤销快捷键、N4 主题持久化。

---

## 19. 附录

### 19.1 关键源码索引

| 关注点 | 文件 |
| --- | --- |
| 应用骨架、顶栏、Tabs、预览、下载栏、弹层 | `src/AppCarbon.tsx` |
| 主题初始化 | `src/hooks/useThemeMode.ts`、`index.html` |
| 布局 / 断点 / 滚动 / 下载栏样式 | `src/styles/carbon-app.css`、`src/styles/carbon.scss` |
| 线路参数草稿与防抖 | `src/hooks/useGeneratorControlDrafts.ts`、`src/hooks/useDebouncedGeneratorField.ts`、`src/hooks/useGeneratorDraftsContext.tsx` |
| 撤销 / 重做 | `src/store.ts`、`src/features/generatorUndoConfig.ts` |
| 自动存档 | `src/features/workspacePersistence.ts` |
| 新建 / 导入 / 填充 | `src/hooks/useGeneratorWorkspaceActions.ts`、`src/features/generatorImport.ts`、`src/stationListYaml.ts` |
| 生成状态与联动 | `src/features/generatorSlice.ts` |
| 字体检测 | `src/fontSignature.ts` |
| 导出与打印 | `src/badgeExport.ts`（`printSvgMarkup` 在 `src/AppCarbon.tsx`） |
| 三张吊板 | `src/components/CurrentStationBadge.tsx`、`DirectionBadge.tsx`、`RouteBadge.tsx`、`src/badge/route/layout.ts`、`src/badge/common/canvas.ts` |
| 偏好与调色板 | `src/appPreferences.ts`、`src/njmetroLinePalette.ts`、`src/jianbanLineColors.ts` |

### 19.2 已知边界（验收时按此口径判定，不当成通过标准）

- 移动端下载栏只在第 4 步「预览」出现，桌面端常驻（F2 为准）。
- 顶栏字体状态按钮在 ≤768px 隐藏；字体警告条与导出确认在移动端仍必须生效（G3）。
- Carbon 版不集成浏览器返回键关闭弹层：返回键走浏览器自身历史，验收不以「返回关闭弹层」为预期。
- `index.html` 静态声明浅色首帧；深色偏好下允许一次浅色首帧，判定见 A2。
- 站点编辑弹层没有「取消」语义，关闭即提交（J3 已写明；如产品口径变更需先改实现）。
- 空态文案提到「顶栏」的添加站点入口，实际入口位于第 1 步 Tab 行右侧；文案与位置不一致时记录为文案问题，不判为功能失败。


### 19.3 仅开发环境的调试 URL

以下参数仅在 `import.meta.env.DEV` 下生效，用于验收诊断路径：

| URL | 用途 |
|---|---|
| `/?debug=workspace-invalid` | 模拟损坏的工作区数据，触发 P1.3 诊断弹层与下载 |
| `/?debug=svg-missing-target` | 在 RouteBadge 注入一个缺失 target，触发 P2.6 诊断弹层 |
| `/?debug=svg-cycle` | 在 RouteBadge 注入一个双节点依赖环，触发 P2.9 诊断弹层 |

正常验收不得带 `debug` 参数。调试锚点不会进入生产行为。

