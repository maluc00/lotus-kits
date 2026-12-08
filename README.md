# Lótus

Aplicação desktop, web standalone e Android offline-first para precificação, controle de estoque de insumos e kits, registro de vendas e gestão de carteira de clientes (mini-CRM), projetada para boutique íntima, sexshop e comércio artesanal.

Versão atual: `2.3.0`

---

## 1. Visão Geral e Escopo

O Lótus concentra o ciclo operacional de negócios que vendem produtos avulsos e kits montados sob demanda ou em lote, mantendo todos os dados localmente sem exigir servidor externo ou conexão com a internet durante o uso.

**O que faz parte do escopo:**
- Precificação profissional em duas camadas (`Simples` e `Avançado`), calculadora flutuante (`Ctrl+K`) e comparação entre canais de venda reais.
- Portfólio unificado de Produtos Avulsos e Kits com ficha técnica congelada (`BOM Snapshot`), duplo controle de estoque (saldo pronto físico vs. capacidade produtiva) e galeria de fotos offline.
- Controle físico de estoque e insumos com Kardex, histórico de compras/baixas, estorno seguro e geração de lista de compras para WhatsApp (`wa.me/?text=...`).
- Registro de vendas multi-item com desconto em `%` ou `R$`, alerta semafórico de margem e controle simples de pagamento (`Pago`/`Pendente`, data de criação, data de pagamento e método).
- Mini-CRM interno com histórico de compras, LTV, saúde/recência, Curva ABC por Lucro Real, fila de reativação e contato direto via WhatsApp/Instagram.

**Linha de corte (fora de escopo por definição arquitetural):**
- Emissão de documentos fiscais (`NF-e`, `NFC-e`, `SPED`) ou obrigações contábeis.
- Frente de caixa / PDV com abertura e fechamento diário de caixa.
- Cotação ou integração com transportadoras para cálculo de frete.

---

## 2. Funcionalidades por Módulo (`v2.3.0`)

### Dashboard Acionável
- Cartões de KPI com variação percentual (`Δ%`) comparativa entre períodos.
- Radar operacional agrupado para alertas críticos de estoque, pendências financeiras e oportunidades de reativação.
- Lista de atividade recente limitada aos últimos 10 registros.
- Bloco analítico recolhível com gráficos SVG de participação por Categoria e comparação Avulsos vs. Kits.

### Calculadora de Precificação (2 Camadas)
- **Camada Simples e Camada Avançada:** alternância direta na aba Calculadora para manter a operação diária enxuta e expor simulações profundas apenas quando necessário.
- **Calculadora Flutuante (`Ctrl+K`):** acesso rápido de qualquer tela do sistema, integrada à busca NFD e atalhos de ações (`Alt+1` / `Alt+2`).
- **Round-Trip e 4 Modos de Cálculo:** recálculo bidirecional com desfazer (`Undo`), custo extra expansível, arredondamento psicológico (`,90`, `,99`, `,00`), DRE resumida e ponto de equilíbrio (break-even).
- **Canais Reais Compartilhados (`% + R$`):** configuração única de taxas percentuais e tarifas fixas por canal, aplicada de forma consistente na Calculadora, nos Kits e nas Vendas.
- **Ferramentas Avançadas:** simulador de parcelamento (`1x` a `12x`), cálculo de desconto (`%/R$`), tabela de atacado/combos com texto pronto para WhatsApp, meta de lucro cruzada com estoque/capacidade e comparador de cenários `A vs. B`.
- **Estratégia e Sensibilidade:** Sandbox de Kit Rápido (com atalho `+ Embalagem Padrão`), Auditoria e Reajuste de Preços do Portfólio em massa com `Undo`, Faixa de Pulso, Presets de Comissão, Histórico de Custos e Raio-X de Sensibilidade.

### Produtos Avulsos e Kits (Portfólio Unificado)
- **Ficha Técnica Congelada (`BOM Snapshot`):** preserva a composição do kit no momento da venda e sinaliza defasagem quando o custo dos insumos muda.
- **Duplo Estoque:** diferencia unidades prontas montadas de unidades montáveis com os insumos disponíveis em estoque, com alerta de déficit na montagem.
- **Modos de Visualização e Mídia Offline:** alternância entre Cards, Lista e Vitrine Visual, com preview rápido, fotos locais comprimidas via `<canvas>` em `IndexedDB`, Lightbox e colagem de imagens do kit.
- **Escala:** paginação configurável (`25`, `50` ou `100` itens) e carregamento incremental (`+20`).

