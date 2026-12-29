import { store, COLLECTIONS } from './store.js';
import { BELTS, beltById, beltIndex, nextBelt, beltHtml } from './belts.js';
import { cloudinaryConfig } from './cloudinary-config.js';

const $ = (s, el = document) => el.querySelector(s);
const app = $('#app');
const modalRoot = $('#modal-root');

const data = { requisitos: [], alunos: [], planos: [], acessos: [], pedidos: [] };
const acesso = { estado: 'verificando', admin: false }; // verificando | liberado | aguardando
let unsubAcesso = null;
const loaded = new Set();
const ui = { busca: '', turma: localStorage.getItem('wisebjj:turma') || 'kids1', abas: {} };
let param2 = null; // segundo trecho da rota (ex.: #/mes/kids1/2026-12)
let unsubs = [];

// ---------- utilidades ----------
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const nl2br = (s) => esc(s).replace(/\n/g, '<br>');
const fmtData = (iso) => {
  if (!iso) return '';
  const [y, m, d] = iso.split('-');
  return `${d}/${m}/${y}`;
};
const fmtQuando = (ts) => (ts ? new Date(ts).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : '');
const hojeISO = () => {
  const d = new Date();
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
};
const byOrdem = (a, b) => (a.ordem ?? a.criadoEm ?? 0) - (b.ordem ?? b.criadoEm ?? 0);

const reqsDaFaixa = (faixaId) => data.requisitos.filter((r) => r.faixaId === faixaId).sort(byOrdem);
const alunosDaFaixa = (faixaId) => data.alunos.filter((a) => a.faixaId === faixaId).sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
function progresso(aluno) {
  const reqs = reqsDaFaixa(aluno.faixaId);
  const feitos = reqs.filter((r) => aluno.concluidos?.[r.id]).length;
  return { feitos, total: reqs.length, pct: reqs.length ? Math.round((feitos / reqs.length) * 100) : 0 };
}

function toast(msg) {
  document.querySelectorAll('.toast').forEach((el) => el.remove());
  const t = document.createElement('div');
  t.className = 'toast';
  t.textContent = msg;
  document.body.appendChild(t);
  setTimeout(() => t.classList.add('show'), 10);
  setTimeout(() => { t.classList.remove('show'); setTimeout(() => t.remove(), 300); }, 2600);
}

async function salvar(promise, ok) {
  try {
    await promise;
    if (ok) toast(ok);
  } catch (e) {
    console.error(e);
    toast(e?.code === 'permission-denied' ? 'Sem permissão: seu e-mail não está liberado.' : 'Não foi possível salvar. Tente de novo.');
  }
}

// ---------- modal ----------
function openModal(html, onMount) {
  modalRoot.innerHTML = `<div class="sheet-backdrop"><div class="sheet" role="dialog" aria-modal="true">${html}</div></div>`;
  const backdrop = $('.sheet-backdrop', modalRoot);
  backdrop.addEventListener('click', (e) => { if (e.target === backdrop) closeModal(); });
  modalRoot.querySelectorAll('[data-close]').forEach((b) => b.addEventListener('click', closeModal));
  requestAnimationFrame(() => backdrop.classList.add('open'));
  onMount?.($('.sheet', modalRoot));
  // Sem foco automático: o teclado só abre quando a pessoa tocar no campo.
  document.body.classList.add('modal-aberto');
}
function closeModal() {
  modalRoot.innerHTML = '';
  document.body.classList.remove('modal-aberto');
}
// Pergunta antes de apagar: "Tem certeza?" com os botões Cancelar e Sim, apagar.
function confirmar(titulo, texto, botao = 'Sim, apagar') {
  return new Promise((resolve) => {
    let respondeu = false;
    const responder = (v) => { if (!respondeu) { respondeu = true; resolve(v); } };
    openModal(`
      <h2>${esc(titulo)}</h2>
      ${texto ? `<p class="muted">${esc(texto)}</p>` : ''}
      <p class="aviso-apagar">Tem certeza? Depois de apagar, não dá para desfazer.</p>
      <div class="sheet-actions">
        <button class="btn ghost" data-close>Cancelar</button>
        <button class="btn danger" id="ok">${esc(botao)}</button>
      </div>`, (s) => {
      $('#ok', s).onclick = () => { closeModal(); responder(true); };
      s.querySelectorAll('[data-close]').forEach((b) => b.addEventListener('click', () => responder(false)));
      // Tocar fora da janela também conta como Cancelar.
      $('.sheet-backdrop', modalRoot).addEventListener('click', (e) => { if (e.target === e.currentTarget) responder(false); });
    });
  });
}

// ---------- layout ----------
const header = (titulo, voltar) => `
  <header class="topbar">
    ${voltar ? `<a class="icon-btn" href="${voltar}" aria-label="Voltar">‹</a>` : '<img class="topbar-logo" src="assets/logo-wise-bjj.png" alt="Wise BJJ">'}
    <h1>${esc(titulo)}</h1>
    ${store.mode === 'firebase' ? '<button class="icon-btn" id="menu" aria-label="Conta">⋯</button>' : '<span class="icon-btn"></span>'}
  </header>
  ${store.mode === 'local' ? '<div class="banner">Modo demonstração: os dados ficam só neste celular. Configure o Firebase para sincronizar entre os professores.</div>' : ''}`;

const tabbar = (ativo) => `
  <nav class="tabbar">
    ${[
      ['faixas', 'Faixas', '<path d="M3 10h18v4H3z"/><path d="M15 14l-2 6M17 14l3 5"/>'],
      ['alunos', 'Alunos', '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 4-6 8-6s8 2 8 6"/>'],
      [`planos/${ui.turma}`, 'Planos de aula', '<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M9 8h6M9 12h6M9 16h4"/>'],
    ].map(([id, nome, svg]) => `
      <a href="#/${id}" class="${ativo === id.split('/')[0] ? 'active' : ''}">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${svg}</svg>
        <span>${nome}</span>
      </a>`).join('')}
  </nav>`;

const progressBar = (p) => `<div class="progress"><span style="width:${p.pct}%"></span></div>`;

const alunoItem = (a) => {
  const b = beltById(a.faixaId);
  const p = progresso(a);
  return `
  <a class="row" href="#/aluno/${a.id}">
    <div class="row-main">
      <strong>${esc(a.nome)}</strong>
      <div class="row-belt">${beltHtml(b, a.graus, 12)} <span class="muted small">${esc(b.nome)}${a.graus ? ` · ${a.graus}º grau` : ''}</span></div>
      ${p.total ? `${progressBar(p)}<span class="muted small">${p.feitos} de ${p.total} requisitos</span>` : '<span class="muted small">Faixa sem requisitos cadastrados</span>'}
    </div>
    <span class="chev">›</span>
  </a>`;
};

// ---------- telas ----------
function telaFaixas() {
  const grupos = [...new Set(BELTS.map((b) => b.grupo))];
  return `${header('Faixas')}
  <main class="content">
    ${acesso.admin && data.pedidos.length ? `<a class="alert" href="#/acessos"><strong>${data.pedidos.length} pedido${data.pedidos.length > 1 ? 's' : ''} de acesso</strong> aguardando sua aprovação ›</a>` : ''}
    <p class="muted intro">Toque em uma faixa para cadastrar o que o aluno precisa para passar para a próxima.</p>
    ${grupos.map((g) => `
      <h2 class="group-title">${g === 'Infantil' ? 'Infantil (4 a 15 anos)' : g === 'Adulto' ? 'Adulto' : 'Início'}</h2>
      <div class="list">
        ${BELTS.filter((b) => b.grupo === g).map((b) => {
          const nr = reqsDaFaixa(b.id).length;
          const na = alunosDaFaixa(b.id).length;
          return `<a class="row belt-row" href="#/faixa/${b.id}">
            <div class="row-main">
              ${beltHtml(b, 0, 18)}
              <strong>${esc(b.nome)}</strong>
              <span class="muted small">${nr} requisito${nr === 1 ? '' : 's'} · ${na} aluno${na === 1 ? '' : 's'}</span>
            </div>
            <span class="chev">›</span>
          </a>`;
        }).join('')}
      </div>`).join('')}
  </main>${tabbar('faixas')}`;
}

function telaFaixa(id) {
  const b = beltById(id);
  const prox = nextBelt(id);
  const reqs = reqsDaFaixa(id);
  const alunos = alunosDaFaixa(id);
  return `${header(`Faixa ${b.nome}`, '#/faixas')}
  <main class="content">
    <div class="belt-hero">${beltHtml(b, 0, 34)}</div>
    <section class="card">
      <h2>${prox ? `Requisitos para a faixa ${esc(prox.nome)}` : 'Metas na faixa preta'}</h2>
      ${reqs.length ? `<ol class="reqs">
        ${reqs.map((r, i) => `<li>
          <span class="req-text">${nl2br(r.texto)}</span>
          <span class="req-actions">
            <button class="mini" data-up="${r.id}" ${i === 0 ? 'disabled' : ''} aria-label="Subir">↑</button>
            <button class="mini" data-down="${r.id}" ${i === reqs.length - 1 ? 'disabled' : ''} aria-label="Descer">↓</button>
            <button class="mini" data-edit-req="${r.id}" aria-label="Editar">✎</button>
            <button class="mini danger" data-del-req="${r.id}" aria-label="Apagar">✕</button>
          </span>
        </li>`).join('')}
      </ol>` : '<p class="muted">Nenhum requisito ainda. Adicione abaixo: técnicas, tempo de treino, frequência, comportamento…</p>'}
      <form id="form-req" class="inline-form">
        <textarea id="novo-req" data-keep rows="2" placeholder="Ex.: Fuga de montada (upa) dos dois lados" required></textarea>
        <button class="btn" type="submit">Adicionar</button>
      </form>
    </section>
    <section class="card">
      <h2>Alunos nesta faixa (${alunos.length})</h2>
      ${alunos.length ? `<div class="list flush">${alunos.map(alunoItem).join('')}</div>` : '<p class="muted">Nenhum aluno nesta faixa.</p>'}
      <button class="btn ghost full" id="add-aluno-faixa">+ Cadastrar aluno nesta faixa</button>
    </section>
  </main>${tabbar('faixas')}`;
}

