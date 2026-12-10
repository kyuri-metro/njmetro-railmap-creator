# 迁移至 Carbon Design System：可行性评估与重构方案

> 评估对象：`njmetro-railmap-creator@0.4.2`（React 19.2 / Vite 7.1 / TypeScript 5.9）
> 评估日期：2026-11-16
> 评估范围：`src/App.tsx` 及全部主 UI 组件、样式、弹层/菜单基础设施、构建与测试配置
> 结论口径：**技术可行，但“一次性全量替换”性价比低。推荐“Carbon 内核 + 现有外壳”的分阶段方案，先做 1–2 天 Spike 验证 6 个假设，再承诺排期。**

---

## 0. 一页结论

| 问题 | 结论 |
| --- | --- |
| 能不能迁？ | 能。Carbon React 11（`@carbon/react@1.120.0`）的 peerDependencies 明确支持 React 19；Vite 7 消费预计可用（需 Spike 验证），需新增 `sass` 与 SCSS 构建 |
| 该不该全量迁？ | **不建议一次性全量**。现有 `@umamichi-ui` 设计系统已包化、17 个弹层各有行为契约、无任何 UI 测试；全量替换会同时承担视觉、交互、包体积三类回归 |
| 推荐路径 | **B：Carbon 内核 + 现有外壳**——保留顶栏/布局/全屏弹层/移动端 ActionSheet/主题 token/吊板 SVG，只在表单控件、按钮、表格、菜单、通知层引入 Carbon |
| 推荐范围 | 48 个 `<button>`、5 个 `<select>`、19 个 `<input>`（6 checkbox / 3 color / 3 number / 1 range）、2 个表格、9 处浮动菜单、3 处 `window.alert` |
| 主要代价 | Carbon 预编译全量 CSS 实测 **1,385,748 B**（minify 后 1,191,227 B，未 gzip），项目当前 CSS 仅 **67,145 B**；必须按组件引入并设预算门禁 |
| 主要风险 | 弹层行为（浏览器返回键、Esc 分层、焦点、滚动锁）、Carbon reset 与现有 `@layer` 冲突、IBM Plex 与中文 UI 字体栈冲突、移动端全屏弹层退化 |
| 工作量 | B ≈ **11–14 人日**（不含可选外壳改造）；A ≈ **20–30 人日**；使用 DeepSeek Harness 辅助可压缩实现时间，但视觉与行为验收不可省 |
| 先决条件 | 补 UI 测试/截图基线；配置 carbon-mcp 或以本地 `node_modules/@carbon/react/**/*.d.ts` + `tsc` 作为 API 权威；修复现有 ESLint error |

---

## 1. 评估方法

### 1.1 代码侧

通读了：

- `src/App.tsx`（552 行）与 `src/components/` 下 29 个组件文件（其中 `RouteBadge`/`DirectionBadge`/`svgPositioning` 为 SVG 生成器，合计约 1.6k 行）
- 7 个 UI 相关 hook（`useGeneratorWorkspaceActions`、`useGeneratorControlDrafts`、`useDebouncedGeneratorField`、`useThemeMode`、`usePreviewLoadingOverlay`、`useLineThemePalette`、`useIframeToolMessages`）
- `src/styles/` 全部 6 个 CSS（1,310 行）、`src/styles.css`、`main.tsx`
- `package.json`、`vite.config.ts`、`wrangler.jsonc`、`tsconfig.app.json`、`eslint.config.js`、`vitest.config.ts`
- `@umamichi-ui/common-css@0.22.0`、`@umamichi-ui/common-components@0.4.6` 的 `.d.ts` 与实际实现（overlay/dialog/menu/presence）
- 构建产物 `dist/assets` 体积

### 1.2 Carbon 侧（以发布包为准，不依赖记忆）

- npm registry：`@carbon/react@1.120.0` 的 peerDependencies、dependencies、unpackedSize、postinstall
- 发布包源码/类型：`Theme`、`Modal`、`ComposedModal`、`Menu`、`MenuButton`、`Button`、`IconButton`、`TextArea`、`Table`、`TableRow`、`UIShell/Header`、`OverflowMenu`
- `@carbon/styles@1.119.0`：`index.scss`、`_config.scss`、`_reset.scss`、`scss/type/_index.scss`
- 编译后 CSS 体积：jsDelivr flat API 实测

### 1.3 本地实测

| 检查 | 结果 |
| --- | --- |
| `tsc -b` | 通过（exit 0） |
| ESLint | **1 error + 6 warnings**：`src/features/generatorUndoConfig.test.ts:70` `prefer-const`；其余为 react-refresh/exhaustive-deps 警告 |
| Vitest | **在本次 DSH 沙箱内无法启动**：esbuild 子进程 `spawn EPERM`（沙箱禁止命名管道），非项目缺陷；需普通终端或 CI |
| `npm view` / 安装 | 沙箱内 npm cache 越界 `EPERM`；需 `npm_config_cache` 指向工作区或 full-access 审批 |
| 依赖现状 | `sass` 未安装、`@carbon/*` 未安装 |

### 1.4 事实分级

本文所有“已核验”结论均来自发布包源码/类型、registry 元数据或本仓库实测；估算值单独标注；无法在当前环境验证的列入 §10.3，作为 Spike 的验收项。

---

## 2. 现状盘点

### 2.1 技术栈

| 项 | 值 |
| --- | --- |
| UI 框架 | React 19.2 + Redux Toolkit + redux-undo |
| 构建 | Vite 7.1 + `@vitejs/plugin-react` + `@cloudflare/vite-plugin` |
| 部署 | Cloudflare Workers 静态资源（`assets.not_found_handling: single-page-application`），无 SSR |
| 样式 | `@umamichi-ui/common-css`（token/reset/forms/primitives）+ 6 个本地 CSS（纯 CSS，无预处理器） |
| 组件基础 | `@umamichi-ui/common-components` 的 overlay/dialog/menu/presence/icons |
| 动效 | `@umamichi-ui/windows-phone-motion`（仅 tokens/easing）、`@umamichi-ui/chromatic-fringe`（命令式挂载） |
| 测试 | Vitest 4，`environment: 'node'`，仅 `src/**/*.test.ts`，**12 个测试文件、0 个组件/UI 测试** |

### 2.2 UI 组成与职责

| 文件 | 行数（非空） | 职责 | 迁移批次 |
| --- | ---: | --- | --- |
| `src/App.tsx` | 492 | 状态编排、快捷键、模块组合 | 贯穿 |
| `AppTopbar.tsx` | 302 | 顶栏、标题/Beta、文件命令、主题、移动端更多 | 批次 5（可选） |
| `AppConfirmOverlays.tsx` | 238 | 8 个确认/提示/示例弹层 | 批次 3 |
| `StationTable.tsx` | 460 | 可编辑站点表、右键菜单、插入/反转/删除 | 批次 4 |
| `GeneratorSettingsPanel.tsx` | 203 | 生成设置表单（文本/下拉/复选/颜色/按钮） | 批次 1 |
| `StationFormModal.tsx` | 204 | 站点类型 + 换乘线路编辑 | 批次 2 |
| `ThroughRunningModal.tsx` | 178 | 贯通运营分段编辑 | 批次 3 |
| `SettingsDialog.tsx` | 123 | 自动保存设置 | 批次 3 |
| `BadgeDownloadDialog.tsx` | 137 | 导出格式/高度/署名确认 | 批次 3 |
| `AutosaveListDialog.tsx` | 67 | 自动保存列表 | 批次 3 |
| `KyuriRmgToolModal.tsx` | 108 | iframe 工具弹层 | 批次 3 |
| `KyuriMetroStudioToolModal.tsx` | 74 | iframe 工具弹层 | 批次 3 |
| `DownloadableBadgeCard.tsx` | 125 | 预览卡 + 下载 + 缩放弹层 | 批次 6（仅 chrome） |
| `FillStationsByLineMenu.tsx` | 82 | 按线路填充菜单 | 批次 5 |
| `StationYamlIoMenus.tsx` | 100 | 导入/导出菜单 | 批次 5 |
| `FontDetectionHubTiles.tsx` | 78 | 字体检测翻转卡片 | 不迁移 |
| `RouteBadge` / `DirectionBadge` / `CurrentStationBadge` / `svgPositioning` | 1,478 | 吊板 SVG 生成（产品输出） | **不迁移** |
| 其余小图标/触发器 | ~180 | 图标、下载触发、提示叠层 | 随批次 |

