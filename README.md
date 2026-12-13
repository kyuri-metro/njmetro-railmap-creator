# 南京地铁屏蔽门吊板生成器

[![React](https://img.shields.io/badge/React-19-222222?logo=react&logoColor=61DAFB)](https://react.dev/) [![TypeScript](https://img.shields.io/badge/TypeScript-5.9-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/) [![Vite](https://img.shields.io/badge/Vite-7.1-646CFF?logo=vite&logoColor=white)](https://vite.dev/)

一款南京地铁屏蔽门吊板生成器，可编辑站点列表、线路信息、画布参数等，并预览、下载生成的 SVG 结果。支持自身格式与 RMG 的导入/导出。

> [!TIP]
>
> 欢迎通过 [GitHub Issues](https://github.com/kyuri-metro/njmetro-railmap-creator/issues) 报告 bug、提出功能建议。

## 项目入口

- Cloudflare Pages 部署：https://njmetro-railmap-creator.umamichi.moe
- 包括参考图在内的文档：[docs/](docs/)

## 示例

![Terminus example](public/assets/terminus-badge.webp)

![Direction badge example](public/assets/direction-badge.webp)

![Route map example](public/assets/route-badge.webp)

## 本地部署

首先确保已安装 git 和 npm，并已在系统 PATH 中，然后

```bash
git clone https://github.com/kyuri-metro/njmetro-railmap-creator.git
npm i
npm run preview
```

稍等片刻，最终应该看到类似于

```
⎔ Starting local server...
[wrangler:info] Ready on http://127.0.0.1:8787
```

在浏览器打开该链接即可。

如果提示端口占用，可在 `npm run preview` 后加 `-- --port=(选一个10000以上的数字)`，使用自定义端口号启动。

## 更多部署

开发模式：


```bash
npm run dev
```

运行单元测试：

```bash
npm test
```

完整构建：

```bash
npm run build
```

> [!NOTE]
>
> 如果需要启用 RMG/Metro Studio 导入/导出功能，需要配置以下环境变量：
>
> ```bash
> VITE_KYURI_RMG_IFRAME_ORIGIN=https://your-rmg-converter.com
> VITE_KYURI_METRO_STUDIO_IFRAME_ORIGIN=https://your-metro-studio-converter.com
> ```

## 字体策略

- 本项目需依赖用户环境中的微软雅黑（中文）和方正黑体（英文、数字）字体，若不存在此两字体，将会回退到替代字体，导致文字尺寸或字形发生变化。由于版权限制不能随项目分发。为了最佳体验，需要用户自行确保环境中有安装**微软雅黑（Microsoft YaHei）和方正黑体（FZHei-B01）**
- 本项目具有依赖几何属性测量的简易字体检测功能，在缺少字体时，将会在预览区域，以及下载前进行提示。

> [!NOTE]
>
> 开发模式下在 URL 后添加：`/?debug-missing-fonts=1`，将会强制判定并模拟字体缺失行为。
>
> 该参数仅在 `npm run dev` 下生效，生产构建会忽略它。

## 致谢

本项目受到 [RMG](https://github.com/railmapgen/rmg) 项目的**启发**，在此表示感谢。

「简办」内置站点模板来自 B 站「简办动态演示」[BV1Bw41127DF](https://www.bilibili.com/video/BV1Bw41127DF)（公开建设规划等为依据），经作者私信授权用于本站；@纵横金陵、@萝铁杂谈、@油坊桥上的灯、@北落师门b0125 等对数据表、线路图等提出建议及修正的简办视频贡献者，以及私信或评论对简办动态演示提供信息的网友也应致谢。详情见 [docs/builtin-jianban-attribution.md](docs/builtin-jianban-attribution.md)。

**其中包含在建或规划研究中线路，站点设置与线路走向都有可能变化；请以市政府或地铁官方最终公布为准。**

## 许可证

[LISENCE](/LISENCE)
