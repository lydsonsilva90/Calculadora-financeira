/* =====================================================================
   APEX Business Simulator
   1) Configuração  2) Formatação  3) Cálculos  4) Campos  5) Painéis
   6) Insights  7) Comparativo  8) Projeção  9) Compartilhar
   ===================================================================== */

// ---------- 1) CONFIGURAÇÃO ----------
const LINK_CTA = '#'; // TODO: troque pelo WhatsApp (https://wa.me/55DDDNUMERO) ou formulário de aplicação da APEX

const CAMPOS = [
  { id: 'invest',   label: 'Investimento mensal em tráfego', pre: 'R$', min: 0, max: 200000, step: 500, val: 20000, tipo: 'din' },
  { id: 'cpl',      label: 'Custo por lead (CPL)',           pre: 'R$', min: 0, max: 200,    step: 1,   val: 20,    tipo: 'din' },
  { id: 'leadsCom', label: 'Leads do funil comercial',       pre: '',   min: 0, max: 2000,   step: 10,  val: 200,   tipo: 'int',
    ajuda: 'Informe a quantidade mensal de leads gerados pelo comercial através de estratégias como Social Selling, referidos, prospecção ativa, reativação de base, eventos e parcerias.' },
  { id: 'agend',    label: 'Taxa de agendamento',            pre: '%',  min: 0, max: 100,    step: 1,   val: 25,    tipo: 'pct' },
  { id: 'comp',     label: 'Taxa de comparecimento',         pre: '%',  min: 0, max: 100,    step: 1,   val: 60,    tipo: 'pct' },
  { id: 'conv',     label: 'Taxa de conversão em vendas',    pre: '%',  min: 0, max: 100,    step: 1,   val: 20,    tipo: 'pct' },
  { id: 'ticket',   label: 'Ticket médio',                   pre: 'R$', min: 0, max: 100000, step: 100, val: 5000,  tipo: 'din' },
  { id: 'cash',     label: 'Cash Collected',                 pre: '%',  min: 0, max: 100,    step: 1,   val: 60,    tipo: 'pct',
    ajuda: 'Percentual do valor das novas vendas efetivamente recebido no mês.' },
  { id: 'margem',   label: 'Margem líquida estimada (opcional)', pre: '%', min: 0, max: 100, step: 1, val: 20, tipo: 'pct', opcional: true,
    ajuda: 'Percentual estimado do faturamento que se transforma em lucro após todos os custos, despesas e impostos. Se não souber, deixe em branco.' }
];

const cap = { sdr: 750, closer: 90 };            // capacidades (editáveis nas configurações opcionais)
const atual = {};                                 // cenário atual (campos da esquerda)
CAMPOS.forEach(c => atual[c.id] = c.val);
let ref = null;                                   // cenário atual SALVO (referência da simulação)
let otim = null;                                  // cenário otimizado (editável)

// ---------- 2) FORMATAÇÃO (padrão brasileiro) ----------
const el = id => document.getElementById(id);
const ok = n => typeof n === 'number' && isFinite(n);
const fmt = (n, o) => ok(n) ? n.toLocaleString('pt-BR', o) : '—';
const BRL = { style: 'currency', currency: 'BRL' };
const dinheiro0 = n => fmt(n, { ...BRL, minimumFractionDigits: 0, maximumFractionDigits: 0 });
const dinheiro2 = n => fmt(n, { ...BRL, minimumFractionDigits: 2, maximumFractionDigits: 2 });
const dinheiroN = n => fmt(n, { ...BRL, minimumFractionDigits: 0, maximumFractionDigits: 2 });
const qtd = n => fmt(n, { maximumFractionDigits: 0 });   // quantidades sempre inteiras (154,3 → 154; 154,7 → 155)
const inteiro = n => fmt(n, { maximumFractionDigits: 0 });
const percent = n => ok(n) ? n.toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + '%' : '—';
const vezes = n => ok(n) ? n.toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + 'x' : '—';
function compacto(n) {
  if (!ok(n)) return '—';
  const a = Math.abs(n);
  if (a >= 1e12) return 'R$ ' + (n / 1e12).toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + ' tri';
  if (a >= 1e9) return 'R$ ' + (n / 1e9).toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + ' bi';
  if (a >= 1e6) return 'R$ ' + (n / 1e6).toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + ' mi';
  if (a >= 1e3) return 'R$ ' + (n / 1e3).toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + ' mil';
  return dinheiro0(n);
}
function fmtCampo(c, v) {
  if (v === null || v === undefined) return '—';
  return c.tipo === 'din' ? dinheiroN(v) : c.tipo === 'pct' ? percent(v) : inteiro(v);
}

// ---------- 3) CÁLCULOS (precisão total; só a exibição é arredondada) ----------
const mul = (...a) => a.some(x => !ok(x)) ? null : a.reduce((p, x) => p * x, 1);
const div = (a, b) => (!ok(a) || !ok(b) || b === 0) ? null : a / b;
const pr = x => ok(x) ? x / 100 : null;
const teto = x => Math.ceil(x - 1e-9);

