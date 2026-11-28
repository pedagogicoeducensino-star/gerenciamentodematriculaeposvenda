let MATRICULAS = [];
let METRICAS = {};
const USER = EducAPI.requireAuth(['COMERCIAL', 'ADMIN']);

if (USER) {
  if (USER.perfil === 'ADMIN') document.getElementById('btnVoltarAdmin').classList.remove('d-none');
  carregarComercial();
}

async function carregarComercial() {
  const res = await EducAPI.call({ action: 'bootstrap' });
  if (!res || !res.ok) return;
  MATRICULAS = res.matriculas || [];
  METRICAS = res.metricas || {};
  renderKPIs();
  renderTabela();
}

function renderKPIs() {
  const dev = METRICAS.devolvidas || 0;
  const alerta = document.getElementById('alertaDevolucoes');
  if (dev > 0) {
    document.getElementById('qtdDev').textContent = dev;
    alerta.classList.remove('d-none'); alerta.classList.add('d-flex');
  } else {
    alerta.classList.add('d-none'); alerta.classList.remove('d-flex');
  }
  const cards = [
    { label: 'Entregues à Secretaria', val: METRICAS.total || 0, cls: '' },
    { label: 'Aguardando / Conferência', val: (METRICAS.aguardando_recebimento || 0) + (METRICAS.em_conferencia || 0), cls: 'gold' },
    { label: 'Devolvidas (Corrigir 24h)', val: dev, cls: 'danger' },
    { label: 'Aprovadas pela Secretaria', val: METRICAS.aprovadas || 0, cls: 'success' }
  ];
  document.getElementById('kpiRow').innerHTML = cards.map(c => `
    <div class="col-6 col-md-3">
      <div class="card card-kpi ${c.cls} p-3 bg-white h-100">
        <div class="small text-muted fw-semibold">${c.label}</div>
        <div class="fs-3 fw-bold mt-1">${c.val}</div>
      </div>
    </div>
  `).join('');
}

function filtrarDevolvidas() {
  document.getElementById('filtroStatus').value = 'DEVOLVIDA_COMERCIAL';
  renderTabela();
}

function renderTabela() {
  const q = document.getElementById('filtroBusca').value.trim().toLowerCase();
  const st = document.getElementById('filtroStatus').value;
  const lista = MATRICULAS.filter(m => {
    const txt = `${m.matricula_id} ${m.aluno_nome}`.toLowerCase();
    return (!q || txt.includes(q)) && (!st || m.status_atual === st);
  });

  const tb = document.getElementById('tbodyComercial');
  if (!lista.length) {
    tb.innerHTML = '<tr><td colspan="6" class="text-center py-4 text-muted">Nenhuma matrícula entregue ainda.</td></tr>';
    return;
  }

  tb.innerHTML = lista.map(m => {
    const taxa = `<strong>${esc(m.taxa_forma || '-')}</strong>${m.taxa_valor ? ' — R$ ' + esc(m.taxa_valor) : ''}`;
    const mat = m.material_comprovante === 'SIM'
      ? `Comprovante (${esc(m.material_forma)} R$ ${esc(m.material_valor)})`
      : (m.material_tipo === 'SUPORTE'
        ? '<span class="text-warning fw-semibold">Suporte (cadastrar no site)</span>'
        : `Padrão (${esc(m.material_forma)} R$ ${esc(m.material_valor)})`);

    const proto = m.protocolo_ativo
      ? `<span class="badge bg-warning text-dark font-monospace">${esc(m.protocolo_ativo.codigo)}</span>
         <div class="small text-muted" style="font-size:.7rem;">${m.protocolo_ativo.tipo}</div>`
      : '<span class="text-muted small">—</span>';

    let btns = '';
    if (m.status_atual === 'DEVOLVIDA_COMERCIAL') {
      btns += `<button class="btn btn-sm btn-warning fw-semibold me-1" onclick="abrirModalCorrigir('${esc(m.matricula_id)}')">Corrigir</button>`;
    }
    btns += `<button class="btn btn-sm btn-outline-secondary" onclick="abrirTimelineCompartilhada('${esc(m.matricula_id)}')" title="Linha do Tempo">
      <i class="fa-solid fa-clock-rotate-left me-1"></i>Linha do Tempo
    </button>`;

    return `
      <tr>
        <td class="fw-bold">#${esc(m.matricula_id)}
          ${m.aluno_nome ? `<div class="small fw-normal">${esc(m.aluno_nome)}</div>` : ''}
          <div class="small text-muted" style="font-size:.72rem;">${fmtDH(m.data_entrega)}</div>
        </td>
        <td class="small">${taxa}</td>
        <td class="small">${mat}</td>
        <td>${badgeStatus(m.status_atual)}${renderPrazosHtml(m)}</td>
        <td>${proto}</td>
        <td class="text-end text-nowrap">${btns}</td>
      </tr>
    `;
  }).join('');
}