### 2.3 现有设计系统与行为契约

**设计系统**：`@umamichi-ui/common-css` 用 CSS Cascade Layers 组织 token（`@layer umamichi-tokens` 等），主题通过 `html.dark` / `html.light` 切换；`@umamichi-ui/common-components` 提供弹层栈、全屏弹层、确认框、浮动菜单、移动端 ActionSheet。

**必须保留的行为契约**（迁移中任何一条被破坏都算回归）：

1. `Ctrl/Cmd+Z` / `Ctrl/Cmd+Shift+Z` / `Ctrl/Cmd+Y` 撤销重做，输入框内不触发
2. Esc **只关闭最上层**弹层；关闭后焦点回到触发元素
3. 浏览器**返回键关闭最上层弹层**（`pushOverlayHistoryState` + `popstate`）
4. 弹层打开时冻结背景滚动且不产生横向滚动条位移（`usePreservedScrollbar`）
5. 移动端 `<721px` 弹层为**全屏滑入**，带返回/关闭两个按钮
6. 站点名输入：IME 合成期间不提交、Enter 失焦提交、Esc 还原、自动增高
7. 表格行右键菜单：视口边缘翻转、滚动/缩放即关闭、Esc 关闭
8. 主题记忆（`localStorage: site-theme`）与切换过渡锁
9. 有未保存修改时 `beforeunload` 提示；导出/自动保存恢复有豁免逻辑
10. 字体检测卡片的 3D 翻转与 `prefers-reduced-motion` 降级

### 2.4 量化基线

| 指标 | 当前值 |
| --- | ---: |
| `dist` 主 JS | 565,218 B |
| `dist` 主 CSS | 67,145 B |
| `src/styles` 行数 | 1,310 |
| TSX 非空行数 | ≈4,900（其中 SVG 生成器 ≈1.6k） |
| `<button>` | 48 |
| `<select>` / `<table>` | 5 / 2 |
| `<input>` | 19（checkbox 6、color 3、number 3、range 1、text 等 6） |
| 内联 `<svg>` 图标 | 18 |
| `OVERLAY_IDS` | 17 |
| `ConfirmDialogOverlay` / `FullscreenOverlay` 引用 | 24 / 18 |
| `FloatingMenu` / `MobileActionSheet` 引用 | 9 / 2 |
| `window.alert` | 3 |
| 引入 `@umamichi-ui/*` 的文件 | 17 |

---

## 3. Carbon 适配矩阵

判定：**直接** = API 语义基本一致；**需封装** = 需要适配层/样式/行为补丁；**不建议** = Carbon 无对应或迁移收益为负。

| 现有 UI | Carbon 对应 | 判定 | 关键注意点 |
| --- | --- | --- | --- |
| 顶栏 `header.app-topbar` | `Header` + `HeaderGlobalBar` | 需封装 | UI Shell 固定 48px 深色条；当前是浅色 56px + Beta 角标 + 文件命令 fieldset，改造面大于收益 |
| 页面标题/Beta 角标 | 无 | 不建议 | 纯品牌元素，保留 |
| 面板 `.panel` / `.panel-section` | `Tile` / `StructuredList` | 不建议 | 现有面板无卡片边框，改 Tile 会改变整页布局节奏；收益低 |
| 文本链接 | `Link` | 直接 | 外部链接 `target/rel` 保留 |
| 主/次/描边/危险按钮 | `Button`（`primary`/`secondary`/`tertiary`/`danger`） | 直接 | 尺寸：`lg` 48px、`md` 40px、`sm` 32px；当前按钮 34–38px，需选 `sm`（默认直角，圆角需另配） |
| 图标按钮 | `IconButton`（`label` 必填） | 直接 | `label` 同时作为 tooltip 与 `aria-labelledby`；当前 17 处 `aria-label` 可映射 |
| 文本输入 | `TextInput`（`labelText`、`id`） | 直接 | Carbon 用独立 `<label for>`；现有是 `<label>` 包裹，需要改结构 |
| 数字输入（总长/图标高度/导出高度） | `NumberInput`（可选）或 `TextInput`（推荐） | 需封装 | 现有是“文本框 + 输入过滤 + 防抖 + 失焦提交”；`NumberInput` 必填 `id`/`label`，`onChange(event, { value, direction })` 且 `type="text"` 时只在 blur 后格式化，未必贴合现有 draft 语义。建议先保留 `TextInput` + 原 hook |
| 下拉 | `Select` | 直接 | `Select` 支持 `disabled` option；`Dropdown` 是自定义弹层，非原生语义 |
| 复选框 | `Checkbox`（`labelText`） | 直接 | 现有 6 处；注意长中文标签换行宽度 |
| 颜色选择 | **无** | 不建议 | Carbon 无 ColorPicker；保留原生 `input[type=color]`，用 Carbon token 重绘边框 |
| 缩放滑杆 | `Slider` | 直接 | `min/max/step/value/onChange`；当前锚点缩放逻辑保留在 wrapper |
| 站点表格 | `Table` 原语（`TableContainer/Table/TableHead/TableRow/TableHeader/TableBody/TableCell`） | 需封装 | **不要用 `DataTable`**：它是排序/选择/展开的托管式 API，与“始终可编辑单元格 + 行右键 + 自动增高”冲突 |
| 行内编辑单元格 | `TextArea` | 需封装 | `TextArea` 的 ref 转发到原生 `<textarea>`，可保留自动增高；但 Carbon 的 padding/行高会与 `field-sizing: content` 打架，需实测 |
| 换乘线路 chip | `Tag` | 不建议 | `Tag` 只有固定语义色（red/blue/green…），线路色是任意 hex；保留自定义 chip，改用 Carbon token 取边框/文字色 |
| 行右键菜单 | `Menu` + `x`/`y` | 直接 | `Menu` 已支持 `x`/`y`、`open`、`onOpen/onClose`、`target`、嵌套；但触发方式仍是 `onContextMenu`，缺键盘入口（现状 a11y 缺口，可顺带补） |
| 顶栏下拉（导入/导出） | `MenuButton` 或受控 `Menu` | 需封装 | `MenuButton` 的 trigger 是**文本按钮**，不支持纯图标；图标触发需 `IconButton` + 受控 `Menu`（或旧 `OverflowMenu`） |
| 移动端“更多” ActionSheet | 无底部 Sheet | 不建议 | Carbon 无对应组件；保留 `MobileActionSheet`，只替换内部图标/按钮 |
| 确认框 | `Modal` / `ComposedModal` | 需封装 | 行为契约差异见 §4.4；`Modal` 非 passive 时**不点背景关闭**，且 `preventCloseOnClickOutside={false}` 会告警 |
| 全屏/iframe/缩放弹层 | `ComposedModal` + CSS | 需封装 | Carbon 无移动端全屏变体；`FullscreenOverlay` 的 `onExited` 无对应 |
| 设置/自动保存列表 | `Modal` + `NumberInput`/`Checkbox`；列表可用 `StructuredList` | 直接/需封装 | 自动保存项是整行可点按钮，`StructuredList` 需额外键盘处理 |
| `window.alert`（3 处） | `InlineNotification` / `ToastNotification` | 直接 | 建议替换，属于净收益 |
| 预览加载遮罩 | `InlineLoading` / `Loading` | 直接 | 当前是自定义毛玻璃遮罩，保留遮罩、内嵌 `InlineLoading` 即可 |
| 字体检测卡片 | 无 | 不建议 | 3D 翻转是定制交互；保留，仅换状态色 token |
| 吊板 SVG 预览/下载 | 无 | 不建议 | 产品输出，必须逐字节稳定；任何全局 reset 都可能改变 SVG 文本渲染 |
| 主题 | `Theme` / `GlobalTheme` | 需封装 | 见 §4.2；`Theme` 只是在 div 上加 `cds--white/g10/g90/g100` 类 |
| 图标 | `@carbon/icons-react` | 直接 | 导出名不能凭记忆；安装后以 `node_modules/@carbon/icons-react` 类型为准（已验证 `Close` 可用，`size` 传 20） |
| 栅格/断点 | Carbon Grid | 不建议 | 现有 `@container` + 自定断点有同步测试；Carbon 16 列栅格会推翻布局，收益低 |
| 图表 | Carbon Charts | 不涉及 | 本项目无图表 |