function simular(c) {
  const M = c.invest, Lc = c.leadsCom, A = pr(c.agend), P = pr(c.comp), V = pr(c.conv), T = c.ticket;
  const r = {};
  // Investimento zero => leads do marketing = 0. CPL precisa ser > 0 quando há tráfego.
  r.Lm = !ok(M) ? null : M === 0 ? 0 : (ok(c.cpl) && c.cpl > 0 ? M / c.cpl : null);
  r.Lc = ok(Lc) ? Lc : null;
  r.L  = (ok(r.Lm) && ok(r.Lc)) ? r.Lm + r.Lc : null;
  r.RA = mul(r.L, A);
  r.RR = mul(r.RA, P);
  r.Q  = mul(r.RR, V);
  r.F  = mul(r.Q, T);
  r.custoReuniao = div(M, r.RR);
  r.fatReuniao   = div(r.F, r.RR);
  r.CAC  = div(M, r.Q);
  r.Fm   = mul(r.Lm, A, P, V, T);
  r.Fc   = mul(r.Lc, A, P, V, T);
  r.ROAS = div(r.Fm, M);
  r.cash  = (ok(r.F) && ok(c.cash)) ? r.F * c.cash / 100 : null;
  r.lucro = (ok(r.F) && ok(c.margem)) ? r.F * c.margem / 100 : null;   // sem margem => sem lucro
  r.dep   = div(r.Lm, r.L);
  r.partM = div(r.Fm, r.F);
  r.partC = div(r.Fc, r.F);
  r.geral = mul(A, P, V);
  r.sdr = ok(r.L)  ? teto(r.L  / cap.sdr)    : null;
  r.clo = ok(r.RR) ? teto(r.RR / cap.closer) : null;
  return r;
}
const obrigatorios = CAMPOS.filter(c => !c.opcional).map(c => c.id);
const completo = c => obrigatorios.every(id => ok(c[id]));

// ---------- 4) CAMPOS (digitar ou arrastar, sempre sincronizados) ----------
const rotuloLimite = (c, v) => c.pre === 'R$' ? 'R$ ' + v.toLocaleString('pt-BR') : c.pre === '%' ? v + '%' : v.toLocaleString('pt-BR');

function montarCampos(prefixo, alvo, estado, aoMudar) {
  alvo.innerHTML = '';
  CAMPOS.forEach(c => {
    const v = estado[c.id];
    alvo.insertAdjacentHTML('beforeend', `
      <div class="campo">
        <div class="top">
          <label for="${prefixo}_${c.id}">${c.label}</label>
          <div class="box">${c.pre ? `<span>${c.pre}</span>` : ''}<input type="number" step="any" id="${prefixo}_${c.id}" value="${v ?? ''}" ${c.opcional ? 'placeholder="opcional"' : ''}></div>
        </div>
        ${c.ajuda ? `<p class="ajuda">${c.ajuda}</p>` : ''}
        <input type="range" id="${prefixo}_r_${c.id}" min="${c.min}" max="${c.max}" step="${c.step}" value="${v ?? c.val}" aria-label="${c.label}">
        <div class="hint"><span>${rotuloLimite(c, c.min)}</span><span>${rotuloLimite(c, c.max)}</span></div>
      </div>`);
    const num = el(`${prefixo}_${c.id}`), rng = el(`${prefixo}_r_${c.id}`);
    const lo = c.limMin ?? 0, hi = c.tipo === 'pct' ? 100 : Infinity;

    rng.addEventListener('input', () => { num.value = rng.value; estado[c.id] = Number(rng.value); aoMudar(); });
    num.addEventListener('input', () => {
      const bruto = num.value === '' ? null : parseFloat(num.value);     // vazio = sem dado
      estado[c.id] = ok(bruto) ? Math.min(hi, Math.max(lo, bruto)) : null; // nunca calcula com valor inválido
      if (ok(estado[c.id])) rng.value = estado[c.id];
      aoMudar();
    });
    // Ao sair do campo, corrige valores fora do limite (negativos, acima de 100%...)
    num.addEventListener('change', () => { if (ok(estado[c.id])) { num.value = estado[c.id]; rng.value = estado[c.id]; } });
  });
}
function sincronizar(prefixo, estado) {
  CAMPOS.forEach(c => {
    el(`${prefixo}_${c.id}`).value = estado[c.id] ?? '';
    el(`${prefixo}_r_${c.id}`).value = estado[c.id] ?? c.val;
  });
}

