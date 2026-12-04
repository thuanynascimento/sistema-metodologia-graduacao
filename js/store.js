// Camada de dados.
// - Modo Firebase: Firestore em tempo real (os dois professores veem tudo ao mesmo tempo)
//   + login por e-mail e senha.
// - Modo demonstração: localStorage, só neste aparelho (usado enquanto o Firebase não está configurado).
import { firebaseConfig } from './firebase-config.js';

const SDK = 'https://www.gstatic.com/firebasejs/10.12.2';

export const COLLECTIONS = ['requisitos', 'alunos', 'planos'];

let impl = null;

export const store = {
  mode: 'local',
  user: null,
  async init(onAuth) {
    if (firebaseConfig.apiKey) {
      impl = await firebaseImpl(onAuth);
      this.mode = 'firebase';
    } else {
      impl = localImpl();
      this.mode = 'local';
      this.user = { email: 'demo', nome: 'Professor(a)' };
      onAuth(this.user);
    }
  },
  subscribe: (col, cb) => impl.subscribe(col, cb),
  // Assina só os documentos em que campo == valor (ex.: fotos de um plano).
  subscribeWhere: (col, campo, valor, cb) => impl.subscribeWhere(col, campo, valor, cb),
  listWhere: (col, campo, valor) => impl.listWhere(col, campo, valor),
  add: (col, data) => impl.add(col, { ...data, criadoEm: Date.now(), atualizadoEm: Date.now(), autor: store.user?.nome || '' }),
  update: (col, id, patch) => impl.update(col, id, { ...patch, atualizadoEm: Date.now(), autor: store.user?.nome || '' }),
  remove: (col, id) => impl.remove(col, id),
  // Controle de acesso (só no modo Firebase).
  checkAccess: () => impl.checkAccess(),
  watchOwnAccess: (cb) => impl.watchOwnAccess(cb),
  requestAccess: () => impl.requestAccess(),
  approve: (email, nome) => impl.approve(email, nome),
  deny: (email) => impl.deny(email),
  revoke: (email) => impl.revoke(email),
  login: (email, senha) => impl.login(email, senha),
  signup: (nome, email, senha) => impl.signup(nome, email, senha),
  resetPassword: (email) => impl.resetPassword(email),
  logout: () => impl.logout(),
};

// ---------- Firebase ----------
async function firebaseImpl(onAuth) {
  const [{ initializeApp }, fs, au] = await Promise.all([
    import(`${SDK}/firebase-app.js`),
    import(`${SDK}/firebase-firestore.js`),
    import(`${SDK}/firebase-auth.js`),
  ]);
  const app = initializeApp(firebaseConfig);
  // Cache local: o app continua funcionando no tatame mesmo com sinal ruim.
  const db = fs.initializeFirestore(app, {
    localCache: fs.persistentLocalCache({ tabManager: fs.persistentMultipleTabManager() }),
  });
  const auth = au.getAuth(app);
  au.onAuthStateChanged(auth, (u) => {
    // Ao criar conta, o nome chega logo depois (signup chama onAuth de novo); ignoramos o evento sem nome.
    if (u && !u.displayName && store.criandoConta) return;
    store.user = u ? { email: u.email, nome: u.displayName || u.email.split('@')[0] } : null;
    onAuth(store.user);
  });

  return {
    subscribe(col, cb) {
      return fs.onSnapshot(
        fs.collection(db, col),
        (snap) => cb(snap.docs.map((d) => ({ id: d.id, ...d.data() }))),
        (err) => {
          console.error(err);
          window.dispatchEvent(new CustomEvent('store-error', { detail: err }));
        },
      );
    },
    // Descobre se o usuário é administrador (pode ler os pedidos) e se está liberado.
    // Guarda o último resultado para o app abrir mesmo sem internet.
    async checkAccess() {
      const email = store.user.email.toLowerCase();
      const cacheKey = `wisebjj:acesso:${email}`;
      const negado = (e) => e?.code === 'permission-denied';
      let admin = false;
      let liberado = false;
      try {
        await fs.getDocsFromServer(fs.query(fs.collection(db, 'pedidos'), fs.limit(1)));
        admin = true;
        liberado = true;
      } catch (e) {
        if (!negado(e)) return JSON.parse(localStorage.getItem(cacheKey) || '{"admin":false,"liberado":false}');
      }
      if (!admin) {
        try {
          liberado = (await fs.getDocFromServer(fs.doc(db, 'acessos', email))).exists();
        } catch (e) {
          if (!negado(e)) return JSON.parse(localStorage.getItem(cacheKey) || '{"admin":false,"liberado":false}');
        }
      }
      localStorage.setItem(cacheKey, JSON.stringify({ admin, liberado }));
      return { admin, liberado };
    },
    watchOwnAccess(cb) {
      const email = store.user.email.toLowerCase();
      return fs.onSnapshot(fs.doc(db, 'acessos', email), (d) => cb(d.exists()), () => {});
    },
    requestAccess() {
      const email = store.user.email.toLowerCase();
      return fs.setDoc(fs.doc(db, 'pedidos', email), { email, nome: store.user.nome, criadoEm: Date.now() });
    },
    async approve(email, nome) {
      email = email.trim().toLowerCase();
      await fs.setDoc(fs.doc(db, 'acessos', email), { email, nome: nome || email, liberadoEm: Date.now(), liberadoPor: store.user.nome });
      await fs.deleteDoc(fs.doc(db, 'pedidos', email)).catch(() => {});
    },
    subscribeWhere(col, campo, valor, cb) {
      return fs.onSnapshot(
        fs.query(fs.collection(db, col), fs.where(campo, '==', valor)),
        (snap) => cb(snap.docs.map((d) => ({ id: d.id, ...d.data() }))),
        (err) => {
          // Sem aviso global: a tela que pediu os dados mostra o erro.
          console.error(err);
          cb(null, err);
        },
      );
    },
    async listWhere(col, campo, valor) {
      const snap = await fs.getDocs(fs.query(fs.collection(db, col), fs.where(campo, '==', valor)));
      return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
    },
    deny: (email) => fs.deleteDoc(fs.doc(db, 'pedidos', email)),
    revoke: (email) => fs.deleteDoc(fs.doc(db, 'acessos', email)),
    add: (col, data) => fs.addDoc(fs.collection(db, col), data).then((r) => r.id),
    update: (col, id, patch) => fs.updateDoc(fs.doc(db, col, id), patch),
    remove: (col, id) => fs.deleteDoc(fs.doc(db, col, id)),
    login: (email, senha) => au.signInWithEmailAndPassword(auth, email, senha),
    async signup(nome, email, senha) {
      store.criandoConta = true;
      try {
        const cred = await au.createUserWithEmailAndPassword(auth, email, senha);
        await au.updateProfile(cred.user, { displayName: nome });
        store.user = { email: cred.user.email, nome };
      } finally {
        store.criandoConta = false;
      }
      onAuth(store.user);
    },
    resetPassword: (email) => au.sendPasswordResetEmail(auth, email),
    logout: () => au.signOut(auth),
  };
}

