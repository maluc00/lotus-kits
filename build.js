/**
 * EMPACOTADOR & VALIDADOR DE GOVERNANÇA — SISTEMA LÓTUS (ARGON RUNTIME)
 * 1. Valida o Hard Limit de 500 linhas por módulo (AGENTS.md).
 * 2. Remove monólitos legados obsoletos (js/kits.js, js/batch.js).
 * 3. Sincroniza diretório www/ (Capacitor Android) e gera dist/index_standalone.html.
 */
const fs = require('fs');
const path = require('path');

const rootDir = __dirname;
const HARD_LINE_LIMIT = 500;

// Remove arquivos monolíticos antigos caso ainda existam no disco
['js/kits.js', 'js/batch.js', 'js/catalog.js'].forEach(legacyRel => {
    const legacyPath = path.join(rootDir, legacyRel);
    if (fs.existsSync(legacyPath)) {
        fs.unlinkSync(legacyPath);
        console.log(`[Governança Lótus] Monólito legado removido: ${legacyRel}`);
    }
});

const scripts = [
    'js/state.js',
    'js/ui-theme.js',
    'js/ui.js',
    'js/modals.js',
    'js/calc.js',
    'js/sensitivity.js',
    'js/catalog-state.js',
    'js/catalog-ui.js',
    'js/kits-core.js',
    'js/kits-builder.js',
    'js/kits-ui.js',
    'js/batch-core.js',
    'js/batch-ui.js',
    'js/history-state.js',
    'js/history-ui.js',
    'js/config.js',
    'js/app.js'
];

const filesToAudit = [
    'AGENTS.md',
    'index.html',
    'css/styles.css',
    ...scripts,
    'electron/main.js',
    'electron/updater.js'
];

console.log('\n================================================================');
console.log(' AUDITORIA DE GOVERNANÇA MODULAR — SISTEMA LÓTUS (TETO: 500 L)');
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

// 1. Gera dist/index_standalone.html
let html = fs.readFileSync(path.join(rootDir, 'index.html'), 'utf8');
const css = fs.readFileSync(path.join(rootDir, 'css', 'styles.css'), 'utf8');
html = html.replace('<link rel="stylesheet" href="css/styles.css">', `<style>\n${css}\n</style>`);

let combinedJs = '';
scripts.forEach(s => {
    const code = fs.readFileSync(path.join(rootDir, s), 'utf8');
    combinedJs += `\n/* === ${s} === */\n` + code + '\n';
    html = html.replace(new RegExp(`\\s*<script src="${s}"></script>`), '');
});

html = html.replace('</body>', `<script>\n${combinedJs}\n</script>\n</body>`);

const distDir = path.join(rootDir, 'dist');
if (!fs.existsSync(distDir)) fs.mkdirSync(distDir, { recursive: true });
fs.writeFileSync(path.join(distDir, 'index_standalone.html'), html, 'utf8');

// 2. Sincroniza pasta www/ e assets Android para Capacitor
const wwwDir = path.join(rootDir, 'www');
const androidPublicDir = path.join(rootDir, 'android', 'app', 'src', 'main', 'assets', 'public');
[wwwDir, androidPublicDir].forEach(targetDir => {
    if (fs.existsSync(targetDir)) {
        fs.mkdirSync(path.join(targetDir, 'css'), { recursive: true });
        fs.mkdirSync(path.join(targetDir, 'js'), { recursive: true });
        ['index.html', 'icon.svg', 'manifest.json', 'css/styles.css', ...scripts].forEach(rel => {
            fs.copyFileSync(path.join(rootDir, rel), path.join(targetDir, rel));
        });
        ['js/kits.js', 'js/batch.js', 'js/catalog.js'].forEach(oldRel => {
            const p = path.join(targetDir, oldRel);
            if (fs.existsSync(p)) fs.unlinkSync(p);
        });
        console.log(`[Capacitor] Diretório sincronizado: ${path.relative(rootDir, targetDir)}`);
    }
});

console.log('[Sucesso] Pacote standalone gerado em dist/index_standalone.html (' + (html.length / 1024).toFixed(1) + ' KB)');