---

## 4. 关键技术冲突与解法

### 4.1 CSS 体积与 reset 冲突（最高优先级）

**事实**

- `@carbon/react/index.scss` 只做 `@forward '@carbon/styles'`，即 `@use '@carbon/react'` 会编译**全部组件样式**。
- 发布包预编译的 `@carbon/styles@1.119.0/css/styles.css` 实测 **1,385,748 B**，`styles.min.css` **1,191,227 B**；项目当前 CSS 仅 67,145 B。Sass 全量编译的体积需在 Spike 实测，预期同量级。
- Carbon 的 reset 是**无 layer** 的，且默认开启（`$css--reset: true`、`$css--default-type: true`、`$css--body: true`）。它会输出：
  - `*, *::before, *::after { box-sizing: inherit }`
  - `ul, ol { list-style: none }`
  - `button, input, select, textarea { border-radius: 0; font-family: inherit }`
  - `body { background-color: ...; color: ...; line-height: 1 }`
  - 大量元素 `font: inherit; margin: 0; padding: 0; border: 0`
- 项目与 `@umamichi-ui/common-css` 大量使用 `@layer`（tokens/reset/forms 等）。**无 layer 的 Carbon 规则会压过所有 layered 规则**，与选择器特异性无关。

**影响**：直接 `@use '@carbon/react'` 会明显改变现有 UI：按钮圆角消失、列表符号消失、标题/正文行高变化、表格边框与 `ul` 列表被重置，甚至影响预览区 SVG 的文本排版。

**解法**

1. 用 Carbon 的公开配置关闭默认全局样式（已核对 `_config.scss` 变量均为 `!default`）：

```scss
// src/styles/carbon.scss —— 示意，需 Spike 编译验证
@use '@carbon/react' with (
  $css--reset: false,
  $css--default-type: false,
  $css--font-face: false,
  $css--body: false
);
```

2. 入口顺序：先 Carbon，后 `@umamichi-ui/common-css` 与本地 `styles.css`，让未分层的应用规则在同等特异性下覆盖 Carbon。
3. 首期先用“全量 Carbon”验证行为，**上线前**再改为按组件引入（`@carbon/styles/scss/components/button` 等，`scss/components/_index.scss` 已确认存在）+ 必要的 `scss/theme`，并实测体积。
4. CI 增加预算门禁（见 §7）：CSS gzip 超出基线 +N KB 即失败。
5. 特别保护预览区：给 `.badge-preview` 及 SVG 容器加隔离样式（或 `all: revert` 兜底），确保 reset 不影响导出。

> 注意：关闭 reset 后，个别组件可能依赖 `box-sizing`/`font: inherit` 的基线。项目已有 `box-sizing: border-box` 全局 reset，但需在 Spike 中逐组件对照检查。

### 4.2 主题桥接

**事实**

- 现有主题：`useThemeMode` 在 `<html>` 上切换 `.light` / `.dark`，并写 `colorScheme`；`common-css` 用 `html.dark` 定义深色 token。
- Carbon `Theme` 组件渲染一个容器 `<div class="cds--white|cds--g10|cds--g90|cds--g100 cds--layer-one">`；`GlobalTheme` **只提供 context，不输出任何 class**（已读源码）。
- Carbon 的深色主题是 `g90` / `g100`，浅色是 `white` / `g10`；没有与 `.dark` 自动联动。

**影响**：`Menu` 默认 `target: document.body`，`FullscreenOverlay` 也 portal 到 `body`；若只在 `#root` 内包 `<Theme>`，这些浮层将拿不到深色 token，出现“页面深色、弹窗白色”。（`Modal` 当前是就地渲染的 fixed 覆盖层，但未来若改为 portal 也会遇到同一问题。）

**解法**

- 在 `applyThemeMode` 中同步给 `documentElement` 加 Carbon 主题类：

```ts
const CARBON_THEME_CLASS = { light: 'cds--white', dark: 'cds--g100' } as const;
rootElement.classList.toggle('cds--white', mode === 'light');
rootElement.classList.toggle('cds--g100', mode === 'dark');
```

- 建立 token 映射表：`--site-bg → --cds-background`、`--site-fg → --cds-text-primary`、`--site-border → --cds-border-subtle` 等，优先让自绘组件吃 `--cds-*`，减少两套变量漂移。
- 二选一：保留“亮/暗”两态映射到 `white`/`g100`，或引入 Carbon 四主题（多一层用户选择）。**建议先两态**，避免 UI 复杂度。
- `color-scheme` 已由现有逻辑设置；若保留 Carbon reset，它也会在 `:root` 设置 `color-scheme`，注意二者顺序（后设置者胜出）。

### 4.3 字体：IBM Plex 与中文 UI 栈

**事实**

- 项目字体策略是中文优先的系统栈（`--font-ui`: Segoe UI Variable / Segoe UI / -apple-system …），`README` 明确不内嵌微软雅黑/方正黑体。
- Carbon 的排版 token 默认 IBM Plex Sans；`@carbon/styles/scss/type/_index.scss` 显示类型 token 来自 `@carbon/type`，并可选 `$css--emit-type-custom-props` 输出 `--cds-*` 排版变量。
- `$css--font-face` 默认 `true`，`$font-path` 默认 `'~@ibm/plex'`；Vite **不会**解析 Sass 的 `~` 前缀，且项目未安装 `@ibm/plex`，直接编译会得到无法解析的 `url('~@ibm/plex/...')` 或构建告警。

**影响**：Carbon 控件的拉丁字形/字号节奏与现有页面不一致；中文会回退到系统字体，出现“同一行里中英字体不一致”。