function listaAlunosHtml() {
  const q = ui.busca.trim().toLowerCase();
  const lista = data.alunos
    .filter((a) => !q || a.nome.toLowerCase().includes(q) || beltById(a.faixaId).nome.toLowerCase().includes(q))
    .sort((a, b) => beltIndex(a.faixaId) - beltIndex(b.faixaId) || (b.graus || 0) - (a.graus || 0) || a.nome.localeCompare(b.nome, 'pt-BR'));
  if (!data.alunos.length) return '<p class="muted empty">Nenhum aluno cadastrado. Toque em + para começar.</p>';
  if (!lista.length) return '<p class="muted empty">Nenhum aluno encontrado.</p>';
  return `<div class="list">${lista.map(alunoItem).join('')}</div>`;
}

function telaAlunos() {
  return `${header('Alunos')}
  <main class="content">
    <input class="search" id="busca" data-keep type="search" placeholder="Buscar por nome ou faixa" value="${esc(ui.busca)}">
    <p class="muted small count">${data.alunos.length} aluno${data.alunos.length === 1 ? '' : 's'}</p>
    <div id="lista-alunos">${listaAlunosHtml()}</div>
  </main>
  <button class="fab" id="add-aluno" aria-label="Cadastrar aluno">+</button>
  ${tabbar('alunos')}`;
}

function telaAluno(id) {
  const a = data.alunos.find((x) => x.id === id);
  if (!a) return `${header('Aluno', '#/alunos')}<main class="content"><p class="muted empty">Aluno não encontrado.</p></main>${tabbar('alunos')}`;
  const b = beltById(a.faixaId);
  const prox = nextBelt(a.faixaId);
  const reqs = reqsDaFaixa(a.faixaId);
  const p = progresso(a);
  const hist = [...(a.historico || [])].sort((x, y) => (y.data || '').localeCompare(x.data || ''));
  return `${header(a.nome, '#/alunos')}
  <main class="content">
    <section class="card aluno-head">
      ${beltHtml(b, a.graus, 30)}
      <div class="aluno-belt">
        <strong>Faixa ${esc(b.nome)}</strong>
        ${a.nascimento ? `<span class="muted small">Nascimento: ${fmtData(a.nascimento)}</span>` : ''}
      </div>
      <div class="graus" aria-label="Graus">
        <span class="muted small">Graus</span>
        ${[1, 2, 3, 4].map((g) => `<button class="grau ${(a.graus || 0) >= g ? 'on' : ''}" data-grau="${g}" aria-label="${g} grau">${g}</button>`).join('')}
      </div>
    </section>

    <section class="card">
      <h2>${prox ? `Para a faixa ${esc(prox.nome)}` : 'Metas na faixa preta'}</h2>
      ${reqs.length ? `${progressBar(p)}<p class="muted small">${p.feitos} de ${p.total} requisitos · ${p.pct}%</p>
        <ul class="checklist">
          ${reqs.map((r) => `<li><label>
            <input type="checkbox" data-req="${r.id}" ${a.concluidos?.[r.id] ? 'checked' : ''}>
            <span>${nl2br(r.texto)}</span>
          </label></li>`).join('')}
        </ul>`
        : `<p class="muted">A faixa ${esc(b.nome)} ainda não tem requisitos. <a href="#/faixa/${b.id}">Cadastrar requisitos</a></p>`}
      ${prox ? `<button class="btn full ${p.total && p.pct === 100 ? '' : 'ghost'}" id="promover">Graduar aluno</button>` : ''}
    </section>

    <section class="card">
      <h2>Observações</h2>
      <textarea id="obs" data-keep rows="4" placeholder="Pontos a melhorar, lesões, combinados…">${esc(a.observacoes)}</textarea>
      <button class="btn ghost" id="salvar-obs">Salvar observações</button>
    </section>

    ${hist.length ? `<section class="card">
      <h2>Histórico de graduação</h2>
      <ul class="hist">${hist.map((h) => `<li>${beltHtml(beltById(h.faixaId), 0, 10)} <span>${esc(beltById(h.faixaId).nome)}</span> <span class="muted small">${fmtData(h.data)}</span></li>`).join('')}</ul>
    </section>` : ''}

    <div class="row-actions">
      <button class="btn ghost" id="editar-aluno">Editar dados</button>
      <button class="btn ghost danger-text" id="excluir-aluno">Apagar aluno</button>
    </div>
  </main>${tabbar('alunos')}`;
}

const SECOES_PLANO = [
  ['aquecimento', 'Aquecimento'],
  ['tecnica', 'Técnica'],
  ['drills', 'Drills / repetição'],
  ['especifico', 'Treino específico'],
  ['rola', 'Rola'],
  ['observacoes', 'Observações'],
];

// Abas dentro do plano de aula (ex.: níveis Iniciante / Avançado).
// A primeira aba é o próprio plano (nome em nomeAba, padrão "Geral"); as outras ficam em p.abas.
const ABA_PRINCIPAL = 'principal';
const abasDoPlano = (p) => [{ id: ABA_PRINCIPAL, nome: p.nomeAba || 'Geral' }, ...(p.abas || [])];
const abaAtual = (p) => (abasDoPlano(p).some((a) => a.id === ui.abas[p.id]) ? ui.abas[p.id] : ABA_PRINCIPAL);
const conteudoAba = (p, abaId) => (abaId === ABA_PRINCIPAL ? p : (p.abas || []).find((a) => a.id === abaId) || {});

// Planos de aula organizados por mês → semanas.
// O "mês" é um documento na coleção planos com tipo 'mes' (tema do mês e resumo de cada semana).
// Cada turma (Kids 1, Kids 2, Adulto) tem seus próprios meses e planos.
const TURMAS = [
  { id: 'kids1', nome: 'Kids 1' },
  { id: 'kids2', nome: 'Kids 2' },
  { id: 'adulto', nome: 'Adulto' },
];
const turmaValida = (t) => (TURMAS.some((x) => x.id === t) ? t : null);
const nomeTurma = (t) => TURMAS.find((x) => x.id === t)?.nome || '';
// Planos antigos guardavam a turma como texto livre: deduz a turma a partir dele.
function turmaDe(p) {
  if (turmaValida(p.turmaId)) return p.turmaId;
  const t = (p.turma || '').toLowerCase();
  if (/(kids|infantil)\s*2/.test(t)) return 'kids2';
  if (/kids|infantil|crian/.test(t)) return 'kids1';
  return 'adulto';
}
function escolherTurma(t) {
  ui.turma = t;
  localStorage.setItem('wisebjj:turma', t);
}
const aulas = (t) => data.planos.filter((p) => !p.tipo && (!t || turmaDe(p) === t));
// Lembrete para os professores (um só, aparece no topo de Planos de aula). Fica na coleção planos, com tipo 'recado'.
const recadoDoc = () => data.planos.find((p) => p.tipo === 'recado');
const docsMes = (t) => data.planos.filter((p) => p.tipo === 'mes' && turmaDe(p) === t);
const docDoMes = (t, ym) => docsMes(t).find((m) => m.mes === ym);
const mesAtual = () => hojeISO().slice(0, 7);
function nomeMes(ym) {
  const [y, m] = ym.split('-').map(Number);
  const n = new Date(y, m - 1, 1).toLocaleDateString('pt-BR', { month: 'long' });
  return `${n[0].toUpperCase()}${n.slice(1)} de ${y}`;
}
// Semanas do mês de segunda a domingo (a primeira e a última podem ser mais curtas).
// Semanas de aula: só de segunda a sexta (sábado e domingo não contam).
// - ini/fim: dias úteis mostrados (ex.: 14 a 18).
// - de/ate: faixa usada para achar os planos (inclui o fim de semana, para nenhum plano sumir).
// - chave: número da semana de segunda a domingo, onde o resumo "O que foi feito" fica guardado
//   (o mesmo de antes, para os resumos já escritos continuarem no lugar).
function semanasDoMes(ym) {
  const [y, m] = ym.split('-').map(Number);
  const ultimo = new Date(y, m, 0).getDate();
  const blocos = [];
  let ini = 1;
  for (let d = 1; d <= ultimo; d++) {
    if (d === ultimo || new Date(y, m - 1, d).getDay() === 0) {
      blocos.push({ chave: blocos.length + 1, de: ini, ate: d });
      ini = d + 1;
    }
  }
  const util = (d) => { const w = new Date(y, m - 1, d).getDay(); return w >= 1 && w <= 5; };
  const semanas = [];
  for (const b of blocos) {
    const dias = [];
    for (let d = b.de; d <= b.ate; d++) if (util(d)) dias.push(d);
    if (!dias.length) {
      // Bloco só de fim de semana (início ou fim do mês): junta à semana vizinha.
      // (no início do mês, a primeira semana útil já começa a procurar no dia 1).
      if (semanas.length) semanas.at(-1).ate = b.ate;
      continue;
    }
    semanas.push({ n: semanas.length + 1, ini: dias[0], fim: dias.at(-1), de: semanas.length ? b.de : 1, ate: b.ate, chave: b.chave });
  }
  return semanas;
}
const diaISO = (ym, d) => `${ym}-${String(d).padStart(2, '0')}`;
const DIAS = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
const diaSemana = (iso) => { const [y, m, d] = iso.split('-').map(Number); return DIAS[new Date(y, m - 1, d).getDay()]; };

function mesesExistentes(t) {
  const set = new Set(docsMes(t).map((m) => m.mes));
  aulas(t).forEach((p) => p.data && set.add(p.data.slice(0, 7)));
  return [...set].sort().reverse();
}

const abasTurma = (ativa) => `<nav class="segmented" aria-label="Turmas">
  ${TURMAS.map((t) => `<a href="#/planos/${t.id}" class="${t.id === ativa ? 'active' : ''}">${t.nome}</a>`).join('')}
</nav>`;