// ---------- 5) PAINÉIS: resultados, funil, rosca ----------
const SAIDAS = {
  'r-fat': r => dinheiro0(r.F), 'r-cash': r => dinheiro0(r.cash), 'r-lucro': r => dinheiro0(r.lucro),
  'r-lm': r => qtd(r.Lm), 'r-lc': r => qtd(r.Lc), 'r-l': r => qtd(r.L),
  'r-ra': r => qtd(r.RA), 'r-rr': r => qtd(r.RR), 'r-q': r => qtd(r.Q),
  'r-custo': r => dinheiro2(r.custoReuniao), 'r-fatreu': r => dinheiroN(r.fatReuniao),
  'r-cac': r => dinheiro2(r.CAC), 'r-roas': r => vezes(r.ROAS),
  'r-sdr': r => inteiro(r.sdr), 'r-clo': r => inteiro(r.clo),
  'fl-m': r => qtd(r.Lm), 'fl-c': r => qtd(r.Lc), 'fl-l': r => qtd(r.L),
  'fl-ra': r => qtd(r.RA), 'fl-rr': r => qtd(r.RR), 'fl-q': r => qtd(r.Q), 'fl-fat': r => dinheiro0(r.F),
  'fl-t1': (r, c) => `${percent(c.agend)} de agendamento`,
  'fl-t2': (r, c) => `${percent(c.comp)} de comparecimento`,
  'fl-t3': (r, c) => `${percent(c.conv)} de conversão`,
  'fl-geral': r => `Conversão geral: ${ok(r.geral) ? percent(r.geral * 100) : '—'}`
};

function renderPaineis(r) {
  Object.entries(SAIDAS).forEach(([id, f]) => { el(id).textContent = f(r, atual); });
  el('tile-lucro').hidden = !ok(r.lucro);                 // sem margem: oculta o lucro

  // Rosca de origem do faturamento (2 segmentos)
  const C = 2 * Math.PI * 70, pm = ok(r.partM) ? r.partM : 0, pc = ok(r.partC) ? r.partC : 0;
  el('rosca-m').setAttribute('stroke-dasharray', `${pm * C} ${C}`);
  el('rosca-c').setAttribute('stroke-dasharray', `${pc * C} ${C}`);
  el('rosca-c').setAttribute('stroke-dashoffset', -pm * C);
  const tot = compacto(r.F);
  el('rosca-total').textContent = tot;
  el('rosca-total').style.fontSize = tot.length > 10 ? '0.9rem' : tot.length > 8 ? '1rem' : '1.1rem';   // nunca invade o anel
  el('lg-m').textContent = ok(r.partM) ? `${percent(pm * 100)} · ${dinheiro0(r.Fm)}` : '—';
  el('lg-c').textContent = ok(r.partC) ? `${percent(pc * 100)} · ${dinheiro0(r.Fc)}` : '—';

  // Avisos de validação
  const av = [];
  if (!completo(atual)) av.push('Preencha todos os campos obrigatórios para ver os resultados.');
  if (ok(atual.invest) && atual.invest > 0 && !(ok(atual.cpl) && atual.cpl > 0)) av.push('Informe um CPL maior que zero para calcular os leads gerados pelo marketing.');
  el('avisos').innerHTML = av.map(t => `<li>${t}</li>`).join('');
  el('avisos').hidden = av.length === 0;
}

