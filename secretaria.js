const ITENS_CONF_DOC = [
  { key: 'taxa', label: 'Comprovante da Taxa de Matrícula (ou dinheiro entregue)' },
  { key: 'material', label: 'Comprovante / Cadastro do Material Didático' },
  { key: 'rg_cpf', label: 'Xerox RG e CPF (Titular do Contrato e Aluno)' },
  { key: 'endereco', label: 'Comprovante de Endereço (Titular e Aluno)' },
  { key: 'mensalidades', label: 'Quantidade de Mensalidades e Vencimentos' },
  { key: 'prazo_curso', label: 'Prazo do Curso e Matriz de Disciplinas' }
];

const ETAPAS_PV = [
  { n: 1, tit: 'Etapa 1 – Abertura da ligação', itens: ['Contato realizado com o responsável', 'Funcionário se identificou', 'Boas-vindas à família e parabéns pela escolha da Educ'] },
  { n: 2, tit: 'Etapa 2 – Confirmação dos dados cadastrais (CGD)', itens: ['Responsável: Nome, CPF, RG, Endereço e Telefone', 'Aluno: Nome, CPF, RG, E-mail, Telefone principal e WhatsApp'] },
  { n: 3, tit: 'Etapa 3 – Confirmação do curso e horário', itens: ['Curso confirmado', 'Dias da semana, horário de início e término confirmados'] },
  { n: 4, tit: 'Etapa 4 – Reforço das condições contratuais', itens: ['Orientado sobre taxa em caso de rescisão conforme contrato', 'Orientado sobre reposições mediante justificativa e agendamento prévio de práticas'] },
  { n: 5, tit: 'Etapa 5 – Proposta pedagógica e benefícios', itens: ['Diferenciais, professores, metodologia, materiais e suporte pedagógico'] },
  { n: 6, tit: 'Etapa 6 – Orientações de comunicação pelo WhatsApp', itens: ['Salvar número da Secretaria e Sala de Aula', 'Orientação sobre Comunidade de Pais e canais oficiais'] },
  { n: 7, tit: 'Etapa 7 – Encerramento e possíveis questionamentos', itens: ['Perguntou se havia dúvidas e registrou solicitações', 'Finalizou o atendimento cordialmente'] }
];

let DATA = { matriculas: [], metricas: {}, disciplinas: [], pacotes: [], pos_vendas: [], aditivos: [] };
let CONF_STATUS = {};
let ULTIMO_ZAP_MSG = '';
let ULTIMO_ZAP_FONE = '';

const USER = EducAPI.requireAuth(['SECRETARIA', 'ADMIN']);

if (USER) {
  if (USER.perfil === 'ADMIN') document.getElementById('btnVoltarAdmin').classList.remove('d-none');
  renderEtapasPV();
  document.getElementById('confDetalheDev').addEventListener('input', atualizarOcorrenciaConf);
  carregarSecretaria();
}

function trocarAba(tabId, btn) {
  document.querySelectorAll('.sec-tab').forEach(s => s.classList.add('d-none'));
  document.getElementById(tabId).classList.remove('d-none');
  document.querySelectorAll('#secNav .nav-link').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');
}

async function carregarSecretaria() {
  const res = await EducAPI.call({ action: 'bootstrap' });
  if (!res || !res.ok) return;
  DATA.matriculas = res.matriculas || [];
  DATA.metricas = res.metricas || {};
  DATA.disciplinas = res.disciplinas || [];
  DATA.pacotes = res.pacotes || [];
  DATA.pos_vendas = res.pos_vendas || [];
  DATA.aditivos = res.aditivos || [];

  renderKPIs();
  renderTabelaMatriculas();
  popularDatalists();
  renderUltimosPV();
  renderListaAditivos();
}

function popularDatalists() {
  document.getElementById('dlMatriculas').innerHTML = DATA.matriculas
    .map(m => `<option value="${esc(m.matricula_id)}">${esc(m.aluno_nome || 'Sem nome')} — ${esc(m.curso_nome || '')}</option>`).join('');
  document.getElementById('dlPacotes').innerHTML = DATA.pacotes
    .map(p => `<option value="${esc(p.nome)}"></option>`).join('');
  document.getElementById('dlDisciplinas').innerHTML = DATA.disciplinas
    .map(d => `<option value="${esc(d.nome)}">${d.carga_horaria}h</option>`).join('');
}

