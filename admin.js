let ADM = { matriculas: [], metricas: {}, usuarios: [], disciplinas: [], pacotes: [], pos_vendas: [], aditivos: [] };
const USER = EducAPI.requireAuth(['ADMIN']);

if (USER) carregarAdmin();

function trocarAbaAdmin(tabId, btn) {
  document.querySelectorAll('.adm-tab').forEach(s => s.classList.add('d-none'));
  document.getElementById(tabId).classList.remove('d-none');
  document.querySelectorAll('#adminNav .nav-link').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');
}

async function carregarAdmin() {
  const res = await EducAPI.call({ action: 'bootstrap' });
  if (!res || !res.ok) return;
  ADM.matriculas = res.matriculas || [];
  ADM.metricas = res.metricas || {};
  ADM.usuarios = res.usuarios || [];
  ADM.disciplinas = res.disciplinas || [];
  ADM.pacotes = res.pacotes || [];
  ADM.pos_vendas = res.pos_vendas || [];
  ADM.aditivos = res.aditivos || [];

  document.getElementById('cntDisc').textContent = ADM.disciplinas.length;
  document.getElementById('cntPac').textContent = ADM.pacotes.length;

  renderKPIs();
  renderTabelaGeral();
  renderResumos();
  renderUsuarios();
  renderDisciplinas();
  renderPacotes();
}

function renderKPIs() {
  const m = ADM.metricas;
  const cards = [
    { label: 'Total Matrículas', val: m.total || 0, cls: '' },
    { label: 'Em Conferência (24h)', val: m.em_conferencia || 0, cls: 'gold' },
    { label: 'Devolvidas (24h)', val: m.devolvidas || 0, cls: 'danger' },
    { label: 'Aprovadas', val: m.aprovadas || 0, cls: 'success' },
    { label: 'Conformidade', val: (m.indice_conformidade ?? 100) + '%', cls: 'success' },
    { label: 'Pós-Vendas / Aditivos', val: `${ADM.pos_vendas.length} / ${ADM.aditivos.length}`, cls: 'gold' }
  ];
  document.getElementById('kpiRow').innerHTML = cards.map(c => `
    <div class="col-6 col-md-2">
      <div class="card card-kpi ${c.cls} p-3 bg-white h-100">
        <div class="small text-muted fw-semibold">${c.label}</div>
        <div class="fs-4 fw-bold mt-1">${c.val}</div>
      </div>
    </div>
  `).join('');
}

function renderTabelaGeral() {
  const q = document.getElementById('filtroBusca').value.trim().toLowerCase();
  const st = document.getElementById('filtroStatus').value;
  const lista = ADM.matriculas.filter(m => {
    const txt = `${m.matricula_id} ${m.aluno_nome} ${m.curso_nome} ${m.vendedor_nome}`.toLowerCase();
    return (!q || txt.includes(q)) && (!st || m.status_atual === st);
  });

  const tb = document.getElementById('tbodyGeral');
  if (!lista.length) {
    tb.innerHTML = '<tr><td colspan="6" class="text-center py-4 text-muted">Nenhum registro encontrado.</td></tr>';
    return;
  }

  tb.innerHTML = lista.map(m => {
    const taxa = `Taxa: <strong>${esc(m.taxa_forma || '-')}</strong>${m.taxa_valor ? ' (R$ ' + esc(m.taxa_valor) + ')' : ''}`;
    const mat = m.material_comprovante === 'SIM'
      ? `Mat: Comprovante (${esc(m.material_forma)} R$ ${esc(m.material_valor)})`
      : (m.material_tipo === 'SUPORTE' ? 'Mat: Suporte (site)' : `Mat: Padrão (${esc(m.material_forma)} R$ ${esc(m.material_valor)})`);
    const proto = m.protocolo_ativo
      ? `<span class="badge bg-warning text-dark font-monospace">${esc(m.protocolo_ativo.codigo)}</span><div class="small text-muted" style="font-size:.7rem;">${m.protocolo_ativo.tipo}</div>`
      : '<span class="text-muted small">—</span>';

    return `
      <tr>
        <td class="fw-bold">#${esc(m.matricula_id)}<div class="small text-muted" style="font-size:.72rem;">${esc(m.vendedor_nome)}</div></td>
        <td><div class="fw-semibold">${esc(m.aluno_nome || 'Em preenchimento')}</div><div class="small text-muted">${esc(m.curso_nome || '-')}</div></td>
        <td class="small">${taxa}<div class="text-muted">${mat}</div></td>
        <td>${badgeStatus(m.status_atual)}${renderPrazosHtml(m)}</td>
        <td>${proto}</td>
        <td class="text-end">
          <button class="btn btn-sm btn-outline-dark" onclick="abrirTimelineCompartilhada('${esc(m.matricula_id)}')">
            <i class="fa-solid fa-clock-rotate-left me-1"></i>Linha do Tempo
          </button>
        </td>
      </tr>
    `;
  }).join('');
}

