# Plano de Refatoração UI/UX & Hierarquia de Cliques — Lótus v2.0

> **Status do Repositório:** Etapas 1–4 implementadas localmente (não comitadas; `origin/main` permanece na tag `v1.2.0`).  
> **Objetivo deste Documento:** Servir como roteiro cirúrgico pronto para execução na próxima interação, eliminando ruído visual, competição de botões e desconexões no fluxo de cliques antes da validação final e do lançamento da **`v2.0.0`** no GitHub.  
> **Restrições Invioláveis (`AGENTS.md`):** Stack 100% Vanilla JS + Tailwind v3, zero diálogos nativos (`alert`/`prompt`/`confirm`), reatividade cirúrgica no DOM (sem perda de foco) e **teto rígido de 500 linhas por arquivo** (gatilho obrigatório de fatiamento em **450 linhas**).

---

## 1. Diagnóstico Real ("Ruído de Cliques" & Sobreposição Mental)

### 1.1. Caso Exemplar Analisado: Tela `Vendas & Fluxo`
A inspeção direta do print capturado em `Vendas & Fluxo` (`index.html` + `js/history-ui.js` + `js/sales-ui.js`) revelou 4 falhas concretas de hierarquia e fluxo:

1. **Competição de 3 Botões Sólidos na Mesma Visão:**
   - Cabeçalho exibe `Nova Compra` em **verde sólido** (`bg-emerald-600`) colado ao `+ Nova Venda` em **rosa sólido** (`bg-lotus-accent`), enquanto o *empty state* abaixo repete um **terceiro botão sólido rosa** (`+ Registrar Venda`). O olho do usuário não identifica qual é a ação principal.
2. **Duas Barras de Pílulas Rosa Empilhadas:**
   - Linha 1 exibe `[Vendas (rosa) | Compras & Entradas | Baixas & Montagens]`.
   - Linha 3 exibe `[Todas (rosa) | Pagas | Pendentes]`.
   - Ter duas pílulas rosa ativas simultaneamente quebra o senso de hierarquia entre "troca de sub-tela" e "filtro de status".
3. **Toolbar Fragmentada por KPIs Redundantes:**
   - O campo `#history-search-input` (`Buscar no histórico...`) está isolado no topo direito, separado dos filtros de status (`Todas | Pagas | Pendentes`) e método (`Todos os Métodos`) por **4 cards KPI coloridos** (`Recebido`, `A Receber`, `Lucro Líquido Real`, `Margem / Ticket Médio`) que duplicam o Dashboard mesmo quando a conta está zerada (`R$ 0,00`).
   - O `<select>` de método de pagamento não possui espaçamento/seta padronizados (`Todos os Métodos` colado na seta nativa).
4. **Ações do Cabeçalho Descontextualizadas:**
   - `Nova Compra` aparece fixa no topo mesmo com a sub-aba `Vendas` ativa; inversamente, `Nova Venda` continua como foco mesmo quando o usuário troca para `Compras & Entradas`.

### 1.2. Mapa Equivalente nas Demais Telas

