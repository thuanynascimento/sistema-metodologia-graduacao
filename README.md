# Wise BJJ · Graduação

App de celular, interno e gratuito, para os professores da academia:

- **Faixas**: todas as faixas, da branca à preta, incluindo as infantis (cinza e branca até verde e preta). Em cada faixa você cadastra os **requisitos para passar para a próxima**.
- **Alunos**: cada aluno tem a faixa, os graus (1 a 4), uma lista dos requisitos da faixa atual para ir marcando, a barra de progresso, as observações e o histórico de graduação. O botão **Graduar aluno** passa o aluno para a próxima faixa.
- **Planos de aula**: aquecimento, técnica, drills, treino específico, rola e observações. O que um professor salva aparece **na mesma hora** no celular do outro.

Não precisa de loja de aplicativos. É um site que se instala na tela inicial do celular e abre como um app (PWA).

---

## Como colocar no ar (uma vez só)

### 1. Criar o banco de dados gratuito (Firebase)

O Firebase é o serviço do Google que guarda os dados e sincroniza os celulares. O plano gratuito (Spark) sobra para dois professores.

1. Abra **console.firebase.google.com** e entre com sua conta Google.
2. **Criar um projeto** → nome `wise-bjj` → pode desligar o Google Analytics → Criar.
3. Menu **Build → Authentication → Vamos começar** → em *Método de login*, ative **E-mail/senha**.
4. Menu **Build → Firestore Database → Criar banco de dados** → local `southamerica-east1 (São Paulo)` → **modo de produção**.
5. Ainda no Firestore, abra a aba **Regras**, apague o que estiver lá, cole o conteúdo do arquivo [`firestore.rules`](firestore.rules), **troque os dois e-mails de exemplo pelos e-mails reais dos professores** e clique em **Publicar**.
6. Engrenagem ⚙️ → **Configurações do projeto** → em *Seus apps*, clique no ícone **`</>`** (Web) → apelido `wise-bjj` → Registrar.
7. O Firebase mostra um bloco `firebaseConfig = { apiKey: ..., ... }`. Copie esses valores para o arquivo [`js/firebase-config.js`](js/firebase-config.js), ou mande para o Claude colocar.

> Esses valores não são senhas. Quem protege os dados são as regras do passo 5: só os e-mails listados entram.

### 2. Publicar o app (GitHub Pages)

1. No GitHub, abra o repositório → **Settings → Pages**.
2. Em *Source*, escolha **Deploy from a branch**, depois o branch `main` e a pasta `/ (root)` → Save.
3. Em 1 ou 2 minutos aparece o endereço: `https://thuanynascimento.github.io/sistema-metodologia-graduacao/`.
4. Volte ao Firebase → **Authentication → Configurações → Domínios autorizados** → adicione `thuanynascimento.github.io`.

> O GitHub Pages só funciona em repositório **privado** se a conta tiver plano pago (GitHub Pro). No plano gratuito, deixe o repositório **público**. Isso é seguro, porque não há nenhuma senha no código e os dados ficam no Firebase, protegidos pelas regras.

### 3. Instalar no celular

- **iPhone (Safari)**: abra o endereço → botão Compartilhar → **Adicionar à Tela de Início**.
- **Android (Chrome)**: abra o endereço → menu ⋮ → **Instalar app** (ou *Adicionar à tela inicial*).

Na primeira vez, cada professor toca em **Primeira vez? Criar conta** com o e-mail que está nas regras.

---

## Modo demonstração

Enquanto `js/firebase-config.js` estiver vazio, o app funciona em **modo demonstração**: tudo fica salvo só no próprio celular, sem login e sem sincronizar. Serve para testar antes de configurar o Firebase.

## Estrutura

```
index.html              página do app
css/style.css           visual (azul petróleo + laranja Wise)
js/app.js               telas e navegação
js/belts.js             lista de faixas e desenho da faixa
js/store.js             dados: Firebase em tempo real, ou modo demonstração
js/firebase-config.js   configuração do seu projeto Firebase
firestore.rules         quem pode acessar os dados
manifest.webmanifest    instalação na tela inicial
sw.js                   funcionamento offline
assets/, icons/         logo e ícones
```

Sem build e sem dependências: HTML, CSS e JavaScript puros.
