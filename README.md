# Wise BJJ · Graduação

App de celular, interno e gratuito, para os professores da academia:

- **Faixas**: todas as faixas, da branca à preta, incluindo as infantis (cinza e branca até verde e preta). Em cada faixa você cadastra os **requisitos para passar para a próxima**.
- **Alunos**: cada aluno tem a faixa, os graus (1 a 4), uma lista dos requisitos da faixa atual para ir marcando, a barra de progresso, as observações e o histórico de graduação. O botão **Graduar aluno** passa o aluno para a próxima faixa.
- **Planos de aula**: aquecimento, técnica, drills, treino específico, rola e observações. O que um professor salva aparece **na mesma hora** no celular do outro.

Não precisa de loja de aplicativos. É um site que se instala na tela inicial do celular e abre como um app (PWA).

---

## Como colocar no ar e liberar outros professores

Siga o **[passo a passo completo (GUIA.md)](GUIA.md)**:

1. Criar o banco de dados gratuito (Firebase) e colar as regras com o seu e-mail de administradora.
2. Ligar o app ao Firebase.
3. Publicar no GitHub Pages.
4. Instalar no celular e criar sua conta.
5. **Liberar outra pessoa**: ela cria a conta no app, o pedido aparece para você em **Gerenciar acessos** e você toca em **Aprovar**.

---

## Modo demonstração

Enquanto `js/firebase-config.js` estiver vazio, o app funciona em **modo demonstração**: tudo fica salvo só no próprio celular, sem login e sem sincronizar. Serve para testar antes de configurar o Firebase.

## Estrutura

```
index.html              página do app
css/style.css           visual (azul petróleo + laranja Wise)
js/app.js               telas e navegação
js/belts.js             lista de faixas e desenho da faixa
js/store.js             dados: Firebase em tempo real, controle de acesso, ou modo demonstração
js/firebase-config.js   configuração do seu projeto Firebase
firestore.rules         quem pode acessar os dados
manifest.webmanifest    instalação na tela inicial
sw.js                   funcionamento offline
assets/, icons/         logo e ícones
```

Sem build e sem dependências: HTML, CSS e JavaScript puros.
