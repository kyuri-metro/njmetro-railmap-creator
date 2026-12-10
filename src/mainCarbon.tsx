import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { Provider } from 'react-redux';
import { pkg } from '@carbon/ibm-products';
import AppCarbon from './AppCarbon';
import { useThemeMode } from './hooks/useThemeMode';
import { store } from './store';
import './styles/carbon.scss';
import './styles/carbon-app.css';
import '@carbon/ibm-products/css/index-without-carbon-released-only.min.css';

// IBM Products 的部分组件需要显式启用，否则会静默不渲染。
pkg.component.SidePanel = true;
pkg.component.AboutModal = true;


/**
 * 主题桥：
 * - 站点主题（`html.light|dark`、`color-scheme`）由 `useThemeMode` 维护，沿用原实现；
 * - Carbon 主题类 `cds--g10` / `cds--g100` 与站点主题统一由 `useThemeMode` 应用到 `<html>`，
 *   这样 portal 到 body 的弹层、Menu、Tooltip 也能继承同一套 token。
 * - 首屏主题由 index.html 的阻塞式 bootstrap 提前设置，避免深色用户看到浅色闪屏。
 *
 * 历史行为：Carbon 版**不集成浏览器 history**（2026-11-17 决定）。
 * 浏览器返回键不再负责关闭弹层；弹层只由 Carbon 的 Esc、关闭按钮或操作按钮关闭。
 */
function CarbonRoot() {
  const { themeMode, toggleTheme } = useThemeMode();

  return <AppCarbon themeMode={themeMode} onToggleTheme={toggleTheme} />;
}

createRoot(document.getElementById('root') as HTMLElement).render(
  <StrictMode>
    <Provider store={store}>
      <CarbonRoot />
    </Provider>
  </StrictMode>,
);