function renderResumos() {
  document.getElementById('admListaPV').innerHTML = ADM.pos_vendas.slice(0, 10).map(p => `
    <div class="border-bottom py-2">
      <strong>#${esc(p.matricula_id)} — ${esc(p.aluno_nome)}</strong>
      <span class="badge bg-success float-end">${esc(p.status_pv)}</span>
      <div class="text-muted" style="font-size:.75rem;">Por: ${esc(p.responsavel_atendimento)} | ${fmtDH(p.data_hora_pv)}</div>
    </div>
  `).join('') || '<div class="text-muted">Nenhum pós-venda ainda.</div>';

  document.getElementById('admListaAd').innerHTML = ADM.aditivos.slice(0, 10).map(a => `
    <div class="border-bottom py-2">
      <strong>#${esc(a.matricula_id)} — ${esc(a.disciplina_nome)} (${a.carga_horaria}h)</strong>
      <span class="badge bg-warning text-dark float-end">${a.prazo_meses}x</span>
      <div class="text-muted" style="font-size:.75rem;">${esc(a.aluno_nome)} | Por: ${esc(a.criado_por)}</div>
    </div>
  `).join('') || '<div class="text-muted">Nenhum aditivo ainda.</div>';
}

// ==================== CRUD USUÁRIOS / SENHAS ====================
function renderUsuarios() {
  const labels = { ADMIN: 'Administrativo / Pedagógico', SECRETARIA: 'Secretaria da Escola', COMERCIAL: 'Gerência Comercial' };
  document.getElementById('tbodyUsuarios').innerHTML = ADM.usuarios.map(u => `
    <tr>
      <td class="fw-semibold">${esc(u.nome)}</td>
      <td><span class="badge bg-light text-dark border">${labels[u.perfil] || u.perfil}</span></td>
      <td>${u.ativo ? '<span class="badge bg-success">Ativo</span>' : '<span class="badge bg-danger">Bloqueado</span>'}</td>
      <td class="text-end text-nowrap">
        <button class="btn btn-sm btn-outline-primary me-1" onclick="abrirModalUsuario('${esc(u.id)}')">Editar / Senha</button>
        <button class="btn btn-sm ${u.ativo ? 'btn-outline-warning' : 'btn-outline-success'} me-1" onclick="toggleUsuario('${esc(u.id)}')">${u.ativo ? 'Bloquear' : 'Liberar'}</button>
        <button class="btn btn-sm btn-outline-danger" onclick="excluirUsuario('${esc(u.id)}')"><i class="fa-solid fa-trash"></i></button>
      </td>
    </tr>
  `).join('');
}

function abrirModalUsuario(id = '') {
  document.getElementById('formUsuario').reset();
  document.getElementById('usrId').value = id;
  if (id) {
    const u = ADM.usuarios.find(x => String(x.id) === String(id));
    document.getElementById('usrTit').textContent = 'Editar Acesso';
    document.getElementById('usrNome').value = u.nome;
    document.getElementById('usrPerfil').value = u.perfil;
    document.getElementById('usrSenha').required = false;
    document.getElementById('usrSenhaHint').textContent = '(deixe em branco para manter a atual)';
  } else {
    document.getElementById('usrTit').textContent = 'Novo Acesso';
    document.getElementById('usrSenha').required = true;
    document.getElementById('usrSenhaHint').textContent = '(obrigatória)';
  }
  bootstrap.Modal.getOrCreateInstance(document.getElementById('modalUsuario')).show();
}

