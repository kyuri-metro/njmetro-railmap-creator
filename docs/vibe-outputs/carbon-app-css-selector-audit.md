# Carbon 版 CSS 自定义选择器审计

> 审计对象：[src/styles/carbon-app.css](../src/styles/carbon-app.css)（141 个选择器，已用 PostCSS 解析去重）
> 范围说明：`src/styles/carbon.scss` 只剩 Carbon 配置与 `:root` 的 `--cds-spacing-*` 变量，没有业务选择器；Carbon 组件内部的 `.cds--*` 只作为被覆盖目标出现，不计入本表。
> 结论口径：
> - **直接**：可删除自定义 CSS，直接用 Carbon 提供的类/组件/配置。
> - **可改用**：Carbon 有对应组件/布局原语，但需要改 JSX 结构。
> - **部分**：Carbon 已覆盖主体，剩余布局/尺寸/产品约束必须保留。
> - **保留**：Carbon Core 没有对应物，或属于产品输出/业务必需。

---

## A. 基础与布局（13）

| 选择器 | 用途 | 结论 |
| --- | --- | --- |
| `*`, `*::before`, `*::after` | 全局 `box-sizing: border-box` | **直接**：Carbon `$css--reset: true` 提供同样规则；启用 reset 会同时带来其他全局重置，需单独评估 |
| `html` | 去掉默认 margin/padding | **直接**：Carbon reset 覆盖 |
| `body` | Carbon 正文字体栈、body-compact-01 字号/行高/颜色/背景 | **可改用**：可用 Carbon `$css--body: true` + `$css--default-type: true` 替代显式 CSS；当前保留显式 token 以避免 reset 的全局副作用 |
| `.carbon-visually-hidden` | 仅供屏幕阅读器的隐藏文本 | **直接**：改用 Carbon `.cds--visually-hidden`，删除本类 |
| `.carbon-app` | 应用根节点：最小高度、背景、文字色 | **保留**：应用壳；Carbon 无 App 根组件 |
| `.carbon-main` | 主内容 padding + `container-type/name: carbon-layout` | **保留**：Carbon Grid 不做 container query；断点依赖它 |
| `.carbon-columns` | 左编辑栏/右预览栏的两列 grid | **部分**：可用 Carbon `Grid`/`Column` 重写两列，但 sticky 预览与断点需要配套改 |
| `.carbon-columns::before` | 左右栏之间的 1px 分隔线 | **保留**：Carbon 2x Grid 无栏间分隔线原语 |
| `.carbon-column-main` | 左栏纵向 flex 间距 | **可改用**：Carbon `Stack` 可承担纵向间距；左栏宽度约束仍保留 |
| `.carbon-preview` | 右栏 sticky、限高、纵向滚动、横向 clip | **保留**：Carbon 无 sticky 侧栏布局原语 |
| `.carbon-preview__inner` | 预览卡片纵向堆叠 | **可改用**：Carbon `Stack`（`orientation="vertical"`） |
| `.carbon-preview__loading` | 预览重算时的半透明 loading 遮罩 | **部分**：内部已是 Carbon `InlineLoading`；遮罩定位/背景需保留 |
| `.carbon-section--result` | 结果区取消 section 默认 gap | **可改用**：`Stack gap={0}` 或删掉该变体 |

---

## B. 顶栏（18）

