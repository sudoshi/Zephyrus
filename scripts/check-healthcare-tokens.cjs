#!/usr/bin/env node
// Lists healthcare-* colour names used in resources/js that tailwind.config.js
// does not define. Tailwind drops an undefined class silently, which leaves an
// element with no background, border or text colour. Called by
// scripts/check-ui-canon.sh; prints one "name count" line per undefined name.
const fs = require('fs');
const path = require('path');
const loadConfig = require('tailwindcss/loadConfig');

const root = path.resolve(__dirname, '..');
const config = loadConfig(path.join(root, 'tailwind.config.js'));

const defined = new Set();
(function walk(node, prefix) {
  for (const [key, value] of Object.entries(node)) {
    const name = key === 'DEFAULT' ? prefix : `${prefix}-${key}`;
    if (typeof value === 'string') defined.add(name);
    else walk(value, name);
  }
})(config.theme.extend.colors.healthcare, 'healthcare');

const UTILITY = /(?:^|[\s"'`:])(?:bg|text|border(?:-[trblxyse])?|ring(?:-offset)?|outline|fill|stroke|from|via|to|divide|decoration|placeholder|accent|caret|shadow)-(healthcare-[a-z0-9-]+)/g;
const SKIP = [`${path.sep}Design${path.sep}`];
const counts = new Map();

(function scan(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) scan(full);
    else if (/\.(jsx|tsx|ts|js)$/.test(entry.name) && !SKIP.some((s) => full.includes(s))) {
      const text = fs.readFileSync(full, 'utf8');
      for (const match of text.matchAll(UTILITY)) {
        const name = match[1].replace(/-$/, '');
        if (!defined.has(name)) counts.set(name, (counts.get(name) || 0) + 1);
      }
    }
  }
})(path.join(root, 'resources', 'js'));

for (const [name, count] of [...counts].sort()) console.log(`${name} ${count}`);
