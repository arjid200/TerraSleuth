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
// Adjust relative asset paths from dist/src/app.html (../assets/) to root (./assets/)
html = html.replace(/\.\.\/assets\//g, './assets/');
fs.writeFileSync(rootHtml, html, 'utf8');

if (fs.existsSync(rootAssets)) {
  fs.rmSync(rootAssets, { recursive: true, force: true });
}
fs.cpSync(distAssets, rootAssets, { recursive: true });
console.log('Synced dist build to root index.html and ./assets/');