| Tela | Arquivos | Pontos de Atrito & Ruído Identificados |
| :--- | :--- | :--- |
| **Dashboard** | `js/views-shell.js` | Mesmo após o ajuste inicial, ainda expõe botões coloridos competindo (`+ Nova Venda` rosa + `+ Nova Compra` verde sólido + `+ Cliente`) e, com `0` vendas, renderiza 5 caixas tracejadas/vazias simultâneas (`Mix`, `Movimentações`, `Top Clientes`, `Top Produtos`, `Radar`) em vez de orientar os primeiros passos. |
| **Calculadora** | `index.html` `#tab-calc`, `js/calc-tools.js` | Excessiva densidade simultânea (~25+ controles clicáveis): mantém `#workbench-pulse-bar` (4 pílulas clicáveis que agora duplicam o Dashboard), botão redundante `Calc Flutuante Ctrl+K` no topo, e renderiza os 3 blocos avançados (`Comparador de Canais`, `Simulador de Desconto`, `Meta de Lucro`) abertos ao mesmo tempo abaixo do cockpit. |
| **Produtos & Kits** | `index.html` `#tab-kits`, `js/kits-ui.js` | Cada card de Kit exibe até **8 controles clicáveis** (`Vender`, `Montar`, `Baixar`, `Sincronizar`, `Ver Ficha`, `Duplicar`, `Editar`, `Excluir`). Além disso, `Vender` (no rodapé) e `Baixar` (âmbar acima) causam **conflito conceitual** para o usuário sobre qual botão usar ao vender um kit. |
| **Estoque & Insumos** | `index.html` `#tab-itens`, `js/catalog-ui.js` | Barra superior duplica o seletor `#catalog-page-size` (`10 / pág`) que já existe no rodapé da paginação; `Lista de Compras` fica destacada em âmbar mesmo com 0 itens em alerta; cada linha exibe 7 botões (`-`, `+`, custo/histórico, `Baixa`, `Editar`, `Duplicar`, `Excluir`). |
| **Clientes (CRM)** | `js/clients-ui.js` | Repete a dupla barra de pílulas (`Carteira | Curva ABC | Reativação` + `[Todos | A | B | C | Reativar]`), mantém o seletor `[Por Faturamento | Por Lucro Real]` fora da aba `Curva ABC` e exibe 5 botões no rodapé de cada card (`Ficha`, `Vender`, `WhatsApp`, `Editar`, `Excluir`). |
| **Central `Ctrl+K` & Config** | `index.html`, `js/quick-menu.js` | No popup `Ctrl+K`, a barra `Calc Flutuante | Ações & Busca` usa a mesma pílula rosa de `Descobrir Margem | Formar Preço` logo abaixo; o rodapé da calculadora flutuante concentra 5 botões. Em `Configurações`, `Exportar Backup` usa verde sólido competindo com `Salvar Parâmetros`. |

---

## 2. Os 6 Princípios de Design & Hierarquia de Cliques (Lótus v2.0)

1. **Lei do 1 CTA Primário por Tela:**
   - Toda visão possui no máximo **1 botão sólido de acento** (`bg-lotus-accent` via `.lotus-btn-primary`).
   - Ações secundárias usam estilo neutro/outline (`.lotus-btn-secondary`) ou discreto (`.lotus-btn-ghost`).
   - **Proibido** colocar botões sólidos verdes ou âmbar no cabeçalho competindo com o CTA principal.
   - *Empty states* não duplicam botão sólido rosa quando a ação já está visível no cabeçalho (usar `.lotus-btn-secondary` ou apenas texto orientativo).
2. **Abas de Navegação (`Underline`) vs. Filtros (`Pílula`):**
   - Sub-abas que trocam o contexto da tela (`Vendas | Compras & Entradas | Baixas & Montagens`, `Carteira | Curva ABC | Reativação`, `Calc Flutuante | Ações & Busca`, `Comparar Canais | Desconto Máximo | Meta de Lucro`) usam **abas com linha inferior** (`.lotus-tab-underline`).
   - Pílulas segmentadas ficam restritas a **filtros rápidos ou alternância de modo** (`Todas | Pagas | Pendentes`, `Todos | A | B | C`, `7d | 30d | Mês | Tudo`, `Descobrir Margem | Formar Preço`).
   - Resultado: **nunca duas barras de pílulas rosa empilhadas**.
3. **Toolbar Única Colada à Lista:**
   - Campo de busca, filtros de status/categoria e `<select>` pertencem a **uma única barra coesa** posicionada imediatamente acima dos cards ou tabela.
4. **Ações Contextuais & Semântica Clara (`Vender` vs. `Baixa Manual`):**
   - O CTA do cabeçalho adapta-se à sub-aba ativa.
   - Toda operação comercial com entrada financeira usa **`Vender`**; ajustes internos de estoque (avaria, amostra, consumo) passam a se chamar explicitamente **`Baixa Manual`** e ficam agrupados no menu secundário.
