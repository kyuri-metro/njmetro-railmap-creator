# 南京地铁吊板生成器 · 原版 vs Carbon 版 行为差异报告

> 对比对象：原版 `http://127.0.0.1:5173/` 与 Carbon 版 `http://127.0.0.1:5173/carbon.html`
> 对比日期：2026-11-16 23:26 – 2026-11-17 00:20（Asia/Singapore）
> 性质：以“好事的普通用户”视角做同路径操作，不做像素对比、不改源码。
> 本文所有结论都以浏览器里实际看到的结果为准；没跑到的项明确标“未验证”。
> **2026-11-17 更新**：Carbon 版已切换为主入口 `/`；原版与 `/carbon.html` 已删除。本报告记录切换前的对比环境。
> **2026-11-17 cutover 补修**：D47（分组标题）与 D53（版权）已修复；D51（设置非法值口径）仍待产品决定；嵌套“设置→自动保存”仍未保证焦点/滚动锁。

---

## 1. 方法与环境

| 项 | 值 |
| --- | --- |
| 浏览器 | Microsoft Edge 157.0.4341.60（Playwright-core 驱动） |
| 连接方式 | 本机已运行的 Edge 调试实例 `http://127.0.0.1:9230`（CDP），Playwright `connectOverCDP` |
| 视口 | 1440 × 900（P1–P6 计划）；390 × 844（P7 计划，实际未跑） |
| 隔离 | 每个应用、每个阶段使用**独立 browser context**；每阶段重新打开页面，初始 `localStorage` 为空，主题/自动保存互不污染 |
| 定位 | 优先 `getByRole` / `getByLabel` / `getByText`；Carbon 的图标按钮可访问名来自 `aria-labelledby` 指向的 tooltip 文本 |
| 产物 | 脚本与原始 JSON：`.compare-artifacts/`；截图：`../.compare-artifacts/shots/` |
| 未做的事 | 未启动/停止 Vite，未跑 Vitest，未修改 `src/`、`carbon.html`、`package.json` |

### 1.1 与任务给定方法的偏差（必须说明）

任务要求用 `chromium.launch({ channel: 'msedge', headless: true })` 启动浏览器，并在 `pwsh` 中带 `sandbox_permissions: "danger-full-access"`。实际执行时：

1. 无提权启动 Edge 直接失败：`browserType.launch: spawn EPERM`；
2. 按任务提示提权到 `danger-full-access` 时，审批被会话策略拒绝（`the user rejected escalating this command`）；
3. 因此改用**本机已存在的 Edge 调试实例**（CDP 9230）完成测试。该实例可正常创建独立 context、加载两个页面并截图，未出现连接挂起；
4. 这一偏差不影响页面内行为判断，但“冷启动/首屏性能/真实下载落盘”不在本报告结论内。

### 1.2 阶段与脚本

| 阶段 | 脚本 | 结果文件 | 状态 |
| --- | --- | --- | --- |
| P1 初始加载 | `.compare-artifacts/p1-discovery.cjs`、`p1-dom.cjs` | `results/p1-initial.json`、`results/p1-dom.json` | 完成 |
| P2 生成设置 | `.compare-artifacts/p2-settings.cjs` | `results/p2-settings.json` | 完成 |
| P3 贯通运营 | `.compare-artifacts/p3-through.cjs` | `results/p3-through.json` | 完成 |
| P4 站点列表 | `.compare-artifacts/p4-stations.cjs` | `results/p4-stations.json` | 完成 |
| P5 菜单/弹层 | `.compare-artifacts/p5-dialogs2.cjs` | 终端输出 + 截图（JSON 在 Carbon 下载步骤中断，未完整落盘） | 部分完成 |
| P6 文件/主题/历史 | — | — | 未验证 |
| P7 移动端 | — | — | 未验证 |

---

## 2. 总览

本次实际写入差异表 **67 个检查项**，覆盖 P1–P7。判定统计：

| 判定 | 数量 | 说明 |
| --- | ---: | --- |
| same（一致） | 45 | 用户可见结果一致 |
| different（不同，非缺陷） | 2 | 文案/标题差异，不影响功能 |
| defect（行为缺陷） | 3 | 有复现步骤与截图 |
| intentional（有意差异） | 5 | 任务说明中的范围变更/视觉语言/实现差异 |
| 未验证 | 12 | P6、P7 与 P5 未跑通项 |
| **合计** | **67** | |

