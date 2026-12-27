// Adds pronunciation and grammar to the Finnish CEFR word list, once, so importing a list needs no lookups.
//
//   LEANLEARN_URL=http://localhost:5173 node scripts/seed/cefrj/grammar.mjs
//
// Runs against a local dev stack (docker-compose.dev.yml): it looks every Finnish word of cefrj-a1-a2-fi.csv up
// through the backend's own dictionary endpoint, so pronunciation and grammar come out exactly as for a word a user
// looks up and saves. It logs in as a dev user without AI features (created if missing), so the backend never asks
// the LLM to guess. One lookup at a time, with a pause between lookups to spare wiktapi.dev (each lookup is about
// two requests there). Answers are cached in .cache/dictionary/, so a rerun only looks up what is missing; delete
// that folder after changing the backend's dictionary code. Writes cefrj-a1-a2-fi-grammar.csv, which to-sql.mjs
// reads.

import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseCsvObjects, toCsv } from './csv.mjs';

const DIR = dirname(fileURLToPath(import.meta.url));
const CACHE = join(DIR, '.cache', 'dictionary');
const BASE_URL = (process.env.LEANLEARN_URL ?? 'http://localhost:5173').replace(/\/$/, '');
/** a local dev stack; only there may the script fall back to its known password and register its own user */
const LOCAL = ['localhost', '127.0.0.1', '[::1]'].includes(new URL(BASE_URL).hostname);
// a dev-only user without AI features; new users have none
const USER = process.env.LEANLEARN_USER ?? 'cefr-seed';
const PASSWORD = process.env.LEANLEARN_PASSWORD ?? (LOCAL ? 'cefr-seed-dev-only' : null);
if (!PASSWORD) {
  throw new Error(`${BASE_URL} is not a local dev stack: set LEANLEARN_USER and LEANLEARN_PASSWORD of an existing user`);
}
/** needed to register the user; the default is the one of application-dev.yml */
const REGISTRATION_CODE = process.env.APP_REGISTRATION_CODE ?? 'leanlearn-dev';
/** pause between two lookups, each about two wiktapi requests */
const DELAY_MS = Number(process.env.DELAY_MS ?? 1000);
const MAX_ATTEMPTS = 5;
/** column sizes and checks of cefr_word, the same as voci */
const MAX_FORM_LENGTH = 100;
const COLUMNS = ['original', 'pos', 'ipa', 'kotus_type', 'verb_group', 'stem', 'past_participle', 'genitive',
  'partitive', 'plural_partitive'];

const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

/** The cache file of a word. Upper case is marked, since the file system may ignore case. */
function cacheFile(word) {
  const name = encodeURIComponent(word).replaceAll('*', '%2A').replace(/[A-Z]/g, c => `^${c.toLowerCase()}`);
  return join(CACHE, `${name}.json`);
}

/** Logs in, on a local dev stack registering the user first if it does not exist yet. Returns the auth cookie. */
async function login() {
  const post = (path, extra = {}) => fetch(`${BASE_URL}/api/auth/${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: USER, password: PASSWORD, ...extra }),
  });
  let response = await post('login');
  if (response.status === 401 && LOCAL) {
    const registered = await post('register', { registrationCode: REGISTRATION_CODE });
    if (!registered.ok) throw new Error(`register ${USER}: HTTP ${registered.status}`);
    response = await post('login');
  }
  if (!response.ok) throw new Error(`login ${USER} at ${BASE_URL}: HTTP ${response.status}`);
  const cookie = response.headers.getSetCookie().map(c => c.split(';')[0]).join('; ');
  const me = await (await fetch(`${BASE_URL}/api/auth/me`, { headers: { Cookie: cookie } })).json();
  if (me.usesAiFeatures) throw new Error(`${USER} uses AI features: lookups could ask the LLM, use another user`);
  return cookie;
}

let lastLookup = 0;

/** The backend's dictionary entries of a Finnish word, from the cache or the backend. */
async function lookup(cookie, word) {
  const file = cacheFile(word);
  if (existsSync(file)) return JSON.parse(await readFile(file, 'utf8'));
  for (let attempt = 1; ; attempt++) {
    await sleep(Math.max(0, lastLookup + DELAY_MS - Date.now()));
    lastLookup = Date.now();
    const response = await fetch(`${BASE_URL}/api/dictionary/fi/${encodeURIComponent(word)}`, {
      headers: { Cookie: cookie },
    });
    if (response.ok) {
      const body = await response.text();
      await writeFile(file, body);
      return JSON.parse(body);
    }
    if (response.status === 400 || response.status === 404) return []; // not a word the endpoint takes; not cached
    if (attempt === MAX_ATTEMPTS) throw new Error(`${word}: HTTP ${response.status}`);
    console.warn(`${word}: HTTP ${response.status}, retrying in ${10 * attempt} s`);
    await sleep(10_000 * attempt); // upstream trouble: back off well before trying again
  }
}

const form = value => (value && value.length <= MAX_FORM_LENGTH ? value : '');
const inRange = (value, max) => (Number.isInteger(value) && value >= 1 && value <= max ? value : '');

/**
 * The pronunciation and grammar of a list word: from the entry of the word itself (not of a lemma it is a form of)
 * with the same part of speech. Without such an entry, only the pronunciation of an entry of the word itself.
 */
function grammarOf(entries, original, pos) {
  const own = entries.filter(e => e.lemma === original);
  const same = own.find(e => e.pos === pos);
  const ipa = form((same ?? own.find(e => e.ipa))?.ipa ?? '');
  const g = same?.grammar ?? {};
  return {
    original, pos, ipa,
    kotus_type: inRange(g.kotusType, 99), verb_group: inRange(g.verbGroup, 6),
    stem: form(g.stem), past_participle: form(g.pastParticiple),
    genitive: form(g.genitive), partitive: form(g.partitive), plural_partitive: form(g.pluralPartitive),
  };
}

async function main() {
  await mkdir(CACHE, { recursive: true });
  const words = parseCsvObjects(await readFile(join(DIR, 'cefrj-a1-a2-fi.csv'), 'utf8'));
  const keys = new Map(words.map(w => [`${w.original}|${w.pos}`, w])); // a word is in one level only, but be sure
  const originals = [...new Set(words.map(w => w.original))];
  const missing = originals.filter(o => !existsSync(cacheFile(o))).length;
  console.log(`${originals.length} Finnish words, ${missing} not looked up yet ` +
    `(about ${Math.ceil((missing * (DELAY_MS + 500)) / 60000)} min)`);

  const cookie = missing > 0 ? await login() : null;
  const entries = new Map();
  for (const [i, original] of originals.entries()) {
    if (i % 100 === 0) console.log(`${i}/${originals.length} ${original}`);
    entries.set(original, await lookup(cookie, original));
  }

  const rows = [...keys.values()].map(w => grammarOf(entries.get(w.original), w.original, w.pos));
  await writeFile(join(DIR, 'cefrj-a1-a2-fi-grammar.csv'), toCsv(COLUMNS, rows));
  const count = column => rows.filter(r => r[column] !== '').length;
  console.log(`${rows.length} words: ipa ${count('ipa')}, kotus type ${count('kotus_type')}, ` +
    `verb group ${count('verb_group')}, genitive ${count('genitive')}, stem ${count('stem')}`);
}

await main();
