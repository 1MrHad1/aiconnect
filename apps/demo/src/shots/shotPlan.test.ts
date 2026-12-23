// The plan of the guides' pictures: every module of the playground has a picture at both viewports, the theming row
// holds the default tokens and two themes of the same module, each address is one the playground reads back as the
// module the picture is named after, and every token the plan sets is an `--aic-*` token.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { FORMS, readSettings } from '../modules/playgroundSettings.ts';
import {
  SHOT_THEMES, SHOT_VIEWPORTS, THEMING_FORM, shotAddress, shotManifest, shotPlan, shotStyle,
} from './shotPlan.ts';

const PLAN = shotPlan();
const modules = PLAN.filter((shot) => shot.kind === 'module');
const theming = PLAN.filter((shot) => shot.kind === 'theming');

// The list is written out rather than built from FORMS again: a module added to the playground has to be added here
// too, which is where someone notices that the guide's grid needs a line for it.
test('every module of the playground has a picture at every viewport', () => {
  assert.deepEqual(modules.map((shot) => shot.id), [
    'module/panel-desktop', 'module/panel-phone',
    'module/popup-desktop', 'module/popup-phone',
    'module/inline-desktop', 'module/inline-phone',
    'module/page-desktop', 'module/page-phone',
    'module/search-desktop', 'module/search-phone',
  ]);
  assert.deepEqual(modules.map((shot) => shot.formLabel), FORMS.flatMap(({ label }) => [label, label]));
  assert.deepEqual(SHOT_VIEWPORTS.map((viewport) => viewport.id), ['desktop', 'phone']);
  assert.deepEqual([...new Set(modules.map((shot) => shot.theme.id))], ['default']);
});

test('the theming row shows one module under the default tokens and the two example themes', () => {
  assert.deepEqual([...new Set(theming.map((shot) => shot.form))], [THEMING_FORM]);
  assert.deepEqual([...new Set(theming.map((shot) => shot.theme.id))], SHOT_THEMES.map((theme) => theme.id));
  assert.deepEqual(SHOT_THEMES[0].tokens, {});
  assert.equal(SHOT_THEMES.length, 3);
});

test('no two pictures are written to the same file', () => {
  const files = PLAN.map((shot) => shot.file);
  assert.equal(new Set(files).size, files.length);
  assert.deepEqual(PLAN.map((shot) => shot.id), PLAN.map((shot) => shot.file.replace(/\.png$/, '')));
});

test('each address opens the playground at the module its picture is named after', () => {
  for (const shot of PLAN) {
    const address = shotAddress(shot);
    assert.equal(address.startsWith('/?'), true, `${shot.id} must open the playground: ${address}`);
    assert.equal(readSettings(address.slice(1)).form, shot.form);
  }
});

test('an address written for a picture keeps the parameters the playground does not own', () => {
  const [shot] = PLAN;
  const params = new URLSearchParams(shotAddress(shot, '?siteKey=demo&freeAnswers=false').slice(1));
  assert.equal(params.get('siteKey'), 'demo');
  assert.equal(params.get('freeAnswers'), 'false');
  assert.equal(params.get('module'), shot.form);
});

test('the stylesheet hides the playground bar and sets only --aic-* tokens', () => {
  for (const shot of PLAN) {
    const style = shotStyle(shot);
    assert.equal(style.includes('.playground-bar { display: none; }'), true, shot.id);
    const names = Object.keys(shot.theme.tokens);
    assert.deepEqual(names.filter((name) => !name.startsWith('--aic-')), [], shot.id);
    for (const [name, value] of Object.entries(shot.theme.tokens)) {
      assert.equal(style.includes(`${name}: ${value};`), true, `${shot.id} must set ${name}`);
    }
  }
  assert.equal(shotStyle(modules[0]).includes(':root'), false);
});

test('the manifest gives the docs site the module, the viewport and the tokens of every picture', () => {
  const manifest = shotManifest(PLAN);
  assert.equal(manifest.version, 1);
  assert.equal(manifest.shots.length, PLAN.length);
  const panel = manifest.shots.find((record) => record.id === 'module/panel-phone');
  assert.deepEqual(panel, {
    id: 'module/panel-phone', kind: 'module', module: 'panel', moduleLabel: 'Side panel', theme: 'default',
    themeLabel: 'Default tokens', tokens: {}, viewport: 'phone', width: 390, height: 844,
    address: '/?module=panel&lang=en&theme=light&approval=ask', file: 'module/panel-phone.png',
  });
  const harbour = manifest.shots.find((record) => record.id === 'theming/harbour-desktop');
  assert.equal(harbour?.tokens['--aic-accent'], '#1b6ca8');
  assert.equal(harbour?.module, THEMING_FORM);
});
