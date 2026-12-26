import { cp, lstat, mkdir, readdir, rm } from 'node:fs/promises';
import { basename, extname, join, resolve } from 'node:path';

const root = resolve(process.argv[2] ?? process.cwd());
const out = join(root, '.praetora-public');
const rootFiles = [
  '404.html','robots.txt','sitemap.xml','app.js','apple-touch-icon.png','casa-cordoba.html','casa-granada.html',
  'casa-julieta.html','casa-olivos.html','catalogo.html','cursor.svg','data.js',
  'desarrolladores.html','favicon.ico','favicon.svg','filtro-panel.js',
  'hero-1024.webp','hero-1600.webp','hero-2560.webp','hero-frente-1024.webp',
  'hero-frente-1600.webp','hero-frente-2560.webp','hero-poster.webp','index.html',
  'invertir.html','propiedad.html','san-miguel.html','styles.css'
];
const media = new Set(['.jpg','.jpeg','.webp','.png','.svg','.mp4','.ico','.avif','.woff','.woff2','.bin']); // .bin: la forma de cada cuarto, para caminar en los recorridos
const textAssets = new Set(['assets/entrada/fuentes.txt','assets/servicios/fuentes.txt']);
const tours = new Set(['olivos', 'cordoba', 'granada']);
const maxBytes = 25 * 1024 * 1024;
// A preexisting directory (or symlink) is an error; never touch it.
await mkdir(out);
let count = 0;

async function copyFile(rel) {
  const src = join(root, ...rel.split('/'));
  const st = await lstat(src);
  if (!st.isFile() || st.size === 0 || st.size > maxBytes) {
    throw new Error(`Invalid or oversized public file: ${rel}`);
  }
  const parts = rel.split('/');
  const dest = join(out, ...parts);
  await mkdir(join(out, ...parts.slice(0,-1)), { recursive: true });
  await cp(src, dest, { errorOnExist: true, force: false });
  count++;
}

async function walk(dir) {
  const path = join(root, ...dir.split('/'));
  if (!(await lstat(path)).isDirectory()) throw new Error(`Not an ordinary directory: ${dir}`);
  for (const d of await readdir(path, { withFileTypes: true })) {
    if (d.name.startsWith('.')) continue;
    const rel = `${dir}/${d.name}`;
    if (d.isSymbolicLink()) throw new Error(`Symlink in public tree: ${rel}`);
    if (d.isDirectory()) await walk(rel);
    else if (d.isFile() && (
      media.has(extname(d.name).toLowerCase()) || textAssets.has(rel) ||
      ['.css','.js'].includes(extname(d.name).toLowerCase()) ||
      (dir.startsWith('recorridos/') && basename(rel) === 'index.html' && rel.split('/').length === 3)
    )) await copyFile(rel);
  }
}
try {
  for (const file of rootFiles) await copyFile(file);
  await walk('assets');
  const tourDir = join(root, 'recorridos');
  if (!(await lstat(tourDir)).isDirectory()) throw new Error('recorridos is not an ordinary directory');
  for (const tour of tours) {
    await walk(`recorridos/${tour}`);
    if (!(await lstat(join(out,'recorridos',tour,'index.html'))).isFile()) throw new Error(`Missing tour: ${tour}`);
  }
  console.log(`Staged ${count} public files in .praetora-public`);
} catch (error) {
  // Only reached after exclusive mkdir above succeeds.
  try { await rm(out, {recursive:true,force:true}); }
  catch (cleanup) { throw new AggregateError([error, cleanup], 'Staging and cleanup failed'); }
  throw error;
}