**解法（按优先级）**

1. `$css--font-face: false` 关闭 Plex webfont 输出（必须，避免构建失败/无效请求）。
2. ~~尝试 `$css--emit-type-custom-props: true` + 覆盖 `--cds-font-sans`~~ —— **已实测否定**（2026-11-16）：用 `sass@1.108.2` 编译 `@carbon/react@1.120.0`，开启 `$css--emit-type-custom-props: true` 后仍未产出 `--cds-font-sans`，组件中 `font-family` 仍是字面量 `IBM Plex Sans`（26 处）。因此只能走下面的受控覆盖，或接受 Plex。
3. 若方案 2 不生效，增加一个受控的 Carbon 作用域样式覆盖（`.carbon-scope .cds--btn, .carbon-scope .cds--text-input … { font-family: var(--font-ui) }`）。这会触碰 `.cds--` 内部类，需在代码中注明例外与原因。
4. 不采用 IBM Plex：本工具面向中文用户，Plex 的中文字形覆盖依赖回退，收益低。

### 4.4 弹层栈：浏览器返回、Esc、焦点、滚动锁

**现有实现（已读源码）**

- `OverlayStackProvider`：
  - 维护 overlay 顺序与 z-index（`computeOverlayZIndex`）
  - `window` 级 `keydown` 处理 Esc，**仅最上层**且 `dismissOnEscape !== false` 时 `preventDefault()` 并 dismiss
  - `pushOverlayHistoryState` / `popstate`：打开弹层入历史栈，返回键关闭最上层
- `FullscreenOverlay`：`createPortal` 到 `body`、`role="dialog"`、`aria-modal`、桌面居中/移动全屏、`useOverlayFocus` 焦点陷阱 + `initialFocusRef`、`usePreservedScrollbar`（`html[data-site-preserve-scrollbar]` 锁滚动 + 关闭后恢复 `scrollY`）、`onExited` 在卸载后回调、背景点击仅顶层关闭。

**Carbon 实现（已读 `Modal.js` / 类型）**

- Esc：`document` 级 `keydown`，`isTopmostVisibleModal` 判断，`preventDefault()` 后 `onRequestClose`；**不支持** `dismissOnEscape: false`。
- 滚动锁：给 `body` 加 `cds--body--with-modal-open`。
- 焦点：打开时聚焦 `selectorPrimaryFocus`（默认 `[data-modal-primary-focus]`）或主按钮；`launcherButtonRef` 关闭后归还焦点。
- 背景关闭：非 passive 时默认**不允许**点背景关闭；`passiveModal` 与底部按钮互斥。
- 无浏览器历史集成；无 `onExited`；`Modal` 直接以 fixed 覆盖层渲染（`ComposedModal` 渲染位置需 Spike 确认），不再走现有 portal，z-index/包含块需重新核对。

**风险**：若把现有弹层直接换成 Carbon，会出现

1. Esc 被处理两次（Carbon document + Provider window），dismiss 重入、焦点恢复竞态；
2. 返回键不再关闭弹层；
3. 两套滚动锁（Carbon body class + `usePreservedScrollbar`）互相打架；
4. `initialFocusRef` 失效（Carbon 只认 CSS selector）；
5. `StationFormModal` 依赖 `onExited` 清空 `modalState`，Carbon 无此回调。

**两种集成方案**

- **方案 A（推荐）：保留 `FullscreenOverlay` 外壳，只把内容换成 Carbon 控件。**
  行为契约零改动，迁移风险最低；代价是弹层 chrome 仍是现有设计，Carbon 化不彻底。
- **方案 B：Carbon `ComposedModal` + 适配层。**
  可行，但必须满足：
  - 用 `useOverlayStackEntry({ id, open, onDismiss, dismissOnEscape: false })` 只借用 z-index 与历史栈，**Esc 交给 Carbon**；
  - `initialFocusRef` → `selectorPrimaryFocus`（给目标元素加 `data-modal-primary-focus` 或传选择器）；
  - 不调用 `usePreservedScrollbar`，避免双滚动锁；
  - `onExited` 用 `onClose` + `transitionend`/`useOverlayPresence` 替代；
  - 背景关闭用 `ComposedModal` 的 `onClose` + `preventCloseOnClickOutside` 组合，逐弹层确认；
  - z-index 与 `isTopmostVisibleModal` 在多弹层叠加下实测。

### 4.5 移动端全屏弹层

**事实**：`FullscreenOverlay` 在 `<721px` 是 edge-to-edge 全屏 + 返回按钮；Carbon `Modal` 只有 `xs/sm/md/lg` 居中容器，没有全屏变体。

**影响**：直接换 Carbon 会让手机端从“全屏页”退化为“居中卡片 + 背景可见”，返回/关闭的热区与手势路径改变，属于明确的 UX 回归。

**解法**：方案 A 保留壳；若坚持 Carbon，需用 `containerClassName` 在 `<721px` 覆盖为 `inset: 0; width: 100%; height: 100%; max-height: none`，并自定义进出场动画。这会触碰 `.cds--modal-container` 内部类，维护成本高，**不推荐首期做**。

### 4.6 菜单与右键菜单

**事实**

- `Menu` 支持 `x`/`y`、`containerRef`、受控 `open`、`onOpen/onClose`、`target`、`size`、嵌套子菜单（类型注释明确“Menus now always support both icons as well as selectable items and nesting”）。
- `MenuButton` 的 trigger 是文本按钮（`label` 必填，`kind` 仅 primary/tertiary/ghost），**不支持纯图标触发**。
- 现有 `FloatingMenu` 支持 `scrollRootSelector=".app-main"`、视口翻转、`disabled` + `title`、separator、分组标题、自定义 label 节点（线路色圆点）。
- 现有右键菜单是自绘 portal + 手动 clamp + `mousedown` 外部关闭 + capture Esc。

**解法**

- 下拉菜单：文本触发用 `MenuButton`；图标触发用 `IconButton` + 受控 `Menu`（或评估 `OverflowMenu`，它仍随 1.120 发布）。
- 右键菜单：受控 `Menu` + `x/y`，由 Carbon 处理翻转/焦点/Esc；仍需保留“滚动即关闭”，并补键盘入口（`Shift+F10` / ContextMenu 键），这是现有实现的 a11y 缺口。
- 分组标题/色点：`MenuItem` 的 label 可传节点；分组标题可用 `MenuItemGroup` 或禁用项 + 自定义类，避免用 `disabled` 伪装标题（当前实现即如此，可顺带修）。

### 4.7 表格内联编辑

**事实**

- 现有 `StationTable`：`table-layout: fixed`、四列、`textarea` 自动增高（`field-sizing: content` + JS `scrollHeight`）、IME 合成保护、防抖 live commit、失焦最终提交、Esc 还原、行点击选中、右键菜单。
- Carbon `Table`/`TableRow` 接收 `HTMLAttributes`，`onClick`/`onContextMenu` 可用；但 Carbon 的 `cds--data-table` 有固定行高、单元格 padding、`td` 边框与 hover 规则。

**影响**：直接套 Carbon 表格，自动增高行会与固定行高/`overflow` 冲突，可能出现文字裁切或行高跳动。

**解法**

