// Regenerate with node geography.mjs path/to/countryInfo.txt
import { readFileSync, writeFileSync } from 'node:fs';
const countries = readFileSync(process.argv[2], 'utf8').split(/\r?\n/)
  .filter(line => /^[A-Z]{2}\t/.test(line) && !/^(AN|CS)\t/.test(line))
  .map(line => {
    const [code,,,,name,capital,,population,continent,,currency,,,,,languages] = line.split('\t');
    return {code, name, capital, population:Number(population), continent, currency, language:languages.split(',')[0]};
  });
if (countries.length < 240) throw Error('Incomplete GeoNames extract');
writeFileSync('dist/countries.js','// Adapted from GeoNames countryInfo.txt, CC BY 4.0 — see CREDITS.md\nexport default [\n'+countries.map(x=>JSON.stringify(x)).join(',\n')+'\n];\n');
console.log(countries.length,'geographic records');