function renderKPIs() {
  const m = DATA.metricas;
  const cards = [
    { label: 'Aguard. Recebimento', val: m.aguardando_recebimento || 0, cls: '' },
    { label: 'Em Conferência (24h)', val: m.em_conferencia || 0, cls: 'gold' },
    { label: 'Devolvidas ao Comercial', val: m.devolvidas || 0, cls: 'danger' },
    { label: 'Conferência Aprovada', val: m.aprovadas || 0, cls: 'success' },
    { label: 'Pós-Vendas Feitos', val: DATA.pos_vendas.length, cls: 'success' }
  ];
  document.getElementById('kpiRow').innerHTML = cards.map(c => `
    <div class="col-6 col-md">
      <div class="card card-kpi ${c.cls} p-3 bg-white h-100">
        <div class="small text-muted fw-semibold">${c.label}</div>
        <div class="fs-3 fw-bold mt-1">${c.val}</div>
      </div>
    </div>
  `).join('');
}

function renderTabelaMatriculas() {
  const q = document.getElementById('filtroBusca').value.trim().toLowerCase();
  const st = document.getElementById('filtroStatus').value;
  const lista = DATA.matriculas.filter(m => {
    const txt = `${m.matricula_id} ${m.aluno_nome} ${m.curso_nome}`.toLowerCase();
    return (!q || txt.includes(q)) && (!st || m.status_atual === st);
  });

  const tb = document.getElementById('tbodySecretaria');
  if (!lista.length) {
    tb.innerHTML = '<tr><td colspan="5" class="text-center py-4 text-muted">Nenhuma matrícula encontrada.</td></tr>';
    return;
  }

  tb.innerHTML = lista.map(m => {
    const taxaTxt = `Taxa: <strong>${esc(m.taxa_forma || '-')}</strong>${m.taxa_valor ? ' (R$ ' + esc(m.taxa_valor) + ')' : ''}`;
    const matTxt = m.material_comprovante === 'SIM'
      ? `Mat: Comprovante (${esc(m.material_forma)} R$ ${esc(m.material_valor)})`
      : (m.material_tipo === 'SUPORTE'
        ? '<span class="text-warning fw-semibold">Mat: Suporte (site)</span>'
        : `Mat: Padrão (${esc(m.material_forma)} R$ ${esc(m.material_valor)})`);

    let btns = '';
    if (m.status_atual === 'AGUARDANDO_RECEBIMENTO' || m.status_atual === 'CORRIGIDA_AGUARDANDO_CONFERENCIA') {
      btns += `<button class="btn btn-sm btn-dark me-1" onclick="abrirModalReceber('${esc(m.matricula_id)}')"><i class="fa-solid fa-key me-1"></i>Receber</button>`;
    }
    if (m.status_atual === 'EM_CONFERENCIA' || m.status_atual === 'APROVADA') {
      btns += `<button class="btn btn-sm btn-educ me-1" onclick="abrirModalConferencia('${esc(m.matricula_id)}')"><i class="fa-solid fa-clipboard-check me-1"></i>Conferir</button>`;
    }
    btns += `<button class="btn btn-sm btn-outline-secondary" onclick="abrirTimelineCompartilhada('${esc(m.matricula_id)}')" title="Linha do Tempo"><i class="fa-solid fa-clock-rotate-left"></i></button>`;

    return `
      <tr>
        <td class="fw-bold">#${esc(m.matricula_id)}<div class="small text-muted" style="font-size:.72rem;">Entregue: ${fmtDH(m.data_entrega)}</div></td>
        <td><div class="fw-semibold">${esc(m.aluno_nome || 'Preencher na conferência')}</div><div class="small text-muted">${esc(m.curso_nome || '-')}</div></td>
        <td class="small">${taxaTxt}<div class="text-muted">${matTxt}</div></td>
        <td>${badgeStatus(m.status_atual)}${renderPrazosHtml(m)}</td>
        <td class="text-end text-nowrap">${btns}</td>
      </tr>
    `;
  }).join('');
}

// ==================== RECEBIMENTO & CONFERÊNCIA ====================
function abrirModalReceber(matId = '') {
  document.getElementById('formReceber').reset();
  document.getElementById('recMatId').value = matId;
  bootstrap.Modal.getOrCreateInstance(document.getElementById('modalReceber')).show();
}

document.getElementById('formReceber').addEventListener('submit', async (e) => {
  e.preventDefault();
  const matId = document.getElementById('recMatId').value.trim();
  const res = await EducAPI.call({
    action: 'receber_matricula',
    matricula_id: matId,
    codigo: document.getElementById('recCodigo').value
  });
  if (!res) return;
  if (!res.ok) return alert(res.msg);
  bootstrap.Modal.getInstance(document.getElementById('modalReceber')).hide();
  await carregarSecretaria();
  abrirModalConferencia(matId);
});

