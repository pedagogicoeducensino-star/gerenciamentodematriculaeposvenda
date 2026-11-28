/**
 * NÚCLEO COMPARTILHADO DO PORTAL EDUC
 * Cole a URL do seu Google Apps Script (.gs) APENAS AQUI!
 * Todas as telas (Login, Comercial, Secretaria e Admin) usam este arquivo.
 */
const API_URL = "https://script.google.com/macros/s/AKfycbznlrPNB7_KEfPwLHx6q5kZOgYpNBKaivYzcZq57NTvYs-1gqyqZtpOSeal9wmE42t0/exec";

const EducAPI = {
  getToken() { return sessionStorage.getItem('educ_token'); },
  getUser() {
    try { return JSON.parse(sessionStorage.getItem('educ_user') || 'null'); }
    catch { return null; }
  },
  setSession(token, user) {
    sessionStorage.setItem('educ_token', token);
    sessionStorage.setItem('educ_user', JSON.stringify(user));
  },
  logout() {
    sessionStorage.clear();
    window.location.href = 'index.html';
  },
  routeByPerfil(perfil) {
    if (perfil === 'ADMIN') return 'admin.html';
    if (perfil === 'SECRETARIA') return 'secretaria.html';
    if (perfil === 'COMERCIAL') return 'comercial.html';
    return 'index.html';
  },
  requireAuth(perfisPermitidos) {
    const token = this.getToken();
    const user = this.getUser();
    if (!token || !user) {
      window.location.href = 'index.html';
      return null;
    }
    if (perfisPermitidos && !perfisPermitidos.includes(user.perfil)) {
      window.location.href = this.routeByPerfil(user.perfil);
      return null;
    }
    const navName = document.getElementById('navUserName');
    const navPerfil = document.getElementById('navUserPerfil');
    const labels = {
      ADMIN: 'ADMINISTRATIVO / PEDAGÓGICO',
      SECRETARIA: 'SECRETARIA DA ESCOLA',
      COMERCIAL: 'GERÊNCIA COMERCIAL'
    };
    if (navName) navName.textContent = user.nome;
    if (navPerfil) navPerfil.textContent = labels[user.perfil] || user.perfil;
    return user;
  },
  toggleLoading(show) {
    const el = document.getElementById('loadingOverlay');
    if (el) el.style.display = show ? 'flex' : 'none';
  },
  async call(payload) {
    if (!API_URL || API_URL.includes('COLE_SUA_URL')) {
      alert('Configure a URL do seu Google Apps Script no arquivo js/api.js antes de usar.');
      return null;
    }
    this.toggleLoading(true);
    try {
      const resp = await fetch(API_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify(Object.assign({ token: this.getToken() }, payload))
      });
      const data = await resp.json();
      if (data.authError) {
        alert(data.msg);
        this.logout();
        return null;
      }
      return data;
    } catch (err) {
      alert('Erro ao conectar com o servidor .gs.\nVerifique se o Web App está implantado como "Qualquer pessoa" e se a URL em js/api.js está correta.\nDetalhes: ' + err.message);
      return null;
    } finally {
      this.toggleLoading(false);
    }
  }
};

// Helpers compartilhados entre os 3 módulos
function esc(str) {
  return String(str == null ? '' : str).replace(/[&<>"']/g, m => (
    { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]
  ));
}

function fmtDH(iso) {
  if (!iso) return '-';
  const d = new Date(iso);
  return isNaN(d.getTime()) ? String(iso) : d.toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
}

function fmtDataBR(isoDate) {
  if (!isoDate) return '-';
  const s = String(isoDate).split('T')[0];
  const partes = s.split('-');
  return partes.length === 3 ? `${partes[2]}/${partes[1]}/${partes[0]}` : s;
}

function copiarElemento(elId) {
  const el = document.getElementById(elId);
  if (!el) return;
  navigator.clipboard.writeText(el.textContent || el.value || '');
  alert('Copiado para a área de transferência!');
}

