// The pictures the interface modules guide and the theming guide need, as a plan with no browser in it (#654): each
// picture's address on the modules playground, the viewport it is shot at and the `--aic-*` tokens it sets. The
// capture script beside it only drives the browser and writes the files, so what is shot is checked by a unit test
// rather than read out of a script. The module pictures are built from FORMS, so the plan can never name a module
// the playground does not have, and the test pins the list it produces, so a module added to the playground fails
// the test until someone has written the line the guide's grid needs for it.

import { FORMS, readSettings, settingsSearch } from '../modules/playgroundSettings.ts';
import type { Form } from '../modules/playgroundSettings.ts';

export interface ShotViewport {
  id: string;
  label: string;
  width: number;
  height: number;
}

// The two widths the guides show each module at: a laptop, and a phone narrow enough that the side panel and the
// popup take the whole screen as they do on a real phone.
export const SHOT_VIEWPORTS: readonly ShotViewport[] = [
  { id: 'desktop', label: 'Desktop', width: 1280, height: 800 },
  { id: 'phone', label: 'Phone', width: 390, height: 844 },
];

// A theme is the set of `--aic-*` tokens a site sets in a stylesheet loaded after the SDK's own, as the theming
// guide describes. The default theme sets none, so its picture is the one the SDK ships and the two others are read
// against it.
export interface ShotTheme {
  id: string;
  label: string;
  tokens: Readonly<Record<string, string>>;
}

export const SHOT_THEMES: readonly ShotTheme[] = [
  { id: 'default', label: 'Default tokens', tokens: {} },
  {
    id: 'paper',
    label: 'Paper',
    tokens: {
      '--aic-ink': '#2f2b22',
      '--aic-surface': '#fffdf7',
      '--aic-border': '#e2ddd1',
      '--aic-accent': '#6f6754',
      '--aic-accent-ink': '#ffffff',
    },
  },
  {
    id: 'harbour',
    label: 'Harbour',
    tokens: {
      '--aic-ink': '#0d1b2a',
      '--aic-surface': '#f2f6fa',
      '--aic-border': '#c9d6e3',
      '--aic-accent': '#1b6ca8',
      '--aic-accent-ink': '#ffffff',
    },
  },
];

// The theming pictures use the inline chat: it sits in the page with nothing for the visitor to open first, so the
// same frame holds the surface, the border, the ink and the accent of each theme.
export const THEMING_FORM: Form = 'inline';

export type ShotKind = 'module' | 'theming';

export interface Shot {
  id: string;
  kind: ShotKind;
  form: Form;
  formLabel: string;
  theme: ShotTheme;
  viewport: ShotViewport;
  file: string;
}

function formLabel(form: Form): string {
  const found = FORMS.find((candidate) => candidate.id === form);
  if (!found) {
    throw new Error(`The shot plan names a module the playground does not have: ${form}`);
  }
  return found.label;
}

function shot(kind: ShotKind, form: Form, theme: ShotTheme, viewport: ShotViewport): Shot {
  const name = kind === 'module' ? form : theme.id;
  const id = `${kind}/${name}-${viewport.id}`;
  return { id, kind, form, formLabel: formLabel(form), theme, viewport, file: `${id}.png` };
}

// Every picture the two guides need: each module at both viewports under the tokens the SDK ships, then the inline
// chat at both viewports under the default tokens and the two example themes.
export function shotPlan(): Shot[] {
  const base = SHOT_THEMES[0];
  const modules = FORMS.flatMap(({ id }) => SHOT_VIEWPORTS.map((viewport) => shot('module', id, base, viewport)));
  const theming = SHOT_THEMES.flatMap((theme) => SHOT_VIEWPORTS
    .map((viewport) => shot('theming', THEMING_FORM, theme, viewport)));
  return [...modules, ...theming];
}

// The playground address the picture is taken at, written by the playground's own writer so a picture can only ever
// be taken at an address the playground reads back.
export function shotAddress(target: Shot, search = ''): string {
  return `/${settingsSearch({ ...readSettings(search), form: target.form }, search)}`;
}

// The stylesheet the capture script adds to the page: the theme's tokens, and the playground's own bar hidden so the
// picture shows the shop and the module alone, as a visitor sees them.
export function shotStyle(target: Shot): string {
  const entries = Object.entries(target.theme.tokens);
  const hidden = '.playground-bar { display: none; }';
  if (entries.length === 0) {
    return `${hidden}\n`;
  }
  const tokens = entries.map(([name, value]) => `  ${name}: ${value};`).join('\n');
  return `${hidden}\n:root {\n${tokens}\n}\n`;
}

export interface ShotRecord {
  id: string;
  kind: ShotKind;
  module: Form;
  moduleLabel: string;
  theme: string;
  themeLabel: string;
  tokens: Readonly<Record<string, string>>;
  viewport: string;
  width: number;
  height: number;
  address: string;
  file: string;
}

export interface ShotManifest {
  version: number;
  shots: ShotRecord[];
}

// What the docs site reads: one record per picture with the module it shows, the viewport, and the tokens the theme
// set, so the guide prints those values under the picture instead of someone typing them again.
export function shotManifest(shots: readonly Shot[]): ShotManifest {
  return {
    version: 1,
    shots: shots.map((target) => ({
      id: target.id,
      kind: target.kind,
      module: target.form,
      moduleLabel: target.formLabel,
      theme: target.theme.id,
      themeLabel: target.theme.label,
      tokens: target.theme.tokens,
      viewport: target.viewport.id,
      width: target.viewport.width,
      height: target.viewport.height,
      address: shotAddress(target),
      file: target.file,
    })),
  };
}
