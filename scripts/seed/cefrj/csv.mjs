// Minimal RFC 4180 CSV reading and writing, shared by translate.mjs and to-sql.mjs.

/** Parses CSV text into rows of fields. Handles quoted fields with commas, doubled quotes and line breaks. */
export function parseCsv(text) {
  const rows = [];
  let row = [];
  let field = '';
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') {
        field += '"';
        i++;
      } else if (c === '"') {
        quoted = false;
      } else {
        field += c;
      }
    } else if (c === '"') {
      quoted = true;
    } else if (c === ',') {
      row.push(field);
      field = '';
    } else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else {
      field += c;
    }
  }
  if (field !== '' || row.length > 0) {
    row.push(field);
    rows.push(row);
  }
  return rows.filter(r => r.length > 1 || r[0] !== '');
}

/** Parses CSV text with a header row into objects keyed by the header names. */
export function parseCsvObjects(text) {
  const [header, ...rows] = parseCsv(text.replace(/^﻿/, ''));
  return rows.map(r => Object.fromEntries(header.map((name, i) => [name.trim(), (r[i] ?? '').trim()])));
}

/** Writes objects as CSV with the given columns, quoting fields only where needed. */
export function toCsv(columns, objects) {
  const quote = v => {
    const s = v == null ? '' : String(v);
    return /[",\n\r]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s;
  };
  return [columns.join(','), ...objects.map(o => columns.map(c => quote(o[c])).join(','))].join('\n') + '\n';
}
