// Builds the Finnish CEFR A1/A2 word list from the CEFR-J Vocabulary Profile 1.5, translated with wiktapi.dev.
//
//   node scripts/seed/cefrj/translate.mjs
//
// Source: "The CEFR-J Wordlist Version 1.5. Compiled by Yukio Tono, Tokyo University of Foreign Studies."
// Reads the CEFR-J CSV, keeps the A1/A2 words a learner of Finnish needs, looks each one up in the English
// Wiktionary's translation tables and takes the first Finnish word of the first sense with one. Applies
// overrides.csv (headword,pos,finnish,skip,finnish_pos: keyed by the CEFR-J headword and pos; finnish replaces the
// chosen word and finnish_pos, if given, its pos; skip drops the row), merges words that end up with the same
// Finnish word and part of speech, and writes cefrj-a1-a2-fi.csv. The CEFR-J CSV and every wiktapi response are cached in .cache/ (git-ignored), so a rerun
// makes no requests. Turn the reviewed CSV into a Flyway migration with to-sql.mjs.

import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseCsvObjects, toCsv } from './csv.mjs';

const DIR = dirname(fileURLToPath(import.meta.url));
const CACHE = join(DIR, '.cache');
const SOURCE_URL =
  'https://raw.githubusercontent.com/openlanguageprofiles/olp-en-cefrj/master/cefrj-vocabulary-profile-1.5.csv';
const API = 'https://api.wiktapi.dev/v1/en/word';
const USER_AGENT = 'leanLearn';
const DELAY_MS = 250;
const LEVELS = ['A1', 'A2'];
const SEPARATOR = '; '; // between translations in the output CSV

/**
 * CEFR-J part of speech → wiktapi table pos to try, in order. The first is used when no table has Finnish.
 * Wiktionary lists months, weekdays and the like under "name"; in Finnish they are common nouns (huhtikuu).
 */
const POS = {
  noun: ['noun', 'name'],
  verb: ['verb'],
  adjective: ['adj'],
  adverb: ['adv'],
  number: ['num', 'noun'],
  pronoun: ['pron', 'det'],
  determiner: ['det', 'pron', 'adj'],
  conjunction: ['conj'],
  interjection: ['intj', 'phrase'],
  'be-verb': ['verb'],
  'do-verb': ['verb'],
  'have-verb': ['verb'],
  'modal auxiliary': ['verb'],
};
const DROPPED_DETERMINERS = new Set(['a', 'an', 'the']);
const DROPPED_POS = new Set(['preposition', 'infinitive-to']);
/** The be/do/have-verbs are listed with their forms (is, was, did, has, ...): only the lemma is a word to learn. */
const AUXILIARY_LEMMAS = new Set(['be', 'do', 'have']);

/**
 * Labels that mean a sense is not the everyday meaning a learner needs first. Wiktionary puts them in brackets
 * ("(archaic) without color", "grandfather (informal)") or before a colon ("geometry: set of points ...").
 */
const UNUSUAL_LABEL = new RegExp(
  '\\b(slang|informal|colloquial|vulgar|offensive|derogatory|dated|archaic|obsolete|rare|dialect\\w*|jargon|' +
    'technical|computing|programming|mathematics|math|geometry|physics|chemistry|biology|anatomy|medicine|' +
    'medical|law|legal|nautical|military|finance|business|sports?|cricket|baseball|golf|tennis|music|' +
    'grammar|linguistics|euphemis\\w*|figurative\\w*|idiom\\w*|historical|auxiliary)\\b',
  'i',
);

const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

/** The cache file of a headword. Upper case is marked, since the file system may ignore case (US vs us). */
function cacheFile(headword) {
  const name = encodeURIComponent(headword).replaceAll('*', '%2A').replace(/[A-Z]/g, c => `^${c.toLowerCase()}`);
  return join(CACHE, 'wiktapi', `${name}.json`);
}

async function source() {
  const file = join(CACHE, 'cefrj-vocabulary-profile-1.5.csv');
  if (!existsSync(file)) {
    const response = await fetch(SOURCE_URL, { headers: { 'User-Agent': USER_AGENT } });
    if (!response.ok) throw new Error(`CEFR-J CSV: HTTP ${response.status}`);
    await writeFile(file, await response.text());
  }
  return parseCsvObjects(await readFile(file, 'utf8'));
}