document.getElementById('formUsuario').addEventListener('submit', async (e) => {
  e.preventDefault();
  const res = await EducAPI.call({
    action: 'admin_salvar_usuario',
    id: document.getElementById('usrId').value || undefined,
    nome: document.getElementById('usrNome').value,
    perfil: document.getElementById('usrPerfil').value,
    senha: document.getElementById('usrSenha').value
  });
  if (!res) return;
  alert(res.msg);
  if (res.ok) { bootstrap.Modal.getInstance(document.getElementById('modalUsuario')).hide(); carregarAdmin(); }
});

async function toggleUsuario(id) {
  const res = await EducAPI.call({ action: 'admin_toggle_usuario', id });
  if (res) { alert(res.msg); if (res.ok) carregarAdmin(); }
}

async function excluirUsuario(id) {
  if (!confirm('Excluir permanentemente este acesso?')) return;
  const res = await EducAPI.call({ action: 'admin_excluir_usuario', id });
  if (res) { alert(res.msg); if (res.ok) carregarAdmin(); }
}

// ==================== CRUD DISCIPLINAS ====================
function renderDisciplinas() {
  const q = document.getElementById('buscaDisc').value.trim().toLowerCase();
  const lista = ADM.disciplinas.filter(d => !q || String(d.nome).toLowerCase().includes(q));
  document.getElementById('tbodyDisciplinas').innerHTML = lista.map(d => `
    <tr>
      <td class="fw-semibold">${esc(d.nome)}</td>
      <td>${d.carga_horaria}h</td>
      <td class="text-end text-nowrap">
        <button class="btn btn-sm btn-outline-primary me-1" onclick="abrirModalDisciplina('${esc(d.id)}')">Editar</button>
        <button class="btn btn-sm btn-outline-danger" onclick="excluirDisciplina('${esc(d.id)}')"><i class="fa-solid fa-trash"></i></button>
      </td>
    </tr>
  `).join('');
}

function abrirModalDisciplina(id = '') {
  document.getElementById('formDisciplina').reset();
  document.getElementById('discId').value = id;
  if (id) {
    const d = ADM.disciplinas.find(x => String(x.id) === String(id));
    document.getElementById('discTit').textContent = 'Editar Disciplina';
    document.getElementById('discNome').value = d.nome;
    document.getElementById('discCH').value = d.carga_horaria;
  } else {
    document.getElementById('discTit').textContent = 'Nova Disciplina';
  }
  bootstrap.Modal.getOrCreateInstance(document.getElementById('modalDisciplina')).show();
}

document.getElementById('formDisciplina').addEventListener('submit', async (e) => {
  e.preventDefault();
  const res = await EducAPI.call({
    action: 'admin_salvar_disciplina',
    id: document.getElementById('discId').value || undefined,
    nome: document.getElementById('discNome').value,
    carga_horaria: Number(document.getElementById('discCH').value)
  });
  if (!res) return;
  alert(res.msg);
  if (res.ok) { bootstrap.Modal.getInstance(document.getElementById('modalDisciplina')).hide(); carregarAdmin(); }
});

async function excluirDisciplina(id) {
  if (!confirm('Excluir esta disciplina?')) return;
  const res = await EducAPI.call({ action: 'admin_excluir_disciplina', id });
  if (res) { alert(res.msg); if (res.ok) carregarAdmin(); }
}