5. **Divulgação Progressiva em Cards e Linhas (Menu `⋯`):**
   - Máximo de **2 ações visíveis diretas** por card/linha (ex.: `Vender` + `Montar` em Kits; `Vender` + `WhatsApp` em Clientes; `- / +` + `Editar` em Estoque) + **1 botão `⋯` discreto** abrindo popover leve com ações ocasionais (`Editar`, `Duplicar`, `Baixa Manual`, `Histórico de Custo`, `Excluir`).
6. **Dashboard Rico vs. Listas Enxutas:**
   - KPIs em cards completos vivem no **Dashboard**.
   - Telas operacionais de lista (`Vendas & Fluxo`, `Clientes`) exibem apenas uma **faixa resumo inline compacta** (`.lotus-summary-strip`), automaticamente **oculta quando houver `0` registros**.

---

## 3. Plano Cirúrgico em 5 Fases (Para Execução na Próxima Sessão)

### Fase UX-1 — Fundações Visuais & Componente de Menu `⋯`
**Arquivos:** `css/styles.css` (atual: 185L), `js/ui.js` (atual: 273L)

1. **Padronizar classes semânticas em `css/styles.css`:**
   - `.lotus-btn-primary`: botão sólido único com `--lotus-accent` e contraste garantido.
   - `.lotus-btn-secondary`: fundo neutro (`bg-white dark:bg-slate-900` / `slate-100 dark:bg-slate-800`), borda sutil (`--lotus-border-color`), sem cores concorrentes.
   - `.lotus-btn-ghost`: botão discreto para ícones/ações terciárias (`Exportar CSV`, `⋯`).
   - `.lotus-tab-underline` + `.is-active`: barra limpa com `border-b-2` usando `--lotus-accent` apenas no item ativo.
   - `.lotus-select`: altura fixa, `pr-8`, tipografia consistente e alinhamento uniforme para `<select>`.
   - `.lotus-summary-strip`: faixa horizontal discreta de 1 linha (em desktop) para métricas de rodapé/topo de listas.
   - `.lotus-menu-popover`: contêiner flutuante compacto (`z-40`, borda semântica, sombra suave, largura mínima segura em mobile) para os menus `⋯`.
2. **Criar helper reutilizável em `js/ui.js`:**
   - `toggleLotusMenu(menuId, event)` (com `event.stopPropagation()`, `aria-expanded`, fechando qualquer outro `.lotus-menu-popover` aberto).
   - Listener global único de `click` fora e tecla `Escape` para fechar popovers ativos com zero dependências externas.
   - Função auxiliar opcional `buildLotusOverflowMenu(menuId, items)` para evitar duplicação de marcação HTML entre `kits-ui.js`, `catalog-ui.js`, `clients-ui.js` e `sales-ui.js`.

---

### Fase UX-2 — `Vendas & Fluxo` (Eliminação Total do Ruído do Print)
**Arquivos:** `index.html` (421L), `js/history-ui.js` (180L), `js/sales-ui.js` (430L)

1. **Cabeçalho contextual (`index.html` `#tab-historico` + `js/history-ui.js`):**
   - Manter apenas **1 botão primário dinâmico** (`#history-primary-cta`):
     - Aba `Vendas`: `+ Nova Venda` (`.lotus-btn-primary`) + link/botão discreto `.lotus-btn-secondary` opcional (`+ Compra` sem cor verde sólida, ou apenas acessível na aba `Compras & Entradas`).
     - Aba `Compras & Entradas`: `+ Nova Compra` (`.lotus-btn-primary`).
     - Aba `Baixas & Montagens`: ação secundária discreta (`+ Baixa Manual` apontando para abertura via estoque/modal) sem botão concorrente.
   - Converter `[Vendas | Compras & Entradas | Baixas & Montagens]` para `.lotus-tab-underline`.
   - **Mover `#history-search-input`** da barra de sub-abas para dentro da toolbar unificada de cada visão em `history-ui.js` / `sales-ui.js`.
