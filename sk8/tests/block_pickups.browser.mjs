import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFileSync, mkdirSync, existsSync } from 'node:fs';
import { extname, join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const ARTIFACTS = process.env.SK8_ARTIFACTS || '/opt/cursor/artifacts';
const STAGES = [
  { level: 1, id: '1-1' },
  { level: 2, id: '2-1' },
  { level: 3, id: '3-1' },
  { level: 4, id: '4-1' },
  { level: 5, id: '5-1' },
  { level: 6, id: '6-1' },
];

const MIME = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.mjs': 'text/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
};

function startServer() {
  const server = createServer((req, res) => {
    const url = new URL(req.url, 'http://127.0.0.1');
    let path = decodeURIComponent(url.pathname);
    if (path === '/') path = '/index.html';
    const file = join(ROOT, path);
    if (!file.startsWith(ROOT) || !existsSync(file)) {
      res.writeHead(404);
      res.end('not found');
      return;
    }
    res.writeHead(200, { 'content-type': MIME[extname(file)] || 'application/octet-stream' });
    res.end(readFileSync(file));
  });
  return new Promise((resolve) => {
    server.listen(0, '127.0.0.1', () => resolve(server));
  });
}

async function waitForDebug(page) {
  await page.waitForFunction(() => window.__SK8_DEBUG && window.__SK8_DEBUG.getState);
  await page.waitForFunction(() => window.__SK8_DEBUG.getState().scene);
}

async function bumpFirstQuestionBlock(page, stageId) {
  await page.evaluate((id) => {
    window.__SK8_DEBUG.debugHold(true);
    window.__SK8_DEBUG.jumpStage(id);
  }, stageId);
  await page.waitForFunction(() => window.__SK8_DEBUG.getState().scene === 'play' && window.__SK8_DEBUG.getModeDebug());

  const before = await page.evaluate(() => {
    const mode = window.__SK8_DEBUG.getModeDebug();
    return {
      score: window.__SK8_DEBUG.getState().score,
      blocks: mode.questionBlocks,
      pickups: mode.pickups.filter((p) => !p.got),
    };
  });
  assert.ok(before.blocks.length > 0, `${stageId} should have a ? block`);
  const block = before.blocks[0];

  await page.evaluate((b) => {
    window.__SK8_DEBUG.debugSetPlayer({
      x: b.x * 16 + 8,
      y: (b.y + 1) * 16 + 28 + 4,
      vx: 0,
      vy: -6.6,
      onGround: false,
      invuln: 999,
    });
    window.__SK8_DEBUG.debugTick(24, { ollie: true }, { ollie: true });
  }, block);

  const afterBump = await page.evaluate((b) => {
    const mode = window.__SK8_DEBUG.getModeDebug();
    return {
      tile: window.__SK8_DEBUG.debugTileAt(b.x, b.y),
      pickups: mode.pickups.filter((p) => !p.got),
      player: mode.player,
      score: window.__SK8_DEBUG.getState().score,
    };
  }, block);

  assert.equal(afterBump.tile, 5, `${stageId} ? block should become a used block`);
  const spawned = afterBump.pickups.find((p) => p.type === 1 && p.x === block.x * 16 && p.y === (block.y - 1) * 16);
  assert.ok(spawned, `${stageId} should spawn a MEGA pickup above the bumped ? block`);
  assert.equal(spawned.vy, -2);
  assert.equal(spawned.emerge, 8);

  return { block, spawned, scoreAfterBump: afterBump.score };
}

async function collectSpawnedPickup(page, spawned) {
  const scoreBefore = await page.evaluate(() => window.__SK8_DEBUG.getState().score);
  await page.evaluate((p) => {
    window.__SK8_DEBUG.debugSetPlayer({
      x: p.x + 8,
      y: p.y + 22,
      vx: 0,
      vy: 0,
      invuln: 999,
    });
    window.__SK8_DEBUG.debugTick(1);
  }, spawned);

  const after = await page.evaluate(() => {
    const mode = window.__SK8_DEBUG.getModeDebug();
    return {
      score: window.__SK8_DEBUG.getState().score,
      megaT: mode.player.megaT,
      popups: mode.popups,
      remaining: mode.pickups.filter((p) => !p.got && p.type === 1),
    };
  });

  assert.equal(after.megaT, 480, 'collecting MEGA should start the 480-frame timer');
  assert.ok(after.score >= scoreBefore + 1000, 'collecting MEGA should add 1000 score');
  assert.equal((after.score - scoreBefore) % 1000, 0, 'MEGA score should be applied in 1000-point units');
  assert.ok(after.popups.includes('MEGA SPLAT!'), 'collecting MEGA should show MEGA SPLAT!');
  return after;
}

async function saveCanvas(page, name) {
  mkdirSync(ARTIFACTS, { recursive: true });
  const path = join(ARTIFACTS, name);
  await page.locator('#game').screenshot({ path });
  return path;
}

const server = await startServer();
const { port } = server.address();
const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || '/usr/bin/google-chrome',
  args: ['--no-sandbox', '--disable-gpu'],
});

try {
  const page = await browser.newPage({ viewport: { width: 480, height: 320 } });
  await page.goto(`http://127.0.0.1:${port}/index.html?embed=arcade`, { waitUntil: 'networkidle' });
  await waitForDebug(page);

  for (const stage of STAGES) {
    const { spawned } = await bumpFirstQuestionBlock(page, stage.id);
    if (stage.level === 1 || stage.level === 6) {
      await saveCanvas(page, `sk8_l${stage.level}_mega_popout.png`);
    }
    await collectSpawnedPickup(page, spawned);
    console.log(`Level ${stage.level} (${stage.id}): ? block spawned and MEGA collect passed`);
  }
} finally {
  await browser.close();
  server.close();
}
