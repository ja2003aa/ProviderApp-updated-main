#!/usr/bin/env node
/**
 * Ensures provider firestore.indexes.json matches my-app (canonical source).
 */
const fs = require('fs');
const path = require('path');

const CANONICAL = path.join(__dirname, '..', '..', 'my-app', 'firestore.indexes.json');
const LOCAL = path.join(__dirname, '..', 'firestore.indexes.json');

function stripJsonComments(text) {
  return text.replace(/\/\/.*$/gm, '');
}

function parseIndexes(filePath) {
  const raw = fs.readFileSync(filePath, 'utf8');
  return JSON.parse(stripJsonComments(raw));
}

if (!fs.existsSync(CANONICAL) || !fs.existsSync(LOCAL)) {
  console.error('[check-firestore-indexes] Missing index file(s).');
  process.exit(1);
}

const canonical = parseIndexes(CANONICAL);
const local = parseIndexes(LOCAL);

if (JSON.stringify(canonical) === JSON.stringify(local)) {
  console.log('[check-firestore-indexes] OK — matches my-app (%d indexes).', local.indexes.length);
  process.exit(0);
}

console.error(
  '[check-firestore-indexes] OUT OF SYNC: ProviderApp firestore.indexes.json differs from my-app.'
);
console.error('Run from my-app: npm run sync:firestore-indexes');
process.exit(1);
