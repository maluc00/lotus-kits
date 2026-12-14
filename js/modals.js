/**
 * ============================================================================
 * Sistema Lótus - Modais Assíncronos Baseados em Promise
 * Substitui integralmente window.prompt, window.confirm e window.alert
 * ============================================================================
 */

var currentModalCallback = null;
var activeCustomModalResolve = null;
var activePromptResolve = null;
var activeSensitivityResolve = null;

/**
 * Modal de Confirmação Padrão (Compatível com callback e Promise)
 */
function openCustomModal(title, message, onConfirm, requireDoubleConfirm = false) {
    if (activeCustomModalResolve) {
        const prevResolve = activeCustomModalResolve;
        activeCustomModalResolve = null;
        prevResolve(false);
    }
    return new Promise((resolve) => {
        activeCustomModalResolve = resolve;
        const modalTitle = document.getElementById('modal-title');
        const modalMsg = document.getElementById('modal-message');
        const doubleWrapper = document.getElementById('modal-double-confirm-wrapper');
        const confirmInput = document.getElementById('modal-confirm-input');
        const backdrop = document.getElementById('custom-modal-backdrop');

        if (modalTitle) modalTitle.textContent = title;
        if (modalMsg) modalMsg.textContent = message;

        if (requireDoubleConfirm && doubleWrapper) {
            doubleWrapper.classList.remove('hidden');
            if (confirmInput) confirmInput.value = '';
        } else if (doubleWrapper) {
            doubleWrapper.classList.add('hidden');
        }

        currentModalCallback = () => {
            if (typeof onConfirm === 'function') {
                const res = onConfirm();
                if (res === false) return false;
            }
            const r = activeCustomModalResolve;
            activeCustomModalResolve = null;
            if (r) r(true);
            return true;
        };

        if (backdrop) {
            backdrop.classList.remove('hidden');
            backdrop.classList.add('flex');
        }
        if (window.lucide) window.lucide.createIcons();
    });
}

function closeCustomModal() {
    const backdrop = document.getElementById('custom-modal-backdrop');
    if (backdrop) {
        backdrop.classList.add('hidden');
        backdrop.classList.remove('flex');
    }
    currentModalCallback = null;
    if (activeCustomModalResolve) {
        const r = activeCustomModalResolve;
        activeCustomModalResolve = null;
        r(false);
    }
}

/**
 * Modal Assíncrono de Formulário / Input (Substitui window.prompt no Windows .exe e Mobile)
 * @param {Object} config - { title, subtitle, icon, confirmText, cancelText, fields }
 * @returns {Promise<Object|null>}
 */