2. **Faixa Resumo Enxuta & Toolbar Unificada (`js/sales-ui.js` + `js/history-ui.js`):**
   - **Remover os 4 KPI boxes coloridos** de `js/sales-ui.js` (reduzindo também o tamanho do arquivo abaixo de ~400 linhas).
   - Quando `(appState.vendas || []).length > 0`, exibir 1 `.lotus-summary-strip` discreta: `Recebido: R$ X • A Receber: R$ Y (N) • Lucro: R$ Z (M%)`. Quando `0` vendas, **não exibir faixa zerada**.
   - Unificar em **uma única toolbar** acima da lista: `[Busca...] + [Todas | Pagas | Pendentes] + [Todos os Métodos v]` (usando `.lotus-select`).
   - Em `Vendas` sem resultados (`vendas.length === 0`), remover o segundo botão rosa sólido do empty state (ou usar `.lotus-btn-secondary`), deixando o `+ Nova Venda` do cabeçalho como único CTA primário.
   - Nas abas `Compras & Entradas` e `Baixas & Montagens`, inserir o `#history-search-input` junto à faixa resumo inline apenas quando houver registros.
3. **Simplificação dos Cards de Venda (`js/sales-ui.js`):**
   - Se a venda estiver `Pendente`: exibir botão discreto `Marcar Pago` + menu `⋯` (`Alterar Pagamento`, `Estornar`).
   - Se `Pago`: exibir apenas menu `⋯` (`Alterar Pagamento`, `Estornar`).
   - *Observação sobre Modal de Nova Venda (`buildSaleModalShell`):* caso seja refinado para ocultar campos raros (`Data de Criação`, `Canal` texto, `Observações`) sob um toggle `"Detalhes extras"`, verificar contagem de linhas de `js/sales-ui.js` — se passar de **440 linhas**, extrair o modal para `js/sales-modal.js` seguindo o limite de 450L de `AGENTS.md`.

---

### Fase UX-3 — `Dashboard` & `Calculadora`
**Arquivos:** `js/views-shell.js` (238L), `index.html` (421L), `js/calc-tools.js` (264L)

1. **Dashboard (`js/views-shell.js`):**
   - Limpar o cabeçalho: manter seletor de período (`7 dias | 30 dias | Este mês | Tudo`) separado com clareza de **1 CTA primário (`+ Nova Venda`)** + **1 ou 2 botões neutros `.lotus-btn-secondary`** (`+ Nova Compra` sem verde sólido, `+ Cliente`).
   - **Estado Inicial Guiado (Onboarding Calmo):** quando `activeSales.length === 0`, manter os KPIs de topo (mostrando capital já cadastrado em estoque/portfólio) e substituir os 5 cards analíticos vazios por um painel limpo **"Primeiros Passos no Lótus"** com 3 passos clicáveis de status (`1. Conferir Produtos & Kits`, `2. Cadastrar 1º Cliente`, `3. Registrar 1ª Venda`) — revelando `Radar`, `Mix`, `Top Clientes`, `Top Produtos` e `Movimentações` assim que houver dados comerciais (ou se existir pendência de estoque/kit defasado no Radar).
2. **Calculadora de Bancada (`index.html` `#tab-calc` + `js/calc-tools.js`):**
   - **Remover `<div id="workbench-pulse-bar"></div>`** de `#tab-calc` (os 4 atalhos de pulso duplicam o Dashboard e poluem a bancada de simulação; atualizar também `js/ui.js` se `renderWorkbenchPulse` ficar opcional/removido).
   - **Remover o botão redundante `Calc Flutuante Ctrl+K`** do cabeçalho da própria aba Calculadora.
   - Em `js/calc-tools.js`, substituir a grade com 3 cards abertos simultaneamente por **1 único painel "Simulações Avançadas"** com sub-abas `.lotus-tab-underline`:
     - `Comparar Canais` | `Desconto Máximo` | `Meta de Lucro`
     - Renderiza apenas a ferramenta selecionada, reduzindo drasticamente a fadiga visual e o scroll.
   - Ajustar rótulo secundário no cockpit para `Salvar como Produto/Insumo` (`.lotus-btn-secondary`) ao lado de `Criar Kit com este Preço` (`.lotus-btn-primary`).

---