// ---------- 6) INSIGHTS APEX ----------
const INSIGHTS = [
  { id: 'agend', titulo: 'Agendamento', permanente: false,
    quando: (r, c) => r.L > 0 && ok(c.agend) && c.agend < 20,
    indicador: (r, c) => `${percent(c.agend)} atual / 20% referência`,
    sugestao: 'Aumente sua taxa de agendamento em 5 pontos percentuais.',
    cabecalho: 'Oportunidade de melhoria no agendamento',
    texto: 'Sua operação apresenta uma oportunidade de melhorar o aproveitamento dos leads gerados. Antes de aumentar os investimentos em marketing, procure melhorar a eficiência do seu setor de pré-vendas.',
    itens: ['Reduzir o tempo de resposta aos leads (SLA).', 'Aprimorar os scripts de abordagem e qualificação.', 'Estruturar uma cadência de follow-ups.', 'Realizar o processo de agendamento via ligação.', 'Utilizar diferentes canais de comunicação.', 'Treinar e acompanhar a performance dos SDRs.', 'Revisar a qualidade e o perfil dos leads gerados.'],
    simulacao: 'Aumente sua taxa de agendamento em 5 pontos percentuais e descubra o impacto no faturamento.' },
  { id: 'comp', titulo: 'Comparecimento', permanente: false,
    quando: (r, c) => r.RA > 0 && ok(c.comp) && c.comp < 80,
    indicador: (r, c) => `${percent(c.comp)} atual / 80% referência`,
    sugestao: 'Aumente sua taxa de comparecimento em 5 pontos percentuais.',
    cabecalho: 'Oportunidade de redução do no-show',
    texto: 'Parte das oportunidades geradas pela sua empresa não está chegando efetivamente ao time de vendas. Isso pode aumentar o custo por reunião realizada.',
    itens: ['Implementar uma cadência de confirmação da reunião.', 'Desenvolver estratégias anti-no-show.', 'Aumentar a percepção de valor da reunião durante o agendamento.', 'Reduzir o intervalo entre o agendamento e a realização da reunião.', 'Estruturar um processo de recuperação de no-shows.'],
    simulacao: 'Aumente sua taxa de comparecimento em 5 pontos percentuais e descubra quanto sua empresa poderia faturar aproveitando melhor as oportunidades existentes.' },
  { id: 'conv', titulo: 'Conversão', permanente: false,
    quando: (r, c) => r.RR > 0 && ok(c.conv) && c.conv < 30,
    indicador: (r, c) => `${percent(c.conv)} atual / 30% referência`,
    sugestao: 'Aumente sua taxa de conversão em 5 pontos percentuais.',
    cabecalho: 'Oportunidade de melhoria na conversão',
    texto: 'Sua operação apresenta uma oportunidade de aumentar o aproveitamento das reuniões comerciais e gerar mais vendas sem necessariamente aumentar o volume de leads.',
    itens: ['Estruturar um método e um processo de vendas.', 'Melhorar a condução do diagnóstico comercial.', 'Aprimorar a apresentação da solução e da oferta.', 'Desenvolver técnicas de contorno de objeções.', 'Realizar treinamentos, roleplays e análises de calls.', 'Revisar a qualificação das oportunidades comerciais.'],
    simulacao: 'Aumente sua taxa de conversão em 5 pontos percentuais e descubra o impacto no faturamento e no custo de aquisição.' },
  { id: 'canais', titulo: 'Diversificação dos canais', permanente: false,
    quando: (r) => r.L > 0 && ok(r.dep) && r.dep > 0.5,
    indicador: (r) => `${percent(r.dep * 100)} dos leads vêm do marketing`,
    sugestao: 'Simule mais 100 leads pelo funil comercial.',
    cabecalho: 'Oportunidade de diversificação dos canais de aquisição',
    texto: 'Mais de 50% dos seus leads são provenientes dos funis de marketing. Desenvolver funis comerciais pode tornar sua operação menos dependente do investimento em tráfego pago e ampliar sua capacidade de geração de oportunidades.',
    itens: ['Implementar estratégias de Social Selling.', 'Estruturar um método de geração de indicações.', 'Desenvolver processos de prospecção ativa.', 'Reativar leads e oportunidades da base.', 'Criar estratégias de aquisição em eventos e parcerias.', 'Estabelecer metas de geração de leads para o time comercial.'],
    simulacao: 'Acrescente mais 100 leads mensais provenientes dos funis comerciais e descubra o potencial de faturamento adicional sem aumentar o investimento direto em tráfego pago.' },
  { id: 'cash', titulo: 'Cash Collected', permanente: false,
    quando: (r, c) => r.F > 0 && ok(c.cash) && c.cash < 50,
    indicador: (r, c) => `${percent(c.cash)} atual / 50% referência`,
    sugestao: 'Aumente seu Cash Collected para 50% ou mais.',
    cabecalho: 'Oportunidade de melhoria no Cash Collected',
    texto: 'Menos de 50% do valor das novas vendas está sendo recebido no mês. Dependendo da estrutura de custos da sua empresa, isso pode comprometer o capital de giro e a capacidade de crescimento da operação.',
    itens: ['Revisar a política de pagamento.', 'Aprimorar a condução da reunião comercial e da negociação.', 'Estruturar condições de entrada mínima.', 'Criar incentivos para pagamentos à vista.', 'Treinar os vendedores para defender melhores condições de pagamento.', 'Reduzir parcelamentos excessivos.'],
    simulacao: 'Aumente seu Cash Collected para 50% ou mais e descubra quanto sua empresa poderia receber adicionalmente no mês, sem necessariamente aumentar o faturamento.' },
  { id: 'ticket', titulo: 'Ticket médio', permanente: true,
    quando: () => true,
    indicador: () => 'Sugestão permanente',
    sugestao: 'Simule um aumento de 10% a 20%.',
    cabecalho: 'Oportunidade de aumento do ticket médio',
    texto: 'Aumentar o valor médio das vendas pode ser uma importante alavanca de crescimento, sem necessariamente ampliar o volume de clientes atendidos.',
    itens: ['Reavaliar o posicionamento da empresa.', 'Melhorar a construção e a percepção de valor da oferta.', 'Aprimorar a condução da reunião comercial.', 'Fortalecer a diferenciação frente aos concorrentes.', 'Melhorar a comunicação dos benefícios e da transformação entregue.', 'Construir ofertas com ticket mais alto.', 'Criar incentivos para o time comercial vender ofertas de maior valor.'],
    simulacao: 'Aumente seu ticket médio entre 10% e 20% e avalie o potencial de crescimento do faturamento da sua empresa.' },
  { id: 'cac', titulo: 'Custo de aquisição', permanente: true,
    quando: () => true,
    indicador: () => 'Sugestão permanente',
    sugestao: 'Compare o CAC antes e depois das melhorias.',
    cabecalho: 'Oportunidade de redução do custo de aquisição',
    texto: 'Reduzir o custo de aquisição não depende exclusivamente de diminuir o custo por lead. Melhorar a eficiência das etapas comerciais também pode reduzir o investimento necessário para conquistar novos clientes.',
    itens: ['Melhorar as taxas de agendamento, comparecimento e conversão.', 'Desenvolver estratégias de aquisição sem investimento direto em mídia paga.', 'Melhorar o alinhamento entre marketing e comercial.', 'Aprimorar a produtividade do time de vendas.'],
    simulacao: 'Compare o custo de aquisição antes e depois de otimizar os indicadores da sua operação.' }
];