function telaPlanos(turmaParam) {
  const t = turmaValida(turmaParam) || ui.turma;
  escolherTurma(t);
  const meses = mesesExistentes(t);
  const atual = mesAtual();
  return `${header('Planos de aula')}
  <main class="content">
    ${abasTurma(t)}
    ${recadoHtml()}
    ${meses.length ? `<div class="list">${meses.map((ym) => {
      const doc = docDoMes(t, ym);
      const qtd = aulas(t).filter((p) => p.data?.startsWith(ym)).length;
      return `<a class="row" href="#/mes/${t}/${ym}">
        <div class="row-main">
          ${ym === atual ? '<span class="date-chip today">Mês atual</span>' : ''}
          <strong>${nomeMes(ym)}</strong>
          ${doc?.tema ? `<span class="muted small clamp">${esc(doc.tema)}</span>` : ''}
          <span class="muted small">${qtd} plano${qtd === 1 ? '' : 's'} de aula</span>
        </div>
        <span class="chev">›</span>
      </a>`;
    }).join('')}</div>`
      : `<p class="muted empty">Nenhum mês criado no ${nomeTurma(t)} ainda. Toque em + para criar o primeiro mês e organizar as aulas por semana.</p>`}
  </main>
  <button class="fab" id="add-mes" aria-label="Novo mês">+</button>
  ${tabbar('planos')}`;
}

function recadoHtml() {
  const r = recadoDoc();
  return `<section class="card recado">
    <div class="card-head"><h2><label for="recado-texto">📌 Lembrete para os professores</label></h2><span class="salvo-status" id="st-recado-texto"></span></div>
    <textarea class="secao-texto" id="recado-texto" rows="1" data-tipo="recado" placeholder="Toque aqui para escrever um lembrete (ex.: graduação dia 20, trazer as fichas…)">${esc(r?.texto || '')}</textarea>
    ${r?.texto ? `<p class="muted small recado-quem">Atualizado por ${esc(r.autor || '—')} em ${fmtQuando(r.atualizadoEm)}</p>` : ''}
  </section>`;
}

function telaMes(t, ym) {
  if (!turmaValida(t) || !/^\d{4}-\d{2}$/.test(ym || '')) return telaPlanos();
  escolherTurma(t);
  const doc = docDoMes(t, ym);
  const hoje = hojeISO();
  const doMes = aulas(t).filter((p) => p.data?.startsWith(ym)).sort((a, b) => a.data.localeCompare(b.data) || (a.criadoEm || 0) - (b.criadoEm || 0));
  const [, mm] = ym.split('-');
  return `${header(`${nomeTurma(t)} · ${nomeMes(ym)}`, `#/planos/${t}`)}
  <main class="content">
    <section class="card">
      <div class="card-head"><h2><label for="mes-tema">Tema do mês</label></h2><span class="salvo-status" id="st-mes-tema"></span></div>
      <textarea class="secao-texto" id="mes-tema" rows="1" data-tipo="mes" data-turma="${t}" data-mes="${ym}" data-campo="tema" placeholder="Toque aqui para escrever o tema ou objetivo do mês (ex.: guarda fechada, quedas…)">${esc(doc?.tema || '')}</textarea>
    </section>
    ${semanasDoMes(ym).map((w) => {
      const ini = diaISO(ym, w.ini);
      const de = diaISO(ym, w.de);
      const ate = diaISO(ym, w.ate);
      const daSemana = doMes.filter((p) => p.data >= de && p.data <= ate);
      // Resumo antigo de um início de mês que caía só no fim de semana aparece na 1ª semana.
      const resumo = doc?.semanas?.[w.chave] || (w.n === 1 && w.chave > 1 && doc?.semanas?.[1]) || '';
      const atual = hoje >= de && hoje <= ate;
      return `<section class="card semana ${atual ? 'atual' : ''}">
        <div class="card-head">
          <div><h2>Semana ${w.n}</h2><span class="muted small">${w.ini === w.fim ? '' : `${String(w.ini).padStart(2, '0')} a `}${String(w.fim).padStart(2, '0')}/${mm}${atual ? ' · <b class="tag">Esta semana</b>' : ''}</span></div>
          <span class="salvo-status" id="st-mes-sem-${w.chave}"></span>
        </div>
        <h3><label for="mes-sem-${w.chave}">O que foi feito</label></h3>
        <textarea class="secao-texto" id="mes-sem-${w.chave}" rows="1" data-tipo="mes" data-turma="${t}" data-mes="${ym}" data-campo="semanas.${w.chave}" placeholder="Toque aqui para anotar o que foi trabalhado nesta semana…">${esc(resumo)}</textarea>
        ${daSemana.length ? `<div class="list flush aulas">${daSemana.map((p) => `
          <a class="row" href="#/plano/${p.id}">
            <span class="date-chip ${p.data === hoje ? 'today' : ''}">${p.data === hoje ? 'Hoje' : `${diaSemana(p.data)} ${p.data.slice(8)}`}</span>
            <div class="row-main"><strong>${esc(p.titulo)}</strong>${p.abas?.length ? `<span class="muted small">${abasDoPlano(p).map((a) => esc(a.nome)).join(' · ')}</span>` : ''}</div>
            <span class="chev">›</span>
          </a>`).join('')}</div>` : ''}
        <button class="btn ghost full" data-add-aula="${atual ? hoje : ini}">+ Plano de aula</button>
      </section>`;
    }).join('')}
    ${doc ? '<div class="row-actions"><button class="btn ghost danger-text" id="excluir-mes">Apagar mês</button></div>' : ''}
  </main>${tabbar('planos')}`;
}

function formMes(t) {
  openModal(`
    <h2>Novo mês · ${nomeTurma(t)}</h2>
    <form id="f-mes" class="form">
      <label>Mês<input type="month" name="mes" required value="${mesAtual()}"></label>
      <label>Tema do mês (opcional)<textarea name="tema" rows="2" placeholder="Ex.: Guarda fechada e raspagens"></textarea></label>
      <div class="sheet-actions">
        <button type="button" class="btn ghost" data-close>Cancelar</button>
        <button class="btn" type="submit">Criar</button>
      </div>
    </form>`, (s) => {
    $('#f-mes', s).onsubmit = async (e) => {
      e.preventDefault();
      const f = Object.fromEntries(new FormData(e.target));
      closeModal();
      const ym = f.mes;
      const doc = docDoMes(t, ym);
      if (doc) {
        if (f.tema.trim()) await salvar(store.update('planos', doc.id, { tema: f.tema.trim() }));
      } else {
        await salvar(store.add('planos', { tipo: 'mes', turmaId: t, mes: ym, tema: f.tema.trim(), semanas: {} }), `${nomeMes(ym)} criado`);
      }
      location.hash = `#/mes/${t}/${ym}`;
    };
  });
}

// Garante que o mês tem seu documento (para guardar tema e resumos) e devolve o id.
async function garantirDocMes(t, ym) {
  const doc = docDoMes(t, ym);
  if (doc) return doc.id;
  return store.add('planos', { tipo: 'mes', turmaId: t, mes: ym, tema: '', semanas: {} });
}

function formTexto(titulo, valor, placeholder, onSave) {
  openModal(`
    <h2>${esc(titulo)}</h2>
    <form id="f-texto" class="form">
      <textarea name="texto" rows="6" placeholder="${esc(placeholder)}">${esc(valor)}</textarea>
      <div class="sheet-actions">
        <button type="button" class="btn ghost" data-close>Cancelar</button>
        <button class="btn" type="submit">Salvar</button>
      </div>
    </form>`, (s) => {
    $('#f-texto', s).onsubmit = (e) => {
      e.preventDefault();
      const texto = new FormData(e.target).get('texto').trim();
      closeModal();
      onSave(texto);
    };
  });
}

