const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { app } = require('electron');

function getFilePath() {
  return path.join(app.getPath('userData'), 'orders.json');
}

function readAll() {
  const file = getFilePath();
  if (!fs.existsSync(file)) return [];
  try {
    const raw = fs.readFileSync(file, 'utf-8');
    const data = JSON.parse(raw);
    return Array.isArray(data) ? data : [];
  } catch (e) {
    console.error('No se pudo leer orders.json:', e);
    return [];
  }
}

function writeAll(orders) {
  fs.mkdirSync(path.dirname(getFilePath()), { recursive: true });
  fs.writeFileSync(getFilePath(), JSON.stringify(orders, null, 2), 'utf-8');
}

function getAll() {
  return readAll().sort((a, b) => b.ts - a.ts);
}

function add(order) {
  const orders = readAll();
  const item = {
    id: crypto.randomUUID(),
    restaurante: (order.restaurante || 'Sin nombre').slice(0, 60),
    plataforma: order.plataforma || 'Otro',
    costo: Math.max(0, Number(order.costo) || 0),
    estado: order.estado || 'pendiente',
    horaPedido: order.horaPedido || new Date().toISOString(),
    horaEntrega: order.horaEntrega || null,
    notas: (order.notas || '').slice(0, 200),
    origen: order.origen || 'manual',
    emailMessageId: order.emailMessageId || null,
    ts: Date.now(),
  };
  orders.push(item);
  writeAll(orders);
  return item;
}

function getImportedEmailIds() {
  return new Set(readAll().map((o) => o.emailMessageId).filter(Boolean));
}

function normalizeName(s) {
  return String(s || '').toLowerCase().trim().replace(/\s+/g, ' ');
}

// Finds an existing order (manual or otherwise) that looks like it's the
// same real-world order as the one a Gmail sync is about to import - same
// restaurant name, same cost, placed within `windowMs` of each other - and
// isn't linked to an email yet. Used to avoid creating a duplicate when the
// user already logged the order by hand before the confirmation email synced.
function findUnlinkedMatch(restaurante, costo, horaPedidoIso, windowMs) {
  const target = normalizeName(restaurante);
  const targetTime = new Date(horaPedidoIso).getTime();
  return (
    readAll().find((o) => {
      if (o.emailMessageId) return false;
      if (normalizeName(o.restaurante) !== target) return false;
      if (Number(o.costo) !== Number(costo)) return false;
      return Math.abs(new Date(o.horaPedido).getTime() - targetTime) <= windowMs;
    }) || null
  );
}

function update(id, patch) {
  const orders = readAll();
  const idx = orders.findIndex((o) => o.id === id);
  if (idx === -1) return null;
  orders[idx] = { ...orders[idx], ...patch };
  if (patch.estado === 'entregado' && !orders[idx].horaEntrega) {
    orders[idx].horaEntrega = new Date().toISOString();
  }
  writeAll(orders);
  return orders[idx];
}

function remove(id) {
  const orders = readAll().filter((o) => o.id !== id);
  writeAll(orders);
  return true;
}

module.exports = { getAll, add, update, remove, getImportedEmailIds, findUnlinkedMatch };
