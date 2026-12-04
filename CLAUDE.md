# Wise BJJ · Graduação: contexto do projeto

Leia isto antes de qualquer trabalho neste repositório. Converse com a dona do projeto em **português do Brasil**, com passos simples e numerados: ela não é programadora e costuma usar o **iPhone, com o Chrome** (para instalar o app, usa o Safari). Ela manda prints das telas.

## O que é

App de celular **interno e gratuito** para os professores de uma academia de jiu-jitsu controlarem a **graduação dos alunos** e os **planos de aula**. Marca: **Wise BJJ, "Gestão para Jiu-Jitsu"**: logo laranja (`#d96d2d`) sobre **azul petróleo** (`#0e2632` → `#0a1820`), com botões laranja `#f28a3c`. O visual segue o do app "Santos" da mesma dona (cartão escuro, campos arredondados, botão laranja em pílula).

**Projeto separado** do app Drill, do Sistema Academia e do Santos (repositório `santos-assistente-`). Não misture código nem dados com eles.

## Onde está

- Repositório: `thuanynascimento/sistema-metodologia-graduacao` (**público**: requisito do GitHub Pages gratuito).
- Branch publicado: `main` (GitHub Pages, pasta raiz). As sessões do Claude trabalham num branch `claude/...`.
- **Regra da dona: SEMPRE pedir o ok dela antes de publicar no `main`** (cada mudança, toda vez). Um ok anterior não vale para a próxima mudança.
- **App no ar:** https://thuanynascimento.github.io/sistema-metodologia-graduacao/
- Firebase: projeto **`wise-bjj`**, na conta Google do Erick. Plano Spark (gratuito).
  - Authentication: e-mail/senha ativado; domínio `thuanynascimento.github.io` autorizado.
  - Firestore: banco `(default)` em `southamerica-east1`, modo produção.
  - Regras: as do arquivo `firestore.rules`, mas **publicadas no console com o e-mail real da administradora** (o Gmail do Erick, usado para entrar no app). No repositório fica um e-mail de exemplo, de propósito (repositório público).
  - Console: https://console.firebase.google.com/project/wise-bjj

## Como funciona

- PWA sem build: HTML, CSS e JS puros (`index.html`, `css/style.css`, `js/*.js`, `sw.js`, `manifest.webmanifest`). Firebase JS SDK 10 via CDN (gstatic).
- `js/belts.js`: 17 faixas na ordem: Branca; infantis (Cinza e Branca … Verde e Preta); adulto (Azul, Roxa, Marrom, Preta).
- `js/store.js`: Firestore em tempo real (cache offline) + login. Com `firebase-config.js` vazio, roda em **modo demonstração** (localStorage).
- Coleções: `requisitos` {faixaId, texto, ordem}, `alunos` {nome, faixaId, graus, nascimento, observacoes, concluidos{reqId:bool}, historico[{faixaId,data}]}, `planos` {titulo, data, turma, aquecimento, tecnica, drills, especifico, rola, observacoes} e, na mesma coleção, documentos de mês {tipo:'mes', turmaId, mes:'AAAA-MM', tema, semanas:{'1':'o que foi feito',...}}; planos e meses têm `turmaId` ('kids1' | 'kids2' | 'adulto'). Os antigos sem turmaId são deduzidos pelo texto de `turma` (sem texto → adulto) (ficam em `planos` para não precisar mudar as regras do Firestore), `midias` {planoId, tipo:'foto'|'video', dados (foto JPEG reduzida em base64, < 700 KB) | url (link do vídeo), legenda}, `acessos/{email}`, `pedidos/{email}`. Todos os documentos levam criadoEm, atualizadoEm e autor.
- **Acesso:** a administradora é definida só nas regras. Quem cria conta e não está liberado vê "Aguardando liberação", e o pedido vai para `pedidos`. A administradora aprova em **⋯ → Gerenciar acessos** (ou pelo aviso laranja na aba Faixas), pode liberar um e-mail antes ou remover alguém.
- **Planos de aula por turma e mês:** abas **Kids 1 | Kids 2 | Adulto** no topo (#/planos/<turma>; o app lembra a última turma escolhida). Cada turma tem seus próprios meses. Cada mês (#/mes/<turma>/AAAA-MM) tem o tema do mês e as semanas (de segunda a domingo), e cada semana tem o resumo "O que foi feito" e os planos de aula daquela semana (pela data).
- **Fotos e vídeos no plano de aula:** fotos enviadas do celular e reduzidas no aparelho (gratuito, salvas no Firestore); vídeos por **link** (YouTube, de preferência "Não listado", ou Google Drive, que tocam dentro do plano; Instagram e outros abrem o link). Enviar o arquivo de vídeo exigiria o Firebase Storage, que pede o plano pago Blaze: a dona quer manter tudo gratuito, então só sugerir com o ok dela. A coleção `midias` precisa da regra nova no console.
- Ao mudar arquivos do app, aumente a versão de `CACHE` em `sw.js` (hoje `wisebjj-v6`).
- `GUIA.md`: passo a passo para a dona (Firebase, Pages, instalar, liberar pessoas).

## Histórico

1. App criado: faixas com requisitos, alunos (graus, checklist, progresso, graduar, histórico), planos de aula em tempo real.
2. Liberação de acesso pelo próprio app (pedido → aprovar).
3. Firebase `wise-bjj` configurado, repositório tornado público, GitHub Pages ligado no `main`, domínio autorizado. App no ar e testado (tela de login carrega sem erros).

4. Planos de aula organizados por mês → semanas, com tema do mês e resumo "O que foi feito" de cada semana.
5. Abas Kids 1, Kids 2 e Adulto nos planos de aula, cada uma com seus meses e semanas.
6. Fotos e vídeos (link) nos planos de aula; regra `midias` adicionada em `firestore.rules`, que precisa ser publicada no console.

Próximo passo da dona: criar a conta de administradora no app, instalar no celular, compartilhar o link e aprovar o outro professor.
