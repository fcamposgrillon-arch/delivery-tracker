const { ImapFlow } = require('imapflow');
const { simpleParser } = require('mailparser');

const PEDIDOYA_SENDER = 'confirmacion@pedidosya.com';

function stripTags(html) {
  return html
    .replace(/<[^>]*>/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&nbsp;/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

// PedidoYa's confirmation emails are HTML-only (no text/plain MIME part), so
// `html` is the real-world path; `text` is kept as a fallback in case some
// variant does ship a plain-text part.
function parsePedidoYaEmail({ text, html }) {
  let restaurante = null;
  if (text) {
    const m = text.match(/^\s*(.+?)\s+comenzó a prepararlo\./m);
    if (m) restaurante = m[1].trim();
  }
  if (!restaurante && html) {
    const pre = html.match(/<div class="pre-header">([\s\S]*?)<\/div>/);
    const source = pre ? pre[1] : html;
    const m = stripTags(source).match(/^(.+?)\s+comenzó a prepararlo\.?$/);
    if (m) restaurante = m[1].trim();
  }

  let costo = null;
  if (text) {
    const totalMatches = [...text.matchAll(/Total\s*\|\s*Gs\s*([\d.,]+)/g)];
    if (totalMatches.length) {
      costo = parseInt(totalMatches[totalMatches.length - 1][1].replace(/[.,]/g, ''), 10);
    }
  }
  if (costo === null && html) {
    const m = html.match(/<span>\s*Total\s*<\/span>[\s\S]*?<span>\s*Gs\s*([\d.,]+)\s*<\/span>/i);
    if (m) costo = parseInt(m[1].replace(/[.,]/g, ''), 10);
  }

  return { restaurante, costo };
}

async function fetchPedidoYaOrders({ email, appPassword }, { sinceDate, knownMessageIds }) {
  const client = new ImapFlow({
    host: 'imap.gmail.com',
    port: 993,
    secure: true,
    auth: { user: email, pass: appPassword },
    logger: false,
  });

  const found = [];
  await client.connect();
  try {
    const lock = await client.getMailboxLock('INBOX');
    try {
      const searchQuery = { from: PEDIDOYA_SENDER };
      if (sinceDate) searchQuery.since = sinceDate;
      const uids = await client.search(searchQuery, { uid: true });

      for (const uid of uids) {
        const msg = await client.fetchOne(uid, { source: true, envelope: true }, { uid: true });
        if (!msg || !msg.source) continue;

        const parsed = await simpleParser(msg.source);

        const subject = parsed.subject || '';
        if (!/confirmamos tu pedido/i.test(subject)) continue;

        const { restaurante, costo } = parsePedidoYaEmail({ text: parsed.text || '', html: parsed.html || '' });
        if (!restaurante || !costo) continue;

        const horaPedido = (parsed.date || new Date()).toISOString();
        // parsed.messageId (the RFC822 Message-ID header) is the real identity
        // of the email, but it's not always present/stable through IMAP, so
        // fall back to a deterministic key built from the parsed order data
        // itself rather than the IMAP UID (which can shift between syncs).
        const messageId = parsed.messageId || `content-${restaurante}-${costo}-${horaPedido}`;
        if (knownMessageIds.has(messageId)) continue;
        knownMessageIds.add(messageId);

        found.push({ messageId, restaurante, costo, horaPedido });
      }
    } finally {
      lock.release();
    }
  } finally {
    await client.logout().catch(() => {});
  }

  return found;
}

async function testConnection({ email, appPassword }) {
  const client = new ImapFlow({
    host: 'imap.gmail.com',
    port: 993,
    secure: true,
    auth: { user: email, pass: appPassword },
    logger: false,
  });
  await client.connect();
  await client.logout().catch(() => {});
}

module.exports = { parsePedidoYaEmail, fetchPedidoYaOrders, testConnection };