function badgeStatus(st) {
  const map = {
    AGUARDANDO_RECEBIMENTO: ['bg-secondary', 'Aguardando Recebimento'],
    EM_CONFERENCIA: ['bg-info text-dark', 'Em Conferência (24h)'],
    DEVOLVIDA_COMERCIAL: ['bg-danger', 'Devolvida ao Comercial (24h)'],
    CORRIGIDA_AGUARDANDO_CONFERENCIA: ['bg-primary', 'Corrigida — Reenviada'],
    APROVADA: ['bg-success', 'Conferência Aprovada']
  };
  const [cls, txt] = map[st] || ['bg-dark', st || '-'];
  return `<span class="badge ${cls}">${txt}</span>`;
}

function renderPrazosHtml(m) {
  const agora = Date.now();
  let html = '';
  if (m.status_atual === 'EM_CONFERENCIA' && m.prazo_conferencia_24h) {
    const h = Math.round((new Date(m.prazo_conferencia_24h).getTime() - agora) / 3600000);
    const cls = h < 0 ? 'text-danger fw-bold' : (h <= 4 ? 'text-warning fw-bold' : 'text-muted');
    html += `<div class="small ${cls}" style="font-size:.74rem;"><i class="fa-regular fa-clock me-1"></i>${h < 0 ? 'Conferência 24h vencida!' : 'Restam ' + h + 'h p/ conferir'}</div>`;
  }
  if (m.status_atual === 'DEVOLVIDA_COMERCIAL' && m.prazo_correcao_24h) {
    const h = Math.round((new Date(m.prazo_correcao_24h).getTime() - agora) / 3600000);
    const cls = h < 0 ? 'text-danger fw-bold' : (h <= 4 ? 'text-warning fw-bold' : 'text-muted');
    html += `<div class="small ${cls}" style="font-size:.74rem;"><i class="fa-solid fa-hourglass-half me-1"></i>${h < 0 ? 'Prazo 24h Comercial vencido!' : 'Comercial: restam ' + h + 'h'}</div>`;
  }
  if (m.sla_pos_venda_limite && (!m.pos_venda_status || m.pos_venda_status === 'NAO_INICIADO')) {
    const venc = new Date(m.sla_pos_venda_limite).getTime() < agora;
    html += `<div class="small ${venc ? 'text-danger fw-bold' : 'text-muted'}" style="font-size:.72rem;">Pós-venda (24h úteis): ${fmtDH(m.sla_pos_venda_limite)}</div>`;
  } else if (m.pos_venda_status && m.pos_venda_status !== 'NAO_INICIADO') {
    html += `<div class="small text-success fw-semibold" style="font-size:.72rem;"><i class="fa-solid fa-check-double me-1"></i>Pós-venda: ${esc(m.pos_venda_status)}</div>`;
  }
  return html;
}

async function abrirTimelineCompartilhada(matId) {
  const res = await EducAPI.call({ action: 'timeline', matricula_id: matId });
  if (!res || !res.ok) return;
  document.getElementById('tlMat').textContent = matId;
  document.getElementById('tlBody').innerHTML = (res.eventos || []).map(ev => `
    <div class="timeline-item">
      <div class="d-flex justify-content-between">
        <strong class="text-dark">${esc(String(ev.acao || '').replace(/_/g, ' '))}</strong>
        <span class="small text-muted">${fmtDH(ev.data_hora)}</span>
      </div>
      <div class="small text-secondary mb-1">
        <i class="fa-solid fa-user me-1"></i>${esc(ev.usuario_nome)}
        <span class="badge bg-light text-dark border ms-1">${esc(ev.setor || '')}</span>
      </div>
      <div class="small bg-light p-2 rounded border">${esc(ev.detalhes)}</div>
    </div>
  `).join('') || '<p class="text-muted">Nenhum evento registrado ainda.</p>';
  bootstrap.Modal.getOrCreateInstance(document.getElementById('modalTimeline')).show();
}

function exibirProtocoloModal(titulo, subtitulo, codigo) {
  document.getElementById('protoTit').textContent = titulo;
  document.getElementById('protoSub').textContent = subtitulo;
  document.getElementById('protoCode').textContent = codigo;
  bootstrap.Modal.getOrCreateInstance(document.getElementById('modalProtocolo')).show();
}