1. 用 `Table` 原语（不用 `DataTable`），保留 `StationCellInput` 逻辑；`TextArea` 的 ref 已确认转发到原生 `<textarea>`，自动增高可复用。
2. 给表格加 `size="sm"` 或自定义 `--cds-*` 行高覆盖；逐视口验证 100 行性能。
3. 若冲突不可接受，退回“原生 `<table>` + Carbon token 化 CSS”，仅把按钮/输入换成 Carbon，表格语义保持。

### 4.8 任意色与品牌色

**事实**：换乘 chip 使用线路任意 hex（`--transfer-color`），线路标识色/字体色是用户输入；Carbon `Tag` 只有语义类型，没有任意色 API。

**解法**：保留自定义 chip/色块，颜色从业务数据来；边框/文字对比度用 Carbon token 或现有 `color-mix`。不要为了“用 Carbon”而把线路色映射到 10 个 Tag 类型，会丢失业务含义。

### 4.9 视觉语言、装饰与尺寸

**事实**

- Carbon v11 默认是直角几何（按钮/输入 `border-radius: 0`；1.120 已新增 `border-radius` token/`button/_radius.scss`，是否可配置为圆角需 Spike 确认），按钮高度 `lg 48 / md 40 / sm 32`；现有按钮 34–38px、圆角 4px、顶栏圆形 38px 图标按钮。
- `chromatic-fringe` 通过 6 个类名选择器（`.primary-button` 等）命令式挂载 `::before/::after`；换成 `.cds--btn` 后**不会自动生效**，且 fringe 的伪元素可能与 Carbon 的聚焦环叠加。
- `windows-phone-motion` 只引入了 tokens/easing，动画类未启用；若未来启用位移容器，会创建 containing block，影响 fixed 弹层。

**解法**

- 明确一次“外观决策”：接受 Carbon 方形语言，或做一层“Carbon skin”（统一 radius/height 覆盖）。建议**接受**，否则会陷入两套视觉的长期拉扯。
- 更新 `src/chromaticFringe.ts` 的 `buttonSelector`，把 Carbon 按钮类加入；或对 Carbon 按钮不做 fringe（推荐后者，减少伪元素干扰）。
- 顶栏图标按钮保留现有圆形样式（不 Carbon 化），避免破坏顶栏密度。

### 4.10 无障碍语义差异

**收益**：Carbon 强制 `labelText`/`id`/`iconDescription`/`label`，能修复现有若干问题（删除按钮用字母 “x”、`<tr onClick>` 无键盘入口、部分图标按钮无 tooltip）。

**注意**

- 现有 `role="menu"` + `menuitem` 的自绘菜单要换成 Carbon 的 roving tabindex 语义，避免双重 `role`。
- `Modal` 的 `aria-label`/`aria-labelledby` 有必填条件（`hasScrollingContent` 时），迁移时逐个弹层核对。
- 不要同时保留 `aria-live` 与 Carbon 的 loading 播报，避免重复朗读。

### 4.11 构建、供应链与版本

| 事项 | 结论 |
| --- | --- |
| `sass` | 未安装；使用 SCSS 必须加 `sass`（Carbon peer `^1.33.0`，optional） |
| `@carbon/react` | 1.120.0，Apache-2.0；`postinstall` 执行 `ibmtelemetry`（IBM 遥测），CI/离线环境需评估禁用或放行 |
| 传递依赖 | `motion`、`@floating-ui/react`、`downshift`、`flatpickr`、`tabbable` 等；用到 Dropdown/DatePicker/Menu 时会进包 |
| 版本节奏 | 1.x 发布频繁；评估时已出现 v12 Storybook 相关脚本，**必须锁定精确版本**并单独升级 |
| Node | 本机 Node 26.5.0；Carbon 1.120 的发布元数据显示其构建使用 Node 24，Node 26 组合需 Spike 验证 |
| 部署 | Cloudflare 静态资源；CSS/JS 体积直接影响首屏，需预算门禁 |

### 4.12 测试缺口

**事实**：12 个测试文件全部是纯逻辑（YAML、slice、布局计算），`environment: 'node'`，**没有任何组件渲染测试或 E2E/截图测试**；`breakpoints.sync.test.ts` 还会断言 `src/styles` 中的断点字面量。

**影响**：本次重构会改动 17 个 UI 文件、48 个按钮、24 个表单控件（5 个 `<select>` + 19 个 `<input>`）、17 个弹层，现有测试**一条都不会失败**。没有新增验证网就无法“确保正确”。

**解法**：先补验证网再改 UI（见 §7）。至少覆盖：站点名编辑（IME/Enter/Esc/失焦）、弹层 Esc/返回键/焦点归还、主题切换、右键菜单、下载流程。

---

## 5. 方案对比与推荐

| 维度 | A 全量 Carbon 化 | **B Carbon 内核 + 现有外壳（推荐）** | C 暂缓/继续投入 `@umamichi-ui` |
| --- | --- | --- | --- |
| 范围 | 替换 common-css + common-components + 全部 UI | 保留外壳/弹层/主题/吊板；换控件、表格、菜单、通知 | 不改 Carbon，继续完善现有系统 |
| 视觉一致性 | 统一 IBM 风格，但与本工具/umamichi.moe 生态割裂 | 混合风格，需要一次“外观决策” | 与现有生态一致 |
| 行为风险 | 高（返回键/焦点/滚动/移动全屏都要重建） | 中低（外壳行为不变） | 无 |
| a11y 收益 | 高 | 中高（控件/表格/菜单） | 低（需自行补） |
| 包体积 | CSS +1.1 MB（minify 后，未 gzip），JS 明显增加 | 可控（按组件引入 + 预算） | 无变化 |
| 工作量 | 20–30 人日 | **11–14 人日** | 0（但 Carbon 收益为 0） |
| 适合条件 | 组织强制 Carbon / 要接 IBM Products / 愿意重做品牌 | 想提升控件质量与 a11y，但保留产品识别 | 没有明确 Carbon 诉求 |

**推荐 B**。理由：

1. 本项目的产品识别来自“南京地铁吊板”与现有站点框架，而非 IBM 视觉；全量 Carbon 会把工具变成“IBM 风格的地铁生成器”，与 umamichi.moe 生态不一致。
2. 真正能从 Carbon 获益的是**控件与 a11y**，不是外壳；B 把这部分拿满，同时避开 17 个弹层的行为重建。
3. B 可以按批次回滚，A 只能整体回滚。
4. 现有 `@umamichi-ui` 是已发布的共享包，全量替换会波及生态，成本被低估。

**什么情况下改选 A**：明确要接 `@carbon/ibm-products`（Tearsheet/Datagrid/AboutModal）、组织要求统一 Carbon、或愿意同时重做品牌与移动端交互。此时按 §6 的 Phase 4 扩展，预算按 20–30 人日重估。

---

## 6. 推荐方案 B 的实施计划

### Phase 0 — Spike（1–2 天，先验证再承诺）

在独立分支完成，不改业务逻辑：

| # | 验证项 | 通过标准 |
| --- | --- | --- |
| S1 | `npm i @carbon/react@1.120.0` + `npm i -D sass`，新增 `carbon.scss`（§4.1 配置）并在 `main.tsx` 引入 | `tsc -b` 通过；`vite build` 通过；无 `~@ibm/plex` 解析错误 |
| S2 | 在临时页面渲染 `Button`/`TextInput`/`Select`/`Checkbox`/`Table` | 视觉可用；中文不出现字体跳变；控制台无 prop 警告 |
| S3 | 主题：`html` 加 `cds--white`/`cds--g100`，在弹层内渲染控件 | 深色下弹层与控件 token 正确；无“白弹窗” |
| S4 | 弹层：`ComposedModal` 与现有 `FullscreenOverlay` 各跑一遍 Esc/背景/焦点/返回键 | 明确记录差异；确定方案 A 还是 B |
| S5 | 表格：100 行 + 自动增高 + IME + 右键菜单 | 无裁切/跳动；输入法不丢字；菜单不被滚动容器裁剪 |
| S6 | 体积：记录 build 后 JS/CSS（gzip 与 raw） | 得到真实增量，决定按组件引入的清单 |