| 选择器 | 用途 | 结论 |
| --- | --- | --- |
| `.carbon-app .carbon-topbar` | 顶栏 sticky、高度、padding、z-index | **部分**：主体已是 Carbon `Header`；sticky/padding/高度是站点壳定制 |
| `.carbon-topbar__brand` | 标题 + Beta 标记的 flex 容器 | **可改用**：Carbon `HeaderName` 内再包品牌节点；flex 可简化 |
| `.carbon-topbar__title` | 顶栏 h1 字号/字重/省略 | **可改用**：Carbon `HeaderName` + type token；`text-overflow` 仍自定义 |
| `.carbon-topbar__title-text` | 标题文本省略 | **可改用**：随 `HeaderName` 一起处理 |
| `.carbon-topbar__beta` | Beta 角标的边框/字号/内边距 | **可改用**：Carbon `Tag size="sm" type="outline"`；紧凑尺寸需保留覆盖 |
| `.carbon-topbar__files` | 顶栏文件命令组 | **部分**：Carbon `HeaderGlobalAction` 已用；该组只做 flex 定位 |
| `.carbon-topbar__actions` | 右侧操作组 flex 对齐 | **部分**：Carbon `HeaderGlobalBar` 已用；该组只做布局 |
| `.carbon-topbar__group` | 同组图标按钮间距 | **部分**：可用 Carbon `Stack orientation="horizontal"`；或保留 |
| `.carbon-topbar__divider` | 文件命令与编辑命令之间的竖线 | **保留**：Carbon Header 无内建竖分隔线 |
| `.carbon-topbar__menu-anchor` | 下拉菜单的定位锚点 | **保留**：Carbon `Menu` 需要容器参照 |
| `.carbon-topbar__desktop-only` | ≥721px 显示 | **保留**：站点断点工具类 |
| `.carbon-topbar__mobile-only` | ≤720px 显示 | **保留**：站点断点工具类 |
| `.carbon-more-menu` | 移动端“更多”弹层的纵向布局 | **部分**：Carbon `ComposedModal` + `Button` 已用；列表布局保留 |
| `.carbon-more-menu__item` | “更多”列表整行按钮 | **部分**：可用 Carbon `Button` 全宽；`justify-content` 保留 |
| `.carbon-more-menu__heading` | “更多”分组标题 | **保留**：Carbon Menu/Modal 无分组标题组件；排版已用 label-01 token |
| `.carbon-more-menu__rule` | “更多”分组分隔线 | **可改用**：Carbon `MenuItemDivider`（若改成 Menu）或保留 `hr` |

---

## C. 区块、菜单与字体检测（20）

| 选择器 | 用途 | 结论 |
| --- | --- | --- |
| `.carbon-section` | 区块纵向布局 | **可改用**：Carbon `Section` + `Stack` |
| `.carbon-section--form` | 表单区块的 32/40px 间距 | **可改用**：`Stack gap={7}` / `Stack gap={8}` |
| `.carbon-section--intro` | 说明区紧凑间距 | **可改用**：`Stack gap={3}` |
| `.carbon-section__heading` | 区块 h2 的 heading-03 排版 | **可改用**：Carbon `Heading` 提供语义层级；排版 token 仍需 class 或 inline style |
| `.carbon-section--form > .carbon-section__heading` | 表单标题到表单的 40px 标题区 | **可改用**：`Stack gap={8}` 或 Carbon `Section` |
| `.carbon-section__heading-row` | 标题 + 右侧操作的 flex 行 | **保留**：Carbon 无标题行布局原语 |
| `.carbon-section__heading-end` | 标题右侧按钮组 | **部分**：Carbon `ButtonSet` 可承担按钮组；flex 仍保留 |
| `.carbon-section__hint` | 区块级辅助说明 | **保留**：Carbon 无独立 helper text 组件；已用 helper-text-01 token |
| `.carbon-section__paragraph` | 段落 `margin: 0` | **直接**：可删除，交由 Carbon body 类型/默认段落间距处理 |
| `.carbon-inline-links` | 行内外链 flex 排列 | **部分**：Carbon `Link` 已用；flex 布局保留 |
| `.carbon-list` | 待办列表 `<ul>` 缩进 | **直接**：改用 Carbon `UnorderedList` + `ListItem` |
| `.carbon-fill-menu-anchor` | “按线路填充站点”菜单锚点 | **保留**：Carbon `Menu` 需要参照容器 |
| `.carbon-menu-heading` | 按线路填充菜单的可见分组标题 | **保留**：Carbon `MenuItemGroup` 的 label 只输出 `aria-label`，没有可见标题；必须自定义 |
| `.carbon-line-swatch` | 线路任意色圆点 | **保留**：Carbon 无任意色 ColorPicker/色点组件 |
| `.carbon-font-list` | 字体检测结果列表容器 | **可改用**：Carbon `ContainedList` 或 `StructuredList` |
| `.carbon-font-list__row` | 字体名/字体族/状态三列 | **可改用**：`ContainedList` 的 `label` + `action`，或 `StructuredListRow` |
| `.carbon-font-list__name` | 检测项中文名 | **可改用**：`ContainedList` 标题 + heading-compact-01 token |
| `.carbon-font-list__family` | 原始字体族名（Plex Mono） | **可改用**：同上，等宽部分用 Carbon Plex Mono 栈 |
| `.carbon-rule` | 表单/弹层内水平分隔线 | **保留**：Carbon Core 无独立 Rule 组件；`hr` + border token 足够 |