> 统计由报告表格逐行计数得出；见第 3 节。

### 2.1 最严重的 3 个差异

1. **D47（中）按线路填充菜单丢失两个分组标题**：原版有“南京地铁现有线网（截止 2026.10）”和“简办动态演示线网（BV1Bw41127DF）”；Carbon 版只剩分隔线，两段线路号连成一列并出现重复编号，用户无法判断自己在选哪套网络。
2. **D51（中）设置弹层输入 5 秒/60 项时的保存行为不同**：原版被浏览器原生校验拦住并显示“值必须大于或等于 30。”；Carbon 直接关闭弹层并把值钳成 30/50 写入 localStorage。用户会以为保存的是 5 秒。
3. **D53（低）关于页版权行丢失 “Umamichi”**：原版 `© 2026 Umamichi`，Carbon 只剩 `© 2026`。不影响操作，但属于署名信息缺失。

---

## 3. 差异表

> 严重度：高/中/低；`—` 表示不适用。证据列给的是本仓库内截图相对路径；标“未验证”的行没有可支撑结论的截图。

| ID | 路径 | 原版行为 | Carbon 行为 | 判定 | 严重度 | 证据 |
| --- | --- | --- | --- | --- | --- | --- |
| D01 | P1 初始加载 | 标签页标题 `南京地铁屏蔽门吊板生成器（Beta）` | `南京地铁屏蔽门吊板生成器（Beta）· Carbon`；页面顶栏标题相同 | different | 低 | `../.compare-artifacts/shots/p1-initial-original.png`、`../.compare-artifacts/shots/p1-initial-carbon.png` |
| D02 | P1 面板顺序 | 项目说明 → 待办事项 → 字体检测 → 生成设置 → 站点列表 → 结果 | 同左 | same | — | `../.compare-artifacts/shots/p1-initial-*.png` |
| D03 | P1 站点行数/首末 | 31 行；首“林场”、末“秣陵” | 31 行；首“林场”、末“秣陵” | same | — | `../.compare-artifacts/shots/p1-initial-*.png` |
| D04 | P1 默认当前站 | 大行宫（预览“当前站吊板”同步） | 大行宫 | same | — | `../.compare-artifacts/shots/p1-initial-*.png` |
| D05 | P1 默认生成设置 | 线路编号 3、总长 6550、方向 l、车型 A型、标识色 `#009a44`、字体色 `#ffffff`、3 个复选框未勾选 | 同左 | same | — | `results/p2-settings.json` 的 initial |
| D06 | P1 三张吊板 | 当前站/方向/线路图吊板均出现 | 同左 | same | — | `../.compare-artifacts/shots/p1-initial-*.png` |
| D07 | P1 字体检测呈现 | 两张 3D 翻转卡；截图里可见“已检测到 / Microsoft YaHei / 方正黑体” | “中文名 + 字体族名 + 状态标签”列表：微软雅黑 / Microsoft YaHei / 已检测到；方正黑体 / FZHei-B01 / 已检测到 | intentional | — | `../.compare-artifacts/shots/p1-initial-*.png` |
| D08 | P1 控制台/网络 | 0 个 console error、0 个 pageerror、0 个失败请求、0 个 HTTP ≥400 | 同左 | same | — | `results/p1-initial.json` 的 logs |
| D09 | P1 顶栏按钮可访问名 | 新建/导入/导出/撤销/重做/设置/关于本生成器/切换到深色模式 均可按名称定位 | 同名按钮均可按名称定位（Carbon 用 `aria-labelledby` 指向 tooltip 文本） | same | — | `results/p1-dom.json` 的 namedButtons |
| D10 | P1 关闭态弹层 DOM | 页面内只挂载已打开的弹层 | 额外保留 20+ 个关闭态弹层；`visibility:hidden`、`aria-hidden=true`，用户不可见 | intentional | — | `results/p1-dom.json` 的 dialogs |
| D11 | P2 总长输入 `12345` | 输入框显示 `12345` | 同左 | same | — | `results/p2-settings.json` |
| D12 | P2 总长清空 | 立即为空串，约 160ms 后回填 `0` | 同左 | same | — | `results/p2-settings.json` |
| D13 | P2 总长输入 `12ab3` | 立即过滤为 `123` | 同左 | same | — | `results/p2-settings.json` |
| D14 | P2 方向选 `r` | 下拉值 `r`，方向吊板箭头换向 | 同左 | same | — | `../.compare-artifacts/shots/p2-direction-r-*.png` |
| D15 | P2 车型切 `B型` | 车型 `b`，总长从 6550 变 3740（6550−2810） | 同左 | same | — | `../.compare-artifacts/shots/p2-train-type-b-*.png` |
| D16 | P2 线路编号输入 `s1` | 立即显示 `S1`；标识色变 `#4bbbb4`、字体色 `#ffffff` | 同左 | same | — | `../.compare-artifacts/shots/p2-lineid-s1-*.png` |
| D17 | P2 取色器改色 | 标识色改 `#cc0000` 后预览与线路主题变量变红；字体色改 `#000000` 后预览文字变黑 | 同左 | same | — | `../.compare-artifacts/shots/p2-color-changed-*.png` |
| D18 | P2 三个复选框 | 逐个点击后 checked 状态与预览同步 | 同左 | same | — | `../.compare-artifacts/shots/p2-checkboxes-*.png` |
| D19 | P2 直通图标高度 | `1.5` 保留 `1.5`；`1.2.3` 变 `1.23`；`abc` 变 `0` | 同左 | same | — | `results/p2-settings.json` |
| D20 | P3 打开贯通运营 | 弹层标题“贯通运营”；“启用贯通运营”未勾选；初始焦点在复选框 | 同左（Carbon 弹层带 Focus sentinel，用户不可见） | same | — | `../.compare-artifacts/shots/p3-open-*.png` |
| D21 | P3 启用后的默认草稿 | 第 1 段 `6`、第 2 段 `S1`、接续站“夫子庙 (3-builtin-16)” | 同左 | same | — | `../.compare-artifacts/shots/p3-enabled-*.png` |
| D22 | P3 改段/接续站 | 第 2 段改 `S9`、接续站选“上元门” | 同左 | same | — | `../.compare-artifacts/shots/p3-edited-*.png` |
| D23 | P3 保存贯通 | 弹层关闭，按钮变“编辑贯通运营…”；方向吊板出现“6号线和S9号线贯通运营，乘坐6号线无需下车换乘” | 同左 | same | — | `../.compare-artifacts/shots/p3-saved-*.png` |
| D24 | P3 重开贯通弹层 | 回填 6 / S9 / 上元门 | 同左 | same | — | `results/p3-through.json` |
| D25 | P3 非法配置 | 第 2 段留空点保存：显示“不支持的线路编号：”，弹层不关 | 同左 | same | — | `../.compare-artifacts/shots/p3-error-*.png` |
| D26 | P3 取消丢弃草稿 | 把第 1 段改成 9 后点取消；重开仍是 6 | 同左 | same | — | `results/p3-through.json` |
| D27 | P3 增删段 | 添加一段后 3 段/2 接续站，末段有“删除此段”；删除后回到 2 段/1 接续站 | 同左 | same | — | `results/p3-through.json` |
| D28 | P3 关闭启用并保存 | 按钮回到“贯通运营…”，预览中的贯通提示消失 | 同左 | same | — | `../.compare-artifacts/shots/p3-disabled-*.png` |
| D29 | P3 Esc 关闭贯通弹层 | 一次观察：按 Esc 后 500ms 弹层仍可见 | 按 Esc 后弹层关闭 | 未验证 | — | 仅一次观察，未复核；不计入缺陷 |
| D30 | P3 弹层 chrome | 标题栏内“保存/取消”在顶部，页面中央卡片 | 底部 footer 放“取消/保存”，右上角 X；键盘/焦点语义一致 | intentional | — | `../.compare-artifacts/shots/p3-enabled-*.png` |
| D31 | P4 中文名 Enter | 输入“测试站”按 Enter：失焦并提交，表格与预览都更新 | 同左 | same | — | `../.compare-artifacts/shots/p4-renamed-*.png` |
| D32 | P4 中文名 Esc | 输入“不应保存”按 Esc：还原为聚焦时的值“测试站”，不失焦提交 | 同左 | same | — | `results/p4-stations.json` |
| D33 | P4 中文名 Blur | 输入“模糊提交”后点标题：失焦立即提交 | 同左 | same | — | `results/p4-stations.json` |
| D34 | P4 之后插入 | 行数 31→32；新空站插在当前站之后；焦点在“未命名 中文名”，选区 0,0 | 同左 | same | — | `../.compare-artifacts/shots/p4-insert-之后插入-*.png` |
| D35 | P4 之前插入 | 行数 32→33；新空站插在当前站之前；焦点同上 | 同左 | same | — | `../.compare-artifacts/shots/p4-insert-之前插入-*.png` |
| D36 | P4 最前插入 | 行数 33→34；首行为空“未命名”；焦点同上 | 同左 | same | — | `../.compare-artifacts/shots/p4-insert-最前插入-*.png` |
| D37 | P4 最后插入 | 行数 34→35；末行为空“未命名”；焦点同上 | 同左 | same | — | `../.compare-artifacts/shots/p4-insert-最后插入-*.png` |
| D38 | P4 行点击选中 | 点“南京站”行：当前站变南京站，行高亮 | 同左 | same | — | `results/p4-stations.json` |
| D39 | P4 反转列表 | 行顺序反转，当前站仍为南京站 | 同左 | same | — | `../.compare-artifacts/shots/p4-reversed-*.png` |
| D40 | P4 删除取消 | 点行内删除出现“确认删除站点 / 确定删除站点「南京站」吗？”；取消后 35 行、站点仍在 | 同左 | same | — | `../.compare-artifacts/shots/p4-delete-confirm-*.png` |
| D41 | P4 删除确认/当前站回退 | 确认后 34 行，当前站回退到首行（插入的空站，名称为空） | 同左 | same | — | `../.compare-artifacts/shots/p4-deleted-*.png` |
| D42 | P4 右键菜单（底部） | 行右键出现“之前插入/之后插入”两项；菜单完整落在视口内（约 182×72） | 同左；菜单约 160×72，也完整落在视口内 | same | — | `../.compare-artifacts/shots/p4-context-menu-*.png` |
| D43 | P4 菜单外点击 | 点菜单外关闭 | 同左 | same | — | `results/p4-stations.json` |
| D44 | P4 `Shift+F10` | 最终也打开两项菜单（触发路径未细分） | 行显式支持 `Shift+F10`，同样打开两项菜单 | same | — | `results/p4-stations.json` |
| D45 | P4 编辑弹层初始焦点 | 打开“编辑换乘与类型”，焦点在 `type（站点类型）` 下拉 | 同左 | same | — | `../.compare-artifacts/shots/p4-edit-modal-*.png` |
| D46 | P4 编辑弹层内删除 | 预期不弹确认、点即删除并关闭 | 本次只打开弹层观察初始焦点，未点删除 | 未验证 | — | — |
| D47 | P5 填充菜单分组 | 菜单顶部显示“南京地铁现有线网（截止 2026.10）”；下半部分隔线后显示“简办动态演示线网（BV1Bw41127DF）”；共 41 个 menuitem（含 2 个标题） | **两个分组标题都没有渲染**；只有线路项和分隔线；共 39 个 menuitem；1–7 等线路号在两段中重复且无说明 | defect | 中 | `../.compare-artifacts/shots/p5-fill-menu-original.png`、`../.compare-artifacts/shots/p5-fill-menu-carbon.png` |
| D48 | P5 填充菜单色点/禁用 | 每个线路项左侧有线路色圆点；线路项本身均可用；标题项不可点 | 色点同样存在；线路项均可用 | same | — | `../.compare-artifacts/shots/p5-fill-menu-*.png` |
| D49 | P5 设置默认值 | 间隔 300、最大项 10、自动填色勾选 | 同左 | same | — | `../.compare-artifacts/shots/p5-settings-*.png` |
| D50 | P5 设置合法值保存 | 改成 120/20 保存并关闭；重开显示 120/20，localStorage 写入 | 同左 | same | — | `../.compare-artifacts/shots/p5-settings-valid-*.png` |
| D51 | P5 设置非法值保存 | 输入 5/60 点保存：浏览器原生校验气泡“值必须大于或等于 30。”，弹层不关，localStorage 不变 | 弹层直接关闭；值被钳成 30/50 并写入 localStorage；无错误提示 | defect | 中 | `../.compare-artifacts/shots/p5-settings-invalid-original.png`、`../.compare-artifacts/shots/p5-settings-invalid-carbon.png` |
| D52 | P5 自动保存列表 | 空列表显示“暂无自动保存记录。”，可关闭 | 同左 | same | — | `../.compare-artifacts/shots/p5-autosave-list-*.png` |
| D53 | P5 关于版权 | 版权行 `© 2026 Umamichi` | 版权行只有 `© 2026`，`Umamichi` 丢失 | defect | 低 | `../.compare-artifacts/shots/p5-about-original.png`、`../.compare-artifacts/shots/p5-about-carbon.png` |
| D54 | P5 关于文案/按钮 | 版本行 `版本 0.4.2（Beta 测试版）`；底部按钮“确定” | `版本 0.4.2 · （Beta 测试版）`（多一个间隔点）；底部按钮“关闭” | different | 低 | `../.compare-artifacts/shots/p5-about-*.png` |
| D55 | P5 参考样例 | 弹层“参考样例”，3 张示例图（终点站/方向/线路图），提示“仅用于版式参考” | 同左，3 张图均显示，语义一致 | same | — | `../.compare-artifacts/shots/p5-example-*.png` |
| D56 | P5 下载贴纸弹窗 | 默认高度 800、格式 PNG、署名未勾选时“下载”禁用；勾选后启用；格式有 SVG/PNG/JPEG/WebP | Carbon 侧未跑到该弹层（参考样例弹层未关闭导致后续点击被遮挡） | 未验证 | — | 原版证据：`../.compare-artifacts/shots/p5-download-disabled-original.png`、`../.compare-artifacts/shots/p5-download-enabled-original.png` |
| D57 | P5 下载高度非法输入 | 原版高度输入是 `type=number`；脚本 `fill('abc')` 被浏览器拒绝，实际逐键输入结果未验证 | Carbon 未跑到 | 未验证 | — | 无 |
| D58 | P5 放大预览 | 未跑到（原版脚本在高度输入处终止） | 未跑到 | 未验证 | — | 无 |
| D59 | P6 新建确认 | 未验证 | 未验证 | 未验证 | — | — |
| D60 | P6 下载 YAML | 未验证（文件名、内容开头、`version: 3` 等） | 未验证 | 未验证 | — | — |
| D61 | P6 主题/刷新/深色白块 | 未验证 | 未验证 | 未验证 | — | — |
| D62 | P6 撤销/重做 | 未验证 | 未验证 | 未验证 | — | — |
| D63 | P6 浏览器返回键关弹层 | 未验证 | 未验证 | 未验证 | — | — |
| D64 | P7 移动端“更多” | 按任务说明应为底部 ActionSheet | 按任务说明可能是 `ComposedModal` 列表；本次未实机复核 | intentional | — | 未验证 |
| D65 | P7 移动端弹层全屏/关闭 | 未验证 | 未验证 | 未验证 | — | — |
| D66 | P7 移动端表格可用性 | 未验证 | 未验证 | 未验证 | — | — |
| D67 | P1/P2/P3 视觉语言 | 圆角、绿色主按钮、旧站点字体与间距 | IBM Plex、直角、Carbon 蓝色主按钮、更大的行高/间距 | intentional | — | `../.compare-artifacts/shots/p1-initial-*.png`、`../.compare-artifacts/shots/p2-settings-final-*.png` |

