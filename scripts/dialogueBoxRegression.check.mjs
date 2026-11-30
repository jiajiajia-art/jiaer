/**
 * 对话框真实场景回归：用 Playwright 打开夹具，验收姓名固定、正文滚动、换人、旁白与侧栏按钮。
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const fixturePath = join(root, 'scripts/fixtures/dialogue-box-regression.html');
const fixtureUrl = pathToFileURL(fixturePath).href;
const require = createRequire(import.meta.url);

async function withPage(run) {
  const { chromium } = require('playwright');
  const browser = await chromium.launch({ headless: true });
  try {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
    await page.goto(fixtureUrl, { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('[data-testid="name-bar"]');
    return await run(page);
  } finally {
    await browser.close();
  }
}

async function measure(page) {
  return page.evaluate(() => {
    const nameBar = document.querySelector('[data-testid="name-bar"]');
    const name = document.querySelector('[data-testid="speaker-name"]');
    const scroll = document.querySelector('[data-testid="body-scroll"]');
    const text = document.querySelector('[data-testid="body-text"]');
    const next = document.querySelector('[data-testid="btn-next"]');
    const nameRect = nameBar?.getBoundingClientRect();
    const scrollRect = scroll?.getBoundingClientRect();
    return {
      speaker: name?.textContent?.trim() || '',
      nameTop: nameRect ? Math.round(nameRect.top * 10) / 10 : null,
      nameBottom: nameRect ? Math.round(nameRect.bottom * 10) / 10 : null,
      scrollTop: scroll?.scrollTop ?? null,
      scrollMax: scroll ? scroll.scrollHeight - scroll.clientHeight : null,
      bodyTallerThanViewport: text && scroll
        ? text.getBoundingClientRect().height > scroll.clientHeight + 40
        : false,
      nameAboveScroll: !!(
        nameRect &&
        scrollRect &&
        nameRect.bottom <= scrollRect.top + 2
      ),
      nextVisible: !!(next && getComputedStyle(next).display !== 'none'),
      hasNameBar: !!nameBar,
    };
  });
}

test('对话框真实场景_对白长文滚动时姓名栏Y坐标保持不变', async () => {
  await withPage(async (page) => {
    const top = await measure(page);
    assert.equal(top.speaker, '曹操');
    assert.ok(top.hasNameBar, '对白须有姓名栏');
    assert.ok(top.nameAboveScroll, '姓名栏须在正文滚动区上方');
    assert.ok(top.bodyTallerThanViewport, '夹具正文须高于可视区以可滚动');
    assert.ok(top.scrollMax > 80, `期望可滚动距离>80，实际 ${top.scrollMax}`);
    assert.ok(top.nextVisible, '下一步按钮须可见');

    await page.evaluate(() => {
      const scroll = document.querySelector('[data-testid="body-scroll"]');
      scroll.scrollTop = Math.floor(scroll.scrollHeight * 0.45);
    });
    const mid = await measure(page);
    assert.ok(mid.scrollTop > 40, '中部滚动后 scrollTop 应增大');
    assert.equal(mid.nameTop, top.nameTop, '滚到中部时姓名栏 top 不得变');
    assert.equal(mid.nameBottom, top.nameBottom, '滚到中部时姓名栏 bottom 不得变');
    assert.equal(mid.speaker, '曹操');

    await page.evaluate(() => {
      const scroll = document.querySelector('[data-testid="body-scroll"]');
      scroll.scrollTop = scroll.scrollHeight;
    });
    const bottom = await measure(page);
    assert.ok(bottom.scrollTop >= bottom.scrollMax - 2, '应能滚到文末');
    assert.equal(bottom.nameTop, top.nameTop, '滚到文末时姓名栏 top 不得变');
    assert.equal(bottom.speaker, '曹操');
  });
});

test('对话框真实场景_切换发言人更新姓名且结构仍固定', async () => {
  await withPage(async (page) => {
    await page.click('#btn-dialogue-zhang');
    await page.waitForFunction(
      () => document.querySelector('[data-testid="speaker-name"]')?.textContent?.trim() === '张飞',
    );
    const before = await measure(page);
    assert.equal(before.speaker, '张飞');
    assert.ok(before.nameAboveScroll);
    assert.ok(before.scrollMax > 40);

    await page.evaluate(() => {
      const scroll = document.querySelector('[data-testid="body-scroll"]');
      scroll.scrollTop = scroll.scrollHeight;
    });
    const after = await measure(page);
    assert.equal(after.speaker, '张飞');
    assert.equal(after.nameTop, before.nameTop, '换人后滚动姓名栏仍固定');
  });
});

test('对话框真实场景_旁白无姓名栏且正文可滚_侧栏下一步仍在', async () => {
  await withPage(async (page) => {
    await page.click('#btn-narration');
    await page.waitForSelector('[data-mode="narration"]');
    const m = await measure(page);
    assert.equal(m.hasNameBar, false, '旁白不得渲染姓名栏');
    assert.ok(m.scrollMax > 40, '旁白长文须可滚动');
    assert.ok(m.nextVisible, '旁白侧栏下一步须可见');

    await page.evaluate(() => {
      const scroll = document.querySelector('[data-testid="body-scroll"]');
      scroll.scrollTop = scroll.scrollHeight;
    });
    const scrolled = await page.evaluate(
      () => document.querySelector('[data-testid="body-scroll"]')?.scrollTop ?? 0,
    );
    assert.ok(scrolled > 40, '旁白正文应真正发生滚动');
  });
});

test('对话框真实场景_转场与旁白同结构可滚且无姓名栏', async () => {
  await withPage(async (page) => {
    await page.click('#btn-transition');
    await page.waitForSelector('[data-mode="transition"]');
    const m = await measure(page);
    assert.equal(m.hasNameBar, false);
    assert.ok(m.scrollMax > 40);
    assert.ok(m.nextVisible);
  });
});

test('对话框真实场景_长选项列表滚动时自定义输入Y坐标保持不变', async () => {
  await withPage(async (page) => {
    await page.click('#btn-choice');
    await page.waitForSelector('[data-testid="choice-box"]');
    const before = await page.evaluate(() => {
      const scroll = document.querySelector('[data-testid="choice-scroll"]');
      const input = document.querySelector('[data-testid="custom-input"]');
      const inputRect = input.getBoundingClientRect();
      return {
        scrollMax: scroll.scrollHeight - scroll.clientHeight,
        inputTop: Math.round(inputRect.top * 10) / 10,
        inputBottom: Math.round(inputRect.bottom * 10) / 10,
        optCount: document.querySelectorAll('[data-testid^="choice-opt-"]').length,
      };
    });
    assert.ok(before.optCount >= 10, '夹具须有足够多选项');
    assert.ok(before.scrollMax > 40, '长选项列表须可滚动');

    await page.evaluate(() => {
      const scroll = document.querySelector('[data-testid="choice-scroll"]');
      scroll.scrollTop = scroll.scrollHeight;
    });
    const after = await page.evaluate(() => {
      const scroll = document.querySelector('[data-testid="choice-scroll"]');
      const input = document.querySelector('[data-testid="custom-input"]');
      const inputRect = input.getBoundingClientRect();
      return {
        scrollTop: scroll.scrollTop,
        inputTop: Math.round(inputRect.top * 10) / 10,
        inputBottom: Math.round(inputRect.bottom * 10) / 10,
      };
    });
    assert.ok(after.scrollTop > 40, '选项区应真正滚动');
    assert.equal(after.inputTop, before.inputTop, '自定义输入不得随选项列表滚走');
    assert.equal(after.inputBottom, before.inputBottom);
  });
});

test('对话框真实场景_加载态展示思考文案且无对白滚动区', async () => {
  await withPage(async (page) => {
    await page.click('#btn-loading');
    await page.waitForSelector('[data-testid="loading-box"]');
    const m = await page.evaluate(() => ({
      text: document.querySelector('[data-testid="loading-text"]')?.textContent || '',
      hasScroll: !!document.querySelector('[data-testid="body-scroll"]'),
      hasName: !!document.querySelector('[data-testid="name-bar"]'),
    }));
    assert.match(m.text, /思考/);
    assert.equal(m.hasScroll, false);
    assert.equal(m.hasName, false);
  });
});

test('对话框真实场景_生产源仍保持姓名栏在滚动区外', () => {
  const tsx = readFileSync(join(root, 'src/components/Galgame/NormalModeDisplay.tsx'), 'utf8');
  const css = readFileSync(join(root, 'src/components/Galgame/NormalModeDisplay.module.css'), 'utf8');
  assert.match(tsx, /characterNameBar/);
  assert.match(tsx, /messageScroll/);
  const dialogueBlock =
    tsx.match(/type === 'dialogue'[\s\S]*?characterMessage[\s\S]*?messageScroll[\s\S]*?characterText/)?.[0] ||
    '';
  assert.match(dialogueBlock, /characterNameBar/);
  assert.ok(
    dialogueBlock.indexOf('characterNameBar') < dialogueBlock.indexOf('messageScroll'),
    '姓名栏须排在正文滚动区之前',
  );
  assert.match(css.match(/\.messageContainer\s*\{[^}]*\}/)?.[0] || '', /overflow:\s*hidden/);
  assert.match(css.match(/\.messageScroll\s*\{[^}]*\}/)?.[0] || '', /overflow-y:\s*auto/);
  assert.match(
    css.match(/\.characterNameBar\s*\{[^}]*\}/)?.[0] || '',
    /flex:\s*0\s+0\s+auto|flex-shrink:\s*0/,
  );
  assert.match(tsx, /choiceOptionsScroll/);
  assert.match(tsx, /customInputText|customInput/);
  assert.match(css.match(/\.choiceOptionsScroll\s*\{[^}]*\}/)?.[0] || '', /overflow-y:\s*auto/);

  const fixture = readFileSync(fixturePath, 'utf8');
  assert.match(fixture, /characterNameBar/);
  assert.match(fixture, /messageScroll/);
  assert.match(fixture, /choiceOptionsScroll/);
  assert.match(fixture, /overflow-y:\s*auto/);
});
