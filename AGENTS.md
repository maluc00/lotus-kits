# AGENTS.md — Diretrizes de Arquitetura, Governança & Engenharia (Sistema Lótus — Argon Runtime)

Este documento define as regras invioláveis de engenharia de software, identidade visual, arquitetura modular, separação de responsabilidades (SoC) e padrões de interface do sistema **Lótus**. Todo agente ou desenvolvedor que atuar neste repositório deve cumprir integralmente estas diretrizes antes de criar ou modificar qualquer arquivo.

---

## 1. Identidade & Escopo Oficial do Produto

1. **Identidade Oficial:** A aplicação chama-se oficial e exclusivamente **Lótus**, representada por um ícone vetorial minimalista de flor de lótus em SVG puro responsivo à cor de acento ativa via `currentColor`.
   - Proibido usar "GestorKits" ou "GestorPro" em qualquer arquivo, texto de UI, comentários ou manifests.
2. **Escopo Estrito de Bancada e Planejamento Interno:**
   - O **Lótus** é uma ferramenta voltada exclusivamente ao planejamento interno de bancada, formação de preços de venda, ficha técnica congelada (BOM Snapshot), controle físico de estoque de insumos, saldo físico de kits prontos em prateleira e explosão MRP interna de lotes (kits e insumos avulsos com saldo a repor/comprar).
   - **Zero Negociação Externa ou Saídas Regulatórias:** Proibido adicionar emissão de notas fiscais (NF-e/NFC-e), obrigações contábeis, descontos de balcão de vendas externas, cálculo de frete para clientes finais ou botão de proposta comercial externa.
   - **Despacho Operacional Interno WhatsApp:** Geração de mensagem operacional limpa sem número fixo (`wa.me/?text=...`) contendo dados do lote e insumos faltantes para compra.

---

## 2. Regras Técnicas e de Governança Invioláveis

1. **Hard Limit Modular (Teto de 500 Linhas / Gatilho em 450 Linhas):**
   - **Nenhum arquivo (`.js`, `.css`, `.html`) pode exceder 500 linhas.**
   - Módulos que atingirem **450 linhas** entram em estado de fatiamento obrigatório imediato por domínio funcional antes de receber novas implementações.
   - O empacotador (`build.js`) valida a contagem de linhas de todos os módulos antes de gerar o pacote final.

2. **Stack Pura (Zero Compilação Nativa):**
   - 100% Vanilla JavaScript nativo dos navegadores, estado único centralizado em memória (`state.js`), persistência local atômica em JSON (`localStorage` e IPC local no Electron).
   - Proibido introduzir bancos em C++ (SQLite nativo, node-gyp) ou bundlers pesados que quebrem portabilidade instantânea.

3. **Proibição Absoluta de Diálogos Nativos Bloqueantes:**
   - É **estritamente banido** o uso de `window.prompt()`, `window.alert()` e `window.confirm()`.
   - Toda entrada de dados, formulário ou confirmação deve utilizar exclusivamente os **Modais Assíncronos da própria interface (`modals.js` / `history-ui.js`)** baseados em `Promise`.

4. **Reatividade Cirúrgica no DOM (Preservação de Foco):**
   - Atualizações de campos numéricos e buscas via `oninput` devem alterar **apenas nós específicos de texto ou valores** via seletores diretos (`textContent`, `value`, classes CSS cirúrgicas).
   - **Jamais** recriar contêineres DOM nem destruir o `<input>` em foco durante a digitação.

5. **Higienização Tailwind CSS v3 & Tokens Semânticos:**
   - Proibido usar classes exclusivas do Tailwind v4 não suportadas pelo motor v3 (`backdrop-blur-xs`, `shadow-xs`) ou plugins ausentes (`animate-in`, `zoom-in-95`). Utilizar `backdrop-blur-sm`, `shadow-sm` e animações nativas em `css/styles.css`.
   - Todos os painéis, bordas, fundos e destaques devem consumir os **Tokens Semânticos CSS (`--lotus-*`)** gerenciados pelo motor de temas (`js/ui-theme.js`).