const abertos = new Set();
let insightsIniciado = false;
let ultimoR = null;

let ultimoC = atual;
function renderInsights(r, c) {
  ultimoR = r; ultimoC = c;
  const lista = INSIGHTS.filter(i => i.quando(r, c));            // só aparecem os gatilhos atingidos
  if (!insightsIniciado && lista.length) { abertos.add(lista[0].id); insightsIniciado = true; }
  el('lista-insights').innerHTML = lista.map(i => {
    const aberto = abertos.has(i.id);
    return `<div class="insight ${i.permanente ? 'permanente' : ''}">
      <button type="button" data-id="${i.id}" aria-expanded="${aberto}">
        <span class="tit">${i.titulo}</span><span class="ind">${i.indicador(r, c)}</span><span class="sug">${i.sugestao}</span>
        <span class="sinal">${aberto ? '−' : '+'}</span>
      </button>
      ${aberto ? `<div class="corpo"><h4>${i.cabecalho}</h4><p>${i.texto}</p><ul>${i.itens.map(t => `<li>${t}</li>`).join('')}</ul><p class="simulacao"><b>Simulação sugerida:</b> ${i.simulacao}</p></div>` : ''}
    </div>`;
  }).join('');
}
el('lista-insights').addEventListener('click', e => {
  const b = e.target.closest('button[data-id]');
  if (!b) return;
  abertos.has(b.dataset.id) ? abertos.delete(b.dataset.id) : abertos.add(b.dataset.id);
  renderInsights(ultimoR, ultimoC);
});

// O diagnóstico acompanha o cenário atual SALVO; sem simulação, acompanha os campos da página
function atualizarInsights() {
  const c = ref || atual;
  renderInsights(simular(c), c);
  const n = el('nota-insights');
  n.hidden = !ref;
  n.textContent = 'Diagnóstico baseado no cenário atual salvo (referência da simulação). Para recalcular com os valores que estão na página, use “Atualizar referência” na seção de comparação.';
}

// ---------- 7) COMPARATIVO ATUAL x OTIMIZADO ----------
const pctVar = (a, b) => (ok(a) && a !== 0 && ok(b)) ? (b / a - 1) * 100 : null;
const sinal = n => n > 0 ? '+' : n < 0 ? '−' : '';
const abs = n => Math.abs(n);

// tipo: din (R$ sem centavos), din2, dinN, qtd, vez, pct (parâmetro em %), eq (texto)
// melhor: 'up' (subir é bom), 'down' (descer é bom), null (neutro)
function linhasComparativo(a, b, ra, rb) {
  const L = [
    ['Investimento em tráfego', 'dinN', a.invest, b.invest, null],
    ['CPL', 'dinN', a.cpl, b.cpl, null],
    ['Leads do marketing', 'qtd', ra.Lm, rb.Lm, null],
    ['Leads do comercial', 'qtd', ra.Lc, rb.Lc, 'up'],
    ['Total de leads', 'qtd', ra.L, rb.L, 'up'],
    ['Agendamento', 'pct', a.agend, b.agend, 'up'],
    ['Comparecimento', 'pct', a.comp, b.comp, 'up'],
    ['Conversão', 'pct', a.conv, b.conv, 'up'],
    ['Cash Collected (%)', 'pct', a.cash, b.cash, 'up'],
    ['Reuniões agendadas', 'qtd', ra.RA, rb.RA, 'up'],
    ['Reuniões realizadas', 'qtd', ra.RR, rb.RR, 'up'],
    ['Vendas realizadas', 'qtd', ra.Q, rb.Q, 'up'],
    ['Ticket médio', 'dinN', a.ticket, b.ticket, 'up'],
    ['Custo por reunião realizada', 'din2', ra.custoReuniao, rb.custoReuniao, 'down'],
    ['Faturamento por reunião', 'dinN', ra.fatReuniao, rb.fatReuniao, 'up'],
    ['CAC', 'din2', ra.CAC, rb.CAC, 'down'],
    ['ROAS', 'vez', ra.ROAS, rb.ROAS, 'up'],
    ['SDRs / Closers', 'eq', `${inteiro(ra.sdr)} / ${inteiro(ra.clo)}`, `${inteiro(rb.sdr)} / ${inteiro(rb.clo)}`, null],
    ['Faturamento', 'din', ra.F, rb.F, 'up', true],
    ['Cash Collected', 'din', ra.cash, rb.cash, 'up', true]
  ];
  if (ok(a.margem) && ok(b.margem)) { L.splice(9, 0, ['Margem líquida', 'pct', a.margem, b.margem, null]); L.push(['Lucro estimado', 'din', ra.lucro, rb.lucro, 'up', true]); }
  return L;
}
const FMT = { din: dinheiro0, din2: dinheiro2, dinN: dinheiroN, qtd, vez: vezes, pct: percent, eq: x => x };

