/**
 * EMPACOTADOR, SINCRONIZADOR DE VERSÃO & VALIDADOR DE GOVERNANÇA — SISTEMA LÓTUS
 * 1. Sincroniza versão SemVer (package.json -> updater-client.js, index.html, build.gradle).
 * 2. Valida o Hard Limit de 500 linhas por módulo (AGENTS.md).
 * 3. Sincroniza diretório www/ (Capacitor Android) e gera dist/index_standalone.html.
 */
const fs = require('fs');
const path = require('path');

const rootDir = __dirname;
const HARD_LINE_LIMIT = 500;

// Remove arquivos monolíticos/extintos caso ainda existam no disco
['js/kits.js', 'js/batch.js', 'js/catalog.js', 'js/batch-core.js', 'js/batch-ui.js'].forEach(legacyRel => {
    const legacyPath = path.join(rootDir, legacyRel);
    if (fs.existsSync(legacyPath)) {
        fs.unlinkSync(legacyPath);
        console.log(`[Governança Lótus] Monólito legado removido: ${legacyRel}`);
    }
});

// 0. Sincronização automática de versão SemVer a partir do package.json
const pkg = JSON.parse(fs.readFileSync(path.join(rootDir, 'package.json'), 'utf8'));
const appVersion = String(pkg.version || '1.1.0').trim();
const verParts = appVersion.split('.').map(n => parseInt(n, 10) || 0);
const versionCode = (verParts[0] || 0) * 10000 + (verParts[1] || 0) * 100 + (verParts[2] || 0);

const updaterClientPath = path.join(rootDir, 'js', 'updater-client.js');
if (fs.existsSync(updaterClientPath)) {
    const uc = fs.readFileSync(updaterClientPath, 'utf8');
    const ucNext = uc.replace(/const LOTUS_CURRENT_VERSION = '[^']+';/, `const LOTUS_CURRENT_VERSION = '${appVersion}';`);
    if (ucNext !== uc) fs.writeFileSync(updaterClientPath, ucNext, 'utf8');
}

const indexPath = path.join(rootDir, 'index.html');
if (fs.existsSync(indexPath)) {
    const idx = fs.readFileSync(indexPath, 'utf8');
    const idxNext = idx.replace(/(id="app-current-version-label"[^>]*>)v[^<]+(<)/, `$1v${appVersion}$2`);
    if (idxNext !== idx) fs.writeFileSync(indexPath, idxNext, 'utf8');
}

const gradlePath = path.join(rootDir, 'android', 'app', 'build.gradle');
if (fs.existsSync(gradlePath)) {
    let gr = fs.readFileSync(gradlePath, 'utf8');
    gr = gr.replace(/versionCode\s+\d+/, `versionCode ${versionCode}`);
    gr = gr.replace(/versionName\s+"[^"]+"/, `versionName "${appVersion}"`);
    fs.writeFileSync(gradlePath, gr, 'utf8');
}

const scripts = [
    'js/state.js',
    'js/categories-data.js',
    'js/categories-ui.js',
    'js/media-store.js',
    'js/media-ui.js',
    'js/ui-theme.js',
    'js/ui.js',
    'js/ui-list.js',
    'js/modals.js',
    'js/calc.js',
    'js/calc-channels.js',
    'js/calc-ui.js',
    'js/calc-tools.js',
    'js/calc-advanced.js',
    'js/calc-strategy.js',
    'js/sensitivity.js',
    'js/catalog-state.js',
    'js/catalog-ui.js',
    'js/catalog-modals.js',
    'js/catalog-drawer.js',
    'js/kits-core.js',
    'js/kits-builder.js',
    'js/kits-ui.js',
    'js/kits-views.js',
    'js/history-state.js',
    'js/history-ui.js',
    'js/history-modals.js',
    'js/sales-state.js',
    'js/sales-ui.js',
    'js/sales-modal.js',
    'js/clients-state.js',
    'js/clients-ui.js',
    'js/clients-views.js',
    'js/clients-profile.js',
    'js/backup-io.js',
    'js/updater-client.js',
    'js/config.js',
    'js/quick-menu.js',
    'js/workbench-intel.js',
    'js/dashboard-charts.js',
    'js/views-shell.js',
    'js/app.js'
];