---

## D. 表单（20）

| 选择器 | 用途 | 结论 |
| --- | --- | --- |
| `.carbon-form` | 表单纵向 stack | **可改用**：Carbon `Form` + `Stack`；当前是 div |
| `.carbon-form__row` | 两列表单行 | **可改用**：Carbon `Grid` + `Column`（2 列） |
| `.carbon-settings-grid` | 生成设置的两列 grid | **可改用**：Carbon `Grid`/`Column`；响应式断点仍需自定义 |
| `.carbon-settings-grid__full` | 跨两列的整行字段 | **可改用**：Carbon `Column sm={4} md={8} lg={16}` |
| `.carbon-form__actions` | 表单底部按钮行 | **可改用**：Carbon `ButtonSet` |
| `.carbon-field` | 单个字段的纵向 stack | **可改用**：Carbon `FormItem` + `Stack` |
| `.carbon-field-label` | 原生颜色输入等自定义字段的 label | **可改用**：Carbon `FormLabel`；原生 color input 仍保留 |
| `.carbon-form-group` | `FormGroup` 的 fieldset 重置 | **直接**：Carbon `FormGroup` 自带 fieldset；该类只补 margin，可收敛 |
| `.carbon-form-group > legend` | FormGroup legend 的排版 | **直接**：Carbon `FormGroup` 已输出 `.cds--label`；可删除自定义 legend 排版 |
| `.carbon-checkbox-stack` | 三个复选框纵向排列 | **可改用**：Carbon `CheckboxGroup` 或 `Stack` |
| `.carbon-through-running` | 贯通运营内联组纵向 stack | **可改用**：Carbon `Stack` |
| `.carbon-through-running__editor` | 编辑器自身的最小宽度 | **可直接删除**：仅 `min-width: 0` |
| `.carbon-segment-row` | 段线路编号 + 接续站两列 | **可改用**：Carbon `Grid`/`Row`/`Column` |
| `.carbon-color-field` | 原生 color input 字段容器 | **保留**：Carbon Core 无 ColorPicker |
| `.carbon-color-field__input` | 原生 color input 的外观 | **保留**：同上；只使用 Carbon 边框/背景 token |
| `.carbon-color-field--compact .carbon-color-field__input` | 紧凑颜色块尺寸 | **保留**：同上 |
| `.carbon-color-field__input:focus` | 颜色输入聚焦环 | **保留**：Carbon 无 ColorPicker，但可用 Carbon focus token 保留 |
| `.carbon-hint` | 表单辅助说明 | **部分**：可用 `FormGroup message/messageText` 或 `InlineNotification`；文本级提示保留 |
| `.carbon-error-text` | 贯通运营校验错误 | **可改用**：Carbon `InlineNotification kind="error"` 或 `FormGroup invalid` + message |
| `.carbon-form-group`（重复） | 同上 | **直接** |

