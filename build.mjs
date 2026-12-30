import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.dirname(fileURLToPath(import.meta.url));
const sharedFiles = [
  'src/calc/finance.js',
  'src/calc/market.js',
  'src/calc/scorecard.js',
  'src/calc/dcf.js',
  'src/calc/breakeven.js',
  'src/calc/unit-economics.js',
  'src/format.js',
];
const clientDir = path.join(root, 'src', 'client');
const clientFiles = fs.readdirSync(clientDir).filter((name) => name.endsWith('.js')).sort();

const parts = [];
for (const relative of sharedFiles) {
  const source = fs.readFileSync(path.join(root, relative), 'utf8');
  parts.push(`\n/* ${relative} */\n${source.replace(/^export\s+/gm, '')}`);
}
for (const name of clientFiles) {
  const source = fs.readFileSync(path.join(clientDir, name), 'utf8');
  parts.push(`\n/* src/client/${name} */\n${source}`);
}

const header = [
  'window.__ModuleLoader__.load({',
  "  id: 'dsh-business-analysis-kit',",
  '  factory(require) {',
  "    const React = require('react');",
  '    const { useCallback, useEffect, useMemo, useRef, useState } = React;',
  '    const h = React.createElement;',
  '',
].join('\n');
const footer = '\n  },\n});\n';

const output = header + parts.join('\n') + footer;
fs.writeFileSync(path.join(root, 'client.js'), output, 'utf8');
console.log(`build: wrote client.js (${Buffer.byteLength(output, 'utf8')} bytes) with ${clientFiles.length} client modules`);