### Fase UX-4 — `Produtos & Kits`, `Estoque & Insumos` & `Clientes`
**Arquivos:** `index.html` (421L), `js/kits-ui.js` (231L), `js/catalog-ui.js` (380L), `js/clients-ui.js` (373L)

1. **Produtos & Kits (`index.html` `#tab-kits` + `js/kits-ui.js`):**
   - Cabeçalho: `+ Criar Novo Kit` (`.lotus-btn-primary`), `+ Produto Avulso` (`.lotus-btn-secondary`) e `Exportar CSV` como `.lotus-btn-ghost` discreto.
   - **Redução drástica de botões nos cards:**
     - **Card de Kit:** manter apenas `Vender` (`.lotus-btn-primary`) + `Montar` (`.lotus-btn-secondary`) + `⋯` abrindo popover com `Editar Kit`, `Duplicar`, `Baixa Manual (Perda/Amostra)` e `Excluir`.
     - **Card de Produto Avulso:** manter `Vender` (`.lotus-btn-primary`) + `Simular` (`.lotus-btn-secondary`) + `⋯` abrindo popover com `Editar Produto`, `Duplicar`, `Baixa Manual (Perda/Amostra)`.
   - Sincronizar visualmente `Vender` (fluxo comercial) separado de `Baixa Manual` (perda/amostra no `⋯`), eliminando a dúvida operacional.
2. **Estoque & Insumos (`index.html` `#tab-itens` + `js/catalog-ui.js`):**
   - **Remover `#catalog-page-size`** duplicado da barra de filtros superior (manter apenas no rodapé da paginação).
   - Tornar `Lista de Compras` neutra (`.lotus-btn-secondary`) quando `lowStockCount === 0` e destacada com badge âmbar (`Lista de Compras (N)`) apenas quando houver faltantes.
   - Na tabela desktop e nos cards mobile (`js/catalog-ui.js`): manter stepper rápido `- / +` no saldo + botão `Editar` + menu `⋯` (`Baixa Manual`, `Histórico de Custo`, `Duplicar`, `Excluir`), reduzindo de 7 para **4 pontos de clique visíveis** por linha.
3. **Clientes CRM (`js/clients-ui.js`):**
   - Converter `Carteira | Curva ABC | Reativação` para `.lotus-tab-underline`.
   - Mover `[Por Faturamento | Por Lucro Real]` **para dentro da sub-aba `Curva ABC`** (evitando ruído enquanto o usuário só consulta a `Carteira` ou `Reativação`).
   - Substituir os 4 KPI boxes do topo por `.lotus-summary-strip` (oculta quando `0` clientes cadastrados).
   - Unificar busca + filtros `[Todos | A | B | C | Reativar]` em toolbar coesa.
   - Tornar o corpo/título do card de cliente clicável para abrir `Ficha do Cliente` e reduzir o rodapé para `Vender` + botão ícone `WhatsApp` + `⋯` (`Ver Ficha`, `Editar`, `Excluir`).

---

### Fase UX-5 — Polimento `Ctrl+K`, Configurações & Mobile
**Arquivos:** `index.html` (421L), `js/quick-menu.js` (405L)

1. **Central `Ctrl+K` (`index.html` + `js/quick-menu.js`):**
   - Trocar `[Calc Flutuante | Ações & Busca]` para `.lotus-tab-underline` para eliminar a competição com `[Descobrir Margem | Formar Preço]`.
   - Simplificar rodapé do modo Calc Flutuante: `Copiar Preço` (primário/destaque) + `,90` / `,00` + ícones discretos para `Abrir no Cockpit` e `Limpar`.
2. **Configurações (`index.html` `#tab-config`):**
   - Padronizar botões de Backup (`Exportar`, `Importar`, `Copiar Código`, `Colar Código`) em estilo neutro `.lotus-btn-secondary` (sem verde sólido competindo com `Salvar Parâmetros`).
3. **Ergonomia Mobile (`< 768px`):**
   - Validar área de toque `>= 44px` nos novos botões `.lotus-tab-underline`, seletores e triggers `⋯`.
   - Garantir posicionamento seguro de `.lotus-menu-popover` (`right-0`) para não vazar lateralmente em viewports `360px`–`390px`.

