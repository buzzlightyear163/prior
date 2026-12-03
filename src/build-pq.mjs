// Rebuilds site/pq.js: SLH-DSA (worker), SHA-256, ed25519, base58 as one classic script.
import { execSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
const run = (c) => execSync(c, { stdio: 'inherit' });
run('npx esbuild src/pq-worker.js --bundle --minify --format=iife --outfile=src/pq-worker.out.raw.js --log-level=warning');
writeFileSync('src/pq-worker.out.js', 'export default ' + JSON.stringify(readFileSync('src/pq-worker.out.raw.js', 'utf8')) + ';');
run('npx esbuild src/pq-entry.js --bundle --minify --format=iife --outfile=site/pq.js --log-level=warning');