function abrirModalConferencia(matId) {
  const m = DATA.matriculas.find(x => String(x.matricula_id) === String(matId));
  if (!m) return;
  document.getElementById('confMatId').value = matId;
  document.getElementById('confTituloMat').textContent = matId;

  const resumoMat = m.material_comprovante === 'SIM'
    ? `Comprovante entregue (${m.material_forma} — R$ ${m.material_valor})`
    : (m.material_tipo === 'SUPORTE'
      ? 'SUPORTE (vendedor deve cadastrar no site)'
      : `PADRÃO (${m.material_forma} — R$ ${m.material_valor})`);

  document.getElementById('confResumoComercial').innerHTML = `
    <strong>Entregue pelo Comercial (${esc(m.vendedor_nome)}) em ${fmtDH(m.data_entrega)}:</strong><br>
    Taxa: <strong>${esc(m.taxa_forma || '-')}</strong>${m.taxa_valor ? ' (R$ ' + esc(m.taxa_valor) + ')' : ''} &nbsp;|&nbsp;
    Material: <strong>${esc(resumoMat)}</strong>
  `;

  document.getElementById('confAluno').value = m.aluno_nome || '';
  document.getElementById('confResp').value = m.responsavel_nome || '';
  document.getElementById('confZap').value = m.telefone_whatsapp || '';
  document.getElementById('confPrazoCurso').value = m.prazo_curso_meses || '';
  document.getElementById('confQtdMens').value = m.qtd_mensalidades || '';
  document.getElementById('confHorario').value = m.dias_horario || '';
  document.getElementById('confDataMat').value = m.data_matricula ? String(m.data_matricula).split('T')[0] : new Date().toISOString().split('T')[0];
  document.getElementById('confDinheiroData').value = m.taxa_dinheiro_data ? String(m.taxa_dinheiro_data).split('T')[0] : '';
  document.getElementById('boxConfDinheiroData').classList.toggle('d-none', m.taxa_forma !== 'DINHEIRO');
  document.getElementById('confDetalheDev').value = '';

  const sel = document.getElementById('confPacote');
  sel.innerHTML = '<option value="">Selecione um pacote oficial...</option>' +
    DATA.pacotes.map(p => `<option value="${esc(p.nome)}" ${m.curso_nome === p.nome ? 'selected' : ''}>${esc(p.nome)} (${p.duracao_meses}m / ${p.carga_total_h}h)</option>`).join('');

  CONF_STATUS = {};
  ITENS_CONF_DOC.forEach(it => CONF_STATUS[it.key] = 'CONFORME');
  renderChecklistConf();
  aoEscolherPacoteConf();
  recalcularFinanceiroConf();

  bootstrap.Modal.getOrCreateInstance(document.getElementById('modalConferencia')).show();
}

function renderChecklistConf() {
  document.getElementById('confChecklistGrid').innerHTML = ITENS_CONF_DOC.map(it => {
    const st = CONF_STATUS[it.key];
    const cls = st === 'INCONSISTENTE' ? 'inconsistente' : 'conforme';
    return `
      <div class="col-md-6">
        <div class="conf-item ${cls} d-flex justify-content-between align-items-center gap-2">
          <span class="small fw-semibold">${it.label}</span>
          <div class="btn-group btn-group-sm">
            <button type="button" class="btn ${st === 'CONFORME' ? 'btn-success' : 'btn-outline-success'}" onclick="setConfItem('${it.key}','CONFORME')">OK</button>
            <button type="button" class="btn ${st === 'INCONSISTENTE' ? 'btn-danger' : 'btn-outline-danger'}" onclick="setConfItem('${it.key}','INCONSISTENTE')">Erro</button>
          </div>
        </div>
      </div>
    `;
  }).join('');

  const temErro = Object.values(CONF_STATUS).includes('INCONSISTENTE');
  document.getElementById('boxAlertaInconsistencia').classList.toggle('d-none', !temErro);
  document.getElementById('btnDevolverConf').classList.toggle('d-none', !temErro);
  document.getElementById('btnAprovarConf').classList.toggle('d-none', temErro);
  atualizarOcorrenciaConf();
}

function setConfItem(key, val) {
  CONF_STATUS[key] = val;
  renderChecklistConf();
}