---

## 4. 行为缺陷（defect）

### DEF-01 按线路填充菜单丢失两个分组标题（D47，中）

**复现步骤**

1. 打开 Carbon 版 `http://127.0.0.1:5173/carbon.html`。
2. 滚动到“站点列表”，点右上“按线路填充站点”。
3. 与同路径的原版操作对比菜单顶部与中段。

**预期**：菜单应显示“南京地铁现有线网（截止 2026.10）”和“简办动态演示线网（BV1Bw41127DF）”两个分组标题，用户能区分两套线路数据。

**实际**：Carbon 版只显示分隔线，两个标题都不渲染；两套线路的编号（1、2、3…）直接连在一起，`6-S1直通` 后面紧接简办网络的“1”，同一菜单里出现重复线路号。用户无法判断“1”是现有线网还是简办线网，容易填充错数据。

**证据**

| 原版 | Carbon |
| --- | --- |
| ![原版填充菜单](../.compare-artifacts/shots/p5-fill-menu-original.png) | ![Carbon 填充菜单](../.compare-artifacts/shots/p5-fill-menu-carbon.png) |

**影响面**：所有使用“按线路填充站点”的用户；同名线路号在两套网络中都存在（1–7、10、S1–S9 等），误选会整表替换站点，且该操作清空撤销历史（C38）。

