// Supabase Edge Function: sync-notion
// Pegar en Supabase Dashboard → Edge Functions → New Function → "sync-notion"

const NOTION_TOKEN = Deno.env.get('NOTION_TOKEN') ?? '';
const NOTION_TX_DB  = 'f5ae9ee51d534bb78720977abc1b73c7'; // Transacciones
const NOTION_DBT_DB = '3a7251a94abf4f6a8bb3155af671ff2a'; // Deudas Historial

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', {
      headers: {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Headers': 'authorization, content-type',
      },
    });
  }

  try {
    const body = await req.json();
    const { type, record } = body;

    // Webhook de Supabase: INSERT en tabla transactions
    if (type === 'INSERT' && record) {
      await syncTransaction(record);
    }

    // Llamada directa desde la app: { action: 'snapshot_debts', debts: [...] }
    if (body.action === 'snapshot_debts') {
      await snapshotDebts(body.debts, body.period);
    }

    return new Response(JSON.stringify({ ok: true }), {
      headers: {
        'Content-Type': 'application/json',
        'Access-Control-Allow-Origin': '*',
      },
    });
  } catch (e) {
    return new Response(JSON.stringify({ error: e.message }), {
      status: 500,
      headers: { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' },
    });
  }
});

async function syncTransaction(tx: any) {
  const tipo = tx.type === 'income' ? 'Ingreso' : 'Gasto/Pago';
  await fetch('https://api.notion.com/v1/pages', {
    method: 'POST',
    headers: notionHeaders(),
    body: JSON.stringify({
      parent: { database_id: NOTION_TX_DB },
      properties: {
        'Descripción': { title: [{ text: { content: tx.desc ?? '' } }] },
        'Tipo': { select: { name: tipo } },
        'Monto': { number: tx.amount ?? 0 },
        'Fecha': { date: { start: tx.date } },
        'Categoría': { rich_text: [{ text: { content: tx.cat ?? '' } }] },
        'Cuenta': { rich_text: [{ text: { content: tx.account ?? '' } }] },
        'Nota': { rich_text: [{ text: { content: tx.note ?? '' } }] },
        'ID_App': { rich_text: [{ text: { content: String(tx.id) } }] },
      },
    }),
  });
}

async function snapshotDebts(debts: any[], period: string) {
  const today = new Date().toISOString().split('T')[0];
  for (const d of debts) {
    await fetch('https://api.notion.com/v1/pages', {
      method: 'POST',
      headers: notionHeaders(),
      body: JSON.stringify({
        parent: { database_id: NOTION_DBT_DB },
        properties: {
          'Período': { title: [{ text: { content: `${period} — ${d.name}` } }] },
          'Deuda': { rich_text: [{ text: { content: d.name } }] },
          'Saldo': { number: d.balance },
          'Fecha_Snapshot': { date: { start: today } },
        },
      }),
    });
  }
}

function notionHeaders() {
  return {
    'Authorization': `Bearer ${NOTION_TOKEN}`,
    'Content-Type': 'application/json',
    'Notion-Version': '2022-06-28',
  };
}
