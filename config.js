/* ============================================================================
   Contapassi PWA — API /api/config (Fase 7)
   Restituisce la configurazione pubblica letta da variabili d'ambiente Vercel:
     VEICOLO_SOGLIA_KMH   (default 25)
     VEICOLO_SECONDI      (default 10)
     LUOGHI_RAGGIO_M      (default 200)
     MODO_DEMO            ("true" | "false", default "false")
   Nessuna informazione sensibile esce da qui.
   ========================================================================== */

export default function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Content-Type', 'application/json');

  if (req.method === 'OPTIONS') {
    res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    res.status(204).end();
    return;
  }

  if (req.method !== 'GET') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  res.status(200).json({
    veicoloSogliaKmh: Number(process.env.VEICOLO_SOGLIA_KMH) || 25,
    veicoloSecondi: Number(process.env.VEICOLO_SECONDI) || 10,
    luoghiRaggioM: Number(process.env.LUOGHI_RAGGIO_M) || 200,
    modoDemo: process.env.MODO_DEMO === 'true',
  });
}