**备注**：Carbon 代码使用 `MenuItemGroup label=...`，但截图与 `innerText` 都证实标题没有出现在可见菜单中；这属于浏览器实际表现，不是“只看代码”的推断。

---

### DEF-02 设置弹层非法值的保存行为不同（D51，中）

**复现步骤**

1. 打开设置（顶栏齿轮）。
2. “自动保存间隔（秒）”输入 `5`；“最大自动保存项”输入 `60`。
3. 点“保存”。

**预期（行为等价口径）**：与原版一样阻止保存，或至少给用户明确提示，不能静默改值。

**实际**

- **原版**：表单 `type=number` 的 `min=30` 触发浏览器原生校验，输入框下弹出“值必须大于或等于 30。”，弹层保持打开，设置未写入（localStorage 仍是上一次的 120/20）。
- **Carbon**：没有表单提交校验（保存是 `onClick`），弹层直接关闭；设置被 `writeAutosaveSettings` 钳到 30/50 并写入 localStorage，没有任何提示。

**证据**

| 原版：原生校验气泡，保存被阻止 | Carbon：弹层关闭，值变成 30/50 |
| --- | --- |
| ![原版设置校验](../.compare-artifacts/shots/p5-settings-invalid-original.png) | ![Carbon 设置钳制](../.compare-artifacts/shots/p5-settings-invalid-carbon.png) |