---

## 4. Governança Modular (`AGENTS.md`) — Mapa de Linhas Atual

Todos os arquivos estão atualmente abaixo do teto de 500 linhas. Atenção especial aos arquivos próximos ao gatilho de **450 linhas** durante a execução:

| Arquivo | Linhas Atuais | Situação / Cuidado na Execução |
| :--- | :---: | :--- |
| `js/sales-ui.js` | **430** | **Atenção:** remover os 4 KPI cards libera ~10 linhas; se ampliar modal ou menu `⋯`, fatiar modal para `js/sales-modal.js`. |
| `index.html` | **421** | Limpeza da Calculadora e remoção de `#catalog-page-size` deve **reduzir** para ~395–405 linhas. |
| `js/quick-menu.js` | **405** | Alterações pontuais de classe; manter `< 430`. |
| `js/catalog-ui.js` | **380** | Usar `buildLotusOverflowMenu()` de `js/ui.js` para reduzir repetição em desktop + mobile (`< 380`). |
| `js/clients-ui.js` | **373** | Remoção dos 4 KPIs e uso de `buildLotusOverflowMenu()` deve reduzir para ~340–355 linhas. |
| `js/ui.js` | **273** | Recebe helper do menu `⋯` (~35 linhas) -> ~310 linhas (folga ampla). |
| `js/calc-tools.js` | **264** | Abas `Comparar | Desconto | Meta` mantêm ~275–290 linhas. |
| `js/views-shell.js` | **238** | Onboarding guiado quando vazio -> ~265 linhas. |
| `js/kits-ui.js` | **231** | Menu `⋯` em Kits e Avulsos -> ~220–240 linhas. |
| `css/styles.css` | **185** | Adição dos utilitários semânticos `.lotus-*` -> ~245 linhas. |
| `js/history-ui.js` | **180** | Toolbar unificada + CTA contextual -> ~200 linhas. |

---

## 5. Checklist de Execução & Critérios de Aceite (Próxima Sessão)

1. **Ordem de Execução Recomendada:**
   - [x] **Passo 1:** Executar **Fase UX-1** (`css/styles.css` + `js/ui.js`).
   - [x] **Passo 2:** Executar **Fase UX-2** (`Vendas & Fluxo`) — validar imediatamente contra o print problemático anterior.
   - [x] **Passo 3:** Executar **Fase UX-3** (`Dashboard` + `Calculadora`).
   - [x] **Passo 4:** Executar **Fase UX-4** (`Produtos & Kits`, `Estoque & Insumos`, `Clientes`).
   - [x] **Passo 5:** Executar **Fase UX-5** (`Ctrl+K`, `Configurações` e Mobile).
2. **Validação Obrigatória Pós-Edição:**
   - [x] Rodar `build-lotus.bat web` (valida teto `< 500L` em `build.js`, gera bundle `dist/` e roda suíte `tests/run_tests.js`).
   - [x] Rodar `npx cap sync android` para sincronizar `android/`.
   - [ ] Conferência visual no navegador em **Tema Escuro**, **Tema Claro** e **Mobile (`375px`)** nas 7 abas + `Ctrl+K` + menu `⋯`.
3. **Critérios Objetivos de Aceite Visual:**
   - Nenhuma tela exibe 2 botões sólidos coloridos competindo no cabeçalho.
   - Nenhuma tela exibe 2 barras de pílulas rosa empilhadas.
   - Toda busca está na mesma toolbar dos seus filtros, logo acima da lista.
   - Cards de Kits/Avulsos/Clientes têm no máximo **2 ações diretas + `⋯`**.
   - Todos os arquivos permanecem `<= 450/500` linhas.
4. **Gate Humano Final (Release `v2.0.0`):**
   - Somente após aprovação visual do usuário, atualizar `"version": "2.0.0"` em `package.json`, atualizar legenda padrão em `index.html`, criar commit `feat: interface Lótus v2.0 (v2.0.0)` + tag anotada `v2.0.0` e enviar para o GitHub.
