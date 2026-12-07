import { readdir, readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
async function walk(dir) {
  const entries = await readdir(dir,{withFileTypes:true});
  const nested = await Promise.all(entries.map(e=>e.isDirectory()?walk(`${dir}/${e.name}`):`${dir}/${e.name}`));
  return nested.flat();
}
const files = (await walk('dist')).filter(f=>!f.endsWith('/sw.js')&&!f.endsWith('/precache.js')).sort();
const hash = createHash('sha256');
for (const file of [...files,'dist/sw.js']) hash.update(await readFile(file));
const urls = files.map(f=>'/'+f.slice(5));
await writeFile('dist/precache.js',`self.__BUILD_ID=${JSON.stringify(hash.digest('hex').slice(0,16))};\nself.__PRECACHE=${JSON.stringify(urls)};\n`);
console.log(`Caché offline preparada: ${urls.length} recursos.`);
