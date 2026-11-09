# Lótus — Precificação, Ficha Técnica (BOM), Estoque & Planejamento de Lotes

Sistema profissional voltado exclusivamente ao planejamento interno de bancada, formação de preços de venda, ficha técnica estruturada com custos congelados (BOM Snapshot), controle de estoque de matérias-primas e insumos, saldo físico de kits prontos em prateleira e planejamento MRP de produção com despacho operacional.

---

## 📁 Arquitetura Modular & Governança (Argon Runtime)

O sistema segue rigorosamente o teto de governança de **menos de 500 linhas por arquivo**, separação de preocupações (SoC), zero dependências nativas C++ e zero diálogos bloqueantes (`window.prompt`, `window.alert` e `window.confirm`).

```text
/
├── index.html                   # Shell estrutural com abas, modais assíncronos e layout responsivo
├── manifest.json                # Manifesto PWA para instalação no PC e Mobile
├── icon.svg                     # Logotipo vetorial responsivo da Flor de Lótus
├── css/
│   └── styles.css               # Tokens semânticos (--lotus-*), animações e regras de impressão A4
├── js/
│   ├── state.js                 # Estado único atômico, persistência local e dados padrão
│   ├── ui-theme.js              # Motor de Temas Lótus (Escuro / Claro), 5 presets e seletor livre
│   ├── ui.js                    # Navegação de abas, badges de estoque e Toasts
│   ├── modals.js                # Modais assíncronos baseados em Promise
│   ├── calc.js                  # Single Source of Truth matemático (CMV, margem, markup e preço)
│   ├── sensitivity.js           # Raio-X de Sensibilidade: cascata de impacto e atualização de BOM
│   ├── catalog-state.js         # CRUD de Insumos, busca inteligente NFD e ordenação
│   ├── catalog-ui.js            # Tabela 100% largura, ações de estoque e baixa avulsa
│   ├── kits-core.js             # Snapshot BOM, duplo estoque (pronto vs montável) e capacidade
│   ├── kits-builder.js          # Construtor de Fichas Técnicas em modal widescreen 2 colunas
│   ├── kits-ui.js               # Galeria de cards widescreen com ações rápidas de montagem/baixa
│   ├── batch-core.js            # Motor MRP de bancada: Kits + Insumos, romaneio e despacho WhatsApp
│   ├── batch-ui.js              # Layout vertical Top-Down: KPIs -> Seletor -> Romaneio MRP
│   ├── history-state.js         # Registro de compras, baixas e estorno seguro de movimentações
│   ├── history-ui.js            # Interface de Histórico (Entradas vs Saídas) e modais de estoque
│   ├── config.js                # Parâmetros fiscais, diagnósticos e Backup seguro (JSON)
│   └── app.js                   # Bootstrap, atalhos de teclado e listeners globais
├── electron/
│   ├── main.js                  # Processo principal Desktop Windows
│   └── updater.js               # Auto-Update silencioso via Velopack + GitHub Releases
├── android/                     # Projeto nativo Android (Capacitor)
├── build.js                     # Empacotador standalone e auditor de governança modular
└── AGENTS.md                    # Diretrizes invioláveis de engenharia de software
```

---

## 🚀 Como Executar

### 1. Navegador Web (Uso Direto)
Abra o arquivo `index.html` em qualquer navegador moderno. Não requer servidor backend nem banco de dados externo.

### 2. Aplicativo Desktop Windows (Electron)
```bash
npm start           # Inicia em modo desktop de desenvolvimento
npm run build:exe   # Gera os executáveis instalador e portátil em dist/
```

### 3. Aplicativo Mobile Android (Capacitor)
```bash
npm run build:apk   # Compila o APK Android diretamente
```

---

## 🔄 Atualizações Automáticas (Auto-Update)

O Lótus utiliza o **Velopack** integrado com o **GitHub Releases** (`maluc00/lotus-kits`).
Ao iniciar o aplicativo Desktop no Windows:
1. Uma verificação silenciosa ocorre em segundo plano.
2. Havendo nova versão, o pacote delta (`.nupkg`) é baixado sem travar a interface.
3. O operador é notificado discretamente por Toast.
4. A atualização é aplicada atomicamente ao fechar o programa, mantendo 100% dos dados do `%APPDATA%` (`localStorage`) intactos.
