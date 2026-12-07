// Lists the open-source packages the app ships with and their licences, for
// the Help & legal page. Run after changing dependencies:
//   node scripts/licenses.mjs
import { readFileSync, writeFileSync } from 'node:fs';

const pkg = JSON.parse(readFileSync('package.json', 'utf8'));
const seen = new Map();

function visit(name) {
  if (seen.has(name)) return;
  let meta;
  try {
    meta = JSON.parse(readFileSync(`node_modules/${name}/package.json`, 'utf8'));
  } catch {
    return;
  }
  const license = typeof meta.license === 'string' ? meta.license : meta.license?.type ?? 'See package';
  seen.set(name, { name, version: meta.version, license });
  for (const dep of Object.keys(meta.dependencies ?? {})) visit(dep);
}
Object.keys(pkg.dependencies).forEach(visit);

const list = [...seen.values()].sort((a, b) => a.name.localeCompare(b.name));
writeFileSync('constants/licenses.json', JSON.stringify(list, null, 1) + '\n');
const counts = list.reduce((c, p) => ({ ...c, [p.license]: (c[p.license] ?? 0) + 1 }), {});
console.log(`${list.length} packages`, counts);