function telaPlano(id) {
  const p = aulas().find((x) => x.id === id);
  if (!p) return `${header('Plano de aula', '#/planos')}<main class="content"><p class="muted empty">Plano não encontrado.</p></main>${tabbar('planos')}`;
  const abas = abasDoPlano(p);
  const atual = abaAtual(p);
  midia.aba = atual;
  midia.nomeAba = abas.length > 1 ? abas.find((a) => a.id === atual).nome : '';
  const c = conteudoAba(p, atual);
  return `${header('Plano de aula', p.data ? `#/mes/${turmaDe(p)}/${p.data.slice(0, 7)}` : '#/planos')}
  <main class="content">
    <section class="card tocavel-card" id="cabecalho-plano">
      <div class="card-head">
        <span class="date-chip">${diaSemana(p.data)} · ${fmtData(p.data)}</span>
        <span class="edit-btn" aria-hidden="true">✎ Editar</span>
      </div>
      <h2 class="plano-titulo">${esc(p.titulo)}</h2>
      <p class="muted">Turma: ${nomeTurma(turmaDe(p))}</p>
    </section>
    <nav class="abas-plano" aria-label="Abas do plano">
      ${abas.map((a) => `<button class="aba ${a.id === atual ? 'active' : ''}" data-aba="${a.id}">${esc(a.nome)}</button>`).join('')}
      <button class="aba nova" id="nova-aba">+ Aba</button>
    </nav>
    ${SECOES_PLANO.map(([k, nome]) => `<section class="card secao-card">
      <div class="card-head"><h3><label for="sec-${k}">${nome}</label></h3><span class="salvo-status" id="st-sec-${k}"></span></div>
      <textarea class="secao-texto" id="sec-${k}" rows="1" data-plano-id="${p.id}" data-aba="${atual}" data-secao="${k}" placeholder="Toque aqui para escrever…">${esc(c[k] || '')}</textarea>
    </section>`).join('')}
    <section class="card" id="midias"></section>
    <p class="muted small center">Atualizado por ${esc(p.autor || '—')} em ${fmtQuando(p.atualizadoEm)}</p>
    <div class="row-actions">
      ${abas.length > 1 ? '<button class="btn ghost" id="renomear-aba">Renomear aba</button>' : ''}
      ${atual !== ABA_PRINCIPAL ? '<button class="btn ghost danger-text" id="apagar-aba">Apagar aba</button>' : ''}
      <button class="btn ghost" id="duplicar-plano">Duplicar</button>
      <button class="btn ghost danger-text" id="excluir-plano">Apagar plano</button>
    </div>
  </main>${tabbar('planos')}`;
}

// ---------- posições (com vídeo) e fotos do plano ----------
// Coleção "midias":
//  - posição: {planoId, tipo:'posicao', nome, detalhes, video?: {url, original?, poster?, link?}}
//  - foto:    {planoId, tipo:'foto', dados (JPEG reduzido), legenda}
// Vídeos enviados do celular vão para o Cloudinary (gratuito); também aceita link do YouTube/Drive.
const midia = { planoId: null, itens: null, erro: null, unsub: null, aba: 'principal', nomeAba: '' };
const videoConfigurado = () => !!(cloudinaryConfig.cloudName && cloudinaryConfig.uploadPreset);
const LIMITE_VIDEO = 100 * 1024 * 1024; // limite do plano gratuito do Cloudinary

function assinarMidias(planoId) {
  if (midia.planoId === planoId) return;
  midia.unsub?.();
  Object.assign(midia, { planoId, itens: null, erro: null });
  midia.unsub = store.subscribeWhere('midias', 'planoId', planoId, (rows, err) => {
    if (midia.planoId !== planoId) return;
    midia.itens = rows || [];
    midia.erro = err || null;
    renderMidias();
  });
}
// Mídias da primeira aba não levam abaId (assim as antigas continuam nela).
const abaDaMidia = () => (midia.aba && midia.aba !== ABA_PRINCIPAL ? { abaId: midia.aba } : {});
function pararMidias() {
  midia.unsub?.();
  Object.assign(midia, { planoId: null, itens: null, erro: null, unsub: null });
}

function embedVideo(url) {
  try {
    const u = new URL(url);
    const h = u.hostname.replace(/^(www|m)\./, '');
    let id = null;
    if (h === 'youtu.be') id = u.pathname.slice(1).split('/')[0];
    else if (h.endsWith('youtube.com')) {
      id = u.searchParams.get('v');
      if (!id) { const m = u.pathname.match(/\/(shorts|embed|live)\/([\w-]+)/); if (m) id = m[2]; }
    }
    if (id && /^[\w-]{6,20}$/.test(id)) return `https://www.youtube-nocookie.com/embed/${id}?autoplay=1`;
    if (h === 'drive.google.com') { const m = u.pathname.match(/\/file\/d\/([\w-]+)/); if (m) return `https://drive.google.com/file/d/${m[1]}/preview`; }
  } catch {}
  return null;
}
const linkValido = (url) => { try { return ['http:', 'https:'].includes(new URL(url).protocol); } catch { return false; } };

function midiasHtml() {
  if (midia.erro) {
    return `<div class="card-head"><h2>Posições e vídeos</h2></div>${midia.erro.code === 'permission-denied'
      ? '<p class="warn">Para usar posições, vídeos e fotos, a administradora precisa publicar as regras novas no Firebase (passo a passo no GUIA).</p>'
      : '<p class="muted">Não foi possível carregar. Verifique a internet.</p>'}`;
  }
  if (!midia.itens) return '<div class="card-head"><h2>Posições e vídeos</h2></div><p class="muted small">Carregando…</p>';
  const itens = [...midia.itens].filter((m) => (m.abaId || ABA_PRINCIPAL) === midia.aba).sort((a, b) => (a.criadoEm || 0) - (b.criadoEm || 0));
  const posicoes = itens.filter((m) => m.tipo === 'posicao');
  const fotos = itens.filter((m) => m.tipo === 'foto');
  return `<div class="card-head"><h2>Posições e vídeos${midia.nomeAba ? ` · ${esc(midia.nomeAba)}` : ''}</h2></div>
    ${posicoes.length ? posicoes.map((m) => `<div class="posicao">
      <div class="pos-head">
        <strong>${esc(m.nome)}</strong>
        <span class="video-acoes">
          <button class="mini" data-edit-pos="${m.id}" aria-label="Editar posição">✎</button>
          <button class="mini danger" data-del-pos="${m.id}" aria-label="Apagar posição">✕</button>
        </span>
      </div>
      ${m.detalhes ? `<p class="pos-detalhes">${nl2br(m.detalhes)}</p>` : ''}
      ${m.video ? `<button class="btn play-btn" data-play="${m.id}">▶ Ver vídeo</button>` : '<span class="muted small">Sem vídeo</span>'}
    </div>`).join('') : '<p class="muted small">Adicione as posições da aula com os detalhes e o vídeo de cada uma.</p>'}
    ${fotos.length ? `<h3 class="fotos-titulo">Fotos</h3><div class="fotos-grid">${fotos.map((f) => `<button class="foto-thumb" data-foto="${f.id}" aria-label="Abrir foto ${esc(f.legenda)}"><img src="${f.dados}" alt="${esc(f.legenda || 'Foto')}" loading="lazy"></button>`).join('')}</div>` : ''}
    <div class="midia-botoes">
      <button class="btn small-btn" id="add-posicao">+ Posição</button>
      <label class="btn ghost small-btn">+ Foto<input type="file" accept="image/*" multiple id="input-foto" hidden></label>
    </div>`;
}

function renderMidias() {
  const el = $('#midias');
  if (!el) return;
  el.innerHTML = midiasHtml();
  midia.abaDesenhada = midia.aba;
  bindMidias(el);
}

function carregarImagem(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => { URL.revokeObjectURL(url); resolve(img); };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('imagem')); };
    img.src = url;
  });
}
// Reduz a foto para caber no Firestore (cada documento aceita até 1 MB).
async function comprimirFoto(file) {
  const img = await carregarImagem(file);
  let max = 1280;
  let q = 0.75;
  for (let i = 0; i < 10; i++) {
    const escala = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
    const c = document.createElement('canvas');
    c.width = Math.round(img.naturalWidth * escala);
    c.height = Math.round(img.naturalHeight * escala);
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    const dados = c.toDataURL('image/jpeg', q);
    if (dados.length < 700000) return dados;
    q -= 0.1;
    if (q < 0.45) { max = Math.round(max * 0.8); q = 0.7; }
  }
  throw new Error('grande');
}

// Envia o vídeo para o Cloudinary, mostrando o progresso.
function enviarVideo(file, onProgresso) {
  return new Promise((resolve, reject) => {
    const fd = new FormData();
    fd.append('file', file);
    fd.append('upload_preset', cloudinaryConfig.uploadPreset);
    const xhr = new XMLHttpRequest();
    xhr.open('POST', `https://api.cloudinary.com/v1_1/${encodeURIComponent(cloudinaryConfig.cloudName)}/video/upload`);
    xhr.upload.onprogress = (e) => e.lengthComputable && onProgresso(e.loaded / e.total);
    xhr.onload = () => {
      let r = null;
      try { r = JSON.parse(xhr.responseText); } catch {}
      if (xhr.status < 300 && r?.secure_url) resolve(r);
      else reject(new Error(r?.error?.message || `Erro ${xhr.status}`));
    };
    xhr.onerror = () => reject(new Error('rede'));
    xhr.send(fd);
  });
}
// Versão em MP4 (toca em iPhone e Android) e uma imagem de capa.
function videoDoCloudinary(r) {
  const base = r.secure_url;
  const semExt = base.replace(/\.[^./]+$/, '');
  return {
    url: `${semExt.replace('/video/upload/', '/video/upload/q_auto,vc_auto/')}.mp4`,
    original: base,
    poster: `${semExt.replace('/video/upload/', '/video/upload/so_1/')}.jpg`,
  };
}

async function apagarMidiasDoPlano(planoId) {
  try {
    const itens = await store.listWhere('midias', 'planoId', planoId);
    await Promise.all(itens.map((m) => store.remove('midias', m.id)));
  } catch (e) { console.error(e); }
}

function formPosicao(planoId, pos) {
  const temVideo = !!pos?.video;
  openModal(`
    <h2>${pos ? 'Editar posição' : 'Nova posição'}</h2>
    <form id="f-pos" class="form">
      <label>Posição<input name="nome" required value="${esc(pos?.nome)}" placeholder="Ex.: Armlock da guarda fechada"></label>
      <label>Detalhes da posição<textarea name="detalhes" rows="4" placeholder="Ex.: Quebrar a postura, pé no quadril, girar 90°, joelhos fechados…">${esc(pos?.detalhes)}</textarea></label>
      <div class="video-escolha">
        <span class="label-like">Vídeo</span>
        ${temVideo ? `<p class="small">✅ Esta posição já tem vídeo. Escolha outro para trocar.</p>
          <label class="check"><input type="checkbox" name="removerVideo"> Remover o vídeo</label>` : ''}
        ${videoConfigurado()
          ? `<label class="btn ghost full file-btn">🎥 Gravar ou escolher da galeria<input type="file" accept="video/*" name="arquivo" hidden></label>
             <span class="muted small" id="nome-arquivo"></span>`
          : '<p class="muted small">Envio de vídeo do celular ainda não configurado (veja o GUIA, Parte 6). Por enquanto, dá para colar um link.</p>'}
        <label class="small muted">ou cole um link do YouTube / Google Drive<input name="link" type="url" autocapitalize="off" placeholder="https://…" value="${esc(pos?.video?.link || '')}"></label>
      </div>
      <div class="upload-progress" hidden><div class="progress"><span style="width:0%"></span></div><p class="muted small center">Enviando vídeo… <b>0%</b></p></div>
      <div class="sheet-actions">
        <button type="button" class="btn ghost" data-close>Cancelar</button>
        <button class="btn" type="submit">Salvar</button>
      </div>
    </form>`, (s) => {
    const arqInput = $('input[name=arquivo]', s);
    arqInput?.addEventListener('change', () => {
      const f = arqInput.files[0];
      $('#nome-arquivo', s).textContent = f ? `${f.name || 'vídeo'} · ${(f.size / 1048576).toFixed(1)} MB` : '';
    });
    $('#f-pos', s).onsubmit = async (e) => {
      e.preventDefault();
      const form = e.target;
      const nome = form.nome.value.trim();
      const detalhes = form.detalhes.value.trim();
      const link = form.link.value.trim();
      const arquivo = arqInput?.files[0];
      const dados = { nome, detalhes };
      if (link && !linkValido(link)) { toast('Link inválido. Copie o link completo do vídeo.'); return; }
      if (arquivo) {
        if (arquivo.size > LIMITE_VIDEO) { toast('Vídeo muito grande (máx. 100 MB). Corte o vídeo na galeria e tente de novo.'); return; }
        const barra = $('.upload-progress', s);
        barra.hidden = false;
        s.querySelectorAll('button').forEach((b) => (b.disabled = true));
        try {
          const r = await enviarVideo(arquivo, (p) => {
            $('.upload-progress .progress span', s).style.width = `${Math.round(p * 100)}%`;
            $('.upload-progress b', s).textContent = `${Math.round(p * 100)}%`;
          });
          dados.video = videoDoCloudinary(r);
        } catch (err) {
          console.error(err);
          barra.hidden = true;
          s.querySelectorAll('button').forEach((b) => (b.disabled = false));
          toast('Não foi possível enviar o vídeo. Verifique a internet e tente de novo.');
          return;
        }
      } else if (link && link !== pos?.video?.link) {
        dados.video = { link, url: link };
      } else if (form.removerVideo?.checked) {
        dados.video = null;
      }
      closeModal();
      // Remover o vídeo: pergunta antes. Se cancelar, salva o resto e mantém o vídeo.
      if (dados.video === null && !(await confirmar('Apagar o vídeo?', `O vídeo da posição "${nome || pos?.nome || ''}" será apagado para todos os professores.`))) delete dados.video;
      if (pos) salvar(store.update('midias', pos.id, dados), 'Posição salva');
      else salvar(store.add('midias', { planoId, tipo: 'posicao', ...abaDaMidia(), ...dados }), 'Posição adicionada');
    };
  });
}