function aoEscolherPacoteConf() {
  const nome = document.getElementById('confPacote').value;
  const pac = DATA.pacotes.find(p => p.nome === nome);
  const box = document.getElementById('confMatrizBox');
  if (pac) {
    if (!document.getElementById('confPrazoCurso').value) document.getElementById('confPrazoCurso').value = pac.duracao_meses;
    if (!document.getElementById('confQtdMens').value) document.getElementById('confQtdMens').value = pac.duracao_meses;
    box.classList.remove('d-none');
    box.innerHTML = `<strong>Matriz Oficial (${esc(pac.nome)} — ${pac.carga_total_h}h / ${pac.duracao_meses}m):</strong> ` +
      (pac.disciplinas || []).map(d => `${esc(d.nome)} (${d.ch}h)`).join(', ');
  } else {
    box.classList.add('d-none');
  }
  recalcularFinanceiroConf();
}

function recalcularFinanceiroConf() {
  const dtStr = document.getElementById('confDataMat').value;
  const prazo1 = Number(document.getElementById('confPrazo1Pag').value || 30);
  const qtd = Number(document.getElementById('confQtdMens').value || 0);
  const dur = Number(document.getElementById('confPrazoCurso').value || 0);
  const chorinho = document.getElementById('confChorinho').checked;
  const box = document.getElementById('confResumoFin');

  if (!dtStr || !qtd) {
    box.innerHTML = '<span class="text-muted">Informe data da matrícula e mensalidades para conferir vencimentos e encerramento.</span>';
    atualizarOcorrenciaConf();
    return;
  }

  const base = new Date(dtStr + 'T12:00:00');
  const primVenc = new Date(base); primVenc.setDate(primVenc.getDate() + prazo1);
  const ultVenc = new Date(primVenc); ultVenc.setMonth(ultVenc.getMonth() + Math.max(0, qtd - 1));
  const enc = new Date(base); enc.setMonth(enc.getMonth() + (dur || qtd));
  if (chorinho) enc.setMonth(enc.getMonth() + 1, 0);

  const f = d => d.toLocaleDateString('pt-BR');
  box.dataset.prim = f(primVenc); box.dataset.ult = f(ultVenc); box.dataset.enc = f(enc);
  box.innerHTML = `<strong>1º Vencimento:</strong> ${f(primVenc)} &nbsp;|&nbsp; <strong>Último Vencimento (${qtd}x):</strong> ${f(ultVenc)} &nbsp;|&nbsp; <strong>Encerramento Pedagógico${chorinho ? ' (c/ chorinho)' : ''}:</strong> ${f(enc)}`;
  atualizarOcorrenciaConf();
}

function atualizarOcorrenciaConf() {
  const aluno = document.getElementById('confAluno').value || '#nome_aluno';
  const curso = document.getElementById('confPacote').value || '#nome_curso';
  const dtMat = document.getElementById('confDataMat').value;
  const prazo1 = document.getElementById('confPrazo1Pag').value + ' dias';
  const qtd = document.getElementById('confQtdMens').value || '-';
  const dur = document.getElementById('confPrazoCurso').value || '-';
  const box = document.getElementById('confResumoFin');
  const erros = ITENS_CONF_DOC.filter(i => CONF_STATUS[i.key] === 'INCONSISTENTE').map(i => i.label);
  const detalhe = document.getElementById('confDetalheDev').value.trim();

  document.getElementById('confOcorrenciaPreview').textContent = `REGISTRO DE OCORRÊNCIA – CONFERÊNCIA CONTRATUAL E PEDAGÓGICA
Na presente data, foi realizada a conferência do contrato referente à matrícula do(a) aluno(a) ${aluno}, no curso de ${curso}.
Dados financeiros conferidos:
- Data da matrícula: ${fmtDataBR(dtMat)}.
- Prazo concedido para o primeiro pagamento: ${prazo1}.
- Primeiro vencimento: ${box.dataset.prim || '-'}.
- Quantidade de mensalidades: ${qtd}.
- Último vencimento previsto: ${box.dataset.ult || '-'}.
Dados pedagógicos conferidos:
- Duração prevista do curso: ${dur} meses.
- Previsão de encerramento pedagógico: ${box.dataset.enc || '-'}.
Resultado da conferência: ${erros.length ? 'Devolvido ao Comercial (prazo 24h)' : 'Aprovado'}.
Inconsistências identificadas: ${erros.length ? erros.join('; ') + (detalhe ? ' — ' + detalhe : '') : 'Nenhuma inconsistência identificada.'}
Responsável pela conferência: ${USER ? USER.nome : ''}.`;
}