function evolucao(tipo, x, y) {
  if (tipo === 'eq' || !ok(x) || !ok(y)) return null;
  const d = y - x;
  if (Math.abs(d) < 1e-9) return { txt: '—', dir: 0 };
  if (tipo === 'pct') return { txt: `${sinal(d)}${abs(d).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} p.p.`, dir: d };
  const p = pctVar(x, y), ps = ok(p) ? ` (${sinal(p)}${abs(p).toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%)` : '';
  if (tipo === 'din' || tipo === 'din2' || tipo === 'dinN') return { txt: `${sinal(d)}${FMT[tipo](abs(d))}${ps}`, dir: d };
  return { txt: ok(p) ? `${sinal(p)}${abs(p).toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%` : '—', dir: d };
}

function renderComparativo() {
  if (!ref || !otim) return;
  const ra = simular(ref), rb = simular(otim);

  el('ref-lista').innerHTML = CAMPOS.filter(c => !c.opcional || ok(ref[c.id]))
    .map(c => `<li><span>${c.label.replace(' (opcional)', '')}</span><b>${fmtCampo(c, ref[c.id])}</b></li>`).join('');
  el('aviso-ref').hidden = !CAMPOS.some(c => ref[c.id] !== atual[c.id]);

  el('tabela-corpo').innerHTML = linhasComparativo(ref, otim, ra, rb).map(([nome, tipo, x, y, melhor, forte]) => {
    const ev = evolucao(tipo, x, y);
    const cls = !ev || !melhor || ev.dir === 0 ? '' : ((melhor === 'up') === (ev.dir > 0) ? 'pos' : 'neg');
    return `<tr class="${forte ? 'forte' : ''}"><td>${nome}</td><td>${FMT[tipo](x)}</td><td>${FMT[tipo](y)}</td><td class="${cls}">${ev ? ev.txt : '—'}</td></tr>`;
  }).join('');

  // Destaques
  const dF = (ok(ra.F) && ok(rb.F)) ? rb.F - ra.F : null;
  const dest = [
    ['Faturamento adicional mensal', dinheiro0(dF), dF],
    ['Crescimento potencial', ok(pctVar(ra.F, rb.F)) ? percent(pctVar(ra.F, rb.F)) : '—'],
    ['Vendas adicionais mensais', qtd((ok(ra.Q) && ok(rb.Q)) ? rb.Q - ra.Q : null)],
    ['Cash Collected adicional', dinheiro0((ok(ra.cash) && ok(rb.cash)) ? rb.cash - ra.cash : null)]
  ];
  if (ok(ra.lucro) && ok(rb.lucro)) dest.push(['Lucro adicional estimado', dinheiro0(rb.lucro - ra.lucro)]);
  dest.push(['Potencial adicional anual', dinheiro0(ok(dF) ? dF * 12 : null)]);
  dest.push(['Investimento adicional em tráfego', dinheiro0((ok(ref.invest) && ok(otim.invest)) ? otim.invest - ref.invest : null)]);
  el('destaques').innerHTML = dest.map(([t, v]) => `<div class="item"><small>${t}</small><b>${v}</b></div>`).join('');

  // Gráfico de barras: faturamento por cenário
  const topo = Math.max(ok(ra.F) ? ra.F : 0, ok(rb.F) ? rb.F : 0) || 1;
  const h = f => ok(f) ? Math.max(2, (f / topo) * 100) + '%' : '2%';
  el('barras').innerHTML = `
    <div class="col"><b>${dinheiro0(ra.F)}</b><div class="pilar"><div class="topo-pilar a" style="height:${h(ra.F)}"></div></div><span>Atual</span></div>
    <div class="col"><b>${dinheiro0(rb.F)}</b><div class="pilar"><div class="topo-pilar o" style="height:${h(rb.F)}"></div></div><span>Otimizado</span></div>`;
}

function renderCenarios() { atualizarInsights(); renderComparativo(); renderProjecao(); }

el('btn-simular').addEventListener('click', () => {
  if (!completo(atual)) { el('erro-simular').hidden = false; return; }
  el('erro-simular').hidden = true;
  ref = { ...atual };                                   // salva uma cópia do cenário atual
  otim = { ...atual };                                  // o otimizado começa com os mesmos dados
  montarCampos('o', el('campos-otim'), otim, renderCenarios);
  el('comparativo').hidden = false;
  el('aba-otim').disabled = false;
  renderCenarios();
  el('comparativo').scrollIntoView({ behavior: 'smooth', block: 'start' });
});
el('btn-restaurar').addEventListener('click', () => {
  if (!ref) return;
  Object.assign(otim, ref); sincronizar('o', otim); renderCenarios();
});
el('btn-atualizar-ref').addEventListener('click', () => {
  if (!ref) return;
  ref = { ...atual }; renderCenarios();                 // atualização explícita da referência
});

// ---------- 8) PROJEÇÃO DE CRESCIMENTO (6 / 12 / 24 meses) ----------
const proj = { base: 'atual', meses: 12, g: 5 };
const mesesNoEixo = (n, estreito) => estreito
  ? (n === 6 ? [1, 3, 6] : n === 12 ? [1, 4, 8, 12] : [1, 8, 16, 24])
  : (n === 6 ? [1, 2, 3, 4, 5, 6] : n === 12 ? [1, 3, 5, 7, 9, 12] : [1, 4, 8, 12, 16, 20, 24]);

