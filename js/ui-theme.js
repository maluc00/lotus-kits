/**
 * ============================================================================
 * Sistema Lótus - Motor de Temas & Acentos Semânticos (lotus_theme)
 * Modos de Base: 'dark' (Escuro) e 'light' (Claro)
 * Acentos: Padrão Rosa Lótus (#ec4899) + 5 Presets Rápidos + Seletor Livre
 * ============================================================================
 */

const LOTUS_THEME_KEY = 'lotus_theme';

const LOTUS_ACCENT_PRESETS = [
    { id: 'lotus', name: 'Rosa Lótus', hex: '#f472b6' },
    { id: 'indigo', name: 'Índigo Real', hex: '#6366f1' },
    { id: 'emerald', name: 'Esmeralda', hex: '#10b981' },
    { id: 'amber', name: 'Âmbar Solar', hex: '#f59e0b' },
    { id: 'violet', name: 'Violeta Imperial', hex: '#8b5cf6' }
];

var lotusThemeState = {
    mode: 'dark',      // 'dark' | 'light'
    accent: '#f472b6'  // Padrão Rosa Lótus (#f472b6)
};

function getLotusLogoSVG(className = 'w-6 h-6') {
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" fill="none" class="${className}">
        <path d="M256 380C156 380 76 314 60 224C120 220 180 254 214 314" stroke="currentColor" stroke-width="32" stroke-linecap="round" stroke-linejoin="round"/>
        <path d="M256 380C356 380 436 314 452 224C392 220 332 254 298 314" stroke="currentColor" stroke-width="32" stroke-linecap="round" stroke-linejoin="round"/>
        <path d="M256 376C184 348 128 268 140 164C192 180 230 232 256 300" stroke="currentColor" stroke-width="32" stroke-linecap="round" stroke-linejoin="round"/>
        <path d="M256 376C328 348 384 268 372 164C320 180 282 232 256 300" stroke="currentColor" stroke-width="32" stroke-linecap="round" stroke-linejoin="round"/>
        <path d="M256 380C204 314 200 196 256 100C312 196 308 314 256 380Z" stroke="currentColor" stroke-width="34" stroke-linecap="round" stroke-linejoin="round" fill="currentColor" fill-opacity="0.22"/>
        <path d="M136 422C184 404 328 404 376 422" stroke="currentColor" stroke-width="32" stroke-linecap="round"/>
    </svg>`;
}

function hexToRgb(hex) {
    const clean = String(hex || '#f472b6').replace('#', '').trim();
    const full = clean.length === 3 ? clean.split('').map(c => c + c).join('') : clean.padEnd(6, '0').slice(0, 6);
    const num = parseInt(full, 16) || 0xf472b6;
    return { r: (num >> 16) & 255, g: (num >> 8) & 255, b: num & 255 };
}

function adjustHexBrightness(hex, amount = -22) {
    const { r, g, b } = hexToRgb(hex);
    const clamp = (v) => Math.max(0, Math.min(255, v + amount));
    const toHex = (n) => n.toString(16).padStart(2, '0');
    return `#${toHex(clamp(r))}${toHex(clamp(g))}${toHex(clamp(b))}`;
}

function initLotusTheme() {
    try {
        const raw = localStorage.getItem(LOTUS_THEME_KEY);
        if (raw) {
            const parsed = JSON.parse(raw);
            if (['dark', 'light'].includes(parsed?.mode)) lotusThemeState.mode = parsed.mode;
            if (typeof parsed?.accent === 'string' && parsed.accent.startsWith('#')) lotusThemeState.accent = parsed.accent;
        } else if (window.appState?.config?.tema) {
            lotusThemeState.mode = window.appState.config.tema === 'light' ? 'light' : 'dark';
        }
    } catch (e) {
        console.warn('Usando tema padrão Lótus:', e);
    }
    applyLotusTheme();
}

function applyLotusTheme() {
    const root = document.documentElement;
    const { mode, accent } = lotusThemeState;
    const { r, g, b } = hexToRgb(accent);

    if (mode === 'dark') root.classList.add('dark');
    else root.classList.remove('dark');
    root.setAttribute('data-lotus-mode', mode);

    const hoverHex = adjustHexBrightness(accent, -20);
    const softRgba = `rgba(${r}, ${g}, ${b}, 0.14)`;
    const borderRgba = `rgba(${r}, ${g}, ${b}, 0.38)`;
    const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
    const contrastText = luminance > 0.68 ? '#090d16' : '#ffffff';

    root.style.setProperty('--lotus-accent', accent);
    root.style.setProperty('--lotus-accent-hover', hoverHex);
    root.style.setProperty('--lotus-accent-soft', softRgba);
    root.style.setProperty('--lotus-accent-border', borderRgba);
    root.style.setProperty('--lotus-accent-contrast', contrastText);

    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) metaTheme.setAttribute('content', accent);

    try {
        localStorage.setItem(LOTUS_THEME_KEY, JSON.stringify(lotusThemeState));
        if (window.appState?.config) window.appState.config.tema = mode;
    } catch (e) {}

    syncLotusThemeControlsUI();
}

function setLotusBaseMode(mode) {
    if (!['dark', 'light'].includes(mode)) return;
    lotusThemeState.mode = mode;
    applyLotusTheme();
    if (typeof activeTab !== 'undefined' && typeof switchTab === 'function') switchTab(activeTab);
}

function cycleLotusBaseMode() {
    const nextMode = lotusThemeState.mode === 'dark' ? 'light' : 'dark';
    setLotusBaseMode(nextMode);
    if (typeof showToast === 'function') {
        showToast(nextMode === 'dark' ? 'Modo Escuro ativado' : 'Modo Claro ativado', 'info');
    }
}

function setLotusAccent(hexColor) {
    if (!hexColor || !String(hexColor).startsWith('#')) return;
    lotusThemeState.accent = hexColor;
    applyLotusTheme();
    if (typeof activeTab !== 'undefined' && typeof switchTab === 'function') switchTab(activeTab);
}

function syncLotusThemeControlsUI() {
    const { mode, accent } = lotusThemeState;

    document.querySelectorAll('.lotus-brand-icon').forEach(el => {
        el.innerHTML = getLotusLogoSVG(el.dataset.size || 'w-6 h-6');
    });

    ['dark', 'light'].forEach(m => {
        document.querySelectorAll(`[data-lotus-mode-btn="${m}"], [data-theme-mode-btn="${m}"]`).forEach(btn => {
            const isActive = m === mode;
            btn.className = isActive
                ? 'flex items-center justify-center gap-2 py-2 px-3 rounded-xl text-xs font-bold transition bg-lotus-accent text-white shadow-sm text-center'
                : 'flex items-center justify-center gap-2 py-2 px-3 rounded-xl text-xs font-medium transition border border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white text-center';
        });
    });

    LOTUS_ACCENT_PRESETS.forEach(p => {
        document.querySelectorAll(`[data-lotus-accent-btn="${p.hex}"], [data-accent-preset="${p.hex}"]`).forEach(btn => {
            const isSelected = p.hex.toLowerCase() === accent.toLowerCase();
            btn.style.backgroundColor = p.hex;
            btn.className = `w-6 h-6 rounded-full transition transform cursor-pointer ${isSelected ? 'scale-110 ring-2 ring-offset-2 ring-offset-white dark:ring-offset-slate-900 ring-lotus-accent shadow-sm' : 'opacity-75 hover:opacity-100 hover:scale-105'}`;
        });
    });

    document.querySelectorAll('.lotus-custom-color-input').forEach(inp => {
        if (inp.value.toLowerCase() !== accent.toLowerCase()) inp.value = accent;
    });
}