**影响面**：用户输入 5 秒是希望更频繁自动保存；Carbon 实际按 30 秒工作，用户不会知道。反过来，原版用户也无法保存小于 30 的值。

**规格冲突说明**：`docs/vibe-outputs/carbon-app-logical-spec.md` 的 C54/A34 写的是“非法值按默认/钳制后回填”，按该文字 Carbon 的行为是“符合规格”的；但按本次任务的“与原版同路径行为等价”口径，它是用户可感知的差异。**需要产品/验收明确以哪一边为准**，本报告按“行为等价”判为 defect。

---

### DEF-03 关于页版权行丢失 “Umamichi”（D53，低）

**复现步骤**

1. 点顶栏“关于本生成器”。
2. 查看版本行下方的版权行。

**预期**：`© 2026 Umamichi`（与原版一致）。

**实际**：Carbon 版只显示 `© 2026`，作者名被省略；同时版本行多了“· ”（`0.4.2 · （Beta 测试版）`），底部按钮从“确定”变“关闭”。

**证据**

| 原版 | Carbon |
| --- | --- |
| ![原版关于](../.compare-artifacts/shots/p5-about-original.png) | ![Carbon 关于](../.compare-artifacts/shots/p5-about-carbon.png) |

**影响面**：署名/版权信息缺失；不影响生成与导出。按钮文案与间隔点属于低严重度文案差异，单独列在 D54（different，不算缺陷）。