// ==================== CRUD PACOTES ====================
function renderPacotes() {
  const q = document.getElementById('buscaPac').value.trim().toLowerCase();
  const lista = ADM.pacotes.filter(p => !q || String(p.nome).toLowerCase().includes(q));
  document.getElementById('tbodyPacotes').innerHTML = lista.map(p => `
    <tr>
      <td class="fw-semibold">${esc(p.nome)}</td>
      <td><span class="badge ${p.categoria === 'CN' ? 'bg-secondary' : 'bg-warning text-dark'}">${esc(p.categoria)}</span></td>
      <td>${p.duracao_meses}m</td>
      <td>${p.carga_total_h}h</td>
      <td>${(p.disciplinas || []).length}</td>
      <td class="text-end text-nowrap">
        <button class="btn btn-sm btn-outline-primary me-1" onclick="abrirModalPacote('${esc(p.id)}')">Editar</button>
        <button class="btn btn-sm btn-outline-danger" onclick="excluirPacote('${esc(p.id)}')"><i class="fa-solid fa-trash"></i></button>
      </td>
    </tr>
  `).join('');
}

function abrirModalPacote(id = '') {
  document.getElementById('formPacote').reset();
  document.getElementById('pacId').value = id;
  document.getElementById('pacDiscList').innerHTML = '';
  if (id) {
    const p = ADM.pacotes.find(x => String(x.id) === String(id));
    document.getElementById('pacTit').textContent = 'Editar Pacote';
    document.getElementById('pacNome').value = p.nome;
    document.getElementById('pacCat').value = p.categoria || 'NOVO';
    document.getElementById('pacDur').value = p.duracao_meses;
    document.getElementById('pacCH').value = p.carga_total_h;
    document.getElementById('pacMens').value = p.mensalidade || '';
    (p.disciplinas || []).forEach(d => addLinhaPacote(d.nome, d.versao, d.ch));
  } else {
    document.getElementById('pacTit').textContent = 'Novo Pacote';
    addLinhaPacote();
  }
  bootstrap.Modal.getOrCreateInstance(document.getElementById('modalPacote')).show();
}

function addLinhaPacote(nome = '', versao = '', ch = '') {
  const row = document.createElement('div');
  row.className = 'row g-1 align-items-center pac-disc-row';
  row.innerHTML = `
    <div class="col-md-6"><input type="text" class="form-control form-control-sm pd-nome" placeholder="Nome da disciplina" value="${esc(nome)}" required></div>
    <div class="col-md-3"><input type="text" class="form-control form-control-sm pd-ver" placeholder="Versão" value="${esc(versao)}"></div>
    <div class="col-md-2"><input type="number" class="form-control form-control-sm pd-ch" placeholder="CH" value="${esc(ch)}" required></div>
    <div class="col-md-1 text-end"><button type="button" class="btn btn-sm btn-outline-danger" onclick="this.closest('.pac-disc-row').remove()">&times;</button></div>
  `;
  document.getElementById('pacDiscList').appendChild(row);
}

document.getElementById('formPacote').addEventListener('submit', async (e) => {
  e.preventDefault();
  const discs = Array.from(document.querySelectorAll('.pac-disc-row')).map(r => ({
    nome: r.querySelector('.pd-nome').value.trim(),
    versao: r.querySelector('.pd-ver').value.trim() || '-',
    ch: Number(r.querySelector('.pd-ch').value || 0)
  })).filter(d => d.nome);

  const res = await EducAPI.call({
    action: 'admin_salvar_pacote',
    id: document.getElementById('pacId').value || undefined,
    nome: document.getElementById('pacNome').value,
    categoria: document.getElementById('pacCat').value,
    duracao_meses: Number(document.getElementById('pacDur').value),
    carga_total_h: Number(document.getElementById('pacCH').value),
    mensalidade: document.getElementById('pacMens').value,
    disciplinas: discs
  });
  if (!res) return;
  alert(res.msg);
  if (res.ok) { bootstrap.Modal.getInstance(document.getElementById('modalPacote')).hide(); carregarAdmin(); }
});

async function excluirPacote(id) {
  if (!confirm('Excluir este pacote?')) return;
  const res = await EducAPI.call({ action: 'admin_excluir_pacote', id });
  if (res) { alert(res.msg); if (res.ok) carregarAdmin(); }
}