6. **Blindagem de Layout (Defensive UI):**
   - Selos semafóricos (`badge`) devem possuir obrigatoriamente `whitespace-nowrap shrink-0` para nunca quebrar linha.
   - Tabelas e listas largas devem estar contidas em wrappers com `overflow-x-auto`.
   - Flexboxes com títulos ou selects dinâmicos devem aplicar `min-w-0` para evitar estouro horizontal.

---

## 3. Motor de Temas Lótus (`js/ui-theme.js` < 200 Linhas)

O sistema de aparência do **Lótus** é persistido no `localStorage` sob a chave exclusiva `lotus_theme`:
1. **Modos de Base Suportados (`mode`):**
   - `dark` (**Escuro** — Padrão): Tons de ardósia noturna e ameixa suave (`#090d16` / `#111827`).
   - `light` (**Claro**): Tons off-white aquecidos e superfícies cinza-areia (`#f8fafc` / `#ffffff`).
   - **Restrição:** O "Modo Foco" está definitivamente descartado.
2. **Seletor de Acentos (`accent`):**
   - **Padrão Oficial:** **Rosa Lótus** (`#f472b6`).
   - **5 Presets Rápidos:** Rosa Lótus (`#f472b6`), Índigo Real (`#6366f1`), Esmeralda (`#10b981`), Âmbar Solar (`#f59e0b`) e Violeta Imperial (`#8b5cf6`).
   - **Seletor Livre:** `<input type="color">` com cálculo automático de variantes de contraste.

---

## 4. Separação de Preocupações (SoC) & Contrato Matemático

1. **Consolidação Matemática em `js/calc.js`:**
   - Single Source of Truth matemático (`computeKitItemsCMV`, `calculateKitMetrics`, `getSavedKitMetrics`, `suggestPriceByTargetMargin`, `computeBatchMRP`).
   - Elimina qualquer possibilidade de dupla soma de `custo_extra` entre Construtor de Kits, Galeria de Kits e Planejador de Lotes.

2. **Isolamento de Camadas e Domínios:**
   - **Estado (`state.js`):** Persistência `localStorage`, estrutura de dados atômica, histórico de compras/baixas e formatadores puros.
   - **Tema (`ui-theme.js`):** Tokens CSS (`--lotus-*`), modos (`dark`/`light`), 5 acentos + picker e SVG dinâmico.
   - **Interface Global (`ui.js`):** Navegação entre abas, badges de estoque e Toasts.
   - **Modais Assíncronos (`modals.js`):** Promise modals para confirmação, prompt e alertas.
   - **Catálogo de Insumos (`catalog-state.js` & `catalog-ui.js`):** CRUD, busca inteligente NFD, paginação, ordenação, tabela 100% largura e baixas avulsas.
   - **Construtor de Kits (`kits-core.js`, `kits-builder.js`, `kits-ui.js`):** BOM snapshot, duplo estoque (saldo pronto vs capacidade), montagem física, baixa de kits e modal widescreen 2 colunas.
   - **Planejador de Lotes MRP (`batch-core.js` & `batch-ui.js`):** Layout vertical top-down, seletor Kits vs Avulsos, romaneio MRP, despacho WhatsApp e reposição de faltantes.
   - **Histórico de Movimentações (`history-state.js` & `history-ui.js`):** Entradas/Compras e Saídas/Baixas com estorno seguro e pré-preenchimento de faltantes.
   - **Raio-X de Sensibilidade (`sensitivity.js`):** Grafo de dependências e atualização em massa de snapshots.
   - **Parâmetros, Diagnóstico & Backup (`config.js`):** Tributação global, régua semafórica, diagnóstico de 4 contadores, alerta de backup > 7 dias, exportação `lotus_backup_YYYY-MM-DD_HHmm.json` e importação (substituir vs mesclar).
   - **Bootstrap (`app.js`):** Inicialização, atalhos de teclado e ciclo de vida.

---

## 5. Mapa de Decomposição Modular (< 500 Linhas por Arquivo)