function openPromptModal(config) {
    return new Promise((resolve) => {
        activePromptResolve = resolve;
        const backdrop = document.getElementById('prompt-modal-backdrop');
        const container = document.getElementById('prompt-modal-content');
        if (!backdrop || !container) {
            resolve(null);
            return;
        }
        container.classList.remove('max-w-md', 'max-w-lg', 'max-w-xl', 'max-w-2xl');
        container.classList.add(config.size === 'xl' ? 'max-w-xl' : (config.size === 'lg' ? 'max-w-lg' : 'max-w-md'));

        const fieldsHtml = (config.fields || []).map((f, idx) => {
            const inputId = `lotus-prompt-field-${f.name}`;
            const spanCls = (config.twoColumns && f.fullWidth) ? 'sm:col-span-2' : '';
            if (f.type === 'textarea') {
                return `
                    <div class="${spanCls}">
                        <label for="${inputId}" class="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">${escapeHtml(f.label)}</label>
                        <textarea id="${inputId}" name="${escapeHtml(f.name)}" rows="${f.rows || 4}"
                            placeholder="${escapeHtml(f.placeholder || '')}"
                            ${f.required ? 'required' : ''}
                            class="w-full px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-mono outline-none focus-lotus resize-y">${escapeHtml(f.defaultValue ?? '')}</textarea>
                    </div>
                `;
            }
            if (f.type === 'select') {
                const opts = (f.options || []).map(o =>
                    `<option value="${escapeHtml(o.value)}" ${o.value === f.defaultValue ? 'selected' : ''}>${escapeHtml(o.label)}</option>`
                ).join('');
                const extraOpt = f.allowCustomNew ? `<option value="__NEW_CATEGORY__">+ Criar Nova Categoria...</option>` : '';
                const customInput = f.allowCustomNew
                    ? `<input type="text" id="${inputId}__custom" placeholder="Digite o nome da nova categoria..." class="hidden mt-2 w-full px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-lotus-accent text-sm font-semibold outline-none focus-lotus">`
                    : '';
                const onChangeAttr = f.allowCustomNew
                    ? `onchange="var c=document.getElementById('${inputId}__custom');if(c){c.classList.toggle('hidden',this.value!=='__NEW_CATEGORY__');if(this.value==='__NEW_CATEGORY__')c.focus();}"`
                    : '';
                return `
                    <div class="${spanCls}">
                        <label for="${inputId}" class="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">${escapeHtml(f.label)}</label>
                        <select id="${inputId}" name="${escapeHtml(f.name)}" ${onChangeAttr} class="w-full px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm font-medium outline-none focus-lotus">
                            ${opts}${extraOpt}
                        </select>
                        ${customInput}
                    </div>
                `;
            }
            return `
                <div class="${spanCls}">
                    <label for="${inputId}" class="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">${escapeHtml(f.label)}</label>
                    <input type="${f.type || 'text'}" id="${inputId}" name="${escapeHtml(f.name)}"
                        value="${escapeHtml(f.defaultValue ?? '')}"
                        placeholder="${escapeHtml(f.placeholder || '')}"
                        ${f.list ? `list="${escapeHtml(f.list)}"` : ''}
                        ${f.required ? 'required' : ''}
                        ${f.min !== undefined ? `min="${f.min}"` : ''}
                        ${f.step !== undefined ? `step="${f.step}"` : ''}
                        ${idx === 0 ? 'autofocus' : ''}
                        onfocus="this.select()"
                        class="w-full px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm font-semibold outline-none focus-lotus">
                </div>
            `;
        }).join('');

        const fieldsWrapCls = config.twoColumns
            ? 'grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1 max-h-[65vh] overflow-y-auto pr-1'
            : 'space-y-3 pt-1 max-h-[65vh] overflow-y-auto pr-1';

        const sideCalcBtnHtml = config.showSideCalcToggle
            ? `<button type="button" data-side-calc-toggle="1" onclick="toggleSideCalcDock()" class="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-lotus-accent hover:text-lotus-accent transition shrink-0"><i data-lucide="calculator" class="w-3.5 h-3.5"></i><span>Calc ao lado</span></button>`
            : '';

        container.innerHTML = `
            <form id="lotus-prompt-form" class="space-y-4">
                <div class="flex items-start gap-3">
                    <div class="w-10 h-10 rounded-xl bg-lotus-soft border flex items-center justify-center shrink-0">
                        <i data-lucide="${config.icon || 'sparkles'}" class="w-5 h-5"></i>
                    </div>
                    <div class="min-w-0 flex-1">
                        <h4 class="font-bold text-base leading-snug">${escapeHtml(config.title || 'Entrada de Dados')}</h4>
                        ${config.subtitle ? `<p class="text-xs text-slate-500 dark:text-slate-400 mt-0.5">${escapeHtml(config.subtitle)}</p>` : ''}
                    </div>
                    ${sideCalcBtnHtml}
                </div>
                <div class="${fieldsWrapCls}">
                    ${fieldsHtml}
                </div>
                <div class="flex justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                    <button type="button" onclick="closePromptModal(null)" class="lotus-btn-secondary">
                        ${escapeHtml(config.cancelText || 'Cancelar')}
                    </button>
                    <button type="submit" class="lotus-btn-primary">
                        ${escapeHtml(config.confirmText || 'Confirmar')}
                    </button>
                </div>
            </form>
        `;

        backdrop.classList.remove('hidden');
        backdrop.classList.add('flex');
        if (typeof syncSideCalcWithActiveForm === 'function') syncSideCalcWithActiveForm(Boolean(config.showSideCalcToggle));
        if (window.lucide) window.lucide.createIcons();

        const formEl = document.getElementById('lotus-prompt-form');
        if (formEl) {
            formEl.addEventListener('submit', (ev) => {
                ev.preventDefault();
                const result = {};
                let customErr = null;
                (config.fields || []).forEach(f => {
                    const el = document.getElementById(`lotus-prompt-field-${f.name}`);
                    if (!el) return;
                    if (f.allowCustomNew && el.value === '__NEW_CATEGORY__') {
                        const customEl = document.getElementById(`lotus-prompt-field-${f.name}__custom`);
                        const newName = (customEl?.value || '').trim();
                        if (!newName) {
                            customErr = 'Digite o nome da nova categoria.';
                            return;
                        }
                        try {
                            if (typeof addCustomCategory === 'function') addCustomCategory({ nome: newName });
                        } catch (e) {}
                        result[f.name] = newName;
                    } else {
                        result[f.name] = f.type === 'number' ? Number(el.value) : el.value.trim();
                    }
                });
                if (customErr) {
                    if (typeof showToast === 'function') showToast(customErr, 'error');
                    return;
                }
                if (typeof config.validate === 'function') {
                    const errMsg = config.validate(result);
                    if (errMsg) {
                        if (typeof showToast === 'function') showToast(errMsg, 'error');
                        return;
                    }
                }
                closePromptModal(result);
            });
        }

        const firstInput = container.querySelector('input, select');
        if (firstInput) setTimeout(() => firstInput.focus(), 40);
    });
}

