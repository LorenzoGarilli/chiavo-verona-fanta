// Copia in www/ le librerie e i caratteri che prima arrivavano da internet (CDN e Google Fonts),
// così l'app funziona anche offline. Si lancia con: npm run vendor
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..'), nm = path.join(root, 'node_modules'), www = path.join(root, 'www');
const cp = (src, dst) => { fs.mkdirSync(path.dirname(dst), { recursive: true }); fs.copyFileSync(src, dst); };
cp(path.join(nm, 'xlsx/dist/xlsx.full.min.js'), path.join(www, 'vendor/xlsx.full.min.js'));
const faces = [];
for (const w of [400, 500, 600, 700]) {
  const f = `inter-latin-${w}-normal.woff2`;
  cp(path.join(nm, '@fontsource/inter/files', f), path.join(www, 'fonts', f));
  faces.push(`@font-face{font-family:Inter;font-style:normal;font-weight:${w};font-display:swap;src:url(${f}) format('woff2')}`);
}
for (const w of [600, 700]) {
  const f = `barlow-condensed-latin-${w}-normal.woff2`;
  cp(path.join(nm, '@fontsource/barlow-condensed/files', f), path.join(www, 'fonts', f));
  faces.push(`@font-face{font-family:"Barlow Condensed";font-style:normal;font-weight:${w};font-display:swap;src:url(${f}) format('woff2')}`);
}
/* lettura screenshot sul telefono (Tesseract, italiano) */
cp(path.join(nm, 'tesseract.js/dist/tesseract.min.js'), path.join(www, 'vendor/ocr/tesseract.min.js'));
cp(path.join(nm, 'tesseract.js/dist/worker.min.js'), path.join(www, 'vendor/ocr/worker.min.js'));
for (const v of ['', 'simd-', 'relaxedsimd-']) cp(path.join(nm, `tesseract.js-core/tesseract-core-${v}lstm.wasm.js`), path.join(www, `vendor/ocr/tesseract-core-${v}lstm.wasm.js`));
/* il file della lingua va salvato già scompattato: Android, costruendo l'APK, scompatta i .gz e toglie l'estensione,
   e l'app non lo trovava più (lettura ferma su «Preparo la lettura») */
fs.writeFileSync(path.join(www, 'vendor/ocr/ita.traineddata'), require('zlib').gunzipSync(fs.readFileSync(path.join(nm, '@tesseract.js-data/ita/4.0.0_best_int/ita.traineddata.gz'))));
try { fs.unlinkSync(path.join(www, 'vendor/ocr/ita.traineddata.gz')) } catch (e) {}
fs.writeFileSync(path.join(www, 'fonts/fonts.css'), faces.join('\n') + '\n');
console.log('vendor ok');
