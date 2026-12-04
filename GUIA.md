# Passo a passo: colocar o Wise BJJ no ar e liberar outros professores

Você faz as **Partes 1 a 4 uma vez só**. A **Parte 5** é o que você repete sempre que quiser liberar alguém.

Tempo total: uns 20 minutos. Dá para fazer pelo celular, mas é mais fácil no computador.

---

## Parte 1. Criar o banco de dados (Firebase, gratuito)

O Firebase é do Google. Ele guarda os dados e faz os celulares sincronizarem na hora.

1. Abra **console.firebase.google.com** e entre com sua conta Google.
2. Toque em **Criar um projeto** (ou *Adicionar projeto*).
3. Nome do projeto: `wise-bjj` → **Continuar**.
4. Na tela do Google Analytics, **desative** → **Criar projeto** → espere → **Continuar**.

### Ativar o login por e-mail

5. No menu da esquerda, vá em **Criação** (*Build*) → **Authentication** → **Vamos começar**.
6. Na aba **Método de login**, toque em **E-mail/senha** → ative a **primeira** chave → **Salvar**.

### Criar o banco

7. No menu, vá em **Criação** → **Firestore Database** → **Criar banco de dados**.
8. Local: **southamerica-east1 (São Paulo)** → **Avançar**.
9. Escolha **Iniciar no modo de produção** → **Criar**.

### Colar as regras de segurança (quem pode entrar)

10. Dentro do Firestore, abra a aba **Regras**.
11. Apague tudo o que estiver lá.
12. Abra o arquivo [`firestore.rules`](firestore.rules) deste repositório, copie **tudo** e cole no Firebase.
13. Procure a linha `'seu-email@gmail.com'` e troque pelo **seu e-mail**, entre as aspas simples e **todo em letras minúsculas**. Por exemplo: `'maria.silva@gmail.com'`.
    Este é o e-mail da **administradora**: quem aprova os outros professores.
14. Toque em **Publicar**.

---

## Parte 2. Ligar o app ao Firebase

1. No Firebase, toque na engrenagem ⚙️ (ao lado de *Visão geral do projeto*) → **Configurações do projeto**.
2. Role até **Seus apps** e toque no ícone **`</>`** (Web).
3. Apelido: `wise-bjj`. **Não** marque o Firebase Hosting. Toque em **Registrar app**.
4. Vai aparecer um código com `const firebaseConfig = { apiKey: "...", authDomain: "...", ... }`.
5. **Copie esse bloco e mande para o Claude** no chat, e ele coloca no app para você.
   (Ou edite você mesma o arquivo [`js/firebase-config.js`](js/firebase-config.js) no GitHub e cole os valores.)

> Esses valores **não são senhas**. A segurança está nas regras da Parte 1: só entra quem você aprovar.

---

## Parte 3. Publicar o app (GitHub Pages, gratuito)

### Deixar o repositório público

O GitHub Pages gratuito só publica repositórios públicos. Isso é seguro: o código não tem nenhuma senha, e os dados dos alunos ficam no Firebase, protegidos.

1. Abra **github.com/thuanynascimento/sistema-metodologia-graduacao**.
2. **Settings** → role até o final, em **Danger Zone** → **Change visibility** → **Make public** → confirme.

### Ligar o Pages

3. Ainda em **Settings**, no menu da esquerda, toque em **Pages**.
4. Em **Source**, escolha **Deploy from a branch**.
5. Em **Branch**, escolha **main** e a pasta **/ (root)** → **Save**.
6. Espere 1 ou 2 minutos e recarregue a página. Vai aparecer o endereço do app:
   **https://thuanynascimento.github.io/sistema-metodologia-graduacao/**

### Autorizar o endereço no Firebase

7. Volte ao Firebase → **Authentication** → aba **Configurações** → **Domínios autorizados** → **Adicionar domínio**.
8. Digite `thuanynascimento.github.io` → **Adicionar**.

---

## Parte 4. Instalar no seu celular e criar sua conta