```text
/
├── index.html                  # [meta: ~320 linhas] Shell estrutural Lótus, Calculadora, Catálogo, Kits, Lotes, Histórico e Config
├── css/
│   └── styles.css              # [meta: ~170 linhas] Tokens CSS (--lotus-*), animações, modais e @media print A4
├── js/
│   ├── state.js                # [meta: ~300 linhas] Estado global (itens, kits com saldo pronto, lotes, histórico de compras e baixas)
│   ├── ui-theme.js             # [meta: ~150 linhas] Motor de Temas (Escuro/Claro), 5 acentos (#f472b6 padrão) e picker
│   ├── ui.js                   # [meta: ~180 linhas] Navegação de abas (incluindo Histórico), badges e Toasts
│   ├── modals.js               # [meta: ~200 linhas] Modais assíncronos baseados em Promise
│   ├── calc.js                 # [meta: ~350 linhas] SSoT matemático de bancada (CMV, margem, markup e MRP)
│   ├── sensitivity.js          # [meta: ~250 linhas] Grafo de dependências e motor do Raio-X de Sensibilidade
│   ├── catalog-state.js        # [meta: ~200 linhas] CRUD de Insumos, busca inteligente NFD, paginação e ordenação
│   ├── catalog-ui.js           # [meta: ~300 linhas] Tabela 100% largura, ações rápidas de estoque (+/-), baixa avulsa e modal
│   ├── kits-core.js            # [meta: ~230 linhas] Snapshot BOM, capacidade produtiva, saldo físico e defasagem
│   ├── kits-builder.js         # [meta: ~360 linhas] Construtor de Fichas Técnicas (BOM) e precificação widescreen
│   ├── kits-ui.js              # [meta: ~160 linhas] Galeria de cards widescreen com duplo estoque (prontos vs montáveis) e montagem/baixa
│   ├── batch-core.js           # [meta: ~360 linhas] Motor MRP de bancada: Kits + Insumos avulsos, saldo de reposição e romaneio
│   ├── batch-ui.js             # [meta: ~380 linhas] Layout vertical top-down: Seletor 100%, Romaneio 100%, Despacho WhatsApp e Ações
│   ├── history-state.js        # [meta: ~280 linhas] Lógica de compras (entradas), baixas de insumos/kits e estorno seguro
│   ├── history-ui.js           # [meta: ~400 linhas] Interface de Histórico (Entradas vs Saídas) e modais de movimentação
│   ├── config.js               # [meta: ~240 linhas] Parâmetros fiscais, régua semafórica, diagnóstico e Backup seguro (substituir vs mesclar)
│   └── app.js                  # [meta: ~60 linhas]  Bootstrap Lótus, atalhos de teclado e listeners globais
└── electron/
    ├── main.js                 # [meta: ~95 linhas]  Processo principal Desktop Windows e janela nativa Lótus
    └── updater.js              # [meta: ~80 linhas]  Auto-Update silencioso via Velopack (GitHub Releases)
```

---

## 6. Governança de Ciclo Git, Versionamento Semântico & Releases

1. **Gate Humano Obrigatório:**
   - Ao concluir um ciclo ou conjunto de interações de código (ex: correção de bugs, nova tela ou refatoração), o agente **nunca deve fazer push de forma silenciosa ou automática sem autorização**.
   - O agente deve apresentar um resumo claro das mudanças implementadas, propor a próxima versão SemVer (ex: `1.0.1` ou `1.1.0`) e **perguntar explicitamente ao usuário** se deseja versionar e publicar as alterações no GitHub.

2. **Convenção Semântica de Versão (SemVer):**
   - **PATCH (`1.0.0` $\rightarrow$ `1.0.1`):** Correções de bugs, pequenas melhorias de interface, ajustes cosméticos ou defensivos de CSS/JS.
   - **MINOR (`1.0.1` $\rightarrow$ `1.1.0`):** Novas funcionalidades completas, novas abas, novos relatórios ou expansões do fluxo sem quebrar compatibilidade de dados.
   - **MAJOR (`1.1.0` $\rightarrow$ `2.0.0`):** Reformulações estruturais profundas de arquitetura ou quebra intencional de esquemas de dados.

3. **Checklist Pré-Commit:**
   - Rodar o validador de teto modular: `node build.js`.
   - Atualizar a chave `"version"` no `package.json`.
   - Formatar a mensagem de commit seguindo o padrão convencional: `feat: ... (vX.Y.Z)` ou `fix: ... (vX.Y.Z)`.
   - Gerar a tag correspondente (`git tag -a vX.Y.Z -m "Release vX.Y.Z"`) ao enviar para o GitHub, alimentando a esteira de Releases do Velopack para atualizações automáticas dos clientes.