let lastRequest = 0;

/** The raw wiktapi translations response of a headword, from the cache or the API. 404 is cached as no tables. */
async function translations(headword) {
  const file = cacheFile(headword);
  if (existsSync(file)) return JSON.parse(await readFile(file, 'utf8'));
  for (let attempt = 1; ; attempt++) {
    await sleep(Math.max(0, lastRequest + DELAY_MS - Date.now()));
    lastRequest = Date.now();
    const url = `${API}/${encodeURIComponent(headword)}/translations?lang=en`;
    const response = await fetch(url, { headers: { 'User-Agent': USER_AGENT } });
    if (response.ok || response.status === 404) {
      const body = response.ok ? await response.text() : JSON.stringify({ word: headword, status: 404, translations: [] });
      await writeFile(file, body);
      return JSON.parse(body);
    }
    if (attempt === 5) throw new Error(`${headword}: HTTP ${response.status}`);
    console.warn(`${headword}: HTTP ${response.status}, retrying`);
    await sleep(2000 * attempt);
  }
}

/** The Finnish items of a table, grouped by sense in table order. Items without a word are left out. */
function finnishGroups(table) {
  const groups = new Map();
  for (const item of table.translations ?? []) {
    if ((item.code ?? item.lang_code) !== 'fi' || !item.word?.trim()) continue;
    const sense = item.sense?.trim() ?? '';
    if (!groups.has(sense)) groups.set(sense, []);
    groups.get(sense).push(item);
  }
  return [...groups].map(([sense, items]) => ({ sense, items }));
}

/**
 * The tables to look in for a CEFR-J pos, in order of preference: those of the mapped pos, in the order of
 * POS, each in response order.
 */
function tablesFor(response, cefrPos) {
  return POS[cefrPos].flatMap(pos => (response.translations ?? []).filter(t => t.pos === pos));
}

/** The pos to store for a table: its own, but a "name" counts as a noun (see POS). */
const posOf = table => (table.pos === 'name' ? 'noun' : table.pos);

/** Why a translation needs a look, or '' if it looks fine. */
function flagsOf(word, sense, tags) {
  const flags = [];
  if (/\s/.test(word)) flags.push('several words');
  if (/[()[\]{}]|\.\.\.|…|^-|-$/.test(word)) flags.push('brackets or affix');
  if (/[!?]/.test(word)) flags.push('punctuation');
  const labels = [...sense.matchAll(/\(([^)]*)\)/g)].map(m => m[1]);
  const prefix = sense.match(/^([^:]{1,40}):/)?.[1];
  if (prefix) labels.push(prefix);
  labels.push(...(tags ?? []));
  const unusual = labels.map(label => label.match(UNUSUAL_LABEL)?.[0]).find(Boolean);
  if (unusual) flags.push(`unusual sense: ${unusual}`);
  return flags.join(', ');
}

/** Translates one CEFR-J row: the first Finnish word of the first sense with one, in the first matching table. */
function translate(response, cefrPos) {
  for (const table of tablesFor(response, cefrPos)) {
    const [group] = finnishGroups(table);
    if (!group) continue;
    const item = group.items[0];
    const word = item.word.trim();
    return { original: word, pos: posOf(table), sense: group.sense, flagged: flagsOf(word, group.sense, item.tags) };
  }
  return { original: '', pos: POS[cefrPos][0], sense: '', flagged: 'no Finnish translation' };
}

/**
 * An override's Finnish word. Its pos is the override's finnish_pos if given, else that of the first table that
 * has the word (a mapped one first), else the mapped pos. The sense is that of the first group with the word.
 */
function overridden(response, cefrPos, finnish, finnishPos) {
  const all = response.translations ?? [];
  const tables = finnishPos ? all.filter(t => posOf(t) === finnishPos) : [...tablesFor(response, cefrPos), ...all];
  for (const table of tables) {
    const group = finnishGroups(table).find(g => g.items.some(item => item.word.trim() === finnish));
    if (group) return { original: finnish, pos: finnishPos || posOf(table), sense: group.sense, flagged: '' };
  }
  return { original: finnish, pos: finnishPos || POS[cefrPos][0], sense: '', flagged: '' };
}

