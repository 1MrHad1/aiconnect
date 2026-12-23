// Takes the pictures the interface modules guide and the theming guide need (#654), from the modules playground
// rather than by hand, so they are shot again with each release instead of going stale the next time a module
// changes. `npm run shots -w @tensorpass/demo` starts a dev server on a port of its own, walks the plan in
// src/shots/shotPlan.ts and writes a PNG per picture with a manifest.json beside them, which the docs site reads to
// place each picture and print the tokens under it.
//
// The browser runs with reduced motion, so a picture is taken with the opening animation already done and two runs
// give the same frame. The shop's calls to TensorPass are refused, so the chat shows what a visitor who has not
// connected an AI account reads, which is the first thing the guides have to explain.

import { spawn } from 'node:child_process';
import type { ChildProcess } from 'node:child_process';
import { mkdir, rm, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { chromium } from '@playwright/test';
import type { Browser, Page } from '@playwright/test';
import type { Form } from '../src/modules/playgroundSettings.ts';
import { shotAddress, shotManifest, shotPlan, shotStyle } from '../src/shots/shotPlan.ts';
import type { Shot } from '../src/shots/shotPlan.ts';

// A port of its own, so a run never reads the dev server on 4605 or the end to end tests' 4615.
const PORT = Number(process.env.SHOTS_PORT ?? 4625);
const ORIGIN = `http://localhost:${PORT}`;
const OUT = resolve(import.meta.dirname, 'out');
const GATEWAY = 'https://plan.tensorpass.app';

// What the visitor presses to open a module that starts closed. The inline chat and the search bar are already in
// the page, so they have nothing to open.
const OPENERS: Partial<Record<Form, string>> = {
  panel: '.aic-launcher',
  popup: '.aic-fab',
  page: '.aic-launcher',
};

async function startServer(): Promise<ChildProcess> {
  const server = spawn('npx', ['vite', '--port', String(PORT), '--strictPort'], {
    cwd: resolve(import.meta.dirname, '..'), stdio: 'ignore',
  });
  const deadline = Date.now() + 60_000;
  while (Date.now() < deadline) {
    try {
      const answer = await fetch(ORIGIN);
      if (answer.ok) {
        return server;
      }
    } catch {
      // The server is not listening yet.
    }
    await new Promise((done) => setTimeout(done, 250));
  }
  server.kill();
  throw new Error(`The dev server did not answer on ${ORIGIN} within 60 seconds`);
}

async function capture(browser: Browser, shot: Shot): Promise<void> {
  const { width, height } = shot.viewport;
  const context = await browser.newContext({ viewport: { width, height }, reducedMotion: 'reduce' });
  const page: Page = await context.newPage();
  await page.route(`${GATEWAY}/**`, (route) => route.abort());
  await page.goto(`${ORIGIN}${shotAddress(shot)}`, { waitUntil: 'networkidle' });
  await page.addStyleTag({ content: shotStyle(shot) });
  const opener = OPENERS[shot.form];
  if (opener) {
    await page.locator(opener).first().click();
  }
  await page.waitForTimeout(400);
  const file = join(OUT, shot.file);
  await mkdir(dirname(file), { recursive: true });
  await page.screenshot({ path: file });
  await context.close();
  console.log(`${shot.id}  ${shot.viewport.width}x${shot.viewport.height}  ${shot.file}`);
}

async function main(): Promise<void> {
  const plan = shotPlan();
  await rm(OUT, { recursive: true, force: true });
  await mkdir(OUT, { recursive: true });
  const server = await startServer();
  const browser = await chromium.launch();
  try {
    for (const shot of plan) {
      await capture(browser, shot);
    }
    const manifest = `${JSON.stringify(shotManifest(plan), null, 2)}\n`;
    await writeFile(join(OUT, 'manifest.json'), manifest);
    console.log(`${plan.length} pictures and manifest.json in ${OUT}`);
  } finally {
    await browser.close();
    server.kill();
  }
}

await main();
