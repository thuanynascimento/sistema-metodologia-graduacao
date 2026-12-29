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
- Coleções: `requisitos` {faixaId, texto, ordem}, `alunos` {nome, faixaId, graus, nascimento, observacoes, concluidos{reqId:bool}, historico[{faixaId,data}]}, `planos` {titulo, data, turma, aquecimento, tecnica, drills, especifico, rola, observacoes} e, na mesma coleção, documentos de mês {tipo:'mes', turmaId, mes:'AAAA-MM', tema, semanas:{'1':'o que foi feito',...}}; planos e meses têm `turmaId` ('kids1' | 'kids2' | 'adulto'). Os antigos sem turmaId são deduzidos pelo texto de `turma` (sem texto → adulto) (ficam em `planos` para não precisar mudar as regras do Firestore), `midias` {planoId, tipo:'posicao', nome, detalhes, video?:{url, original?, poster?, link?}} ou {planoId, tipo:'foto', dados (JPEG em base64, < 700 KB), legenda}, `acessos/{email}`, `pedidos/{email}`. Planos podem ter **abas** (níveis): a 1ª aba é o próprio plano (nome em `nomeAba`, padrão "Geral"), as outras em `abas:[{id, nome, aquecimento, tecnica, ...}]`; mídias de outras abas levam `abaId` (sem abaId = 1ª aba). Todos os documentos levam criadoEm, atualizadoEm e autor.
- **Acesso:** a administradora é definida só nas regras. Quem cria conta e não está liberado vê "Aguardando liberação", e o pedido vai para `pedidos`. A administradora aprova em **⋯ → Gerenciar acessos** (ou pelo aviso laranja na aba Faixas), pode liberar um e-mail antes ou remover alguém.
- **Planos de aula por turma e mês:** abas **Kids 1 | Kids 2 | Adulto** no topo (#/planos/<turma>; o app lembra a última turma escolhida). Cada turma tem seus próprios meses. Cada mês (#/mes/<turma>/AAAA-MM) tem o tema do mês e as semanas **só de segunda a sexta** (pedido da dona: sábado e domingo não contam; ex.: semana 3 de dez/2026 = 14 a 18). Planos marcados no fim de semana aparecem na semana anterior. O resumo fica em `semanas.<chave>`, onde chave = número da semana de segunda a domingo (como antes, para não perder resumos). Cada semana tem o resumo "O que foi feito" e os planos de aula daquela semana (pela data).
- **Posições, vídeos e fotos no plano de aula:** área "Posições e vídeos" em cada plano. Posição = {nome, detalhes, botão **▶ Ver vídeo**}. A dona quer **o próprio vídeo (gravado ou da galeria)** e **escolheu o Cloudinary gratuito** (não quis cadastrar cartão no Firebase Blaze). Upload *unsigned* direto do celular (`js/cloudinary-config.js`: cloudName + uploadPreset; vazio = só link), limite de 100 MB; a reprodução usa MP4 `q_auto,vc_auto` com o original como reserva. Também aceita link do YouTube/Drive. Fotos: reduzidas no aparelho, salvas no Firestore. Excluir no app não apaga o arquivo do Cloudinary.
- Ao mudar arquivos do app, aumente a versão de `CACHE` em `sw.js` (hoje `wisebjj-v17`).
- `GUIA.md`: passo a passo para a dona (Firebase, Pages, instalar, liberar pessoas).

## Histórico

1. App criado: faixas com requisitos, alunos (graus, checklist, progresso, graduar, histórico), planos de aula em tempo real.
2. Liberação de acesso pelo próprio app (pedido → aprovar).
3. Firebase `wise-bjj` configurado, repositório tornado público, GitHub Pages ligado no `main`, domínio autorizado. App no ar e testado (tela de login carrega sem erros).

4. Planos de aula organizados por mês → semanas, com tema do mês e resumo "O que foi feito" de cada semana.
5. Abas Kids 1, Kids 2 e Adulto nos planos de aula, cada uma com seus meses e semanas.
6. Posições com detalhes e vídeo próprio (Cloudinary) e fotos nos planos de aula. Regra `midias` publicada no console. Cloudinary: cloud name `ivgpkl5l`, upload preset `wise_bjj` (Unsigned, pasta `wise-bjj`).
7. Antes de apagar qualquer coisa (aluno, requisito, mês, plano, posição, vídeo, foto), o app pergunta "Tem certeza?" com Cancelar e Sim, apagar.
8. Botões "✎ Editar" grandes no tema do mês e nas semanas; tocar no texto também abre a edição. Botões pequenos (✎ ✕) aumentados para 40px.
9. Abas dentro do plano de aula para separar níveis (+ Aba, Editar aba, Apagar aba; posições e fotos por aba). Campos com fonte 16px para o iPhone não dar zoom ao tocar.
10. Semanas contadas só de segunda a sexta.
11. Plano de aula: cada parte (aquecimento, técnica...) é um campo sempre aberto na própria tela, em qualquer aba; salva sozinho (1 s após parar de digitar, ao sair do campo, ao trocar de aba/tela). Enquanto alguém digita, a tela não é redesenhada (evita fechar o teclado); espera 450 ms depois de sair do campo. Cabeçalho (título, data, turma) abre janela ao tocar. Janelas não abrem o teclado sozinhas.
12. Tela do mês também com campos sempre abertos: Tema do mês e "O que foi feito" de cada semana, salvando sozinho (mesmo sistema do plano: classe `secao-texto`, `data-tipo="mes"`).
13. Lembrete para os professores: cartão laranja "📌 Lembrete para os professores" no topo de Planos de aula (o mesmo nas 3 turmas), campo sempre aberto que salva sozinho. Documento único em `planos` com `tipo: "recado"`, campo `texto` (por isso `aulas()` agora pega só documentos sem `tipo`).
14. Atualização imediata: o service worker busca os arquivos com `cache: no-cache` (o GitHub Pages manda guardar por 10 min) e instala com `cache: reload`; o app checa versão nova ao abrir e ao voltar para ele, e recarrega sozinho quando chega uma (espera sair do campo se estiver digitando).

Próximo passo da dona: criar a conta de administradora no app, instalar no celular, compartilhar o link e aprovar o outro professor.
