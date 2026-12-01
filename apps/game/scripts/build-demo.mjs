// Bundles room-core.js + lobby-client.js into one standalone HTML file (demo mode).
import { readFileSync, writeFileSync } from 'node:fs';

const strip = (src) => src.replace(/^import[\s\S]*?from\s+['"][^'"]+['"];?\s*$/gm, '').replace(/^export\s+(?=(const|function|class|let|async))/gm, '');
const core = strip(readFileSync('src/lobby/room-core.js', 'utf8'));
const paint = strip(readFileSync('src/lobby/world-paint.js', 'utf8'));
const blueprint = strip(readFileSync('src/lobby/blueprint.js', 'utf8'));
const sky = strip(readFileSync('src/lobby/sky.js', 'utf8'));
const client = strip(readFileSync('src/lobby/lobby-client.js', 'utf8'));

const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>amegh.me · Live Lobby (demo)</title>
<style>html,body{margin:0;height:100%;background:#0b0b0b}#app{position:fixed;inset:0}</style>
</head>
<body>
<div id="app"></div>
<script>
(() => {
${core}
${paint}
${blueprint}
${sky}
${client}
mountLobby(document.getElementById('app'), { demo: true, siteUrl: 'https://amegh.me', exitHref: 'https://amegh.me' });
})();
</script>
</body>
</html>`;
writeFileSync('demo/lobby-demo.html', html);
console.log('demo/lobby-demo.html', (html.length / 1024).toFixed(1) + ' KB');