function verVideo(pos) {
  const v = pos.video;
  const emb = v.link ? embedVideo(v.link) : null;
  let player;
  if (emb) player = `<div class="video-frame"><iframe src="${esc(emb)}" title="${esc(pos.nome)}" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen></iframe></div>`;
  else if (v.link) player = `<p class="muted">Este vídeo abre no aplicativo de origem.</p><a class="btn full" href="${esc(v.link)}" target="_blank" rel="noopener">Abrir vídeo</a>`;
  else player = `<video class="video-player" controls playsinline autoplay ${v.poster ? `poster="${esc(v.poster)}"` : ''}>
      <source src="${esc(v.url)}" type="video/mp4">
      ${v.original ? `<source src="${esc(v.original)}">` : ''}
    </video>`;
  openModal(`
    <h2>${esc(pos.nome)}</h2>
    ${player}
    ${pos.detalhes ? `<p class="pos-detalhes">${nl2br(pos.detalhes)}</p>` : ''}
    <div class="sheet-actions"><button class="btn" data-close>Fechar</button></div>`);
}

function verFoto(f) {
  openModal(`
    <img class="foto-grande" src="${f.dados}" alt="${esc(f.legenda || 'Foto')}">
    ${f.legenda ? `<p>${esc(f.legenda)}</p>` : ''}
    <p class="muted small">Enviada por ${esc(f.autor || '—')} · ${fmtQuando(f.criadoEm)}</p>
    <div class="sheet-actions">
      <button class="btn ghost danger-text" id="del-foto">Apagar</button>
      <button class="btn ghost" id="legenda-foto">Legenda</button>
      <button class="btn" data-close>Fechar</button>
    </div>`, (s) => {
    $('#del-foto', s).onclick = async () => {
      closeModal();
      if (await confirmar('Apagar foto?', f.legenda || 'Esta foto será apagada para todos os professores.')) salvar(store.remove('midias', f.id), 'Foto apagada');
    };
    $('#legenda-foto', s).onclick = () => formTexto('Legenda da foto', f.legenda || '', 'Ex.: Pegada para o armlock', (legenda) => salvar(store.update('midias', f.id, { legenda })));
  });
}

function bindMidias(el) {
  const planoId = midia.planoId;
  const achar = (id) => midia.itens?.find((m) => m.id === id);
  $('#add-posicao', el)?.addEventListener('click', () => formPosicao(planoId));
  el.querySelectorAll('[data-play]').forEach((b) => (b.onclick = () => { const m = achar(b.dataset.play); if (m?.video) verVideo(m); }));
  el.querySelectorAll('[data-edit-pos]').forEach((b) => (b.onclick = () => { const m = achar(b.dataset.editPos); if (m) formPosicao(planoId, m); }));
  el.querySelectorAll('[data-del-pos]').forEach((b) => (b.onclick = async () => {
    const m = achar(b.dataset.delPos);
    if (m && await confirmar('Apagar posição?', `${m.nome}${m.video ? ' (com o vídeo)' : ''}`)) salvar(store.remove('midias', m.id), 'Posição apagada');
  }));
  $('#input-foto', el)?.addEventListener('change', async (e) => {
    const arquivos = [...e.target.files];
    e.target.value = '';
    for (const [i, arq] of arquivos.entries()) {
      toast(arquivos.length > 1 ? `Enviando foto ${i + 1} de ${arquivos.length}…` : 'Enviando foto…');
      try {
        const dados = await comprimirFoto(arq);
        await store.add('midias', { planoId, tipo: 'foto', ...abaDaMidia(), dados, legenda: '' });
      } catch (err) {
        console.error(err);
        toast(err?.code === 'permission-denied' ? 'Sem permissão para salvar fotos ainda.' : 'Não foi possível enviar esta foto.');
        return;
      }
    }
    toast(arquivos.length > 1 ? 'Fotos adicionadas' : 'Foto adicionada');
  });
  el.querySelectorAll('[data-foto]').forEach((b) => (b.onclick = () => { const f = achar(b.dataset.foto); if (f) verFoto(f); }));
}

function telaLogin() {
  return `<main class="login">
    <div class="login-card">
      <img src="assets/logo-wise-bjj.png" alt="Wise BJJ" class="login-logo">
      <p class="tagline">GRADUAÇÃO E PLANOS DE AULA</p>
      <form id="form-login">
        <input id="l-nome" type="text" placeholder="Seu nome" autocomplete="name" hidden>
        <input id="l-email" type="email" placeholder="Seu e-mail" autocomplete="email" required>
        <input id="l-senha" type="password" placeholder="Senha" autocomplete="current-password" minlength="6" required>
        <button class="btn full big" type="submit" id="l-btn">Entrar</button>
      </form>
      <button class="link" id="l-toggle">Primeira vez? Criar conta</button>
      <button class="link" id="l-reset">Esqueci a senha</button>
      <p class="muted small" id="l-msg"></p>
    </div>
  </main>`;
}

// ---------- formulários ----------
function formAluno(aluno, faixaPadrao) {
  const a = aluno || { faixaId: faixaPadrao || 'branca', graus: 0 };
  openModal(`
    <h2>${aluno ? 'Editar aluno' : 'Novo aluno'}</h2>
    <form id="f-aluno" class="form">
      <label>Nome<input name="nome" required value="${esc(a.nome)}" autocomplete="off"></label>
      <label>Faixa<select name="faixaId">${BELTS.map((b) => `<option value="${b.id}" ${b.id === a.faixaId ? 'selected' : ''}>${esc(b.nome)}</option>`).join('')}</select></label>
      <label>Graus<select name="graus">${[0, 1, 2, 3, 4].map((g) => `<option value="${g}" ${g === (a.graus || 0) ? 'selected' : ''}>${g}</option>`).join('')}</select></label>
      <label>Data de nascimento (opcional)<input type="date" name="nascimento" value="${esc(a.nascimento)}"></label>
      ${aluno ? '' : '<label>Observações (opcional)<textarea name="observacoes" rows="3"></textarea></label>'}
      <div class="sheet-actions">
        <button type="button" class="btn ghost" data-close>Cancelar</button>
        <button class="btn" type="submit">Salvar</button>
      </div>
    </form>`, (s) => {
    $('#f-aluno', s).onsubmit = async (e) => {
      e.preventDefault();
      const f = Object.fromEntries(new FormData(e.target));
      const dados = { nome: f.nome.trim(), faixaId: f.faixaId, graus: Number(f.graus), nascimento: f.nascimento || '' };
      closeModal();
      if (aluno) {
        await salvar(store.update('alunos', aluno.id, dados), 'Aluno atualizado');
      } else {
        dados.observacoes = f.observacoes || '';
        dados.concluidos = {};
        dados.historico = [{ faixaId: dados.faixaId, data: hojeISO() }];
        await salvar(store.add('alunos', dados), 'Aluno cadastrado');
      }
    };
  });
}

function formPlano(plano, copia, dataPadrao, turmaPadrao) {
  const p = plano || { data: dataPadrao || hojeISO() };
  const turmaAtual = plano ? turmaDe(plano) : turmaPadrao || ui.turma;
  openModal(`
    <h2>${plano && !copia ? 'Editar plano de aula' : 'Novo plano de aula'}</h2>
    <form id="f-plano" class="form">
      <label>Título<input name="titulo" required value="${esc(p.titulo)}" placeholder="Ex.: Passagem de guarda – toreando"></label>
      <div class="two">
        <label>Data<input type="date" name="data" required value="${esc(copia ? hojeISO() : p.data)}"></label>
        <label>Turma<select name="turmaId">${TURMAS.map((t) => `<option value="${t.id}" ${t.id === turmaAtual ? 'selected' : ''}>${t.nome}</option>`).join('')}</select></label>
      </div>
      <div class="sheet-actions">
        <button type="button" class="btn ghost" data-close>Cancelar</button>
        <button class="btn" type="submit">Salvar</button>
      </div>
    </form>`, (s) => {
    $('#f-plano', s).onsubmit = async (e) => {
      e.preventDefault();
      const f = Object.fromEntries(new FormData(e.target));
      f.turma = nomeTurma(f.turmaId);
      if (copia && plano) {
        // Duplicar: leva junto o texto de todas as partes e as abas.
        SECOES_PLANO.forEach(([k]) => { if (plano[k]) f[k] = plano[k]; });
        if (plano.abas?.length) { f.abas = plano.abas; f.nomeAba = plano.nomeAba || 'Geral'; }
      }
      closeModal();
      if (plano && !copia) {
        await salvar(store.update('planos', plano.id, f), 'Plano salvo');
      } else {
        try {
          const id = await store.add('planos', f);
          toast('Plano criado. Toque em cada parte para escrever.');
          location.hash = `#/plano/${id}`;
        } catch (err) { salvar(Promise.reject(err)); }
      }
    };
  });
}