async function salvarConferencia(decisao) {
  const matId = document.getElementById('confMatId').value;
  const erros = ITENS_CONF_DOC.filter(i => CONF_STATUS[i.key] === 'INCONSISTENTE').map(i => i.label);
  const detalhe = document.getElementById('confDetalheDev').value.trim();
  if (decisao === 'DEVOLVIDA' && !detalhe) return alert('Descreva o motivo da inconsistência para o Comercial.');

  const box = document.getElementById('confResumoFin');
  const res = await EducAPI.call({
    action: 'salvar_conferencia',
    matricula_id: matId,
    decisao: decisao,
    dados_aluno: {
      aluno_nome: document.getElementById('confAluno').value,
      responsavel_nome: document.getElementById('confResp').value,
      telefone_whatsapp: document.getElementById('confZap').value,
      curso_nome: document.getElementById('confPacote').value,
      qtd_mensalidades: document.getElementById('confQtdMens').value,
      prazo_curso_meses: document.getElementById('confPrazoCurso').value,
      dias_horario: document.getElementById('confHorario').value,
      data_matricula: document.getElementById('confDataMat').value,
      taxa_dinheiro_data: document.getElementById('confDinheiroData').value
    },
    checklist: CONF_STATUS,
    financeiro: { prim: box.dataset.prim, ult: box.dataset.ult, enc: box.dataset.enc },
    detalhe_devolucao: (erros.length ? erros.join(', ') + ' | ' : '') + detalhe,
    ocorrencia_texto: document.getElementById('confOcorrenciaPreview').textContent
  });
  if (!res) return;
  if (!res.ok) return alert(res.msg);

  bootstrap.Modal.getInstance(document.getElementById('modalConferencia')).hide();
  if (res.codigo_devolucao) {
    exibirProtocoloModal('Devolvida ao Comercial (Prazo 24h)', 'Código exclusivo enviado ao Comercial para desbloquear a correção.', res.codigo_devolucao);
  } else {
    alert(res.msg);
  }
  carregarSecretaria();
}

// ==================== PÓS-VENDA & WHATSAPP ====================
function renderEtapasPV() {
  document.getElementById('pvEtapasContainer').innerHTML = ETAPAS_PV.map(et => `
    <div class="card etapa-card shadow-sm p-3 bg-white">
      <div class="d-flex justify-content-between align-items-center mb-2">
        <strong class="small">${et.tit}</strong>
        <select class="form-select form-select-sm pv-et-status" data-et="${et.n}" style="width:160px;">
          <option value="Concluído">Concluído</option>
          <option value="Pendente">Pendente</option>
          <option value="Necessita correção">Necessita correção</option>
        </select>
      </div>
      ${et.itens.map((it, idx) => `
        <div class="form-check">
          <input class="form-check-input pv-et-chk" type="checkbox" id="pv_${et.n}_${idx}" data-et="${et.n}" checked>
          <label class="form-check-label small" for="pv_${et.n}_${idx}">${it}</label>
        </div>
      `).join('')}
      <input type="text" class="form-control form-control-sm mt-2 pv-et-obs" data-et="${et.n}" placeholder="Observação desta etapa (opcional)">
    </div>
  `).join('');
}

function puxarDadosPV() {
  const id = document.getElementById('pvMatId').value.trim();
  const m = DATA.matriculas.find(x => String(x.matricula_id) === id);
  if (!m) return;
  if (m.aluno_nome) document.getElementById('pvAluno').value = m.aluno_nome;
  if (m.responsavel_nome) document.getElementById('pvResp').value = m.responsavel_nome;
  if (m.telefone_whatsapp) document.getElementById('pvZap').value = m.telefone_whatsapp;
  if (m.curso_nome) document.getElementById('pvCurso').value = m.curso_nome;
  if (m.data_matricula) document.getElementById('pvDataMat').value = String(m.data_matricula).split('T')[0];
}

function limparFormPV() {
  ['pvMatId','pvDataMat','pvDataContrato','pvAluno','pvResp','pvZap','pvCurso','pvDias','pvHoraIni','pvHoraFim','pvAtualizacoes','pvDivergencias','pvQuestionamentos','pvEncaminhamentos','pvTelAluno','pvTelExtra'].forEach(id => {
    document.getElementById(id).value = '';
  });
  document.getElementById('pvSalvosAgenda').checked = false;
}

