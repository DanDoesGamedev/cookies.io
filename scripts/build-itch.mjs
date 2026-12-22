// Builds the itch.io package into dist/itch: the same static game, made to work away from the hub.
//   node scripts/build-itch.mjs
//   butler push dist/itch dandoesathing/<page>:html5 --userversion <ddgd.json version>
// The hub serves the pause menu and version badge from its root, which itch doesn't have, so they are copied in.
// "Quit game" points at the hub in a new tab, because "/" inside itch's frame is a dead page.
import { execFileSync } from 'node:child_process';
import { cpSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const HUB = 'https://dandoesgamedev.github.io/';
const root = fileURLToPath(new URL('../', import.meta.url));
const out = `${root}dist/itch/`;
const SKIP = new Set(['dist', 'docs', 'node_modules', 'scripts', 'specs', 'test', 'CLAUDE.md', 'README.md', 'package.json', 'package-lock.json', 'og.jpg']);

rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
for (const name of readdirSync(root)) if (!name.startsWith('.') && !SKIP.has(name)) cpSync(root + name, out + name, { recursive: true });

function edit(file, from, to) {
  const s = readFileSync(out + file, 'utf8');
  if (!s.includes(from)) throw new Error(`${file}: expected to find ${from}`);
  writeFileSync(out + file, s.replace(from, to));
}
for (const f of ['ddgd-menu.js', 'ddgd-version.js']) {
  writeFileSync(out + f, execFileSync('curl', ['-fsSL', HUB + f]));
  edit('index.html', `src="/${f}"`, `src="${f}"`);
}
edit('ddgd-menu.js', "a.href = '/';", `a.href = '${HUB}'; a.target = '_blank'; a.rel = 'noopener';`);
edit('home.js', "href: '/',", `href: '${HUB}', target: '_blank', rel: 'noopener',`);

const { version } = JSON.parse(readFileSync(`${out}ddgd.json`, 'utf8'));
console.log(`dist/itch ready: v${version}`);