---

## E. 数据表（22）

| 选择器 | 用途 | 结论 |
| --- | --- | --- |
| `.carbon-station-table-section` | 站点表区块纵向布局 | **保留**：表格与工具栏的站点布局 |
| `.carbon-table-container` | 表格容器宽度 | **直接**：Carbon `TableContainer` 已负责；可删该 class 的宽度声明 |
| `.carbon-station-table` | `table-layout: fixed` | **保留**：Carbon Table 不暴露列宽/固定布局 API |
| `.carbon-station-table__col-name` | 中文名列宽 28% | **保留**：Carbon Table 无列宽 prop；需 `colgroup` |
| `.carbon-station-table__col-en` | 英文名列宽 34% | **保留**：同上 |
| `.carbon-station-table__col-transfer` | 换乘列自适应宽 | **保留**：同上 |
| `.carbon-station-table__col-action` | 操作列 96px | **保留**：同上 |
| `.carbon-station-row` | 行可点击光标 | **部分**：Carbon `TableRow` 已用；光标为业务提示 |
| `.carbon-station-row.is-current` | 当前站整行高亮 | **直接**：Carbon `TableRow isSelected` 已传入；可删该 class |
| `.carbon-station-row.is-current td` | 当前站单元格背景 | **直接**：同上，Carbon selected 样式覆盖 |
| `.carbon-station-row:focus-visible` | 行键盘焦点环 | **可改用**：Carbon `TableRow`/全局 focus token；若 Carbon 默认不覆盖行，保留 |
| `.carbon-station-action-cell` | 操作列宽度 | **保留**：列宽同 colgroup |
| `.carbon-station-action-buttons` | 编辑/删除按钮横排 | **部分**：Carbon `IconButton` 已用；可换 `TableActionList` 或保留 flex |
| `.carbon-cell-input` | 站点名行内 textarea | **保留**：Carbon 无 inline edit cell 组件 |
| `.carbon-cell-input--ch` | 中文名列字重 | **保留**：随 inline edit；已用 body token |
| `.carbon-cell-input::placeholder` | 行内编辑 placeholder 色 | **保留**：Carbon `TextArea` 的 placeholder 样式不适用于自绘 textarea；已用 token |
| `.carbon-cell-input:hover` | 行内编辑 hover 边框 | **保留**：同上 |
| `.carbon-cell-input:focus` | 行内编辑 focus 背景/描边 | **保留**：同上 |
| `.carbon-transfer-list` | 换乘 Tag 自动换行 | **保留**：Carbon `Stack` 是单行/单列，不支持自动 wrap 的 badge 组 |
| `.carbon-transfer-badge` | Carbon Tag 的紧凑高度/字号覆盖 | **部分**：Tag 已是 Carbon 组件；紧凑 20px 是上一轮“胶囊过大”的业务要求 |
| `.carbon-transfer-badge .cds--tag__label` | Tag 内部 label 字号/行高 | **保留**：Carbon Tag 没有 xs，需覆盖内部 label 才能压到 20px |

---

## F. 预览卡（8）

| 选择器 | 用途 | 结论 |
| --- | --- | --- |
| `.carbon-badge-card` | 单张预览卡的容器 | **可改用**：Carbon `Tile`（会引入背景/padding，需视觉确认） |
| `.carbon-badge-card + .carbon-badge-card` | 预览卡之间的分隔线/间距 | **可改用**：Carbon `Stack` + `hr`/`Tile` 间距 |
| `.carbon-badge-card__heading` | 卡标题 + 操作按钮行 | **可改用**：`Stack orientation="horizontal"` 或 `Tile` 内布局 |
| `.carbon-badge-card__title` | 卡标题 heading-compact-02 | **可改用**：Carbon `Heading` + type token |
| `.carbon-badge-card__actions` | 下载/放大按钮组 | **部分**：Carbon `Button`/`IconButton` 已用；flex 保留 |
| `.carbon-badge-preview` | 预览 SVG 的上间距 | **保留**：预览卡布局 |
| `.carbon-badge-preview svg.badge-svg` | 产品 SVG 白底/边框 | **保留**：产品输出，不能 Carbon 化 |
| `.carbon-preview` / `__inner` / `__loading` | 已见 A 组 | 见 A 组 |