async function gerarESalvarPV() {
  const aluno = document.getElementById('pvAluno').value.trim();
  const resp = document.getElementById('pvResp').value.trim();
  const dtCont = document.getElementById('pvDataContrato').value;
  if (!aluno || !resp || !dtCont) return alert('Preencha Aluno, Responsável Financeiro e Data de Recebimento do Contrato.');

  const hoje = new Date().toLocaleDateString('pt-BR');
  const curso = document.getElementById('pvCurso').value.trim() || 'Curso Educ';
  const dias = document.getElementById('pvDias').value.trim() || 'Conforme programação';
  const hIni = document.getElementById('pvHoraIni').value.trim() || '--:--';
  const hFim = document.getElementById('pvHoraFim').value.trim() || '--:--';
  const linkCom = document.getElementById('pvLinkComunidade').value.trim() || '[Inserir link da Comunidade de Pais]';
  const atualiz = document.getElementById('pvAtualizacoes').value.trim() || 'Dados conferidos sem necessidade de alteração.';
  const diverg = document.getElementById('pvDivergencias').value.trim() || 'Não foram identificadas inconsistências.';
  const quest = document.getElementById('pvQuestionamentos').value.trim() || 'Sem questionamentos ou solicitações adicionais.';
  const encam = document.getElementById('pvEncaminhamentos').value.trim() || 'Nenhum encaminhamento necessário.';
  const stFinal = document.getElementById('pvStatusFinal').value;

  const ocorrencia = `REGISTRO DE OCORRÊNCIA – PÓS-VENDA
Na presente data, foi realizado o procedimento de pós-venda referente à matrícula do(a) aluno(a) ${aluno}, por meio de contato telefônico com o responsável ${resp}.
Controle de datas:
- Data de recebimento do contrato: ${fmtDataBR(dtCont)}.
- Data de realização do pós-venda: ${hoje}.
Durante o atendimento, foram realizadas a confirmação dos dados cadastrais do responsável e do aluno, a conferência das informações de contato e a validação do curso, dias e horários das aulas.
Também foram reforçadas as principais condições contratuais, orientações sobre reposições, aulas práticas, revisões, canais oficiais de atendimento e procedimentos de comunicação pelo WhatsApp.
Atualizações cadastrais: ${atualiz}
Divergências identificadas: ${diverg}
Questionamentos e solicitações: ${quest}
Encaminhamentos: ${encam}
Resultado do atendimento: ${stFinal}.
O responsável recebeu as orientações de boas-vindas e confirmação das informações da matrícula, conforme procedimento de pós-venda da Educ Centro de Ensino.
Atendimento realizado por: ${USER.nome}.`;

  const msgZap = `✨🎓 *BEM-VINDO(A) À EDUC CENTRO DE ENSINO!* 🎓✨

Olá, ${resp}! 🧡

É uma grande alegria receber o(a) ${aluno} na Educ Centro de Ensino!

Agradecemos pela confiança em nossa instituição. Hoje damos início a uma nova jornada de aprendizado, desenvolvimento profissional e muitas conquistas! 🚀

Como parte do nosso atendimento de pós-venda, estamos encaminhando este comunicado para que você tenha acesso às principais orientações sobre o curso e o funcionamento da nossa instituição.

⚠️ *ANTES DO INÍCIO DAS AULAS, CONFIRA AS INFORMAÇÕES IMPORTANTES:*

*1️⃣ Salve nossos números oficiais de atendimento*
📱 *Secretaria Escolar:* (79) 81135913
📱 *Sala de Aula:* (79) 8103-9888
Pedimos que salve os dois números em sua agenda para facilitar o recebimento de avisos, comunicados e informações importantes.

*2️⃣ Conheça e acompanhe o contrato*
O contrato de prestação de serviços foi disponibilizado no momento da matrícula. Recomendamos a leitura atenta para conhecer as condições e os direitos e deveres estabelecidos.
📅 Data de recebimento do contrato: ${fmtDataBR(dtCont)}.

*3️⃣ Confira os dados do curso*
📚 *Curso:* ${curso}
📅 *Dias das aulas:* ${dias}
⏰ *Horário:* ${hIni} às ${hFim}.

*4️⃣ Aulas práticas e direcionadas* 💻
Seu curso contará com atividades práticas e aulas direcionadas. Algumas dessas atividades necessitam de agendamento prévio, por meio dos links disponibilizados pela equipe.

*5️⃣ Faltou à aula? Avise-nos!* 📢
Caso o(a) aluno(a) não possa comparecer, pedimos que comunique antecipadamente à Secretaria. As reposições seguem as condições e os procedimentos estabelecidos pela instituição.

*6️⃣ Utilize o uniforme completo* 👕
Durante as aulas, o(a) aluno(a) deverá utilizar o uniforme completo da Educ, conforme as orientações da instituição.

*7️⃣ Entre na Comunidade de Pais e Responsáveis* 📲
Temos um espaço exclusivo para manter pais e responsáveis informados sobre comunicados, avisos e informações importantes da instituição.
🔗 ${linkCom}

*8️⃣ Conheça a proposta pedagógica do curso* 📖
Quer conhecer melhor o conteúdo, os objetivos e a organização do curso?
👉 Acesse o Projeto Didático-Pedagógico:
https://drive.google.com/file/d/1iybxiWY96T6Awbew6pRgbA4gbmV21jeQ/view?usp=sharing

*9️⃣ Precisa de ajuda? Conte conosco!* 💬
Nossa equipe administrativa e pedagógica está à disposição para orientar, esclarecer dúvidas e acompanhar o desenvolvimento do(a) aluno(a).

🧡 *CONFIRMAÇÃO DO PÓS-VENDA*
As informações cadastrais, o curso e os horários foram conferidos durante nosso contato.
Caso identifique alguma informação incorreta ou tenha alguma dúvida, pedimos que nos informe por aqui.
Se estiver tudo certinho, basta responder *OK* para confirmar o recebimento e a ciência das orientações.

A Educ agradece pela confiança!
Desejamos ao(à) ${aluno} uma excelente jornada de aprendizado e muito sucesso!

🧡 *EDUC CENTRO DE ENSINO – Preparando pessoas para novas oportunidades!*`;

  document.getElementById('pvOcorrenciaOut').textContent = ocorrencia;
  document.getElementById('pvZapOut').textContent = msgZap;
  ULTIMO_ZAP_MSG = msgZap;
  ULTIMO_ZAP_FONE = document.getElementById('pvZap').value.replace(/\D/g, '');

  const etapas = ETAPAS_PV.map(et => ({
    etapa: et.n,
    status: document.querySelector(`.pv-et-status[data-et="${et.n}"]`).value,
    obs: document.querySelector(`.pv-et-obs[data-et="${et.n}"]`).value
  }));

  const res = await EducAPI.call({
    action: 'salvar_pos_venda',
    matricula_id: document.getElementById('pvMatId').value.trim(),
    aluno_nome: aluno,
    responsavel_nome: resp,
    telefone_whatsapp: document.getElementById('pvZap').value.trim(),
    curso_nome: curso,
    data_matricula: document.getElementById('pvDataMat').value,
    data_receb_contrato: dtCont,
    status_pv: stFinal,
    etapas: etapas,
    divergencias: { atualizacoes: atualiz, divergencias: diverg },
    encaminhamentos: { questionamentos: quest, encaminhamentos: encam },
    contatos_cobranca: {
      tel_aluno: document.getElementById('pvTelAluno').value.trim(),
      contato_extra: document.getElementById('pvTelExtra').value.trim(),
      salvos_agenda: document.getElementById('pvSalvosAgenda').checked
    },
    ocorrencia_texto: ocorrencia,
    msg_whatsapp: msgZap
  });

  if (res && res.ok) {
    alert('Pós-venda salvo! Ocorrência CGD e mensagem de WhatsApp geradas ao lado.');
    carregarSecretaria();
  } else if (res) {
    alert(res.msg);
  }
}

