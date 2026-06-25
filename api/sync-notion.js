const NOTION_TX_DB  = 'f5ae9ee51d534bb78720977abc1b73c7';
const NOTION_DBT_DB = '3a7251a94abf4f6a8bb3155af671ff2a';

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Headers', 'content-type');
  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'POST') return res.status(405).end();

  const token = process.env.NOTION_TOKEN;
  if (!token) return res.status(500).json({ error: 'NOTION_TOKEN no configurado' });

  const body = req.body;

  try {
    if (body.type === 'INSERT' && body.record) {
      await syncTransaction(body.record, token);
    }
    if (body.action === 'snapshot_debts') {
      await snapshotDebts(body.debts, body.period, token);
    }
    res.status(200).json({ ok: true });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
}

async function syncTransaction(tx, token) {
  await fetch('https://api.notion.com/v1/pages', {
    method: 'POST',
    headers: notionHeaders(token),
    body: JSON.stringify({
      parent: { database_id: NOTION_TX_DB },
      properties: {
        'Descripción': { title: [{ text: { content: tx.desc ?? '' } }] },
        'Tipo':        { select: { name: tx.type === 'income' ? 'Ingreso' : 'Gasto/Pago' } },
        'Monto':       { number: tx.amount ?? 0 },
        'Fecha':       { date: { start: tx.date } },
        'Categoría':   { rich_text: [{ text: { content: tx.cat ?? '' } }] },
        'Cuenta':      { rich_text: [{ text: { content: tx.account ?? '' } }] },
        'Nota':        { rich_text: [{ text: { content: tx.note ?? '' } }] },
        'ID_App':      { rich_text: [{ text: { content: String(tx.id) } }] },
      },
    }),
  });
}

async function snapshotDebts(debts, period, token) {
  const today = new Date().toISOString().split('T')[0];
  for (const d of debts) {
    await fetch('https://api.notion.com/v1/pages', {
      method: 'POST',
      headers: notionHeaders(token),
      body: JSON.stringify({
        parent: { database_id: NOTION_DBT_DB },
        properties: {
          'Período':        { title: [{ text: { content: `${period} — ${d.name}` } }] },
          'Deuda':          { rich_text: [{ text: { content: d.name } }] },
          'Saldo':          { number: d.balance },
          'Fecha_Snapshot': { date: { start: today } },
        },
      }),
    });
  }
}

function notionHeaders(token) {
  return {
    'Authorization': `Bearer ${token}`,
    'Content-Type': 'application/json',
    'Notion-Version': '2022-06-28',
  };
}