---

## G. 弹层、自动保存、关于、示例、缩放（30）

| 选择器 | 用途 | 结论 |
| --- | --- | --- |
| `.carbon-dialog .carbon-dialog__container` | ≤720px 弹层全屏 | **保留**：Carbon `ComposedModal` 无移动端全屏变体 |
| `.carbon-dialog__container.carbon-dialog__container--narrow` | 窄弹层宽度 | **可改用**：Carbon `ComposedModal size="sm"` |
| `.carbon-dialog__container.carbon-dialog__container--more` | 移动端“更多”宽度 | **可改用**：Carbon `size="sm"` 或保留 |
| `.carbon-dialog__container.carbon-dialog__container--page` | 页面型弹层宽度 | **可改用**：Carbon `size="lg"`；40rem 与 Carbon lg 宽度需核对 |
| `.carbon-dialog__container.carbon-dialog__container--about` | 关于弹层 48rem | **部分**：核心无 AboutModal，宽度自定义 |
| `.carbon-dialog__container.carbon-dialog__container--example` | 示例弹层 56rem | **保留**：超 Carbon lg 的宽内容 |
| `.carbon-dialog__container.carbon-dialog__container--iframe` | iframe 工具弹层 60rem | **保留**：iframe 需要宽内容 |
| `.carbon-dialog__container.carbon-dialog__container--zoom` | SVG 放大弹层 96rem + 高度 | **保留**：Carbon 无全屏/大画布弹层 |
| `.carbon-dialog__note` | 弹层顶部说明文字 | **可改用**：Carbon `InlineNotification kind="info"` 或保留 helper text |
| `.carbon-dialog__body-text` | 弹层正文段落 `margin: 0` | **直接**：无实际样式，可删除 |
| `.carbon-tool-iframe` | RMG / Metro Studio iframe | **保留**：Carbon 无 iframe 工具容器 |
| `.carbon-autosave-list` | 自动保存记录列表 | **可改用**：Carbon `ContainedList` 或 `StructuredList` |
| `.carbon-autosave-list__item` | 整行可点击的自动保存项 | **可改用**：`ContainedList` 的 `action`/`StructuredListRow`；键盘语义需补 |
| `.carbon-autosave-list__time` | 保存时间 | **可改用**：`StructuredListCell`/label-01 token |
| `.carbon-autosave-list__summary` | 保存摘要 | **可改用**：`StructuredListCell` |
| `.carbon-about` | 关于弹层纵向布局 | **保留**：Carbon Core 无 AboutModal；`@carbon/ibm-products` 才有 |
| `.carbon-about__app` | 应用名 heading-03 | **保留**：About 内容排版；可用 `Heading` |
| `.carbon-about__meta` | 版本/Beta 说明 | **保留**：同上 |
| `.carbon-about__tagline` | 应用标语 | **保留**：同上 |
| `.carbon-about__section-title` | 致谢/反馈小节标题 | **保留**：同上；可用 `Heading` |
| `.carbon-about__links` | 关于页外链列表 | **可改用**：Carbon `UnorderedList`/`Link` |
| `.carbon-about__copyright` | 版权行 | **保留**：同上 |
| `.carbon-example-gallery` | 示例图片自适应网格 | **可改用**：Carbon `Grid` + `Column` 或 `TileGroup` |
| `.carbon-example-gallery__item` | 单个示例图容器 | **可改用**：`Tile`/`Column` |
| `.carbon-example-gallery__item img` | 示例图边框/背景 | **保留**：图片内容样式 |
| `.carbon-example-gallery__item figcaption` | 示例图说明 | **可改用**：`Tile` 描述/helper-text token |
| `.carbon-zoom` | 缩放弹层纵向布局 | **部分**：Carbon `Slider` 已用；布局保留 |
| `.carbon-zoom__toolbar` | 缩放工具条 | **保留**：Carbon 无现成“缩放工具条” |
| `.carbon-zoom__slider` | Slider 弹性宽度 | **保留**：Carbon `Slider` 宽度布局 |
| `.carbon-zoom__value` | 百分比数值对齐 | **保留**：布局/等宽数字 |
| `.carbon-zoom__body` | 缩放画布滚动区 | **保留**：Carbon 无画布容器 |
| `.carbon-zoom__scaled` | 缩放内容宽度 | **保留**：同上 |
| `.carbon-zoom__scaled svg` | 缩放 SVG 背景 | **保留**：产品输出 |