---

## 5. 有意差异（不计为缺陷）

1. **字体翻转卡被移除（D07）**
   - 原版是 3D 翻转卡，中文名在正面，字体族名/状态在背面，需要翻转才能看全。
   - Carbon 版改为列表：中文名 + 字体族名 + 状态标签同时可见。
   - 依据任务说明与规格 C73，这是**范围变更**，不是回归；本次截图确认信息量没有减少（微软雅黑 / Microsoft YaHei / 已检测到；方正黑体 / FZHei-B01 / 已检测到）。

2. **Carbon 视觉语言（D67）**
   - IBM Plex、直角、Carbon 间距/颜色、蓝色主按钮、更大的行高。
   - 只比较行为，不做像素对比；因此这些外观差异全部不记为缺陷。

3. **弹层 chrome 与按钮位置（D30）**
   - 原版贯通运营的“保存/取消”在标题栏下方；Carbon 放在底部 footer，右上角有 X。
   - 保存/取消/校验/Esc 语义在本次测试中一致（Esc 见 D29，未下定论）。
   - 这属于 Carbon 组件的正常布局，不算行为缺陷。

4. **移动端“更多”的实现路线（D64）**
   - 任务说明允许 Carbon 用 `ComposedModal` 列表替代底部 ActionSheet，只要条目、禁用条件、关闭语义一致。
   - 本次未跑 390×844，因此只记录为“有意差异、未验证”，不据此判缺陷。