// ---------- Modo demonstração (localStorage) ----------
function localImpl() {
  const key = (col) => `wisebjj:${col}`;
  const subs = {};
  const read = (col) => {
    try { return JSON.parse(localStorage.getItem(key(col))) || []; } catch { return []; }
  };
  const write = (col, rows) => {
    localStorage.setItem(key(col), JSON.stringify(rows));
    (subs[col] || []).forEach((cb) => cb(read(col)));
  };
  // Atualiza outras abas abertas no mesmo aparelho.
  window.addEventListener('storage', (e) => {
    const col = e.key?.startsWith('wisebjj:') && e.key.slice(8);
    if (col && subs[col]) subs[col].forEach((cb) => cb(read(col)));
  });
  // Aplica caminhos com ponto ("concluidos.abc": true), como no Firestore.
  const applyPatch = (obj, patch) => {
    for (const [k, v] of Object.entries(patch)) {
      const parts = k.split('.');
      let o = obj;
      parts.slice(0, -1).forEach((p) => { o[p] = o[p] && typeof o[p] === 'object' ? o[p] : {}; o = o[p]; });
      o[parts.at(-1)] = v;
    }
    return obj;
  };
  return {
    subscribe(col, cb) {
      (subs[col] ||= []).push(cb);
      queueMicrotask(() => cb(read(col)));
      return () => { subs[col] = subs[col].filter((f) => f !== cb); };
    },
    async add(col, data) {
      const id = Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
      write(col, [...read(col), { ...data, id }]);
      return id;
    },
    async update(col, id, patch) {
      write(col, read(col).map((r) => (r.id === id ? applyPatch(structuredClone(r), patch) : r)));
    },
    async remove(col, id) {
      write(col, read(col).filter((r) => r.id !== id));
    },
    async login() {}, async signup() {}, async resetPassword() {}, async logout() {},
    async checkAccess() { return { admin: false, liberado: true }; },
    watchOwnAccess() { return () => {}; },
    async requestAccess() {}, async approve() {}, async deny() {}, async revoke() {},
    subscribeWhere(col, campo, valor, cb) {
      return this.subscribe(col, (rows) => cb(rows.filter((r) => r[campo] === valor)));
    },
    async listWhere(col, campo, valor) { return read(col).filter((r) => r[campo] === valor); },
  };
}