function formRenomearAba(p, abaId) {
  const nomeAtual = abasDoPlano(p).find((a) => a.id === abaId)?.nome || '';
  openModal(`
    <h2>Renomear aba</h2>
    <form id="f-aba" class="form">
      <label>Nome da aba<input name="nome" required value="${esc(nomeAtual)}" placeholder="Ex.: Avançados" autocomplete="off"></label>
      <div class="sheet-actions">
        <button type="button" class="btn ghost" data-close>Cancelar</button>
        <button class="btn" type="submit">Salvar</button>
      </div>
    </form>`, (s) => {
    $('#f-aba', s).onsubmit = (e) => {
      e.preventDefault();
      const nome = new FormData(e.target).get('nome').trim() || nomeAtual;
      closeModal();
      const atual = aulas().find((x) => x.id === p.id) || p;
      if (abaId === ABA_PRINCIPAL) salvar(store.update('planos', p.id, { nomeAba: nome }), 'Aba renomeada');
      else salvar(store.update('planos', p.id, { abas: (atual.abas || []).map((a) => (a.id === abaId ? { ...a, nome } : a)) }), 'Aba renomeada');
    };
  });
}

// ---------- edição direta no plano de aula ----------
// Cada parte do plano é um campo sempre aberto: tocou, digita. Salva sozinho (1 s depois de parar
// de digitar e ao sair do campo). Enquanto alguém digita, a tela não é redesenhada.
const edicao = { timers: {}, renderPendente: false, saindo: false, timerSaida: null, dedoNaTela: false, renderAposToque: false };
// Se a tela fosse redesenhada no meio de um toque (ex.: ao salvar quando o campo perde o foco),
// o botão tocado sumiria e o toque se perderia. Então espera o dedo sair da tela.
document.addEventListener('pointerdown', () => { edicao.dedoNaTela = true; }, true);
const soltou = () => {
  edicao.dedoNaTela = false;
  if (edicao.renderAposToque) { edicao.renderAposToque = false; setTimeout(render, 0); }
};
document.addEventListener('pointerup', soltou, true);
document.addEventListener('pointercancel', soltou, true);
function crescer(ta) { ta.style.height = 'auto'; ta.style.height = `${ta.scrollHeight}px`; }
function statusSecao(ta, txt) { const el = document.getElementById(`st-${ta.id}`); if (el) el.textContent = txt; }
// O documento do mês é criado só uma vez, mesmo se dois salvamentos chegarem juntos.
const criandoMes = {};
function docMesId(t, ym) {
  const doc = docDoMes(t, ym);
  if (doc) return Promise.resolve(doc.id);
  return (criandoMes[`${t}/${ym}`] ||= garantirDocMes(t, ym).finally(() => setTimeout(() => delete criandoMes[`${t}/${ym}`], 3000)));
}
async function salvarSecao(ta) {
  clearTimeout(edicao.timers[ta.id]);
  const texto = ta.value;
  if (ta.dataset.ultimo === texto) return; // nada mudou desde o último salvamento
  ta.dataset.ultimo = texto;
  statusSecao(ta, 'Salvando…');
  try {
    if (ta.dataset.tipo === 'recado') {
      const id = recadoDoc()?.id || await (criandoMes.recado ||= store.add('planos', { tipo: 'recado', texto: '' }));
      await store.update('planos', id, { texto });
    } else if (ta.dataset.tipo === 'mes') {
      // Tema do mês ou "O que foi feito" de uma semana.
      const id = await docMesId(ta.dataset.turma, ta.dataset.mes);
      await store.update('planos', id, { [ta.dataset.campo]: texto });
    } else {
      // Uma parte do plano de aula (na aba aberta).
      const { planoId, aba, secao } = ta.dataset;
      const p = aulas().find((x) => x.id === planoId);
      if (!p) return;
      const patch = aba === ABA_PRINCIPAL
        ? { [secao]: texto }
        : { abas: (p.abas || []).map((a) => (a.id === aba ? { ...a, [secao]: texto } : a)) };
      await store.update('planos', planoId, patch);
    }
    statusSecao(ta, 'Salvo ✓');
  } catch (e) {
    delete ta.dataset.ultimo; // deixa tentar de novo
    statusSecao(ta, '');
    salvar(Promise.reject(e));
  }
}
function bindSecoes() {
  app.querySelectorAll('.secao-texto').forEach((ta) => {
    ta.dataset.ultimo = ta.value;
    crescer(ta);
    ta.addEventListener('input', () => {
      crescer(ta);
      statusSecao(ta, '');
      clearTimeout(edicao.timers[ta.id]);
      edicao.timers[ta.id] = setTimeout(() => salvarSecao(ta), 1000);
    });
    ta.addEventListener('blur', () => {
      // No celular o foco muda antes do toque terminar: espera um pouco antes de redesenhar,
      // para o campo ou botão tocado não sumir no meio do toque.
      edicao.saindo = true;
      clearTimeout(edicao.timerSaida);
      edicao.timerSaida = setTimeout(() => {
        edicao.saindo = false;
        if (edicao.renderPendente) { edicao.renderPendente = false; render(); }
      }, 450);
      salvarSecao(ta);
    });
  });
}
// App indo para segundo plano (trocou de app, bloqueou a tela): salva o que estiver digitado.
document.addEventListener('visibilitychange', () => {
  const ativo = document.activeElement;
  if (document.hidden && ativo?.classList?.contains('secao-texto')) salvarSecao(ativo);
});
function sairDaEdicao() {
  const ativo = document.activeElement;
  if (ativo?.classList?.contains('secao-texto')) { salvarSecao(ativo); ativo.blur(); }
}

function formNovaAba(p) {
  const atual = abaAtual(p);
  openModal(`
    <h2>Nova aba</h2>
    <p class="muted small">Use abas para separar os níveis dentro deste plano (ex.: Iniciantes, Avançados).</p>
    <form id="f-nova-aba" class="form">
      <label>Nome da aba<input name="nome" required placeholder="Ex.: Avançados" autocomplete="off"></label>
      ${!p.abas?.length ? `<label>Nome da aba que já existe<input name="nomeAba" value="${esc(p.nomeAba || 'Geral')}" placeholder="Ex.: Iniciantes"></label>` : ''}
      <label class="check"><input type="checkbox" name="copiar"> Começar com o texto da aba "${esc(abasDoPlano(p).find((a) => a.id === atual).nome)}"</label>
      <div class="sheet-actions">
        <button type="button" class="btn ghost" data-close>Cancelar</button>
        <button class="btn" type="submit">Criar aba</button>
      </div>
    </form>`, (s) => {
    $('#f-nova-aba', s).onsubmit = (e) => {
      e.preventDefault();
      const f = Object.fromEntries(new FormData(e.target));
      const id = 'a' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
      const nova = { id, nome: f.nome.trim() || 'Nova aba' };
      if (f.copiar) { const c = conteudoAba(p, atual); SECOES_PLANO.forEach(([k]) => { if (c[k]) nova[k] = c[k]; }); }
      const patch = { abas: [...(p.abas || []), nova] };
      if ('nomeAba' in f) patch.nomeAba = f.nomeAba.trim() || 'Geral';
      closeModal();
      ui.abas[p.id] = id;
      salvar(store.update('planos', p.id, patch), 'Aba criada');
    };
  });
}

function formRequisito(r) {
  openModal(`
    <h2>Editar requisito</h2>
    <form id="f-req" class="form">
      <textarea name="texto" rows="4" required>${esc(r.texto)}</textarea>
      <div class="sheet-actions">
        <button type="button" class="btn ghost" data-close>Cancelar</button>
        <button class="btn" type="submit">Salvar</button>
      </div>
    </form>`, (s) => {
    $('#f-req', s).onsubmit = (e) => {
      e.preventDefault();
      const texto = new FormData(e.target).get('texto').trim();
      closeModal();
      if (texto) salvar(store.update('requisitos', r.id, { texto }));
    };
  });
}

function formPromover(a) {
  const prox = nextBelt(a.faixaId);
  const p = progresso(a);
  openModal(`
    <h2>Graduar ${esc(a.nome)}</h2>
    ${p.total && p.pct < 100 ? `<p class="warn">Atenção: ${p.total - p.feitos} requisito(s) ainda não marcado(s).</p>` : ''}
    <form id="f-prom" class="form">
      <label>Nova faixa<select name="faixaId">${BELTS.slice(beltIndex(a.faixaId) + 1).map((b) => `<option value="${b.id}" ${b.id === prox.id ? 'selected' : ''}>${esc(b.nome)}</option>`).join('')}</select></label>
      <label>Data da graduação<input type="date" name="data" value="${hojeISO()}" required></label>
      <p class="muted small">Os graus voltam para zero. Para alunos que chegam aos 16 anos, escolha a faixa adulta correspondente.</p>
      <div class="sheet-actions">
        <button type="button" class="btn ghost" data-close>Cancelar</button>
        <button class="btn" type="submit">Graduar</button>
      </div>
    </form>`, (s) => {
    $('#f-prom', s).onsubmit = (e) => {
      e.preventDefault();
      const f = Object.fromEntries(new FormData(e.target));
      closeModal();
      const historico = [...(a.historico || []), { faixaId: f.faixaId, data: f.data }];
      salvar(store.update('alunos', a.id, { faixaId: f.faixaId, graus: 0, historico }), `Parabéns! Agora é faixa ${beltById(f.faixaId).nome}`);
    };
  });
}

