import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { cloudflare } from '@cloudflare/vite-plugin';

/**
 * Cloudflare 插件只在 build 时启用：
 * 生产构建生成 `dist/wrangler.json` 供 `wrangler deploy` 使用；
 * 本站是纯静态 SPA，开发服务器不需要 Workers runtime。
 */
export default defineConfig(({ command }) => ({
  plugins: [react(), ...(command === 'build' ? [cloudflare()] : [])],
}));
