// Reads data/*.json for tests.
import { readFileSync } from 'node:fs';
export const data = name => JSON.parse(readFileSync(new URL(`../../data/${name}.json`, import.meta.url), 'utf8'));
