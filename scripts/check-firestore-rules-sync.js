#!/usr/bin/env node
/**
 * Ensures provider firestore.rules matches my-app (canonical source).
 */
const fs = require('fs');
const path = require('path');

const CANONICAL = path.join(__dirname, '..', '..', 'my-app', 'firestore.rules');
const LOCAL = path.join(__dirname, '..', 'firestore.rules');

if (!fs.existsSync(CANONICAL) || !fs.existsSync(LOCAL)) {
  console.error('[check-firestore-rules] Missing rules file(s).');
  process.exit(1);
}

const canonical = fs.readFileSync(CANONICAL, 'utf8');
const local = fs.readFileSync(LOCAL, 'utf8');

if (canonical === local) {
  console.log('[check-firestore-rules] OK — matches my-app.');
  process.exit(0);
}

console.error(
  '[check-firestore-rules] OUT OF SYNC: ProviderApp firestore.rules differs from my-app.'
);
console.error('Run from my-app: npm run sync:firestore-rules');
process.exit(1);