**Go/No-Go**：S1–S3 任一失败且无低成本替代方案 → 暂停，退回 C；S4–S6 决定 Phase 3 的弹层路线。

### Phase 1 — 基础设施（2 天）

- 修复 `eslint` 现有 error（`prefer-const`），把 lint 变绿作为基线。
- 锁定版本：`@carbon/react` 精确版本（不用 `^`），`sass` 固定大版本。
- 建立 `src/styles/carbon.scss`、`src/theme/carbonTheme.ts`（主题桥）、`src/components/carbon/`（薄封装：Button/IconButton/Field/Select/Checkbox）。
- 更新 `chromaticFringe.ts` 选择器策略（Carbon 按钮不加 fringe）。
- 包体积预算脚本 + CI 门禁（§7）。
- **DoD**：不改任何业务 UI，应用外观与行为与迁移前逐像素一致（截图对比通过）。

### Phase 2 — 控件层（3–4 天）

| 批次 | 文件 | 改动 |
| --- | --- | --- |
| 2.1 | `GeneratorSettingsPanel.tsx` | `TextInput`（总长/线路编号/图标高度）、`Select`（方向/车型）、`Checkbox`（3 个）、`Button`（贯通运营）；颜色输入保留原生 |
| 2.2 | `StationFormModal.tsx` | `Select`（站点类型）、`TextInput`（换乘线路编号）、`Button`（添加/删除）；`input[type=color]` 保留 |
| 2.3 | `SettingsDialog.tsx`、`BadgeDownloadDialog.tsx`、`ThroughRunningModal.tsx`、`AutosaveListDialog.tsx` | `TextInput`（数字字段沿用原 draft hook；确需步进再评估 `NumberInput`）、`Checkbox`、`Select`、`Button`；保留所有校验与草稿逻辑 |
| 2.4 | `StationTable.tsx` | `Table` 原语 + `TextArea` 单元格 + `Menu` 右键菜单；保留 IME/自动增高/防抖/Esc |
| 2.5 | `AppTopbar.tsx`、`StationYamlIoMenus.tsx`、`FillStationsByLineMenu.tsx` | `IconButton` + 受控 `Menu`；`MobileActionSheet` 保留 |
| 2.6 | `DownloadableBadgeCard.tsx`、`PreviewResultsPane.tsx` | `Slider`（缩放）、`Button`、`InlineLoading`；预览 SVG 不动 |

**DoD（每批）**：`tsc` + `lint` 通过；该文件截图对比通过；键盘可完成全部操作；无新增 `aria-*` 冲突；无业务逻辑 diff（除 JSX/样式）。

### Phase 3 — 弹层与通知（3–4 天）

- 路线 A（默认）：保留 `FullscreenOverlay`/`ConfirmDialogOverlay` 外壳，内部控件 Carbon 化；`window.alert` → `InlineNotification`（或 `ToastNotification`）。
- 路线 B（可选）：新建 `CarbonDialogOverlay` 适配层（§4.4 方案 B），先在 1 个低风险弹层（如 `AboutDialog`）试点，通过后再推广。
- **DoD**：Esc 只关最上层；返回键关闭；焦点归还触发元素；背景滚动不位移；移动端仍全屏；`onExited` 语义等价。

### Phase 4 — 外壳（可选，3–5 天）

- `Header`/`HeaderGlobalBar` 替换顶栏；Beta 角标与文件命令重排。
- 面板/标题排版 token 化（不换 `Tile`，避免布局重排）。
- **DoD**：移动端断点、顶栏 More 面板、fringe、主题切换全部回归通过。
- 若 Phase 4 不做，B 在 Phase 3 后即可收尾。

### Phase 5 — 清理与验收（2 天）

- 删除不再使用的 `@umamichi-ui` 导入与 CSS（若走全量）；更新 README/CHANGELOG。
- 跑完整回归清单（§7.4）、a11y 扫描、体积报告。
- 更新本文件“实施结果”一节（记录真实增量与偏差）。

> 总工期：B = **11–14 人日**（Phase 4 不计）。若只做 Phase 1–2（控件 + 表格），约 6–8 人日即可获得大部分 a11y/一致性收益。

---

## 7. 验证与质量门禁（确保正确）

### 7.1 静态门禁

| 门禁 | 命令 | 阈值 |
| --- | --- | --- |
| 类型 | `tsc -b` | 0 error |
| Lint | `eslint .` | 0 error；warning 不新增 |
| 依赖 | `npm ls @carbon/react @carbon/styles sass` | 版本与 lock 一致 |
| 禁止项 | 搜索 `@carbon/styles/css/styles.css` | 不得出现在 React 入口 |
| 图标 | `tsc` 对 `@carbon/icons-react` 导出名校验 | 0 error |

### 7.2 单元/组件测试

- 保持现有 12 个逻辑测试全绿；`breakpoints.sync.test.ts` 不得因样式改造失效。
- 新增 `@testing-library/react` + `jsdom`（或 happy-dom）组件测试，优先 5 个高风险点：
  1. `StationCellInput`：输入、IME 合成、Enter 失焦、Esc 还原、防抖提交
  2. `StationTable`：行选中、插入、删除确认、右键菜单开合
  3. `FullscreenOverlay`/`CarbonDialogOverlay`：Esc 顶层、焦点陷阱、`onExited`
  4. `useThemeMode` + Carbon 主题类同步
  5. 菜单：键盘导航、disabled、子菜单

### 7.3 E2E 与视觉回归

- 引入 Playwright（仅 devDependency，CI 跑 chromium）：
  - 冒烟：加载 → 编辑站点名 → 打开设置 → 主题切换 → 打开右键菜单 → 下载弹窗
  - 截图矩阵：1440 / 1108 / 900 / 720 / 390 宽 × light/dark，共 10 张
  - 键盘脚本：Tab 顺序、Esc、Shift+F10、Enter/Space
- 对比基线：迁移前先截一套，迁移后逐张 diff；阈值先人工确认，再自动化。

### 7.4 手工回归清单（必须逐条勾）

1. 站点名中文输入（含候选词上屏）不丢字、不重复提交
2. Enter 失焦提交、Esc 还原、Blur 提交
3. 插入（前/后/最前/最后）、反转列表、删除确认
4. 右键菜单在表格底部/右侧不被裁剪；滚动即关闭
5. 撤销/重做在输入框外生效、输入框内不劫持
6. 新建/导入 YAML/覆盖站点/恢复自动保存 4 条确认链路
7. 贯通运营保存/校验/取消
8. 下载 SVG/PNG/JPEG/WebP、署名勾选、高度输入
9. 预览缩放 100%–500%、滚动锚点
10. 主题切换后刷新仍保持；深色下弹层/菜单/表格无白块
11. 720px 以下顶栏 More 面板、移动端全屏弹层、返回按钮
12. 返回键逐层关闭弹层，不退出页面
13. 有未保存修改时关闭页面有提示；导出后不提示
14. 字体检测卡片翻转与 reduced-motion
15. 外部链接、About 链接、docs 链接可点
16. 屏幕阅读器：弹层标题/描述、表格行操作按钮、图标按钮名称
17. 仅键盘完成一次完整编辑+导出
18. 100 行站点表格滚动/编辑性能无明显卡顿