function menuConta() {
  openModal(`
    <h2>Conta</h2>
    <p class="muted">Conectado como ${esc(store.user?.nome)}<br><span class="small">${esc(store.user?.email)}</span></p>
    ${acesso.admin ? `<a class="btn ghost full" href="#/acessos">Gerenciar acessos${data.pedidos.length ? ` (${data.pedidos.length} pedido${data.pedidos.length > 1 ? 's' : ''})` : ''}</a>` : ''}
    <div class="sheet-actions">
      <button class="btn ghost" data-close>Fechar</button>
      <button class="btn danger" id="sair">Sair</button>
    </div>`, (s) => {
    $('#sair', s).onclick = () => { closeModal(); store.logout(); };
  });
}

// ---------- eventos por tela ----------
function bind(rota, param) {
  $('#menu')?.addEventListener('click', menuConta);

  if (rota === 'faixa') {
    $('#form-req').onsubmit = async (e) => {
      e.preventDefault();
      const el = $('#novo-req');
      const texto = el.value.trim();
      if (!texto) return;
      el.value = '';
      await salvar(store.add('requisitos', { faixaId: param, texto, ordem: Date.now() }));
    };
    $('#add-aluno-faixa').onclick = () => formAluno(null, param);
    const reqs = reqsDaFaixa(param);
    app.querySelectorAll('[data-edit-req]').forEach((b) => (b.onclick = () => formRequisito(reqs.find((r) => r.id === b.dataset.editReq))));
    app.querySelectorAll('[data-del-req]').forEach((b) => (b.onclick = async () => {
      if (await confirmar('Apagar requisito?', reqs.find((r) => r.id === b.dataset.delReq)?.texto || '')) salvar(store.remove('requisitos', b.dataset.delReq));
    }));
    const mover = (id, dir) => {
      const i = reqs.findIndex((r) => r.id === id);
      const j = i + dir;
      if (j < 0 || j >= reqs.length) return;
      const oi = reqs[i].ordem ?? reqs[i].criadoEm ?? i;
      let oj = reqs[j].ordem ?? reqs[j].criadoEm ?? j;
      if (oi === oj) oj += dir;
      salvar(Promise.all([store.update('requisitos', reqs[i].id, { ordem: oj }), store.update('requisitos', reqs[j].id, { ordem: oi })]));
    };
    app.querySelectorAll('[data-up]').forEach((b) => (b.onclick = () => mover(b.dataset.up, -1)));
    app.querySelectorAll('[data-down]').forEach((b) => (b.onclick = () => mover(b.dataset.down, 1)));
  }

  if (rota === 'alunos') {
    $('#busca').oninput = (e) => { ui.busca = e.target.value; $('#lista-alunos').innerHTML = listaAlunosHtml(); };
    $('#add-aluno').onclick = () => formAluno();
  }

  if (rota === 'aluno') {
    const a = data.alunos.find((x) => x.id === param);
    if (!a) return;
    app.querySelectorAll('[data-req]').forEach((cb) => (cb.onchange = () => salvar(store.update('alunos', a.id, { [`concluidos.${cb.dataset.req}`]: cb.checked }))));
    app.querySelectorAll('[data-grau]').forEach((b) => (b.onclick = () => {
      const g = Number(b.dataset.grau);
      salvar(store.update('alunos', a.id, { graus: (a.graus || 0) === g ? g - 1 : g }));
    }));
    $('#promover')?.addEventListener('click', () => formPromover(a));
    $('#salvar-obs').onclick = () => salvar(store.update('alunos', a.id, { observacoes: $('#obs').value }), 'Observações salvas');
    $('#editar-aluno').onclick = () => formAluno(a);
    $('#excluir-aluno').onclick = async () => {
      if (await confirmar(`Apagar o aluno ${a.nome}?`, 'Todos os dados de graduação deste aluno serão apagados.')) {
        await salvar(store.remove('alunos', a.id), 'Aluno apagado');
        location.hash = '#/alunos';
      }
    };
  }

  if (rota === 'planos') { $('#add-mes').onclick = () => formMes(ui.turma); bindSecoes(); }

  if (rota === 'mes') {
    const t = param;
    const ym = param2;
    if (!turmaValida(t)) return;
    bindSecoes();
    app.querySelectorAll('[data-add-aula]').forEach((b) => (b.onclick = () => formPlano(null, false, b.dataset.addAula, t)));
    $('#excluir-mes')?.addEventListener('click', async () => {
      const qtd = aulas(t).filter((p) => p.data?.startsWith(ym)).length;
      if (await confirmar(`Apagar ${nomeMes(ym)} do ${nomeTurma(t)}?`, qtd ? `O tema, os resumos das semanas e os ${qtd} plano(s) de aula deste mês serão apagados.` : 'O tema e os resumos das semanas serão apagados.')) {
        const planosDoMes = aulas(t).filter((p) => p.data?.startsWith(ym)).map((p) => p.id);
        const ids = [docDoMes(t, ym)?.id, ...planosDoMes].filter(Boolean);
        await salvar(Promise.all(ids.map((id) => store.remove('planos', id))), 'Mês apagado');
        planosDoMes.forEach(apagarMidiasDoPlano);
        location.hash = `#/planos/${t}`;
      }
    });
  }

  if (rota === 'plano') {
    const p = aulas().find((x) => x.id === param);
    if (!p) return;
    $('#cabecalho-plano').onclick = () => formPlano(p);
    bindSecoes();
    $('#renomear-aba')?.addEventListener('click', () => formRenomearAba(p, abaAtual(p)));
    app.querySelectorAll('[data-aba]').forEach((b) => (b.onclick = () => {
      if (b.dataset.aba === abaAtual(p)) return;
      sairDaEdicao();
      edicao.saindo = false;
      ui.abas[p.id] = b.dataset.aba;
      render();
    }));
    $('#nova-aba').onclick = () => formNovaAba(p);
    const aba = (p.abas || []).find((a) => a.id === abaAtual(p));
    $('#apagar-aba')?.addEventListener('click', async () => {
      if (!(await confirmar(`Apagar a aba "${aba.nome}"?`, 'O conteúdo, as posições, os vídeos e as fotos desta aba serão apagados. As outras abas continuam.'))) return;
      ui.abas[p.id] = ABA_PRINCIPAL;
      await salvar(store.update('planos', p.id, { abas: (p.abas || []).filter((a) => a.id !== aba.id) }), 'Aba apagada');
      try {
        const itens = await store.listWhere('midias', 'planoId', p.id);
        await Promise.all(itens.filter((m) => m.abaId === aba.id).map((m) => store.remove('midias', m.id)));
      } catch (e) { console.error(e); }
    });
    $('#duplicar-plano').onclick = () => formPlano({ ...p, titulo: `${p.titulo} (cópia)` }, true);
    $('#excluir-plano').onclick = async () => {
      if (await confirmar('Apagar plano de aula?', `${p.titulo || 'Sem título'}. As posições, vídeos e fotos deste plano também serão apagados.`)) {
        await salvar(store.remove('planos', p.id), 'Plano apagado');
        apagarMidiasDoPlano(p.id);
        location.hash = `#/mes/${turmaDe(p)}/${p.data.slice(0, 7)}`;
      }
    };
  }
}

function bindLogin() {
  let criando = false;
  const msg = (t) => ($('#l-msg').textContent = t);
  $('#l-toggle').onclick = () => {
    criando = !criando;
    $('#l-nome').hidden = !criando;
    $('#l-nome').required = criando;
    $('#l-btn').textContent = criando ? 'Criar conta' : 'Entrar';
    $('#l-toggle').textContent = criando ? 'Já tenho conta. Entrar' : 'Primeira vez? Criar conta';
    msg('');
  };
  $('#l-reset').onclick = async () => {
    const email = $('#l-email').value.trim();
    if (!email) return msg('Digite seu e-mail acima e toque de novo em "Esqueci a senha".');
    try { await store.resetPassword(email); msg('Enviamos um link para redefinir a senha no seu e-mail.'); } catch { msg('Não foi possível enviar. Confira o e-mail.'); }
  };
  $('#form-login').onsubmit = async (e) => {
    e.preventDefault();
    const email = $('#l-email').value.trim();
    const senha = $('#l-senha').value;
    $('#l-btn').disabled = true;
    msg('');
    try {
      if (criando) await store.signup($('#l-nome').value.trim(), email, senha);
      else await store.login(email, senha);
    } catch (err) {
      const c = err?.code || '';
      msg(c.includes('email-already') ? 'Este e-mail já tem conta. Toque em "Já tenho conta".'
        : c.includes('weak-password') ? 'A senha precisa ter pelo menos 6 caracteres.'
        : c.includes('invalid') || c.includes('wrong') || c.includes('not-found') ? 'E-mail ou senha incorretos.'
        : 'Não foi possível entrar. Verifique a internet e tente de novo.');
    } finally {
      const b = $('#l-btn');
      if (b) b.disabled = false;
    }
  };
}

// ---------- acessos ----------
function telaAguardando() {
  return `<main class="login">
    <div class="login-card">
      <img src="assets/logo-wise-bjj.png" alt="Wise BJJ" class="login-logo">
      <h2 class="wait-title">Aguardando liberação</h2>
      <p class="muted">Olá, ${esc(store.user?.nome)}! Seu pedido de acesso foi enviado para a administradora do app.</p>
      <p class="muted small">Assim que ela aprovar, o app abre sozinho aqui.<br>${esc(store.user?.email)}</p>
      <button class="btn full" id="w-check">Verificar de novo</button>
      <button class="link" id="w-sair">Sair</button>
    </div>
  </main>`;
}