function abrirWhatsAppPV() {
  if (!ULTIMO_ZAP_MSG) return alert('Salve o pós-venda primeiro para gerar a mensagem.');
  let fone = ULTIMO_ZAP_FONE || document.getElementById('pvZap').value.replace(/\D/g, '');
  if (!fone) return alert('Informe o número de WhatsApp do responsável.');
  if (fone.length <= 11 && !fone.startsWith('55')) fone = '55' + fone;
  window.open(`https://wa.me/${fone}?text=${encodeURIComponent(ULTIMO_ZAP_MSG)}`, '_blank');
}

function renderUltimosPV() {
  const el = document.getElementById('listaUltimosPV');
  if (!DATA.pos_vendas.length) {
    el.innerHTML = '<div class="text-muted">Nenhum pós-venda registrado ainda.</div>';
    return;
  }
  el.innerHTML = DATA.pos_vendas.slice(0, 15).map((pv, i) => `
    <div class="border-bottom py-2">
      <div class="d-flex justify-content-between">
        <strong>#${esc(pv.matricula_id)} — ${esc(pv.aluno_nome)}</strong>
        <span class="badge bg-success">${esc(pv.status_pv)}</span>
      </div>
      <div class="text-muted" style="font-size:.75rem;">Resp: ${esc(pv.responsavel_nome)} | ${fmtDH(pv.data_hora_pv)}</div>
      <button class="btn btn-link btn-sm p-0" onclick="recarregarTextosPV(${i})">Ver ocorrência / WhatsApp</button>
    </div>
  `).join('');
}

function recarregarTextosPV(idx) {
  const pv = DATA.pos_vendas[idx];
  if (!pv) return;
  document.getElementById('pvOcorrenciaOut').textContent = pv.ocorrencia_texto || '';
  document.getElementById('pvZapOut').textContent = pv.msg_whatsapp || '';
  ULTIMO_ZAP_MSG = pv.msg_whatsapp || '';
  ULTIMO_ZAP_FONE = String(pv.telefone_whatsapp || '').replace(/\D/g, '');
}