### 7.5 性能预算

- 以迁移前 `dist` 为基线：JS 565 KB、CSS 67 KB（raw）。
- 建议阈值（需 Spike 实测后调整）：
  - CSS gzip 增量 ≤ 40 KB
  - JS gzip 增量 ≤ 60 KB
  - 首屏 LCP 不劣化 > 10%
- 超出即回退到“按组件引入”或延后非核心组件。

### 7.6 回滚策略

- 按 Phase/批次独立 commit，禁止一个 PR 同时改外壳与控件。
- 不引入运行时双 UI 开关（会双倍体积）；用分支 + revert。
- 数据层（Redux/YAML/自动保存）零改动，保证回滚不影响用户数据。

---

## 8. 用 DeepSeek Harness 执行迁移

### 8.1 本次会话已核实的能力与限制

| 项 | 状态 | 对迁移的影响 |
| --- | --- | --- |
| `carbon-builder` skill | 已安装（`C:\Users\Umamichi\.agents\skills\carbon-builder`，v1.3.1） | 可提供 Carbon 规则、guardrails、审计协议 |
| carbon-mcp（`code_search`/`docs_search`/`get_charts`/`labs_search`/`code_audit`） | **本次会话未注册**（profile 配置中无 MCP 条目，工具列表中也无这 5 个工具） | skill 的“生成前必须 code_search”硬规则无法满足；需先配置 MCP，或改用发布包 `.d.ts` + `tsc` 作为权威 |
| `tsc` / `eslint` | 可运行（已实测） | 每批改动的静态门禁可在会话内完成 |
| `vite build` / `vitest` | **沙箱内不可运行**：esbuild 子进程 `spawn EPERM` | 构建/测试需 full-access 审批或交给 CI；不能在默认沙箱里闭环 |
| `npm install` / `npm view` | 沙箱内 npm cache 越界 `EPERM` | 需把 `npm_config_cache` 指到工作区，或 full-access |
| 文件写入 | 仅工作区（workspace-write） | 不能改 `node_modules` 之外的全局配置；配置 MCP 需单独授权 |

**结论**：DSH 适合承担“读代码 → 改代码 → 类型/lint 校验 → 审查”的闭环；**构建、测试、视觉验收必须另行安排**（CI 或提权终端）。若要在会话内跑 `vite build`，需要用户批准 full-access。

### 8.2 推荐编排

1. **共享基础设施串行**：`main.tsx`、`carbon.scss`、`theme`、`chromaticFringe`、`App.tsx` 由单一 agent 负责，避免并行冲突。
2. **叶子组件并行**：Phase 2 的 6 个批次按文件分给不同 subagent，每个 agent 只允许改自己名下的文件。
3. **批量审计**：每批完成后跑 `tsc`/`eslint`；若 MCP 可用，再跑 `code_audit`（单文件或 `files[]` 批量）；不可用则用本地类型 + 人工 review 替代。
4. **workflow 只用于“清单 → 映射 → 实现 → 审计”这类可并行的批处理**，不要用它协调共享文件的编辑。
5. **每批产物**：diff、`tsc`/`lint` 结果、截图（若环境允许）、回归清单勾选。

### 8.3 给 subagent 的硬约束模板

```text
- 只改指定文件；不得改 package.json / 全局样式 / 其他组件。
- Carbon API 以 node_modules/@carbon/react 的 .d.ts 为准；不确定就停下并报告，不得凭记忆写 import。
- 保留现有业务逻辑、Redux 调用、debounce/IME/焦点/键盘行为。
- 所有图标按钮必须有可访问名称；所有输入必须有 label 与 id。
- 不得直接覆盖 .cds-- 内部类；确需覆盖时，写注释说明原因并列入审查。
- 完成后必须给出：改动文件、行为差异、未验证项。
```

### 8.4 成本与收益

- 机械性改造（按钮/输入/表格结构）可显著加速；预计实现时间可压缩约 30–40%。
- 但**视觉判断、交互取舍、回归验收**不能外包给模型；这部分仍需人工，约占总工期的 1/3。
- 若 carbon-mcp 不可用，模型对 Carbon API 的不确定性上升，必须用 `tsc` 与发布包类型兜底，禁止“看起来对”的代码进入主干。

---

## 9. 风险登记表

| # | 风险 | 概率 | 影响 | 缓解 | 触发信号 |
| --- | --- | --- | --- | --- | --- |
| R1 | Carbon reset 破坏现有布局/预览 | 高 | 高 | 关闭 reset/default-type/body；入口顺序；预览隔离；截图回归 | 列表符号消失、行高突变、SVG 文本错位 |
| R2 | 弹层 Esc/返回键/焦点双重处理 | 高 | 高 | 方案 A 保留壳；方案 B 用 `dismissOnEscape:false` + selector 焦点 | Esc 要按两次、返回键失效、焦点丢失 |
| R3 | 移动端全屏退化为居中弹窗 | 高 | 中高 | 保留 `FullscreenOverlay`；或 CSS 全屏覆盖 | 手机端背景可见、返回按钮消失 |
| R4 | CSS/JS 体积膨胀 | 高 | 中 | 按组件引入 + 预算门禁 + 延迟非核心组件 | CSS gzip 超 40 KB、首屏变慢 |
| R5 | 中英字体混排 | 中高 | 中 | 关闭 font-face；覆盖 `--cds-font-sans`；逐页检查 | 控件里中文回退、字号跳变 |
| R6 | 表格自动增高/IME 回归 | 中 | 高 | 保留 `StationCellInput`；`TextArea` ref 转发；组件测试 | 文字裁切、候选词上屏丢字 |
| R7 | 右键菜单被滚动容器裁剪 | 中 | 中 | 用 `Menu` 的 `target`/`x/y`；保留滚动关闭 | 菜单在表格底部被截断 |
| R8 | 主题类与 `html.dark` 不同步 | 中 | 中 | 统一在 `applyThemeMode` 写两套类；测试 | 深色页面浅色弹窗 |
| R9 | Carbon 1.x 升级破坏 API | 中 | 中 | 锁精确版本；升级单独 PR + 回归 | 小版本升级后 prop 警告/样式变化 |
| R10 | 现有 lint/测试基线不干净 | 高 | 低 | Phase 1 先修 error；CI 记录基线 | lint 一直红、无法判断新增问题 |
| R11 | 无 UI 测试导致回归不可见 | 高 | 高 | 先补组件测试 + Playwright 截图 | 改完“看起来没问题”但行为变了 |
| R12 | `@carbon/react` postinstall 遥测/离线失败 | 低 | 中 | 评估禁用遥测；CI 允许安装脚本 | CI 安装失败/合规告警 |

---

## 10. 附录

### 10.1 建议的 Phase 2 文件批次（可直接作为 issue 拆分）