function abrirModalEntrega() {
  document.getElementById('formEntrega').reset();
  atualizarRegrasEntrega();
  bootstrap.Modal.getOrCreateInstance(document.getElementById('modalEntrega')).show();
}

function atualizarRegrasEntrega() {
  const taxaF = document.getElementById('entTaxaForma').value;
  document.getElementById('avisoTaxaDinheiro').classList.toggle('d-none', taxaF !== 'DINHEIRO');
  document.getElementById('boxTaxaValor').classList.toggle('d-none', taxaF === 'ISENTO');
  document.getElementById('entTaxaValor').required = (taxaF !== 'ISENTO' && taxaF !== '');

  const comp = document.getElementById('entMatComp').value;
  const tipo = document.getElementById('entMatTipo').value;
  document.getElementById('boxMatTipo').classList.toggle('d-none', comp !== 'NAO');
  document.getElementById('entMatTipo').required = (comp === 'NAO');

  const isSuporte = (comp === 'NAO' && tipo === 'SUPORTE');
  const exigirPagMat = (comp === 'SIM') || (comp === 'NAO' && tipo === 'PADRAO');
  document.getElementById('avisoMatSuporte').classList.toggle('d-none', !isSuporte);
  document.getElementById('boxMatPagamento').classList.toggle('d-none', !exigirPagMat);
  document.getElementById('entMatValor').required = exigirPagMat;
  document.getElementById('entMatForma').required = exigirPagMat;
}

document.getElementById('formEntrega').addEventListener('submit', async (e) => {
  e.preventDefault();
  const comp = document.getElementById('entMatComp').value;
  const res = await EducAPI.call({
    action: 'entregar_matricula',
    matricula_id: document.getElementById('entMatId').value,
    aluno_nome: document.getElementById('entAluno').value,
    taxa_forma: document.getElementById('entTaxaForma').value,
    taxa_valor: document.getElementById('entTaxaValor').value,
    material_comprovante: comp,
    material_tipo: comp === 'SIM' ? 'PADRAO' : document.getElementById('entMatTipo').value,
    material_forma: document.getElementById('entMatForma').value,
    material_valor: document.getElementById('entMatValor').value
  });
  if (!res) return;
  if (!res.ok) return alert(res.msg);
  bootstrap.Modal.getInstance(document.getElementById('modalEntrega')).hide();
  exibirProtocoloModal('Código de Entrega Gerado', `Entregue em ${fmtDH(res.data_entrega)}. Repasse este código à Secretaria.`, res.codigo);
  carregarComercial();
});

function abrirModalCorrigir(matId) {
  const m = MATRICULAS.find(x => String(x.matricula_id) === String(matId));
  if (!m) return;
  document.getElementById('formCorrigir').reset();
  document.getElementById('corMatId').value = matId;
  document.getElementById('corMotivoBox').innerHTML = `<strong>Motivo da devolução:</strong> ${esc(m.motivo_devolucao_atual)}`;
  document.getElementById('corTaxaForma').value = m.taxa_forma || 'PIX';
  document.getElementById('corTaxaValor').value = m.taxa_valor || '';
  document.getElementById('corMatComp').value = m.material_comprovante || 'SIM';
  document.getElementById('corMatTipo').value = m.material_tipo || 'PADRAO';
  document.getElementById('corMatForma').value = m.material_forma || '';
  document.getElementById('corMatValor').value = m.material_valor || '';
  bootstrap.Modal.getOrCreateInstance(document.getElementById('modalCorrigir')).show();
}

document.getElementById('formCorrigir').addEventListener('submit', async (e) => {
  e.preventDefault();
  const res = await EducAPI.call({
    action: 'corrigir_reenviar',
    matricula_id: document.getElementById('corMatId').value,
    codigo_devolucao: document.getElementById('corCodigo').value,
    taxa_forma: document.getElementById('corTaxaForma').value,
    taxa_valor: document.getElementById('corTaxaValor').value,
    material_comprovante: document.getElementById('corMatComp').value,
    material_tipo: document.getElementById('corMatTipo').value,
    material_forma: document.getElementById('corMatForma').value,
    material_valor: document.getElementById('corMatValor').value,
    nota_correcao: document.getElementById('corNota').value
  });
  if (!res) return;
  if (!res.ok) return alert(res.msg);
  bootstrap.Modal.getInstance(document.getElementById('modalCorrigir')).hide();
  exibirProtocoloModal('Novo Código de Entrega Gerado', 'Correção salva! Envie este novo protocolo para a Secretaria conferir.', res.novo_codigo_entrega);
  carregarComercial();
});
