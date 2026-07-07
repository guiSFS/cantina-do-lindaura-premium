# Cantina Do Lindaura

Site institucional da cantina do Colégio Estadual Profª Lindaura Ribeiro Lucas
(São José dos Pinhais - PR): cardápio do dia, reserva de lanches e painel
administrativo — tudo em HTML/CSS/JS puro, sem build step, rodando
inteiramente no navegador com um banco **SQLite real** (via `sql.js` / WASM)
persistido em `localStorage`.

## Como rodar

Basta abrir `index.html` em um navegador moderno, ou servir a pasta com
qualquer servidor estático (recomendado, para evitar restrições de CORS de
alguns navegadores com `file://`):

```bash
npx serve .
# ou
python3 -m http.server 8080
```

Senha padrão do painel administrativo: `cantina2026` (constante
`ADMIN_PASSWORD` em `js/data.js` — troque antes de publicar em produção).

## Estrutura do projeto

```
cantina-html/
├── index.html          # Marcação de todas as telas (login, app, painel)
├── css/
│   └── style.css       # Estilos (design system em CSS custom properties)
├── js/
│   ├── utils.js         # Helpers: escapeHtml, hashPassword, toast, debounce...
│   ├── db.js             # Camada de persistência (SQLite via sql.js)
│   ├── data.js            # Dados estáticos do cardápio + estado global (AppState)
│   ├── auth.js             # Login/cadastro de clientes + login do admin
│   ├── menu.js              # Renderização do cardápio e filtros
│   ├── cart.js               # Carrinho (drawer lateral)
│   ├── reservation.js         # Formulário de reserva + confirmação
│   ├── panel.js                # Painel administrativo de reservas
│   └── app.js                   # Orquestração geral: navegação e boot da app
└── assets/img/                   # Imagens do cardápio e da fachada
```

## Banco de dados

O app usa **SQLite de verdade no navegador** (via WebAssembly), com duas
tabelas relacionais:

```sql
accounts (id, name, turma, email, password_hash, password_salt, verified, created_at)
reservations (id, name, phone, date, guests, notes, created_at)
reservation_items (id, reservation_id, item_id, name, price, qty)
```

O binário do banco é exportado e salvo em `localStorage` (Base64) a cada
escrita, então os dados sobrevivem a recarregamentos e fechamento do
navegador. Uma migração automática (`migrateLegacyAccountsIfNeeded`) atualiza
bancos criados pela versão anterior do site (que guardava senha em texto
puro) para o novo schema com hash.

> **Nota sobre segurança:** como esta é uma aplicação 100% client-side (sem
> backend), não há autenticação server-side real — qualquer pessoa com
> acesso ao DevTools pode inspecionar o banco local. As senhas são
> armazenadas com hash SHA-256 + salt (nunca em texto puro), o que é a
> prática mínima recomendada mesmo em protótipos, mas isto **não substitui**
> um backend de autenticação real para uso em produção.

## Principais melhorias desta revisão

- **Painel administrativo com clientes cadastrados:** nova aba "Clientes
  cadastrados" mostra **todas as pessoas que já criaram conta no site**
  (nome, turma, e-mail, status de verificação e data de cadastro), lida em
  tempo real da tabela `accounts` do SQLite. Cartões de estatística no topo
  do painel (total de reservas, total de cadastros, contas verificadas) e
  busca em tempo real em ambas as abas.
- **Exportação de dados:** botões para exportar reservas e clientes em CSV
  (abre direto no Excel/Google Sheets) e para baixar um **backup real do
  arquivo `.sqlite`** do banco de dados, direto do painel.
- **Qualidade e enquadramento das imagens:** todas as fotos do cardápio e da
  fachada passaram por realce de nitidez, contraste e cor, e foram
  reamostradas em alta resolução (até 2160px). O banner principal ganhou um
  recorte dedicado em 16:9 (`hero-wide.jpeg`) para um enquadramento
  cinematográfico em telas largas, sem o corte forçado que uma imagem
  quadrada sofreria.