| 批次 | 文件 | 依赖 |
| --- | --- | --- |
| 2.1 | `GeneratorSettingsPanel.tsx` | Phase 1 封装 |
| 2.2 | `StationFormModal.tsx` | 2.1 的 Field/Button 封装 |
| 2.3 | `SettingsDialog.tsx`、`BadgeDownloadDialog.tsx`、`ThroughRunningModal.tsx`、`AutosaveListDialog.tsx` | 同上 |
| 2.4 | `StationTable.tsx` | `Table`/`TextArea`/`Menu` Spike 结论 |
| 2.5 | `AppTopbar.tsx`、`StationYamlIoMenus.tsx`、`FillStationsByLineMenu.tsx` | 菜单封装 |
| 2.6 | `DownloadableBadgeCard.tsx`、`PreviewResultsPane.tsx` | `Slider`/`InlineLoading` |

### 10.2 事实核验表（2026-11-16）

| 结论 | 来源 |
| --- | --- |
| `@carbon/react@1.120.0`；peer 支持 React 19；`sass` 为 optional peer；unpacked 5,341,564 B；`postinstall: ibmtelemetry` | `registry.npmjs.org/@carbon/react/latest` |
| `@carbon/styles@1.119.0` 的 `css/styles.css` = 1,385,748 B；`styles.min.css` = 1,191,227 B | jsDelivr flat API |
| 用本地 `sass@1.108.2` 编译 `@use '@carbon/react' with ($css--reset:false, $css--default-type:false, $css--font-face:false, $css--body:false)` 成功，输出 1,322,772 B；reset 签名不存在；`@font-face`/`~@ibm/plex` 均未出现 | 本仓库本地编译实测（2026-11-16） |
| 开启 `$css--emit-type-custom-props: true` 后仍无 `--cds-font-sans`，组件 `font-family` 仍为字面量 IBM Plex（26 处） | 同上 |
| `Theme` 输出 `cds--white/g10/g90/g100` + `cds--layer-one`；`GlobalTheme` 仅 context | `@carbon/react/lib/components/Theme/index.js` |
| `Modal` 的 Esc 在 `document`、`isTopmostVisibleModal`、`cds--body--with-modal-open`、`selectorPrimaryFocus`、`launcherButtonRef`、非 passive 不点背景关闭 | `@carbon/react/lib/components/Modal/Modal.js` |
| `ComposedModal` 支持 `open`/`onClose`/`preventCloseOnClickOutside`/`selectorPrimaryFocus`/`launcherButtonRef`/`size` | `ComposedModal.d.ts` |
| `Menu` 支持 `x`/`y`/`containerRef`/`open`/`onOpen`/`onClose`/`target`/嵌套 | `Menu.d.ts` |
| `MenuButton` trigger 为文本按钮，`kind` 仅 primary/tertiary/ghost | `MenuButton/index.d.ts` |
| `IconButton` 的 `label` 必填；`Button` 尺寸 xs–2xl，`hasIconOnly` | `Button.d.ts`、`IconButton/index.d.ts` |
| `TextArea` ref 转发到原生 `<textarea>` | `TextArea.d.ts` |
| `Table`/`TableRow` 接收 `HTMLAttributes`，支持 `onClick/onContextMenu` | `Table.d.ts`、`TableRow.d.ts` |
| Carbon reset 默认开启，且无 `@layer`；`$css--reset` 等均 `!default` | `scss/_config.scss`、`scss/_reset.scss` |
| 项目 `html.dark`/`html.light` + `@layer` token | `common-css/dist/tokens*.css`、`reset.css`、`forms.css` |
| 弹层栈 Esc/历史/z-index/滚动实现 | `common-components/dist/overlay/*.js` |
| 项目基线：tsc 绿、lint 1 error、0 组件测试、CSS 67,145 B、JS 565,218 B | 本仓库实测 |

### 10.3 未验证假设（Spike 必须逐项确认）

1. 关闭 Carbon reset 后，各组件在现有 `@layer` 样式环境中仍能正确渲染。
2. ~~`$css--emit-type-custom-props: true` 后，覆盖 `--cds-font-sans` 能让组件继承站点中文字体栈。~~ 已实测否定，见 §4.3：需改用受控 CSS 覆盖或接受 IBM Plex。
3. 按组件引入（`@carbon/styles/scss/components/*`）能覆盖本方案所需组件，且不丢共享样式。
4. `ComposedModal` 的渲染位置/包含块，以及多弹层叠加时的 `isTopmostVisibleModal` 与自定 z-index 是否兼容。
5. `Menu` 在 `.app-main` 滚动容器内的定位/翻转/关闭行为与现有 `FloatingMenu` 等价。
6. Carbon `Table` + 自动增高 `TextArea` 在 100 行、IME、移动端下的表现。
7. Node 26 + Vite 7 + `sass` 的兼容性，以及 build 后真实 JS/CSS 增量。
8. `@carbon/react` 的 `ibmtelemetry` postinstall 在本项目 CI/Cloudflare 环境下的行为。

### 10.4 参考

- Carbon React 组件与 API：`https://react.carbondesignsystem.com/`
- Carbon 设计规范：`https://carbondesignsystem.com/`
- Theme：`https://carbondesignsystem.com/elements/themes/overview/`
- Modal 用法（含“事务型弹窗不应点背景关闭”）：`https://carbondesignsystem.com/components/modal/usage/`
- Carbon MCP / carbon-builder skill 说明：`C:\Users\Umamichi\.agents\skills\carbon-builder\README.md`
- 现有设计系统：`node_modules/@umamichi-ui/common-css`、`node_modules/@umamichi-ui/common-components`

---

## 11. 实施结果（2026-11-17）

> 路线：先按 B（Carbon 内核 + 现有外壳）实现，随后按项目负责人指令直接 cutover 为 **Carbon-only**：删除原版入口/旧 UI/旧 CSS，`index.html` 指向 Carbon 版。

| 项 | 结果 |
| --- | --- |
| 主入口 | `index.html` → `src/mainCarbon.tsx` → `src/AppCarbon.tsx` |
| 原版 | `src/App.tsx`、`src/main.tsx`、20+ 旧 UI 组件、旧 6 个 CSS、`chromaticFringe.ts`、旧 layout 全部删除 |
| `@umamichi-ui` | `package.json`/`package-lock.json` 中 0 条；`node_modules/@umamichi-ui` 已移除 |
| `tsc -b` | 0 error |
| ESLint（Carbon 文件） | 0 error / 4 warning（与旧代码同型） |
| Vitest | **11 files / 61 tests passed**（原 12 个文件；`breakpoints.sync.test.ts` 随旧布局常量删除） |
| 生产构建 | `vite build` 成功；CSS `1,567,678 B`（gzip `153.31 kB`），JS `820,883 B`（gzip `258.30 kB`）；IBM Products + 标准左栏 DataTable + Carbon Grid/type classes 使 CSS/JS 增加约 364 kB / 55 kB |
| 构建环境备注 | 本机需要把 `TEMP/TMP` 指到工作区才能绕过 Windows 下 esbuild 临时文件删除被拒；普通终端/CI 不需要该 workaround |
| dist 冒烟 | 通过：title、H1、31 行站点、1 个样式表、0 console error |
| 已修 | D47（按线路填充菜单分组标题）、D53（`© 2026 Umamichi`） |
| 仍待处理 | D51（设置非法值：原版原生校验 vs 规格钳制，需产品口径）；嵌套“设置→自动保存”的焦点/滚动锁未保证 |
| 体积对比 | 旧版 CSS 67,145 B / JS 565,218 B；新版 CSS 约 17.7×、JS 约 1.27×（Carbon 全量 CSS 是主要增量，后续可按组件引入优化） |