function telaAcessos() {
  if (!acesso.admin) return `${header('Acessos', '#/faixas')}<main class="content"><p class="muted empty">Só a administradora pode gerenciar acessos.</p></main>${tabbar('')}`;
  const pedidos = [...data.pedidos].sort((a, b) => (a.criadoEm || 0) - (b.criadoEm || 0));
  const acessos = [...data.acessos].sort((a, b) => (a.nome || '').localeCompare(b.nome || '', 'pt-BR'));
  return `${header('Gerenciar acessos', '#/faixas')}
  <main class="content">
    <section class="card">
      <h2>Pedidos aguardando (${pedidos.length})</h2>
      ${pedidos.length ? `<ul class="people">${pedidos.map((p) => `<li>
        <div><strong>${esc(p.nome)}</strong><span class="muted small">${esc(p.email)}</span></div>
        <span class="people-actions">
          <button class="btn small-btn" data-aprovar="${esc(p.email)}">Aprovar</button>
          <button class="btn ghost small-btn danger-text" data-recusar="${esc(p.email)}">Recusar</button>
        </span>
      </li>`).join('')}</ul>` : '<p class="muted">Nenhum pedido no momento. Quando alguém criar conta no app, o pedido aparece aqui.</p>'}
    </section>
    <section class="card">
      <h2>Com acesso (${acessos.length + 1})</h2>
      <ul class="people">
        <li><div><strong>${esc(store.user.nome)} (você)</strong><span class="muted small">Administradora</span></div></li>
        ${acessos.map((a) => `<li>
          <div><strong>${esc(a.nome)}</strong><span class="muted small">${esc(a.email)}</span></div>
          <button class="btn ghost small-btn danger-text" data-remover="${esc(a.email)}">Remover</button>
        </li>`).join('')}
      </ul>
    </section>
    <section class="card">
      <h2>Liberar um e-mail</h2>
      <p class="muted small">Também dá para liberar antes de a pessoa criar a conta.</p>
      <form id="f-liberar" class="form">
        <input name="nome" placeholder="Nome" required>
        <input name="email" type="email" placeholder="E-mail" required autocapitalize="off">
        <button class="btn" type="submit">Liberar acesso</button>
      </form>
    </section>
  </main>${tabbar('')}`;
}

function bindAcessos() {
  app.querySelectorAll('[data-aprovar]').forEach((b) => (b.onclick = () => {
    const p = data.pedidos.find((x) => x.email === b.dataset.aprovar);
    salvar(store.approve(p.email, p.nome), `${p.nome} agora tem acesso`);
  }));
  app.querySelectorAll('[data-recusar]').forEach((b) => (b.onclick = async () => {
    if (await confirmar('Recusar pedido?', b.dataset.recusar, 'Recusar')) salvar(store.deny(b.dataset.recusar), 'Pedido recusado');
  }));
  app.querySelectorAll('[data-remover]').forEach((b) => (b.onclick = async () => {
    if (await confirmar('Remover acesso?', `${b.dataset.remover} não vai mais conseguir abrir o app.`, 'Remover')) salvar(store.revoke(b.dataset.remover), 'Acesso removido');
  }));
  $('#f-liberar').onsubmit = (e) => {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(e.target));
    e.target.reset();
    salvar(store.approve(f.email, f.nome.trim()), 'Acesso liberado');
  };
}

// ---------- roteamento e renderização ----------
function rotaAtual() {
  const [, rota = 'faixas', param, p2] = (location.hash || '#/faixas').split('/');
  return { rota, param: param && decodeURIComponent(param), param2: p2 && decodeURIComponent(p2) };
}

function render() {
  if (store.mode === 'firebase' && !store.user) {
    if (!$('#form-login')) { app.innerHTML = telaLogin(); bindLogin(); }
    return;
  }
  if (acesso.estado === 'verificando') {
    app.innerHTML = '<div class="loading"><img src="assets/logo-wise-bjj.png" alt="Wise BJJ"></div>';
    return;
  }
  if (acesso.estado === 'aguardando') {
    if (!$('#w-check')) {
      app.innerHTML = telaAguardando();
      $('#w-check').onclick = () => verificarAcesso();
      $('#w-sair').onclick = () => store.logout();
    }
    return;
  }
  const { rota, param, param2: p2 } = rotaAtual();
  param2 = p2 || null;
  // Endereço antigo #/mes/AAAA-MM (sem turma): abre na turma escolhida por último.
  if (rota === 'mes' && /^\d{4}-\d{2}$/.test(param || '')) { location.replace(`#/mes/${ui.turma}/${param}`); return; }
  const telaDeEscrever = rota === 'plano' || rota === 'mes' || rota === 'planos';
  if (telaDeEscrever && edicao.dedoNaTela) { edicao.renderAposToque = true; return; }
  // Digitando no plano: não redesenha agora (o teclado fecharia); redesenha quando sair do campo.
  if (telaDeEscrever && (edicao.saindo || (document.activeElement?.classList?.contains('secao-texto') && app.contains(document.activeElement)))) {
    edicao.renderPendente = true;
    return;
  }
  // Preserva o que estiver sendo digitado quando chegam dados novos do outro professor.
  const keep = {};
  app.querySelectorAll('[data-keep]').forEach((el) => (keep[el.id] = el.value));
  const focoId = document.activeElement?.id;
  const sel = document.activeElement?.selectionStart;

  const telas = {
    faixas: telaFaixas,
    faixa: () => telaFaixa(param),
    alunos: telaAlunos,
    aluno: () => telaAluno(param),
    planos: () => telaPlanos(param),
    plano: () => telaPlano(param),
    mes: () => telaMes(param, param2),
    acessos: telaAcessos,
  };
  if (rota !== 'plano') pararMidias();
  // Mantém a área de fotos/vídeos (e um vídeo tocando) quando a tela é redesenhada.
  const midiasVivo = rota === 'plano' && midia.planoId === param ? $('#midias') : null;
  const carregando = colecoes().some((c) => !loaded.has(c));
  app.innerHTML = carregando ? '<div class="loading"><img src="assets/logo-wise-bjj.png" alt="Wise BJJ"></div>' : (telas[rota] || telaFaixas)();
  if (carregando) return;

  for (const [id, v] of Object.entries(keep)) {
    const el = document.getElementById(id);
    if (el && el.value !== v && id !== 'busca') el.value = v;
  }
  if (focoId) {
    const el = document.getElementById(focoId);
    if (el) { el.focus({ preventScroll: true }); try { if (sel != null) el.setSelectionRange(sel, sel); } catch {} }
  }
  if (rota === 'acessos') { $('#menu')?.addEventListener('click', menuConta); if (acesso.admin) bindAcessos(); } else bind(rota, param);
  if (rota === 'plano' && $('#midias')) {
    // Reaproveita só se for a mesma aba; trocou de aba → desenha as mídias da aba nova.
    if (midiasVivo && midia.abaDesenhada === midia.aba) $('#midias').replaceWith(midiasVivo);
    else { assinarMidias(param); renderMidias(); }
  }
}

let ultimaRota = '';
window.addEventListener('hashchange', () => {
  sairDaEdicao(); // salva o que estava sendo digitado no plano antes de trocar de tela
  closeModal();
  render();
  const r = location.hash;
  if (r !== ultimaRota) window.scrollTo(0, 0);
  ultimaRota = r;
});
window.addEventListener('store-error', (e) => {
  if (e.detail?.code === 'permission-denied' && acesso.estado === 'liberado') verificarAcesso();
});

const colecoes = () => (acesso.admin ? [...COLLECTIONS, 'acessos', 'pedidos'] : COLLECTIONS);

function startData() {
  unsubs.forEach((u) => u());
  loaded.clear();
  unsubs = colecoes().map((col) => store.subscribe(col, (rows) => {
    data[col] = rows;
    loaded.add(col);
    render();
  }));
}

function pararTudo() {
  pararMidias();
  unsubs.forEach((u) => u());
  unsubs = [];
  unsubAcesso?.();
  unsubAcesso = null;
  Object.keys(data).forEach((c) => (data[c] = []));
  loaded.clear();
}

// Verifica se o professor logado já foi liberado. Se não, envia o pedido e espera a aprovação.
async function verificarAcesso() {
  acesso.estado = 'verificando';
  render();
  const r = await store.checkAccess();
  acesso.admin = r.admin;
  if (r.liberado) {
    unsubAcesso?.();
    unsubAcesso = null;
    acesso.estado = 'liberado';
    startData();
  } else {
    acesso.estado = 'aguardando';
    await store.requestAccess().catch((e) => console.error(e));
    unsubAcesso?.();
    unsubAcesso = store.watchOwnAccess((ok) => { if (ok && acesso.estado === 'aguardando') verificarAcesso(); });
  }
  render();
}

store.init((user) => {
  pararTudo();
  app.innerHTML = '';
  if (user) verificarAcesso().catch((e) => { console.error(e); toast('Erro ao verificar acesso. Tente de novo.'); });
  else { acesso.estado = 'verificando'; acesso.admin = false; render(); }
}).catch((e) => {
  console.error(e);
  app.innerHTML = '<main class="content"><p class="empty">Não foi possível iniciar o app. Verifique a internet e a configuração do Firebase.</p></main>';
});

if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  // Busca versões novas do app ao abrir e ao voltar para o app; quando chega uma, recarrega sozinho.
  const teveControlador = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then((reg) => {
    document.addEventListener('visibilitychange', () => { if (!document.hidden) reg.update().catch(() => {}); });
  }).catch(() => {});
  let recarregou = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!teveControlador || recarregou) return; // primeira instalação: não precisa recarregar
    const recarregar = () => { if (recarregou) return; recarregou = true; sairDaEdicao(); location.reload(); };
    // Não recarrega no meio de uma digitação: espera a pessoa sair do campo.
    const ativo = document.activeElement;
    if (ativo && /^(INPUT|TEXTAREA|SELECT)$/.test(ativo.tagName)) ativo.addEventListener('blur', () => setTimeout(recarregar, 300), { once: true });
    else if (!modalRoot.innerHTML) recarregar(); // com uma janela aberta, a versão nova entra na próxima abertura
  });
}