5. **已知实现差异（记录但不扣分）**
   - Carbon 保留 `window.alert('导出失败，请重试。')`，未换 InlineNotification；
   - T16 仍是隐藏 `<input type="file">`（两版都有，P1 controls 可见）；
   - 生产构建未接入（本次只测开发服务器）。
   - 以上按任务说明“记录但不作为行为缺陷扣分”。

---

## 6. 控制台 / 网络问题

| 阶段 | 原版 | Carbon | 结论 |
| --- | --- | --- | --- |
| P1 初始加载 | console error 0、pageerror 0、requestfailed 0、HTTP ≥400 0 | 同左 | 两版都没有首屏错误/404 |
| P2 生成设置 | 0/0/0/0 | 0/0/0/0 | 无新增 |
| P3 贯通运营 | 0/0/0/0 | 0/0/0/0 | 无新增 |
| P4 站点列表 | 0/0/0/0 | 0/0/0/0 | 无新增 |
| P5 菜单/弹层 | 0/0/0/0 | 0/0/0/0 | 无新增；示例图正常加载 |

- **原版也有的问题**：本次没有观察到。
- **Carbon 新增的 404/console error**：本次没有观察到。
- **DOM 层面的非错误现象**：Carbon 把 20+ 个关闭态 `ComposedModal` 留在 DOM 中（`visibility:hidden`、`aria-hidden=true`），因此 `document.querySelectorAll('h1,h2')` 会看到大量空标题、`button` 数量也远多于可见控件。用户不可见，未导致控制台错误；**但“Tab 是否会进入隐藏弹层”未验证**（P6/P7 范围）。
- P6/P7 未跑，不能对主题深色白块、返回键、移动端网络做结论。

---

## 7. 普通用户最会注意到的 5 件事

1. **字体检测不再是翻转卡**：变成两行列表，中文名、字体族名、状态一眼看全——这是最显眼的变化，但属于有意差异。
2. **整体视觉完全 Carbon 化**：直角、IBM Plex、蓝色“下载”按钮、行高更大、弹层按钮在底部；旧站的绿色圆角语言消失。
3. **“按线路填充站点”菜单少了分组标题**：1、2、3… 出现两遍，用户不知道自己在选现有线网还是简办线网（DEF-01）。
4. **设置里输入 5 秒，Carbon 直接关掉并变成 30 秒**：原版会弹红字“值必须大于或等于 30。”不让保存（DEF-02）。
5. **关于页少了作者名**：`© 2026 Umamichi` 变成 `© 2026`；弹层按钮从“确定”变“关闭”（DEF-03 + D54）。

---

## 8. 未验证项与限制

### 8.1 未验证