### Estoque, Insumos e Movimentações
- Cadastro e edição de insumos com busca normalizada sem acentos (NFD), ordenação tabular e categorias dinâmicas complementadas por biblioteca-base para sexshop.
- Barra de ajuste rápido em lote (`+/-`) com confirmação explícita e opção de venda avulsa diretamente no estoque físico.
- Ficha do insumo em Drawer lateral dividida em Resumo, Kardex e Histórico de Custo.
- Histórico separado entre Entradas/Compras (custo médio e último custo) e Saídas/Baixas (insumos e kits), com estorno seguro e geração de Lista de Compras de faltantes formatada para WhatsApp.

### Vendas e Fluxo
- Lançamento de pedidos multi-item com presets rápidos, desconto em `%` ou `R$` e alerta semafórico caso a margem caia abaixo do piso configurado.
- Controle de pagamento simples (`Pago`/`Pendente`, data de pagamento e método) e estorno seguro com recomposição de estoque.
- Listagem com filtros de pagamento e paginação configurável (`25/50/100`).

### Clientes (Mini-CRM)
- Carteira paginada em modos Lista ou Cards, busca rápida e filtros combinados.
- Ficha do cliente em Drawer lateral com histórico mensal de pedidos, categoria favorita, LTV e saúde de relacionamento.
- Curva ABC padronizada por Lucro Real e fila de Reativação paginada com roteiros de abordagem para WhatsApp (`wa.me/<telefone>?text=...`) e Instagram.

### Aparência, Atalhos e Usabilidade
- **Motor de Temas (`lotus_theme`):** modos Escuro (padrão) e Claro, alternáveis com um clique no ícone da Flor de Lótus no cabeçalho; 5 acentos pré-definidos (`#f472b6` padrão, `#6366f1`, `#10b981`, `#f59e0b`, `#8b5cf6`) e seletor de cor livre com cálculo de contraste.
- **Atalhos de Teclado:** `Ctrl+K` (Central Flutuante), `Ctrl+1..7` (navegação entre abas), `Ctrl+F` (busca local na aba ativa) e `Esc` (fechamento de modais, drawers e menus).
- **Mobile:** barra inferior enxuta e menu de ação rápida (`+`).

---

## 3. Arquitetura e Decisões Técnicas

- **Stack pura sem compilação nativa:** 100% Vanilla JavaScript nativo dos navegadores, sem bundlers pesados e sem bancos nativos em C++ (`SQLite`/`node-gyp`).
- **Offline-first real:** Tailwind CSS (`3.4.17`) e Lucide Icons (`0.511.0`) ficam versionados localmente em `vendor/` e embutidos no build standalone, eliminando dependência de CDNs durante a execução.
- **Teto modular estrito:** nenhum arquivo auditado de código (`.js`, `.css`, `.html`) ou especificação pode ultrapassar `500` linhas (com gatilho de fatiamento em `450` linhas). O script `build.js` valida todos os `48` arquivos auditados antes de empacotar qualquer artefato.
- **Fonte única da verdade matemática:** todos os cálculos de CMV, margem, markup, ponto de equilíbrio, parcelamento e lotes ficam concentrados em `js/calc.js`, evitando divergência entre Calculadora, Kits e Vendas.
- **Interface não bloqueante:** o uso de `window.alert`, `window.confirm` e `window.prompt` é proibido; toda interação usa modais assíncronos baseados em `Promise` (`js/modals.js` e `js/history-modals.js`).
- **Reatividade cirúrgica no DOM:** atualizações durante digitação modificam nós específicos (`textContent`, `value`, classes), evitando reconstruir contêineres ou perder foco de `<input>`.

---

## 4. Estrutura do Repositório

