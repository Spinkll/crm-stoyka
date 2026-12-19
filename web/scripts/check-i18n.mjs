// Проверка переводов: все ли ключи t('...') есть в locales/uk.json и locales/en.json.
// Запуск: npm run i18n:check
import { readFileSync, readdirSync } from 'fs';
import { join } from 'path';

const src = new URL('../src/', import.meta.url).pathname;
const files = [];
(function walk(dir) {
  for (const f of readdirSync(dir, { withFileTypes: true })) {
    if (f.isDirectory()) walk(join(dir, f.name));
    else if (/\.(tsx?|jsx?)$/.test(f.name)) files.push(join(dir, f.name));
  }
})(src);

const keys = new Set();
for (const f of files) {
  if (f.endsWith('i18n.ts')) continue;
  const s = readFileSync(f, 'utf8');
  for (const m of s.matchAll(/\bt\('((?:[^'\\]|\\.)*)'/g)) keys.add(m[1].replace(/\\'/g, "'"));
  // справочники: значения свойств-строк с кириллицей ({ label: '…' }, translated({ key: '…' }), массивы подписей)
  for (const m of s.matchAll(/['"]?[\w-]+['"]?:\s*'([^']*[А-Яа-яЁё][^']*)'/g)) keys.add(m[1]);
  // строковые константы на уровне модуля: const GREETING = '…'
  for (const m of s.matchAll(/^const [A-Z_]+ = '([^']*[А-Яа-яЁё][^']*)';/gm)) keys.add(m[1]);
  // строки в массивах на уровне модуля: const STEPS = ['…', '…']
  for (const arr of s.matchAll(/^const [A-Z_]+ = \[([^\]]*)\];/gm))
    for (const m of arr[1].matchAll(/'([^']*[А-Яа-яЁё][^']*)'/g)) keys.add(m[1]);
}

let failed = false;
for (const lang of ['uk', 'en']) {
  const dict = JSON.parse(readFileSync(join(src, 'locales', `${lang}.json`), 'utf8'));
  const missing = [...keys].filter((k) => /[А-Яа-яЁё]/.test(k) && !(k in dict));
  if (missing.length) {
    failed = true;
    console.log(`\n${lang}: нет перевода для ${missing.length}:`);
    missing.forEach((k) => console.log('  ' + JSON.stringify(k)));
  }
}
console.log(failed ? '\nЕсть непереведённые строки.' : `Все ${keys.size} строк переведены.`);
process.exit(failed ? 1 : 0);
