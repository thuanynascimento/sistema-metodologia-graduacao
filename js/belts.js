// Faixas do jiu-jitsu, na ordem de graduação.
// cor = cor principal; centro = listra do meio (faixas infantis combinadas);
// ponteira = cor da ponteira (onde ficam os graus).
const C = {
  branca: '#f4f4f2',
  cinza: '#8e9499',
  amarela: '#f2c230',
  laranja: '#ee7f2d',
  verde: '#3f9b4c',
  azul: '#2160b8',
  roxa: '#6a3a9c',
  marrom: '#6b4428',
  preta: '#16181a',
  vermelha: '#c62828',
};

export const BELTS = [
  { id: 'branca', nome: 'Branca', grupo: 'Início', cor: C.branca, ponteira: C.preta },

  { id: 'cinza-branca', nome: 'Cinza e Branca', grupo: 'Infantil', cor: C.cinza, centro: C.branca, ponteira: C.preta },
  { id: 'cinza', nome: 'Cinza', grupo: 'Infantil', cor: C.cinza, ponteira: C.preta },
  { id: 'cinza-preta', nome: 'Cinza e Preta', grupo: 'Infantil', cor: C.cinza, centro: C.preta, ponteira: C.preta },

  { id: 'amarela-branca', nome: 'Amarela e Branca', grupo: 'Infantil', cor: C.amarela, centro: C.branca, ponteira: C.preta },
  { id: 'amarela', nome: 'Amarela', grupo: 'Infantil', cor: C.amarela, ponteira: C.preta },
  { id: 'amarela-preta', nome: 'Amarela e Preta', grupo: 'Infantil', cor: C.amarela, centro: C.preta, ponteira: C.preta },

  { id: 'laranja-branca', nome: 'Laranja e Branca', grupo: 'Infantil', cor: C.laranja, centro: C.branca, ponteira: C.preta },
  { id: 'laranja', nome: 'Laranja', grupo: 'Infantil', cor: C.laranja, ponteira: C.preta },
  { id: 'laranja-preta', nome: 'Laranja e Preta', grupo: 'Infantil', cor: C.laranja, centro: C.preta, ponteira: C.preta },

  { id: 'verde-branca', nome: 'Verde e Branca', grupo: 'Infantil', cor: C.verde, centro: C.branca, ponteira: C.preta },
  { id: 'verde', nome: 'Verde', grupo: 'Infantil', cor: C.verde, ponteira: C.preta },
  { id: 'verde-preta', nome: 'Verde e Preta', grupo: 'Infantil', cor: C.verde, centro: C.preta, ponteira: C.preta },

  { id: 'azul', nome: 'Azul', grupo: 'Adulto', cor: C.azul, ponteira: C.preta },
  { id: 'roxa', nome: 'Roxa', grupo: 'Adulto', cor: C.roxa, ponteira: C.preta },
  { id: 'marrom', nome: 'Marrom', grupo: 'Adulto', cor: C.marrom, ponteira: C.preta },
  { id: 'preta', nome: 'Preta', grupo: 'Adulto', cor: C.preta, ponteira: C.vermelha },
];

export const beltById = (id) => BELTS.find((b) => b.id === id) || BELTS[0];
export const beltIndex = (id) => BELTS.findIndex((b) => b.id === id);
export const nextBelt = (id) => BELTS[beltIndex(id) + 1] || null;

// Desenho da faixa em HTML (barra com listra central e ponteira com graus).
export function beltHtml(belt, graus = 0, height = 22) {
  const g = Math.max(0, Math.min(4, Number(graus) || 0));
  const stripes = Array.from({ length: g }, () => '<i></i>').join('');
  return `<span class="belt" style="--cor:${belt.cor};--centro:${belt.centro || belt.cor};--ponteira:${belt.ponteira};height:${height}px" role="img" aria-label="Faixa ${belt.nome}${g ? `, ${g} grau${g > 1 ? 's' : ''}` : ''}">
    <span class="belt-body"></span><span class="belt-tip">${stripes}</span>
  </span>`;
}
