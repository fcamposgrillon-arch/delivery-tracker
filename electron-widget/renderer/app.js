const ESTADOS = {
  pendiente: { label: '🕐 Pendiente' },
  en_camino: { label: '🛵 En camino' },
  entregado: { label: '✅ Entregado' },
  demorado: { label: '⏳ Demorado' },
  cancelado: { label: '✕ Cancelado' },
};

let orders = [];

function fmt(n) {
  return '₲ ' + Math.round(n).toLocaleString('es-PY');
}

function fmtTime(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  return d.toLocaleString('es-PY', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });
}

function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

function orderCard(o, full) {
  const est = ESTADOS[o.estado] || ESTADOS.pendiente;
  const estBadge = `<span class="badge estado ${o.estado}">${est.label}</span>`;
  const origenBadge = o.origen === 'gmail' ? '<span class="badge origen" title="Importado de Gmail">📧 auto</span>' : '';
  const actions = full
    ? `<div class="order-actions">
        <select class="estado-select" data-id="${o.id}">
          ${Object.entries(ESTADOS).map(([k, v]) => `<option value="${k}" ${k === o.estado ? 'selected' : ''}>${v.label}</option>`).join('')}
        </select>
        <button class="del-btn" data-id="${o.id}">✕</button>
      </div>`
    : '';
  return `<div class="order-card">
    <div class="order-top">
      <div class="order-rest">${escapeHtml(o.restaurante)}</div>
      <div class="order-cost">${fmt(o.costo)}</div>
    </div>
    <div class="order-meta">
      <span class="badge plataforma">${escapeHtml(o.plataforma)}</span>
      ${estBadge}
      ${origenBadge}
      <span class="order-time">${fmtTime(o.horaPedido)}</span>
    </div>
    ${actions}
  </div>`;
}

async function loadOrders() {
  orders = await window.api.getOrders();
  render();
}

function render() {
  renderSummary();
  renderRecent();
  renderAll();
}

function renderSummary() {
  const total = orders.reduce((s, o) => s + o.costo, 0);
  document.getElementById('totalGastado').textContent = fmt(total);
  document.getElementById('totalPedidos').textContent = orders.length;
}

function renderRecent() {
  const list = document.getElementById('recentList');
  const recent = orders.slice(0, 5);
  list.innerHTML = recent.length ? recent.map((o) => orderCard(o, false)).join('') : '<div class="empty">Todavía no hay pedidos 🍙</div>';
}

function renderAll() {
  const list = document.getElementById('allList');
  const q = document.getElementById('searchInput').value.trim().toLowerCase();
  const estadoFilter = document.getElementById('estadoFilter').value;
  const plataformaFilter = document.getElementById('plataformaFilter').value;

  const filtered = orders.filter((o) => {
    if (q && !o.restaurante.toLowerCase().includes(q)) return false;
    if (estadoFilter && o.estado !== estadoFilter) return false;
    if (plataformaFilter && o.plataforma !== plataformaFilter) return false;
    return true;
  });

  list.innerHTML = filtered.length ? filtered.map((o) => orderCard(o, true)).join('') : '<div class="empty">Sin resultados</div>';

  list.querySelectorAll('.estado-select').forEach((sel) => {
    sel.addEventListener('change', async () => {
      await window.api.updateOrder(sel.dataset.id, { estado: sel.value });
      await loadOrders();
    });
  });
  list.querySelectorAll('.del-btn').forEach((btn) => {
    btn.addEventListener('click', async () => {
      await window.api.deleteOrder(btn.dataset.id);
      await loadOrders();
    });
  });
}

document.querySelectorAll('.tab-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.tab-btn').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    document.querySelectorAll('.tab-content').forEach((tc) => tc.classList.add('hidden'));
    document.getElementById('tab-' + btn.dataset.tab).classList.remove('hidden');
  });
});

document.getElementById('addForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const restaurante = document.getElementById('restauranteInput').value.trim();
  const plataforma = document.getElementById('plataformaInput').value;
  const costo = parseFloat(document.getElementById('costoInput').value);
  const estado = document.getElementById('estadoInput').value;
  if (!restaurante || !costo || costo <= 0) return;
  await window.api.addOrder({ restaurante, plataforma, costo, estado, horaPedido: new Date().toISOString() });
  e.target.reset();
  document.getElementById('estadoInput').value = 'pendiente';
  await loadOrders();
});

['searchInput', 'estadoFilter', 'plataformaFilter'].forEach((id) => {
  document.getElementById(id).addEventListener('input', renderAll);
});

document.getElementById('closeBtn').addEventListener('click', () => window.api.hideWidget());

function fmtSyncTime(iso) {
  if (!iso) return 'Todavía no sincronizó';
  return 'Última sincronización: ' + fmtTime(iso);
}

async function renderGmailStatus() {
  const status = await window.api.gmailGetStatus();
  const disconnectedBox = document.getElementById('gmailDisconnected');
  const connectedBox = document.getElementById('gmailConnected');
  if (status.connected) {
    disconnectedBox.classList.add('hidden');
    connectedBox.classList.remove('hidden');
    document.getElementById('gmailAccountLabel').textContent = status.email;
    document.getElementById('gmailLastSync').textContent = fmtSyncTime(status.lastSyncAt);
  } else {
    disconnectedBox.classList.remove('hidden');
    connectedBox.classList.add('hidden');
  }
  return status;
}

document.getElementById('gmailConnectBtn').addEventListener('click', async () => {
  const email = document.getElementById('gmailEmailInput').value.trim();
  const appPassword = document.getElementById('gmailPasswordInput').value.trim();
  const msg = document.getElementById('gmailConnectMsg');
  msg.className = 'gmail-msg';
  msg.textContent = '';
  if (!email || !appPassword) {
    msg.className = 'gmail-msg err';
    msg.textContent = 'Completá el correo y la contraseña de aplicación.';
    return;
  }
  msg.textContent = 'Conectando…';
  const result = await window.api.gmailConnect(email, appPassword);
  if (result.ok) {
    msg.className = 'gmail-msg ok';
    msg.textContent = `Conectado. Se importaron ${result.imported} pedidos.`;
    document.getElementById('gmailPasswordInput').value = '';
    await renderGmailStatus();
    await loadOrders();
  } else {
    msg.className = 'gmail-msg err';
    msg.textContent = result.error || 'No se pudo conectar.';
  }
});

document.getElementById('gmailSyncBtn').addEventListener('click', async () => {
  const msg = document.getElementById('gmailSyncMsg');
  msg.className = 'gmail-msg';
  msg.textContent = 'Sincronizando…';
  const result = await window.api.gmailSyncNow();
  if (result.ok) {
    msg.className = 'gmail-msg ok';
    msg.textContent = `Listo. Se importaron ${result.imported} pedidos nuevos.`;
    await renderGmailStatus();
    await loadOrders();
  } else {
    msg.className = 'gmail-msg err';
    msg.textContent = result.error || 'No se pudo sincronizar.';
  }
});

document.getElementById('gmailDisconnectBtn').addEventListener('click', async () => {
  await window.api.gmailDisconnect();
  document.getElementById('gmailSyncMsg').textContent = '';
  await renderGmailStatus();
});

window.api.onGmailSynced(async () => {
  await loadOrders();
  await renderGmailStatus();
});

loadOrders();
renderGmailStatus();