const dinheiroGrande = n => ok(n) && Math.abs(n) >= 1e9 ? compacto(n) : dinheiro0(n);

// mês t = F × (1+g)^(t−1): o mês 1 é o faturamento inicial
const compostoDe = (F, n, g) => Array.from({ length: n }, (_, i) => F * Math.pow(1 + g / 100, i));

function escala(max) {
  if (!(max > 0)) return { max: 100, passo: 25 };
  const bruto = max / 4, p = Math.pow(10, Math.floor(Math.log10(bruto)));
  const m = [1, 1.5, 2, 2.5, 3, 4, 5, 7.5, 10].find(x => x * p >= bruto), passo = m * p;
  return { max: Math.ceil(max / passo - 1e-9) * passo, passo };
}
function curva(pts) {
  let d = 'M' + pts[0][0] + ',' + pts[0][1];
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] || pts[i], p1 = pts[i], p2 = pts[i + 1], p3 = pts[i + 2] || p2;
    d += ` C${p1[0] + (p2[0] - p0[0]) / 6},${p1[1] + (p2[1] - p0[1]) / 6} ${p2[0] - (p3[0] - p1[0]) / 6},${p2[1] - (p3[1] - p1[1]) / 6} ${p2[0]},${p2[1]}`;
  }
  return d;
}

function renderProjecao() {
  if (proj.base === 'otim' && !otim) proj.base = 'atual';
  const cen = proj.base === 'otim' ? otim : atual;
  const r = simular(cen), F = r.F, n = proj.meses, g = proj.g;
  const box = el('proj-grafico'), tip = el('proj-tip');
  el('proj-titulo').textContent = `Projeção de crescimento (${n} meses)`;
  document.querySelectorAll('#abas-base button').forEach(b => b.classList.toggle('ativa', b.dataset.base === proj.base));
  document.querySelectorAll('#abas-periodo button').forEach(b => b.classList.toggle('ativa', Number(b.dataset.meses) === n));

  if (!ok(F)) {
    box.innerHTML = '<p class="vazio">Preencha os parâmetros do cenário para ver a projeção.</p>';
    el('proj-resumo').innerHTML = ''; return;
  }
  const valores = compostoDe(F, n, g), constantes = Array(n).fill(F);
  const W = box.clientWidth || 600, H = Math.round(Math.min(380, Math.max(260, W * 0.55)));
  const m = { t: 14, r: W < 460 ? 28 : 22, b: 34, l: W < 460 ? 84 : 98 };
  const iw = W - m.l - m.r, ih = H - m.t - m.b;
  const { max, passo } = escala(Math.max(...valores));
  const x = i => m.l + (i / (n - 1)) * iw, y = v => m.t + ih - (v / max) * ih;
  const pts = valores.map((v, i) => [x(i), y(v)]);

  let svg = `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="Projeção de faturamento em ${n} meses">
    <defs><linearGradient id="areaGrad" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#C6A771" stop-opacity="0.5"/><stop offset="1" stop-color="#C6A771" stop-opacity="0"/></linearGradient></defs>`;
  for (let v = 0; v <= max + 1e-9; v += passo) {
    svg += `<line class="p-grade" x1="${m.l}" x2="${W - m.r}" y1="${y(v)}" y2="${y(v)}"/><text class="p-texto" x="${m.l - 8}" y="${y(v) + 4}" text-anchor="end">${max >= 1e6 ? compacto(v) : dinheiro0(v)}</text>`;
  }
  mesesNoEixo(n, W < 460).forEach(mes => {
    const px = x(mes - 1);
    svg += `<line class="p-grade" x1="${px}" x2="${px}" y1="${m.t}" y2="${m.t + ih}"/><line class="p-eixo" x1="${px}" x2="${px}" y1="${m.t + ih}" y2="${m.t + ih + 6}"/><text class="p-texto" x="${px}" y="${H - 8}" text-anchor="middle">Mês ${mes}</text>`;
  });
  svg += `<line class="p-eixo" x1="${m.l}" x2="${m.l}" y1="${m.t}" y2="${m.t + ih}"/><line class="p-eixo" x1="${m.l}" x2="${W - m.r}" y1="${m.t + ih}" y2="${m.t + ih}"/>`;
  const lin = curva(pts);
  svg += `<path d="${lin} L${pts[n - 1][0]},${m.t + ih} L${pts[0][0]},${m.t + ih} Z" fill="url(#areaGrad)"/>`;
  svg += `<line class="p-const" x1="${x(0)}" x2="${x(n - 1)}" y1="${y(F)}" y2="${y(F)}"/>`;
  svg += `<path class="p-linha" d="${lin}"/>`;
  svg += `<g id="p-foco" visibility="hidden"><line class="p-guia" id="p-guia" y1="${m.t}" y2="${m.t + ih}"/><circle class="p-ponto" id="p-ponto" r="6"/></g></svg>`;
  box.innerHTML = svg;

  const foco = box.querySelector('#p-foco');
  const mover = e => {
    const rc = box.getBoundingClientRect();
    const i = Math.max(0, Math.min(n - 1, Math.round(((e.clientX - rc.left - m.l) / iw) * (n - 1))));
    const pt = box.querySelector('#p-ponto'), gd = box.querySelector('#p-guia');
    pt.setAttribute('cx', pts[i][0]); pt.setAttribute('cy', pts[i][1]);
    gd.setAttribute('x1', pts[i][0]); gd.setAttribute('x2', pts[i][0]);
    foco.setAttribute('visibility', 'visible'); tip.hidden = false;
    tip.textContent = `Mês ${i + 1}: ${dinheiroGrande(valores[i])} · constante ${dinheiroGrande(constantes[i])}`;
    tip.style.left = Math.min(Math.max(pts[i][0], 110), W - 110) + 'px';
    tip.style.top = (box.offsetTop + pts[i][1]) + 'px';
  };
  const svgEl = box.querySelector('svg');
  svgEl.addEventListener('pointermove', mover);
  svgEl.addEventListener('pointerleave', () => { foco.setAttribute('visibility', 'hidden'); tip.hidden = true; });

  // Indicadores da projeção
  const soma = a => a.reduce((s, v) => s + v, 0), acum = soma(valores), ultimo = valores[n - 1];
  const itens = [
    ['Faturamento inicial', dinheiro0(F)],
    ['Faturamento no último mês', dinheiroGrande(ultimo)],
    ['Faturamento acumulado', dinheiroGrande(acum)]
  ];
  if (ok(cen.margem)) itens.push(['Lucro acumulado estimado', dinheiroGrande(acum * cen.margem / 100)]);
  itens.push(['Faturamento adicional acumulado', dinheiroGrande(acum - F * n)]);
  itens.push(['Crescimento no período', F > 0 ? percent((ultimo / F - 1) * 100) : '—']);
  el('proj-resumo').innerHTML = itens.map(([t, v]) => `<div class="item"><small>${t}</small><b>${v}</b></div>`).join('');
}

