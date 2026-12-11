import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { cloudflare } from '@cloudflare/vite-plugin';

// Cloudflare 插件只用于构建：生产构建生成 dist/wrangler.json，开发服务器不需要 Workers runtime。
export default defineConfig(({ command }) => ({
  plugins: [react(), ...(command === 'build' ? [cloudflare()] : [])],
}));
