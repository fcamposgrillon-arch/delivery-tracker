const { ImapFlow } = require('imapflow');
const { simpleParser } = require('mailparser');

const PEDIDOYA_SENDER = 'confirmacion@pedidosya.com';

function parsePedidoYaEmail(text) {
  const restMatch = text.match(/^\s*(.+?)\s+comenzó a prepararlo\./m);
  const restaurante = restMatch ? restMatch[1].trim() : null;

  const totalMatches = [...text.matchAll(/Total\s*\|\s*Gs\s*([\d.,]+)/g)];
  let costo = null;
  if (totalMatches.length) {
    const raw = totalMatches[totalMatches.length - 1][1];
    costo = parseInt(raw.replace(/[.,]/g, ''), 10);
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
        const messageId = parsed.messageId || `uid-${uid}`;
        if (knownMessageIds.has(messageId)) continue;

        const subject = parsed.subject || '';
        if (!/confirmamos tu pedido/i.test(subject)) continue;

        const text = parsed.text || '';
        const { restaurante, costo } = parsePedidoYaEmail(text);
        if (!restaurante || !costo) continue;

        found.push({
          messageId,
          restaurante,
          costo,
          horaPedido: (parsed.date || new Date()).toISOString(),
        });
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
