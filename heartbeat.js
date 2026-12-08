/* ============================================================================
   Contapassi PWA — API /api/heartbeat (Fase 7, C9 della relazione cardio)
   Riceve conteggi anonimi aggregati dall'app (orologi collegati, connessioni
   fallite per categoria) e restituisce OK. Nessun valore individuale esce dal
   dispositivo (G-PRIV-1).
   Accetta POST con JSON: { hr_collegati: number, hr_fallite_categoria: string }
   ========================================================================== */

const hrCounts = {
  collegati: 0,
  fallite: {}, // categoria -> conteggio
};

export default function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Content-Type', 'application/json');

  if (req.method === 'OPTIONS') {
    res.setHeader('Access-Control-Allow-Methods', 'POST, GET, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    res.status(204).end();
    return;
  }

  if (req.method === 'GET') {
    return res.status(200).json({ ...hrCounts });
  }

  if (req.method === 'POST') {
    const body = req.body || {};
    if (body.hr_collegati != null) {
      hrCounts.collegati = Number(body.hr_collegati);
    }
    if (body.hr_fallite_categoria) {
      const cat = String(body.hr_fallite_categoria);
      hrCounts.fallite[cat] = (hrCounts.fallite[cat] || 0) + 1;
    }
    return res.status(200).json({ ok: true });
  }

  res.status(405).json({ error: 'Method not allowed' });
}