- **Redesenho visual (nível "prêmio"):** nova paleta com tom vinho profundo
  + dourado, sombras em camadas para profundidade consistente, botões com
  gradiente e microinterações, cards do cardápio com proporção fixa (4:3),
  zoom suave e véu de gradiente na imagem, hero com efeito Ken Burns sutil,
  e animações de entrada ao rolar a página (`IntersectionObserver`, leve,
  sem dependências, e respeitando `prefers-reduced-motion`).
- **Banco de dados:** continua sendo um **SQLite real no navegador** (via
  WebAssembly/sql.js) — não é `localStorage` disfarçado, são tabelas
  relacionais de verdade com `CREATE TABLE`, `INSERT`, `SELECT`, `DELETE`
  (veja `js/db.js`). Veja a seção "Banco de dados" abaixo para as
  limitações desse modelo 100% client-side e como evoluir para um backend
  compartilhado entre dispositivos.

### Melhorias de revisões anteriores

- **Correção de bug crítico:** reservas feitas por clientes eram mantidas
  apenas em memória e desapareciam do painel administrativo ao recarregar a
  página. Agora são persistidas nas tabelas `reservations` /
  `reservation_items` do SQLite, com carregamento automático na
  inicialização e exclusão (delete) também persistida.
- **Segurança de senhas:** senhas de clientes deixaram de ser gravadas em
  texto puro; agora usam hash SHA-256 com salt por usuário (`js/utils.js`).
  Migração automática do schema antigo.
- **Proteção contra XSS:** todo conteúdo fornecido pelo usuário (nome,
  turma, telefone, observações) é escapado com `escapeHtml()` antes de ser
  inserido via `innerHTML`.
- **Bloqueio por tentativas (admin):** após 5 tentativas de senha incorreta
  no painel, o formulário fica bloqueado por 60 segundos.
- **Acessibilidade:** labels associados via `for`/`id`, `aria-live` nas
  mensagens de erro, `aria-expanded`/`aria-controls` no menu mobile,
  `role="dialog"` + trap de foco + tecla `Esc` no carrinho, `aria-hidden`
  em ícones decorativos, `:focus-visible` consistente, suporte a
  `prefers-reduced-motion`.
- **UX:** notificações toast para ações (adicionar ao carrinho, reserva
  confirmada, erros), estados de carregamento em botões assíncronos,
  máscara de telefone brasileiro, validação de data (não permite reservas
  no passado), estado vazio no filtro do cardápio.
- **Qualidade de código:** `"use strict"` em todos os módulos, tratamento
  de erros (`try/catch`) em toda operação assíncrona com banco de dados,
  scroll-spy com debounce (menos trabalho de layout durante o scroll),
  remoção de código morto, JSDoc nos helpers principais, captura global de
  erros não tratados.
- **SEO/metadados:** `<title>` descritivo, meta description, Open Graph,
  favicon, `theme-color`, fallback `<noscript>`.

## Limitações conhecidas e como evoluir para um backend real

- **Sem servidor compartilhado:** os dados (SQLite) ficam no `localStorage`
  do navegador/dispositivo de quem está usando o site — um cadastro feito
  no celular de um aluno não aparece automaticamente no notebook da
  cantina. Para reservas e cadastros no **mesmo dispositivo/navegador** que
  a administração usa, isso já funciona perfeitamente hoje. Para acesso
  centralizado de qualquer dispositivo, o próximo passo é migrar `db.js`
  para um backend real (por exemplo Supabase ou Firebase, ambos com plano
  gratuito) — é uma mudança concentrada nesse arquivo, sem precisar
  redesenhar o restante do site.
- O código de verificação de e-mail e o 2FA por SMS/e-mail são **simulados**
  (exibidos na tela como "código de demonstração"), pois não há servidor de
  e-mail integrado.
- Recomendado para uso didático/interno; para produção real (múltiplos
  dispositivos, múltiplos administradores, dados sensíveis), migrar para um
  backend com banco de dados centralizado e autenticação server-side.