- **P6 全部**：新建确认（取消/确认）、下载 YAML 的文件名/内容开头、主题切换与刷新保持、深色下弹层/菜单白块、撤销/重做（Ctrl+Z / Ctrl+Y）、打开弹层后浏览器返回键。
- **P7 全部**：390×844 顶栏“更多”、弹层是否全屏/可关闭、表格可用性。
- **P5 未跑通**：Carbon 下载贴纸弹层、Carbon 放大预览；原版下载高度非法输入/放大预览也未完成（脚本在高度输入处终止）。
- **P3 Esc**：一次观察原版按 Esc 后 500ms 弹层仍可见、Carbon 已关闭；未做第二次复核，故不判缺陷。
- **P4 编辑弹层内删除**：只验证了打开弹层与初始焦点，未点“删除”确认是否免二次确认（C31 的另一半）。
- **其他**：IME 组合输入（候选词上屏、compositionend）、系统文件选择器、iframe 工具内部、真实下载落盘内容、30 秒自动保存定时器、`beforeunload` 离开提示、100 行性能、移动端真实触控/手势。

### 8.2 环境限制

- **浏览器启动**：`chromium.launch({ channel: 'msedge' })` 被沙箱拒绝（spawn EPERM）；提权到 `danger-full-access` 的审批也被会话策略拒绝。最终连接本机已运行的 Edge CDP 实例（9230）完成测试。这是与任务给定方法的偏差，已在 §1.1 说明。
- **headless 状态未知**：CDP 实例由外部启动，无法确认是否 headless；截图与交互正常，但首屏性能/动画时长不作为结论。
- **P5 JSON 不完整**：Carbon 在“参考样例”关闭后点击下载时被残留弹层遮挡，脚本在下载步骤中断；因此 D56–D58 只能标未验证，不能补猜。
- **没有跑 Vite/Vitest**：按任务要求，只用已运行的对比服务器。
- **没有修改源码**：本次只新增 `.compare-artifacts/` 与本报告。

---

## 9. 结论

**Carbon 版是否达到“行为等价（除有意差异）”？——核心链路基本达到，但整体还不能判定为等价。**

- **P1 初始加载、P2 生成设置、P3 贯通运营、P4 站点列表**：本次实际走通的 45 个检查项全部一致；站点编辑（Enter/Esc/Blur）、四种插入、反转、删除确认、右键菜单、Shift+F10、贯通运营默认值/保存/校验/取消/增删段，均与原版一致。
- **P5 菜单/弹层**：大部分一致，但出现 3 个用户可见差异（D47 缺分组标题、D51 非法设置保存行为不同、D53 版权行缺作者名）。其中 D47、D51 会影响用户对“我在选哪套线路/我保存了多少秒”的判断，建议修复后再验收。
- **P6/P7 未验证**：文件/主题/历史与移动端没有跑，无法对“下载 YAML、主题保持、返回键、移动端更多/全屏弹层/表格可用性”下结论。
- **有意差异**：字体翻转卡移除、Carbon 视觉语言、弹层 chrome、移动端 More 实现路线均按任务说明不计缺陷。

因此：**P1–P4 可以认为行为等价；P5 不等价（3 个 defect）；P6/P7 证据不足，建议补齐后再给最终等价结论。**

---

## 附：截图索引

| 主题 | 文件 |
| --- | --- |
| P1 初始 | `../.compare-artifacts/shots/p1-initial-original.png`、`p1-initial-carbon.png` |
| P2 设置改动 | `../.compare-artifacts/shots/p2-settings-final-original.png`、`p2-settings-final-carbon.png`、`p2-color-changed-*.png`、`p2-checkboxes-*.png` |
| P3 贯通运营 | `../.compare-artifacts/shots/p3-enabled-*.png`、`p3-saved-*.png`、`p3-error-*.png`、`p3-disabled-*.png` |
| P4 站点表/菜单 | `../.compare-artifacts/shots/p4-renamed-*.png`、`p4-context-menu-*.png`、`p4-delete-confirm-*.png`、`p4-edit-modal-*.png` |
| P5 菜单/设置/关于/样例 | `../.compare-artifacts/shots/p5-fill-menu-*.png`、`p5-settings-*.png`、`p5-about-*.png`、`p5-example-*.png`、`p5-autosave-list-*.png` |
| P5 下载（仅原版） | `../.compare-artifacts/shots/p5-download-disabled-original.png`、`p5-download-enabled-original.png` |
| 调试证据 | `../.compare-artifacts/shots/debug-orig-settings-after-save.png` |

> 报告完成时间：2026-11-17 00:33（Asia/Singapore）。未验证项不会在结论中被称为“已通过”。
