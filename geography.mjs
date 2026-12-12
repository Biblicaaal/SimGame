// Regenerate with node geography.mjs path/to/countryInfo.txt
import { readFileSync, writeFileSync } from 'node:fs';
const countries = readFileSync(process.argv[2], 'utf8')
  .split(/\r?\n/)
  .filter((line) => /^[A-Z]{2}\t/.test(line) && !/^(AN|CS)\t/.test(line))
  .map((line) => {
    const [code, , , , name, capital, , population, continent, , currency, , , , , languages] =
      line.split('\t');
    return {
      code,
      name,
      capital,
      population: Number(population),
      continent,
      currency,
      language: languages.split(',')[0],
    };
  });
if (countries.length < 240) throw Error('Incomplete GeoNames extract');
writeFileSync(
  'dist/countries.js',
  '// Adapted from GeoNames countryInfo.txt, CC BY 4.0 — see CREDITS.md\nexport default [\n' +
    countries.map((x) => JSON.stringify(x)).join(',\n') +
    '\n];\n',
);
console.log(countries.length, 'geographic records');
if (process.argv[3]) {
  const rows = readFileSync(process.argv[3], 'utf8')
    .split(/\r?\n/)
    .filter(Boolean)
    .map((row) => {
      const a = row.split('\t');
      return [a[8], a[1], +a[4], +a[5], +a[14], a[10]];
    })
    .filter((x) => x[1] && x[4] >= 15000);
  const cities = [];
  for (const c of countries) {
    const pool = rows.filter((x) => x[0] === c.code).sort((a, b) => b[4] - a[4]);
    const n = Math.min(24, pool.length);
    for (let i = 0; i < n; i++) cities.push(pool[Math.floor((i * (pool.length - 1)) / Math.max(1, n - 1))]);
  }
  writeFileSync(
    'dist/cities.js',
    '// GeoNames cities15000 sample, CC BY 4.0 — see CREDITS.md\nexport default [\n' +
      cities.map((x) => JSON.stringify(x)).join(',\n') +
      '\n];\n',
  );
  console.log(cities.length, 'localities in', new Set(cities.map((c) => c[0])).size, 'territories');
}
