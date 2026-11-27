/**
 * 功能注释：App 路由须按需 lazy；opencc 单独动态分包。
 * 勿对 antd/charts 强制 manualChunks（易与入口形成静态边，把重包拽回首页）。
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (rel) => readFileSync(join(root, rel), 'utf8');

test('App_业务页应lazy且禁止静态import_page重模块', () => {
  const app = read('src/App.tsx');
  assert.match(app, /const Home = lazy\(\(\) => import\('\.\/page\/Home'\)\)/);
  assert.match(app, /const Galgame = lazy\(\(\) => import\('\.\/page\/Galgame'\)\)/);
  assert.match(app, /const AdminPanel = lazy\(\(\) => import\('\.\/page\/AdminPanel'\)\)/);
  assert.match(app, /const GameSettingsEditor = lazy\(\(\) => import\('\.\/page\/GameSettingsEditor'\)\)/);
  assert.match(app, /RouteSuspense/);
  assert.doesNotMatch(app, /^import Home from '\.\/page\/Home'/m);
  assert.doesNotMatch(app, /^import Galgame from '\.\/page\/Galgame'/m);
  assert.doesNotMatch(app, /^import AdminPanel from '\.\/page\/AdminPanel'/m);
  // Romance 仍走薄入口同步 import，内部再异步拉 virtual:romance-app
  assert.match(app, /import RomanceRoute from '\.\/page\/RomanceRoute'/);
  assert.match(app, /path="\/romance\/\*"/);
  assert.match(app, /<RomanceRoute\s*\/>/);
});

test('vite_应配置manualChunks仅命名动态opencc且路由lazy', () => {
  const vite = read('vite.config.ts');
  assert.match(vite, /manualChunks/);
  assert.match(vite, /vendor-opencc/);
  assert.match(vite, /chunkSizeWarningLimit/);
  // 功能注释：禁止再强制 antd/charts 进命名包（会与入口形成静态边）
  assert.doesNotMatch(vite, /return 'vendor-antd'/);
  assert.doesNotMatch(vite, /return 'vendor-charts'/);
  assert.doesNotMatch(vite, /return 'vendor-react'/);
  assert.doesNotMatch(vite, /return 'vendor-misc'/);
  assert.doesNotMatch(vite, /resolveDependencies/);
});
