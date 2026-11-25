/**
 * Play-mod regression: no leftover entertainment attrs; theme applicability covers multi-theme.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import test from 'node:test';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const romance = join(root, 'Romance/src');
const read = (p) => readFileSync(join(romance, p), 'utf8');
const load = (p) => import(pathToFileURL(join(romance, p)).href);

const ALL_PACKS = [
  'pack-career',
  'pack-image',
  'pack-paper',
  'pack-transport',
  'pack-cars',
  'pack-pregnancy',
  'pack-living',
  'pack-titles',
  'pack-grow',
  'pack-faction-rep',
];

test('catalog_official_gameplay_packs', async () => {
  const cat = await load('mods/playModCatalog.ts');
  const gameplay = cat.LOCAL_PLAY_MOD_CATALOG.filter((x) => x.componentKind === 'gameplay');
  const slugs = gameplay.map((x) => x.slug);
  for (const slug of ALL_PACKS) assert.ok(slugs.includes(slug), slug);
  assert.doesNotMatch(gameplay.map((x) => x.name).join('|'), /星光|娱乐圈·|青藤校园|头衔扩展/);
});

test('attrs_living_meals_starter_has_no_ent_fields', async () => {
  const { mealsPackStarter, PACK_MEALS_STARTER } = await load('lib/mealsPackStarter.ts');
  const meals = mealsPackStarter();
  assert.equal(meals.length, PACK_MEALS_STARTER.length);
  for (const m of meals) {
    assert.equal(m.gain, undefined, m.id);
    assert.equal(m.cgain, undefined, m.id);
    assert.equal(m.stress, undefined, m.id);
    assert.equal(m.styling, undefined, m.id);
    assert.equal(m.reqs, undefined, m.id);
  }
});

test('attrs_entPacks_source_guards_no_attr_injection', () => {
  const packSrc = read('mods/entPacks.ts');
  assert.match(packSrc, /mealsPackStarter\(\)/);
  assert.doesNotMatch(packSrc, /structuredClone\(RAW_MEALS\)/);
  assert.doesNotMatch(packSrc, /customAttrs\s*:/);
  assert.doesNotMatch(packSrc, /fameTiers\s*:/);
  assert.doesNotMatch(packSrc, /metricBind\s*:/);
  assert.match(packSrc, /const entOnly = /);
  assert.match(packSrc, /const packBase = /);
  assert.match(packSrc, /get gigs\(\) \{ return entOnly/);
  assert.match(packSrc, /get bills\(\) \{ return entOnly/);
});

test('attrs_pack_editors_only_use_custom_attrs', () => {
  const editors = read('components/ModPackEditors.tsx');
  assert.match(editors, /export function packAttrKeys/);
  assert.match(editors, /mealsPackStarter\(\)/);
  assert.doesNotMatch(editors, /ALL_STAT_KEYS|RAW_STAT_ORDER/);
  assert.doesNotMatch(editors, /yanji|geyi/);
  const cars = read('components/ModCarsEditor.tsx');
  assert.match(cars, /PACK_BONUS_EXTRA/);
  assert.doesNotMatch(cars, /PACK_BONUS_EXTRA[^;]*stress/);
  const panel = read('components/ModEditorPanel.tsx');
  assert.match(panel, /packAttrKeys\(c\.customAttrs\)/);
  assert.match(panel, /任何题材都不塞演技、歌艺等内置属性/);
});

test('attrs_packStarters_zero_ent_numeric_keys', () => {
  const src = read('lib/packStarters.ts');
  assert.match(src, /const ENT_NUM_KEY = \/fame\|black\|tineng\|yanji\|geyi\|controversy\/i/);
  assert.match(src, /mealsPackStarter/);
});

test('theme_official_packs_have_codes_and_multi_theme_resolve', async () => {
  const theme = await load('lib/officialThemeApplicability.ts');
  const cat = await load('mods/playModCatalog.ts');
  const tags = [
    { id: 1, name: '现代都市', code: 'modern' },
    { id: 2, name: '古代宫斗', code: 'ancient' },
    { id: 3, name: '仙侠', code: 'xianxia' },
  ];

  for (const slug of ALL_PACKS) {
    const codes = theme.OFFICIAL_PLAY_MOD_THEME_CODES[slug];
    assert.ok(codes?.length, slug + ' missing theme codes');
    const item = cat.catalogBySlug(slug);
    assert.ok(item, slug);
    assert.deepEqual(item.applicableThemeCodes, [...codes]);
    const ids = theme.resolveApplicableThemeTagIds(codes, tags);
    assert.ok(ids?.length, slug + ' resolved empty');
  }

  assert.equal(theme.isThemeMismatch({ worldThemeCode: 'ancient', applicableThemeCodes: ['universal'] }), false);
  assert.equal(theme.isThemeMismatch({ worldThemeLabel: '古代仙侠', applicableThemeCodes: ['modern'] }), true);
  assert.equal(theme.isThemeMismatch({ worldThemeLabel: '现代都市', applicableThemeCodes: ['modern'] }), false);

  assert.deepEqual(theme.OFFICIAL_PLAY_MOD_THEME_CODES['pack-career'], ['universal']);
  for (const slug of ['pack-faction-rep', 'pack-titles', 'pack-transport', 'pack-pregnancy', 'pack-image']) {
    assert.deepEqual(theme.OFFICIAL_PLAY_MOD_THEME_CODES[slug], ['universal']);
  }
  for (const slug of ['pack-paper', 'pack-cars', 'pack-living']) {
    assert.deepEqual(theme.OFFICIAL_PLAY_MOD_THEME_CODES[slug], ['modern']);
  }
});

test('theme_add_modal_and_cars_ai_support_multi_theme', () => {
  const modal = read('components/AddPlayModModal.tsx');
  assert.match(modal, /isItemThemeMismatch/);
  assert.match(modal, /THEME_MISMATCH_INSTALL_WARN/);
  assert.match(modal, /applicableThemeCodes/);
  const cars = read('components/ModCarsEditor.tsx');
  assert.match(cars, /古代就是马车轿子/);
  assert.match(cars, /修仙就是飞剑灵舟/);
  assert.match(cars, /现代就是地铁打车/);
});