import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// React 单页应用是唯一入口（index.html → src/main.tsx）。
// 样式沿用原版的 Tailwind 运行时（见 index.html），因此不再使用 @tailwindcss/vite。
export default defineConfig({
  plugins: [react()],
});