function closePromptModal(result = null) {
    const backdrop = document.getElementById('prompt-modal-backdrop');
    const content = document.getElementById('prompt-modal-content');
    if (content) {
        content.classList.remove('max-w-2xl', 'max-w-xl', 'max-w-lg');
        content.classList.add('max-w-md');
    }
    if (backdrop) {
        backdrop.classList.add('hidden');
        backdrop.classList.remove('flex');
    }
    if (typeof activePromptResolve === 'function') {
        const resFn = activePromptResolve;
        activePromptResolve = null;
        resFn(result);
    }
    if (typeof syncSideCalcWithActiveForm === 'function') syncSideCalcWithActiveForm(false);
}

/**
 * Fecha qualquer modal aberto ao pressionar Escape ou botão Voltar
 */
function closeAnyOpenModal() {
    if (typeof isSideCalcAttachedOpen === 'function' && isSideCalcAttachedOpen()) {
        if (typeof detachSideCalcFromSlot === 'function') detachSideCalcFromSlot();
        return true;
    }
    const quickBd = document.getElementById('quick-menu-backdrop');
    if (quickBd && !quickBd.classList.contains('hidden')) {
        if (typeof closeQuickMenu === 'function') closeQuickMenu();
        return true;
    }
    const customBd = document.getElementById('custom-modal-backdrop');
    if (customBd && !customBd.classList.contains('hidden')) {
        closeCustomModal();
        return true;
    }
    const saleBd = document.getElementById('sale-modal-backdrop');
    if (saleBd && !saleBd.classList.contains('hidden')) {
        if (typeof closeNovaVendaModal === 'function') closeNovaVendaModal();
        return true;
    }
    const promptBd = document.getElementById('prompt-modal-backdrop');
    if (promptBd && !promptBd.classList.contains('hidden')) {
        closePromptModal(null);
        return true;
    }
    const appBd = document.getElementById('app-modal-backdrop');
    if (appBd && !appBd.classList.contains('hidden')) {
        appBd.classList.add('hidden');
        appBd.classList.remove('flex');
        return true;
    }
    const kitBd = document.getElementById('kit-builder-modal-backdrop');
    if (kitBd && !kitBd.classList.contains('hidden')) {
        if (typeof closeKitBuilderModal === 'function') closeKitBuilderModal();
        return true;
    }
    const compraBd = document.getElementById('nova-compra-modal-backdrop');
    if (compraBd && !compraBd.classList.contains('hidden')) {
        if (typeof closeNovaCompraModal === 'function') closeNovaCompraModal();
        return true;
    }
    const baixaInsumoBd = document.getElementById('baixa-insumo-modal-backdrop');
    if (baixaInsumoBd && !baixaInsumoBd.classList.contains('hidden')) {
        if (typeof closeBaixaInsumoModal === 'function') closeBaixaInsumoModal();
        return true;
    }
    const montarKitBd = document.getElementById('montar-kit-modal-backdrop');
    if (montarKitBd && !montarKitBd.classList.contains('hidden')) {
        if (typeof closeMontarKitModal === 'function') closeMontarKitModal();
        return true;
    }
    const baixarKitBd = document.getElementById('baixar-kit-modal-backdrop');
    if (baixarKitBd && !baixarKitBd.classList.contains('hidden')) {
        if (typeof closeBaixarKitProntoModal === 'function') closeBaixarKitProntoModal();
        return true;
    }
    const mobSheetBd = document.getElementById('mobile-action-sheet-backdrop');
    if (mobSheetBd && !mobSheetBd.classList.contains('hidden')) {
        if (typeof closeMobileActionSheet === 'function') closeMobileActionSheet();
        return true;
    }
    if (typeof isLotusDrawerOpen === 'function' && isLotusDrawerOpen()) {
        if (typeof closeLotusDrawer === 'function') closeLotusDrawer();
        return true;
    }
    return false;
}

document.addEventListener('DOMContentLoaded', () => {
    const confirmBtn = document.getElementById('modal-confirm-btn');
    if (confirmBtn) {
        confirmBtn.addEventListener('click', () => {
            if (typeof currentModalCallback === 'function') {
                const res = currentModalCallback();
                if (res !== false) closeCustomModal();
            }
        });
    }
});