// ==================== ADITIVO CONTRATUAL (SOMENTE ADITIVO) ====================
function puxarAlunoAditivo() {
  const id = document.getElementById('adMatId').value.trim();
  const m = DATA.matriculas.find(x => String(x.matricula_id) === id);
  if (m && m.aluno_nome) document.getElementById('adAluno').value = m.aluno_nome;
}

function selecionarDisciplinaAditivo() {
  const nome = document.getElementById('adDisciplina').value.trim();
  const d = DATA.disciplinas.find(x => x.nome.toLowerCase() === nome.toLowerCase());
  if (d) {
    document.getElementById('adCH').value = d.carga_horaria;
    calcularAditivoPreview();
  }
}

function calcularAditivoPreview() {
  const ch = Number(document.getElementById('adCH').value || 0);
  const disc = document.getElementById('adDisciplina').value.trim();
  const ini = document.getElementById('adInicio').value;
  const chorinho = document.getElementById('adChorinho').checked;
  const box = document.getElementById('adResultadoBox');

  if (!ch || ch <= 0) { box.classList.add('d-none'); return null; }

  const bruto = (ch / 8).toFixed(2).replace('.', ',');
  const meses = Math.ceil(ch / 8);
  let conclusaoFmt = '-';
  if (ini) {
    const dt = new Date(ini + 'T12:00:00');
    dt.setMonth(dt.getMonth() + meses);
    if (chorinho) dt.setMonth(dt.getMonth() + 1, 0);
    conclusaoFmt = dt.toLocaleDateString('pt-BR');
  }

  document.getElementById('adBruto').textContent = bruto + ' m';
  document.getElementById('adMensalidades').textContent = meses + (meses === 1 ? ' mensalidade' : ' mensalidades');
  document.getElementById('adConclusao').textContent = conclusaoFmt;
  box.classList.remove('d-none');

  const aluno = document.getElementById('adAluno').value.trim() || '#nome_aluno';
  const mat = document.getElementById('adMatId').value.trim() || '-';

  const occ = `REGISTRO DE OCORRÊNCIA – ADITIVO CONTRATUAL
Referente à matrícula #${mat} do(a) aluno(a) ${aluno}, foi realizado o cálculo de aditivo contratual para a disciplina ${disc || 'informada'}.
- Carga horária da disciplina: ${ch}h (referência padrão: 8h mensais).
- Prazo calculado (arredondado para mensalidades inteiras): ${meses} mensalidade(s).
- Data de início do aditivo: ${ini ? fmtDataBR(ini) : '-'}.
- Data prevista de conclusão: ${conclusaoFmt}.
Atendimento realizado por: ${USER.nome}.`;

  document.getElementById('adOcorrenciaOut').textContent = occ;
  return { ch, disc, meses, ini, conclusaoFmt, occ };
}

async function salvarAditivo() {
  const calc = calcularAditivoPreview();
  if (!calc || !calc.disc || !calc.ini) return alert('Selecione a disciplina, carga horária e data de início do aditivo.');
  const res = await EducAPI.call({
    action: 'salvar_aditivo',
    matricula_id: document.getElementById('adMatId').value.trim(),
    aluno_nome: document.getElementById('adAluno').value.trim(),
    disciplina_nome: calc.disc,
    carga_horaria: calc.ch,
    prazo_meses: calc.meses,
    data_inicio: calc.ini,
    data_conclusao: calc.conclusaoFmt,
    ocorrencia_texto: calc.occ
  });
  if (res && res.ok) {
    alert(res.msg);
    carregarSecretaria();
  } else if (res) alert(res.msg);
}

function renderListaAditivos() {
  const el = document.getElementById('listaAditivos');
  if (!DATA.aditivos.length) {
    el.innerHTML = '<div class="text-muted">Nenhum aditivo registrado ainda.</div>';
    return;
  }
  el.innerHTML = DATA.aditivos.slice(0, 15).map(a => `
    <div class="border-bottom py-2">
      <div class="d-flex justify-content-between">
        <strong>#${esc(a.matricula_id)} — ${esc(a.disciplina_nome)} (${a.carga_horaria}h)</strong>
        <span class="badge bg-warning text-dark">${a.prazo_meses}x</span>
      </div>
      <div class="text-muted" style="font-size:.75rem;">${esc(a.aluno_nome)} | Início: ${fmtDataBR(a.data_inicio)} → Fim: ${esc(a.data_conclusao)}</div>
    </div>
  `).join('');
}