1. Abra o endereço do app no celular.
2. Para instalar:
   - **iPhone**: abra no **Safari** → botão **Compartilhar** (quadrado com seta) → **Adicionar à Tela de Início** → **Adicionar**.
   - **Android**: abra no **Chrome** → menu **⋮** → **Instalar app** (ou *Adicionar à tela inicial*).
3. Abra o app pelo ícone novo (o **W** laranja).
4. Toque em **Primeira vez? Criar conta**, preencha seu nome, **o mesmo e-mail da Parte 1** e uma senha (mínimo de 6 caracteres).
5. Pronto: você entra direto como **administradora**.

---

## Parte 5. Liberar outra pessoa (sempre que quiser)

### Jeito 1: a pessoa pede e você aprova

1. Mande o endereço do app para a pessoa:
   `https://thuanynascimento.github.io/sistema-metodologia-graduacao/`
2. Ela instala no celular (como na Parte 4), toca em **Primeira vez? Criar conta** e cria a conta dela.
3. Ela vê a tela **"Aguardando liberação"**.
4. No **seu** app, aparece na aba Faixas o aviso laranja **"1 pedido de acesso aguardando sua aprovação"**. Toque nele.
   (Ou toque em **⋯** no canto de cima → **Gerenciar acessos**.)
5. Toque em **Aprovar**.
6. O app da outra pessoa **abre sozinho**, já com todos os alunos, faixas e planos.

### Jeito 2: liberar antes de a pessoa criar a conta

1. No seu app, toque em **⋯** → **Gerenciar acessos**.
2. Em **Liberar um e-mail**, digite o nome e o e-mail da pessoa → **Liberar acesso**.
3. Quando ela criar a conta com esse e-mail, entra direto, sem esperar.

### Tirar o acesso de alguém

**⋯** → **Gerenciar acessos** → toque em **Remover** ao lado da pessoa. Ela não consegue mais ver os dados.

---

## Parte 6. Fotos e vídeos nos planos de aula

### Ativar (uma vez só)

O app guarda as fotos e os vídeos numa parte nova do banco de dados, e ela precisa de uma regra a mais:

1. Abra **console.firebase.google.com/project/wise-bjj/firestore/rules** (no celular, use **••• → Solicitar site para computador**).
2. Logo abaixo da linha que começa com `match /planos/{id}`, acrescente esta linha:
   `    match /midias/{id}     { allow read, write: if liberado(); }`
3. Toque em **Publicar**.

### Como usar

- Abra um plano de aula → **Fotos e vídeos** → **+ Foto**: escolha fotos da galeria ou tire na hora. O app diminui o tamanho delas sozinho.
- **+ Vídeo**: cole o link do vídeo da posição.

### Como colocar um vídeo no YouTube sem ficar público

1. No app do **YouTube**, toque em **+** → **Vídeo** → escolha o vídeo.
2. Em **Visibilidade**, escolha **Não listado**: só quem tem o link consegue ver.
3. Publique, depois toque em **Compartilhar** → **Copiar link**.
4. No Wise BJJ, abra o plano → **+ Vídeo** → cole o link.

Também funciona com o **Google Drive** (no Drive: **Compartilhar** → *Qualquer pessoa com o link* → copiar o link).

> Enviar o arquivo de vídeo direto para o app exigiria o plano pago do Firebase. Por isso usamos o link: continua 100% gratuito.

---

## Dúvidas comuns

- **Esqueci a senha**: na tela de entrada, digite o e-mail e toque em **Esqueci a senha**. Chega um link no e-mail (olhe também o spam).
- **Fiquei em "Aguardando liberação" sendo a administradora**: o e-mail das regras (Parte 1, passo 13) está diferente do e-mail que você usou para criar a conta. Confira as letras e se está todo em minúsculas, depois **Publique** de novo.
- **Apareceu "Modo demonstração"**: a Parte 2 ainda não foi feita. Nesse modo, os dados ficam só naquele celular.
- **Funciona sem internet?** Sim. O app abre e mostra os dados da última vez. O que você mudar sem internet sincroniza quando a conexão voltar.
- **Custa algo?** Não. O plano gratuito do Firebase sobra para uma academia.