const filesToAudit = [
    'AGENTS.md',
    'index.html',
    'css/styles.css',
    ...scripts,
    'electron/main.js',
    'electron/preload.js',
    'electron/updater.js'
];

console.log('\n================================================================');
console.log(` AUDITORIA DE GOVERNANÇA MODULAR — LÓTUS v${appVersion} (code ${versionCode})`);
console.log('================================================================');

let hasViolation = false;
filesToAudit.forEach(relPath => {
    const fullPath = path.join(rootDir, relPath);
    const content = fs.readFileSync(fullPath, 'utf8');
    const lineCount = content.split(/\r?\n/).length;
    const status = lineCount <= HARD_LINE_LIMIT ? 'OK' : 'VIOLAÇÃO (>500)';
    if (lineCount > HARD_LINE_LIMIT) hasViolation = true;
    console.log(` [${status}] ${relPath.padEnd(24, ' ')} -> ${String(lineCount).padStart(3, ' ')} / ${HARD_LINE_LIMIT} linhas`);
});
console.log('================================================================\n');

if (hasViolation) {
    console.error('[ERRO FATAL] Um ou mais arquivos violaram o teto de 500 linhas do AGENTS.md.');
    process.exit(1);
}

const vendorFiles = [
    'vendor/tailwindcss-3.4.17.js',
    'vendor/lucide-0.511.0.min.js'
];

// 1. Gera dist/index_standalone.html
let html = fs.readFileSync(indexPath, 'utf8');
const css = fs.readFileSync(path.join(rootDir, 'css', 'styles.css'), 'utf8');
html = html.replace('<link rel="stylesheet" href="css/styles.css">', () => `<style>\n${css}\n</style>`);

vendorFiles.forEach(v => {
    const vCode = fs.readFileSync(path.join(rootDir, v), 'utf8');
    html = html.replace(`<script src="${v}"></script>`, () => `<script>\n${vCode}\n</script>`);
});

let combinedJs = '';
scripts.forEach(s => {
    const code = fs.readFileSync(path.join(rootDir, s), 'utf8');
    combinedJs += `\n/* === ${s} === */\n` + code + '\n';
    html = html.replace(new RegExp(`\\s*<script src="${s}"></script>`), '');
});

html = html.replace('</body>', () => `<script>\n${combinedJs}\n</script>\n</body>`);

const distDir = path.join(rootDir, 'dist');
if (!fs.existsSync(distDir)) fs.mkdirSync(distDir, { recursive: true });
fs.writeFileSync(path.join(distDir, 'index_standalone.html'), html, 'utf8');

// 2. Sincroniza pasta www/ e assets Android para Capacitor
const wwwDir = path.join(rootDir, 'www');
const androidPublicDir = path.join(rootDir, 'android', 'app', 'src', 'main', 'assets', 'public');
const syncTargets = [wwwDir];
if (fs.existsSync(path.join(rootDir, 'android'))) {
    syncTargets.push(androidPublicDir);
}
syncTargets.forEach(targetDir => {
    fs.mkdirSync(targetDir, { recursive: true });
    fs.mkdirSync(path.join(targetDir, 'css'), { recursive: true });
    fs.mkdirSync(path.join(targetDir, 'js'), { recursive: true });
    fs.mkdirSync(path.join(targetDir, 'vendor'), { recursive: true });
    ['index.html', 'icon.svg', 'manifest.json', 'css/styles.css', ...vendorFiles, ...scripts].forEach(rel => {
        fs.copyFileSync(path.join(rootDir, rel), path.join(targetDir, rel));
    });
    ['js/kits.js', 'js/batch.js', 'js/catalog.js', 'js/batch-core.js', 'js/batch-ui.js'].forEach(oldRel => {
        const p = path.join(targetDir, oldRel);
        if (fs.existsSync(p)) fs.unlinkSync(p);
    });
    console.log(`[Capacitor] Diretório sincronizado: ${path.relative(rootDir, targetDir)}`);
});

console.log('[Sucesso] Pacote standalone gerado em dist/index_standalone.html (' + (html.length / 1024).toFixed(1) + ' KB)');