async function main() {
  await mkdir(join(CACHE, 'wiktapi'), { recursive: true });
  const overrides = new Map(
    parseCsvObjects(await readFile(join(DIR, 'overrides.csv'), 'utf8')).map(o => [`${o.headword}|${o.pos}`, o]),
  );
  const usedOverrides = new Set();

  const rows = (await source())
    .filter(r => LEVELS.includes(r.CEFR))
    .map((r, order) => ({ ...r, headword: r.headword.split('/')[0].trim(), order }))
    .filter(r => !DROPPED_POS.has(r.pos))
    .filter(r => !(r.pos === 'determiner' && DROPPED_DETERMINERS.has(r.headword.toLowerCase())))
    .filter(r => !/^(be|do|have)-verb$/.test(r.pos) || AUXILIARY_LEMMAS.has(r.headword));

  const stats = { rows: rows.length, flagged: 0, overridden: 0, skipped: 0, unresolved: 0 };
  const entries = [];
  for (const [i, row] of rows.entries()) {
    if (!POS[row.pos]) throw new Error(`${row.headword}: unknown CEFR-J pos ${row.pos}`);
    if (i % 100 === 0) console.log(`${i}/${rows.length} ${row.headword}`);
    const response = await translations(row.headword);
    const translated = translate(response, row.pos);
    if (translated.flagged) stats.flagged++;

    const key = `${row.headword}|${row.pos}`;
    const override = overrides.get(key);
    let entry = translated;
    if (override) {
      usedOverrides.add(key);
      if (/^(true|yes|1|x)$/i.test(override.skip)) {
        stats.skipped++;
        continue;
      }
      if (override.finnish) {
        stats.overridden++;
        entry = overridden(response, row.pos, override.finnish, override.finnish_pos);
      }
    }
    if (!entry.original) stats.unresolved++;
    entries.push({ ...entry, level: row.CEFR, order: row.order, headword: row.headword, cefrPos: row.pos });
  }
  // Every kept CEFR-J row before merging, for reviewing and writing overrides.
  const reviewColumns = ['level', 'headword', 'cefrPos', 'original', 'pos', 'sense', 'flagged'];
  await writeFile(join(CACHE, 'rows.csv'), toCsv(reviewColumns, entries));
  for (const key of overrides.keys()) {
    if (!usedOverrides.has(key)) console.warn(`override not used, no such A1/A2 row: ${key}`);
  }

  // Merge by (original, pos) within a level, keeping the first row's place; a word in A1 is not repeated in A2.
  const merged = new Map();
  const seenInA1 = new Set();
  for (const level of LEVELS) {
    for (const entry of entries.filter(e => e.level === level)) {
      const key = `${entry.original}|${entry.pos}`;
      if (entry.original && level !== 'A1' && seenInA1.has(key)) continue;
      const mergeKey = entry.original ? `${level}|${key}` : `${level}|?${entry.headword}|${entry.cefrPos}`;
      const existing = merged.get(mergeKey);
      if (existing) {
        if (!existing.translations.includes(entry.headword)) existing.translations.push(entry.headword);
        existing.flagged = [existing.flagged, entry.flagged].filter(Boolean).join(', ');
        existing.sense ||= entry.sense;
      } else {
        merged.set(mergeKey, { ...entry, translations: [entry.headword] });
      }
      if (level === 'A1' && entry.original) seenInA1.add(key);
    }
  }

  const output = [];
  for (const level of LEVELS) {
    [...merged.values()]
      .filter(e => e.level === level)
      .sort((a, b) => a.order - b.order)
      .forEach((e, position) => output.push({ ...e, position, translations: e.translations.join(SEPARATOR) }));
  }
  const columns = ['level', 'position', 'original', 'pos', 'translations', 'sense', 'flagged'];
  await writeFile(join(DIR, 'cefrj-a1-a2-fi.csv'), toCsv(columns, output));

  const perLevel = LEVELS.map(level => `${level} ${output.filter(e => e.level === level).length}`).join(', ');
  console.log(`CEFR-J rows kept: ${stats.rows}. Flagged before overrides: ${stats.flagged}. ` +
    `Overridden: ${stats.overridden}. Skipped: ${stats.skipped}. Still without Finnish: ${stats.unresolved}.`);
  console.log(`Words: ${perLevel}. Still flagged: ${output.filter(e => e.flagged).length}.`);
}

await main();