```text
/
├── index.html                  # Shell da aplicação, abas, drawers e modais base
├── build.js                    # Auditoria de limite modular (<= 500 linhas), sync de versão e bundle standalone
├── build-lotus.bat             # CLI interativa e por argumentos para builds Windows/Android/testes
├── package.json                # Metadados (v2.3.0), scripts npm e configuração do electron-builder
├── AGENTS.md                   # Regras de arquitetura, governança modular e fluxo Git
├── ROADMAP_UX_V3.md            # Plano faseado F0-F5 da evolução de escala e clareza da UI
├── ROADMAP_CALCULADORA.md      # Especificação das Frentes 1-3 e backlog da Calculadora
├── vendor/
│   ├── tailwindcss-3.4.17.js   # Motor Tailwind CSS v3 offline-first
│   └── lucide-0.511.0.min.js   # Pacote de ícones Lucide offline-first
├── css/
│   └── styles.css              # Tokens --lotus-*, animações nativas, modais e estilos de impressão A4
├── js/
│   ├── state.js                # Estado global, persistência localStorage e formatadores
│   ├── categories-data.js      # Categorias dinâmicas, fornecedores e biblioteca-base Sexshop
│   ├── categories-ui.js        # Badges, gerenciador de categorias e modal da biblioteca
│   ├── media-store.js          # Persistência offline em IndexedDB, compressão <canvas> e backup de fotos
│   ├── media-ui.js             # Miniaturas, Lightbox, upload e colagem de kits
│   ├── ui-theme.js             # Motor de temas (Escuro/Claro), acentos e logo SVG dinâmico
│   ├── ui.js                   # Navegação entre abas, contadores globais e Toasts
│   ├── ui-list.js              # Paginador, ordenação tabular, drawer lateral, debounce e prefs UI
│   ├── modals.js               # Modais assíncronos baseados em Promise
│   ├── calc.js                 # Núcleo matemático puro (margem, lucro alvo, markup, break-even, lotes)
│   ├── calc-channels.js        # Canais de venda (% + R$ fixo) e taxas de parcelamento
│   ├── calc-ui.js              # Controlador do Cockpit (Simples/Avançado, DRE e round-trip)
│   ├── calc-tools.js           # Comparador de canais, desconto %/R$, meta + estoque e bloco avançado
│   ├── calc-advanced.js        # Parcelamento 1x-12x, Atacado/Combos e Comparador de Cenários A vs. B
│   ├── calc-strategy.js        # Sandbox de Kit Rápido e Auditoria/Reajuste do Portfólio
│   ├── sensitivity.js          # Grafo de dependências e motor de Raio-X de Sensibilidade
│   ├── catalog-state.js        # CRUD de insumos, busca NFD, ajuste em lote +/- e Lista de Compras WhatsApp
│   ├── catalog-ui.js           # Tabela de estoque, barra pendente +/- e cards mobile
│   ├── catalog-modals.js       # Modais de cadastro, edição, ajuste de saldo e ações em lote
│   ├── catalog-drawer.js       # Drawer do insumo (Resumo, Kardex e Histórico de Custo)
│   ├── kits-core.js            # Snapshot BOM, capacidade produtiva, saldo físico e defasagem
│   ├── kits-builder.js         # Construtor de fichas técnicas (BOM) e precificação de kits
│   ├── kits-ui.js              # Portfólio unificado e alternância de modos de visualização
│   ├── kits-views.js           # Renderizadores Lista, Vitrine Visual e Preview Rápido
│   ├── history-state.js        # Lógica de entradas/compras, saídas/baixas e estorno seguro
│   ├── history-ui.js           # Interface do Histórico de Movimentações
│   ├── history-modals.js       # Modais de Nova Compra, Baixa, Montar Kit com déficit e Baixar Kit
│   ├── sales-state.js          # Motor de vendas multi-item, desconto %/R$, pagamento e estorno
│   ├── sales-ui.js             # Listagem de vendas, filtros de pagamento e ações rápidas
│   ├── sales-modal.js          # Modal de pedido multi-item com alerta semafórico de margem
│   ├── clients-state.js        # Motor CRM, saúde do cliente, categoria favorita, ABC e roteiros
│   ├── clients-ui.js           # Carteira de clientes paginada (Lista/Cards), filtros e busca
│   ├── clients-views.js        # Curva ABC por Lucro Real e fila de Reativação paginada
│   ├── clients-profile.js      # Drawer de perfil do cliente, histórico mensal e contato direto
│   ├── backup-io.js            # Exportação/importação universal (LOTUS1: + JSON v1/v2 c/ fotos) e Safety Undo
│   ├── updater-client.js       # Verificador e cliente de atualização automática (Desktop e Android)
│   ├── config.js               # Configurações de tributação, régua semafórica, diagnóstico e backup
│   ├── quick-menu.js           # Central Flutuante Ctrl+K (Calculadora Flutuante + Ações & Busca NFD)
│   ├── workbench-intel.js      # Faixa de Pulso, Presets de Comissão e Histórico de Custos
│   ├── dashboard-charts.js     # Gráficos SVG do Dashboard (Categorias + Avulsos vs. Kits)
│   ├── views-shell.js          # Dashboard acionável e shell de Clientes
│   └── app.js                  # Inicialização, atalhos globais de teclado e ciclo de vida
├── electron/
│   ├── main.js                 # Processo principal Electron e gerenciamento de janela
│   ├── preload.js              # Ponte IPC segura (backup em disco e auto-update)
│   └── updater.js              # Integração electron-updater via GitHub Releases
├── android/                    # Projeto Capacitor para empacotamento Android (.apk)
├── scripts/
│   ├── create_icon.ps1         # Gerador de ícone desktop (.png / .ico)
│   └── generate_android_icons.ps1 # Gerador de mipmaps do launcher Android
├── scratch/
│   ├── test-suite.js           # Suíte automatizada (37 blocos de testes de lógica, estado e carga)
│   └── audit-handlers.js       # Auditoria de handlers HTML e IDs de DOM
└── .github/workflows/
    └── release.yml             # CI/CD para geração de releases Windows (.exe) e Android (.apk)
```