document.querySelectorAll('#abas-periodo button').forEach(b => b.addEventListener('click', () => { proj.meses = Number(b.dataset.meses); renderProjecao(); }));
document.querySelectorAll('#abas-base button').forEach(b => b.addEventListener('click', () => { if (!b.disabled) { proj.base = b.dataset.base; renderProjecao(); } }));
const nC = el('n_cresc'), rC = el('r_cresc');
rC.addEventListener('input', () => { nC.value = rC.value; proj.g = Number(rC.value); renderProjecao(); });
nC.addEventListener('input', () => { rC.value = nC.value; proj.g = Math.min(100, Math.max(0, parseFloat(nC.value) || 0)); renderProjecao(); });
nC.addEventListener('change', () => { nC.value = proj.g; });
window.addEventListener('resize', renderProjecao);

// ---------- capacidades opcionais ----------
[['cap-sdr', 'sdr', 750], ['cap-clo', 'closer', 90]].forEach(([id, chave, padrao]) => {
  el(id).addEventListener('input', () => {
    const v = parseFloat(el(id).value);
    cap[chave] = v > 0 ? v : padrao;                    // capacidade precisa ser positiva
    atualizarTudo();
  });
});

// ---------- Modo escuro ----------
function aplicarTema(t) {
  document.documentElement.setAttribute('data-theme', t);
  const b = el('btn-tema');
  b.setAttribute('aria-label', t === 'dark' ? 'Ativar modo claro' : 'Ativar modo escuro');
  b.title = t === 'dark' ? 'Modo claro' : 'Modo escuro';
}
aplicarTema(document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light');
el('btn-tema').addEventListener('click', () => {
  const novo = document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
  aplicarTema(novo);
  try { localStorage.setItem('apex-tema', novo); } catch (e) { /* sem armazenamento: só vale nesta visita */ }
});

// ---------- 9) COMPARTILHAR, CTA E INÍCIO ----------
let resumo = '';
function aviso(t) { const x = el('toast'); x.textContent = t; x.classList.add('show'); setTimeout(() => x.classList.remove('show'), 2200); }
el('btnWhats').addEventListener('click', () => window.open('https://wa.me/?text=' + encodeURIComponent(resumo), '_blank'));
el('btnInsta').addEventListener('click', async () => {
  try { await navigator.clipboard.writeText(resumo); aviso('Texto copiado! Cole no Instagram.'); } catch { aviso('Não foi possível copiar.'); }
});
el('cta').href = LINK_CTA;

function atualizarTudo() {
  const r = simular(atual);
  renderPaineis(r);
  atualizarInsights();
  renderComparativo();
  renderProjecao();
  resumo = ok(r.F)
    ? `Simulei meu cenário no APEX Business Simulator: faturamento estimado de ${dinheiro0(r.F)}/mês, CAC de ${dinheiro2(r.CAC)} e ROAS de ${vezes(r.ROAS)}.`
    : 'Conheça o APEX Business Simulator, o simulador de performance comercial da APEX Sales Club.';
}
montarCampos('i', el('campos'), atual, atualizarTudo);
atualizarTudo();