---

## H. 产品 SVG 提示层（11）

| 选择器 | 用途 | 结论 |
| --- | --- | --- |
| `.direction-badge-preview-wrap` | DirectionBadge/RouteBadge 的 HTML 包装层 | **保留**：产品组件结构，Carbon 无对应 |
| `.direction-badge-preview-wrap > svg.badge-svg` | 包装层内 SVG 宽度 | **保留**：产品输出 |
| `.line-id-attribution-layer` | 线路号方块署名浮层的全尺寸层 | **保留**：产品交互 |
| `.line-id-attribution-anchor` | 浮层锚点定位 | **保留**：同上 |
| `.line-id-attribution-hit` | 小圆点点击热区 | **保留**：同上 |
| `.line-id-attribution-dot` | 署名提示小圆点 | **保留**：同上 |
| `.line-id-attribution-tooltip` | 署名/首站翻转提示气泡 | **保留**：同上；Carbon `Toggletip` 不适用于 SVG 叠加层 |
| `.line-id-attribution-tooltip.is-visible` | 气泡显示状态 | **保留**：同上 |
| `.line-id-attribution-tooltip-line` | 气泡内单行 | **保留**：同上 |
| `.line-id-attribution-tooltip-line + .line-id-attribution-tooltip-line` | 气泡多行间距 | **保留**：同上 |
| `.line-id-attribution-tooltip a` | 气泡内链接 | **保留**：同上 |

---

## 结论摘要

| 结论 | 主要对象 | 建议 |
| --- | --- | --- |
| **直接可删/可直接用 Carbon** | `.carbon-visually-hidden`、`.carbon-list`、`.carbon-dialog__body-text`、`.carbon-table-container`、`.carbon-station-row.is-current*`、`.carbon-form-group` 等 | 先做这批低风险替换 |
| **可改用 Carbon** | `Stack`/`Grid`/`Column` 布局、`Form`/`FormItem`/`FormLabel`/`CheckboxGroup`/`ButtonSet`、`ContainedList`/`StructuredList`、`Tile`/`Grid` 预览与示例、`Heading` 语义 | 需要改 JSX，但能减少约一半自定义选择器 |
| **部分** | 顶栏布局、弹层尺寸、DataTable 列宽、inline edit cell、Tag 紧凑覆盖、预览卡 | Carbon 负责主体，保留站点壳/产品约束 |
| **必须保留** | sticky 双栏/分隔线、移动端全屏弹层、iframe/缩放画布、关于弹层内容、产品 SVG 提示层、任意色字段 | Carbon Core 无对应或属于产品输出 |

> 若只做一轮，建议优先替换“直接”与“可改用”中的布局/表单原语（`Stack`、`Grid`、`Form`、`FormItem`、`FormLabel`、`CheckboxGroup`、`ButtonSet`、`ContainedList`、`StructuredList`），预计可减少约 35–45 个自定义选择器；顶栏、DataTable 列宽、产品 SVG 提示层应继续保留自定义。