---

## 5. Execução, Testes e Build

### Pré-requisitos
- **Web / Auditoria / Desktop:** Node.js LTS e npm (`npm install`).
- **Android APK:** Android SDK instalado e configurado no projeto Capacitor (`android/`).

### Comandos Principais

```bash
# Auditar limite de linhas (<= 500), sincronizar versão, gerar dist/index_standalone.html e atualizar www/ + Android assets
node build.js

# Executar suíte automatizada de testes (37 blocos funcionais e carga sintética)
node scratch/test-suite.js

# Executar auditoria de handlers HTML e integridade de IDs
node scratch/audit-handlers.js

# Executar aplicativo Electron em modo local
npm start
```

### Empacotamento via npm

```bash
npm run build               # Executa node build.js
npm run build:exe           # Gera instalador Windows (dist/Lotus_Setup.exe)
npm run build:exe:portable  # Gera executável portátil Windows (dist/Lotus_Portable.exe)
npm run sync:android        # Roda build + cap sync android
npm run build:apk           # Gera APK Android (dist/Lotus.apk)
npm run build:all           # Gera standalone web, instalador/portátil Windows e APK
```

### CLI Rápida para Windows (`build-lotus.bat`)

No Windows, o script `build-lotus.bat` oferece menu interativo (quando executado sem parâmetros) ou execução direta por alvo:

```bat
build-lotus.bat web         :: Roda node build.js (standalone + sync Android)
build-lotus.bat test        :: Executa build + audit-handlers + suíte de 37 testes
build-lotus.bat portable    :: Gera dist\Lotus_Portable.exe
build-lotus.bat exe         :: Gera dist\Lotus_Setup.exe
build-lotus.bat apk         :: Sincroniza Capacitor e compila dist\Lotus.apk
build-lotus.bat all         :: Executa web + exe + portable + apk
build-lotus.bat run         :: Compila e inicia o app Electron
```

---

## 6. Persistência, Chaves Locais e Backup

Os dados operacionais residem exclusivamente no dispositivo do usuário:
- `gestor_precificacao_v1` (`localStorage`): estado principal da aplicação (insumos, categorias, kits, vendas, clientes, canais, histórico de movimentações e configurações).
- `lotus_theme` (`localStorage`): preferência de modo (`dark`/`light`) e cor de acento ativa.
- `lotus_ui_prefs` (`localStorage`): preferências de visualização, ordenação, paginação e recolhimento de blocos.
- `lotus_portfolio_view` (`localStorage`): modo de visualização selecionado no portfólio (`cards`, `list`, `showcase`).
- `lotus_pre_import_safety_backup` (`localStorage`): snapshot automático gravado antes de qualquer restauração, permitindo desfazer (`Safety Undo`).
- `IndexedDB`: armazenamento offline das fotografias de produtos e kits já comprimidas.

**Formatos de Transferência e Backup (`backup-io.js`):**
- **Código compacto (`LOTUS1:`):** string copiável para transferência rápida entre sessões ou dispositivos sem anexo de imagens.
- **Arquivo `.json` (v1/v2):** backup completo com suporte à inclusão das imagens armazenadas em `IndexedDB`.

---

## 7. Releases e Atualização Automática

O repositório publica builds por meio do workflow `.github/workflows/release.yml` quando uma tag SemVer (`vX.Y.Z`) é enviada ao GitHub (`maluc00/lotus-kits`).
- **Desktop Windows:** atualizado automaticamente via `electron-updater` (`electron/updater.js`), com opção de verificação manual nas Configurações (`js/updater-client.js`).
- **Android:** verificação de nova versão via GitHub Releases com redirecionamento para download do `.apk`.

---

## 8. Documentação Relacionada

- [AGENTS.md](AGENTS.md) — Diretrizes obrigatórias de arquitetura, teto modular, tokens semânticos e governança de commits/releases.
- [ROADMAP_UX_V3.md](ROADMAP_UX_V3.md) — Especificação das fases F0–F5 de evolução da interface para escala e clareza.
- [ROADMAP_CALCULADORA.md](ROADMAP_CALCULADORA.md) — Planejamento completo e histórico de implementação das Frentes 1, 2 e 3 da Calculadora em 2 camadas.
