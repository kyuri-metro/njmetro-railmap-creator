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

// IBM Products 组件需显式启用，否则不会渲染。
pkg.component.SidePanel = true;
pkg.component.AboutModal = true;


/**
 * 主题类与 color-scheme 统一应用到 html，使 portal 弹层继承同一套 token；
 * 首屏由 index.html 的阻塞脚本预设，避免深色主题闪白。
 * 弹层不接入浏览器 history。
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
