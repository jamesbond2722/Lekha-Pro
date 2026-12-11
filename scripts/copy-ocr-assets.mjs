// Run once after `npm install`: node scripts/copy-ocr-assets.mjs
// Copies the offline Tesseract worker and all matching WASM core files into public/ocr/
// and verifies the bundled language traineddata files are present.
import { copyFileSync, existsSync, mkdirSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

const root = process.cwd();
const out = join(root, 'public', 'ocr');
const coreOut = join(out, 'core');
const langOut = join(out, 'lang');
mkdirSync(coreOut, { recursive: true });
mkdirSync(langOut, { recursive: true });

let problems = 0;

// 1. Copy worker.min.js
const workerSrc = join(root, 'node_modules', 'tesseract.js', 'dist', 'worker.min.js');
if (!existsSync(workerSrc)) {
  console.error('MISSING: node_modules/tesseract.js/dist/worker.min.js - run "npm install" first.');
  problems++;
} else {
  copyFileSync(workerSrc, join(out, 'worker.min.js'));
  console.log('copied  public/ocr/worker.min.js');
}

// 2. Copy all tesseract-core*.wasm* files dynamically (survives minor/major filename changes)
const coreDir = join(root, 'node_modules', 'tesseract.js-core');
if (!existsSync(coreDir)) {
  console.error('MISSING: node_modules/tesseract.js-core - run "npm install" first.');
  problems++;
} else {
  const coreFiles = readdirSync(coreDir).filter((f) => /^tesseract-core.*\.(wasm\.js|wasm)$/i.test(f));
  if (coreFiles.length === 0) {
    console.error('ERROR: No tesseract-core*.wasm* files found inside node_modules/tesseract.js-core.');
    problems++;
  } else {
    for (const file of coreFiles) {
      copyFileSync(join(coreDir, file), join(coreOut, file));
      console.log(`copied  public/ocr/core/${file}`);
    }
  }
}

// 3. Verify offline language data files
const langs = ['eng', 'hin', 'kan'];
for (const l of langs) {
  const f = join(langOut, `${l}.traineddata`);
  if (existsSync(f) && statSync(f).size > 100000) {
    console.log(`found   public/ocr/lang/${l}.traineddata`);
    continue;
  }
  console.error(`MISSING: public/ocr/lang/${l}.traineddata <- download https://github.com/tesseract-ocr/tessdata_fast/raw/main/${l}.traineddata`);
  problems++;
}

if (problems > 0) {
  console.error(`\n${problems} problem(s) found. Fix them and run this script again.`);
  process.exit(1);
}
console.log('\nAll offline OCR assets are in place.');
