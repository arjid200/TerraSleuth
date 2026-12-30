import fs from 'fs';
import path from 'path';

const root = process.cwd();
const distHtml = path.join(root, 'dist', 'src', 'app.html');
const distAssets = path.join(root, 'dist', 'assets');
const rootHtml = path.join(root, 'index.html');
const rootAssets = path.join(root, 'assets');

if (!fs.existsSync(distHtml)) {
  console.error('Build output not found at:', distHtml);
  process.exit(1);
}

let html = fs.readFileSync(distHtml, 'utf8');
// Adjust relative asset paths from dist/src/app.html (../assets/) to ./assets/
html = html.replace(/\.\.\/assets\//g, './assets/');

// 1. Sync to root for GitHub Pages (serving from /)
fs.writeFileSync(rootHtml, html, 'utf8');

if (fs.existsSync(rootAssets)) {
  fs.rmSync(rootAssets, { recursive: true, force: true });
}
fs.cpSync(distAssets, rootAssets, { recursive: true });

// 2. Also populate dist/index.html and dist/data/ for Vercel Vite auto-detection
const distRootHtml = path.join(root, 'dist', 'index.html');
fs.writeFileSync(distRootHtml, html, 'utf8');

const rootData = path.join(root, 'data');
const distData = path.join(root, 'dist', 'data');
if (fs.existsSync(rootData)) {
  if (fs.existsSync(distData)) {
    fs.rmSync(distData, { recursive: true, force: true });
  }
  fs.cpSync(rootData, distData, { recursive: true });
}

console.log('Synced dist build to root (GitHub Pages) and dist/index.html (Vercel)');
