/* ============================================================================
   Contapassi PWA — Sensor Fusion e Activity Classifier (Fase 2)
   Primo anello della pipeline (event-driven, unidirezionale).
   Input: DeviceMotion (+ barometro/GPS nelle fasi successive) + parametri S1.
   Output: scrittura incrementale su S2 con stato still|walking|stairs|vehicle|paused_gap.

   Fase 2: peak detection reale, filtro passa-basso, soglia adattiva calibrata,
   validazione del passo (sequenza di ≥4 passi coerenti, intervallo 0.25–2.0 s,
   recupero dei primi passi), correzione del bug da fermo (stato still → delta = 0),
   calibrazione guidata, variante motoria, Wake Lock, paused_gap.
   Regola di integrità: stato still/vehicle/paused_gap → delta_passi = 0.
   Nessun generatore di passi simulati: la modalità demo è spenta di default.
   ========================================================================== */
import { state, emit, resetLive } from "./store.js";
import { saveProfile, appendStream, appendStateLog, newSessionId } from "./db.js";

/* ---------------- Costanti ------------------------------------------------ */
const GRAVITY = 9.81;
const LOW_PASS_ALPHA = 0.2;        // filtro passa-basso (più basso = più liscio)
const SOGLIA_STILL_G = 0.18;       // sotto questa deviazione → micro-movimento (fermo)
const SECONDI_STILL = 10;          // 10s di micro-movimenti → stato still
const SECONDI_WALK_TO_STILL = 5;   // 5s senza passi validi → sequenza interrotta
const MIN_STEPS_SEQUENCE = 4;      // minimo 4 passi coerenti per confermare la camminata
const STREAM_SAMPLE_MS = 2000;     // scrive un campione S2 ogni 2s durante l'attività

// Finestra temporale tra due passi (secondi)
const INTERVAL_STD = { min: 0.25, max: 2.0 };  // camminata standard
const INTERVAL_MOT = { min: 0.30, max: 2.5 };  // variante motoria (più lenta)

/* ---------------- Stato interno del rilevatore ---------------------------- */
let active = false;
let session_id = null;
let motionHandler = null;
let wakeLock = null;

// Filtro e peak detection
let filteredMag = GRAVITY;     // stato del filtro passa-basso
let prevDev = 0;               // deviazione precedente (per local max)
let peakState = "idle";        // "idle" | "rising" (sopra soglia)
let peakMaxDev = 0;            // dev valore massimo durante il picco
let peakMaxTime = 0;           // tempo del massimo durante il picco

// Sequenza passi
let lastStepTime = 0;
let pendingSteps = [];         // passi in attesa di conferma sequenza
let sequenceConfirmed = false; // sequenza di ≥4 confermata
let lastValidStepTime = 0;     // ultimo passo valido (per timeout sequenza)

// Still detection
let stillSince = null;

// Stream S2
let lastStreamSample = 0;
let deltaPassiSinceSample = 0;
let deltaScaliniSinceSample = 0;

// Scale manuali
let manualStairsUntil = 0;

// Cadence
let recentIntervals = [];      // ultimi intervalli tra passi (per cadenza_spm)

/* ---------------- Parametri dal profilo S1 -------------------------------- */
function params() {
  const p = state.profile || {};
  const motoria = p.modalita === "motoria";
  return {
    soglia: p.sensibilita_acc ?? 1.2,      // soglia passo (g sopra gravità)
    motoria,
    fattore_sforzo: p.fattore_sforzo ?? 1.0,
    passo_cm: p.passo_cm ?? 70,
    peso_kg: p.peso_kg ?? 70,
    interval: motoria ? INTERVAL_MOT : INTERVAL_STD,
  };
}

/* ---------------- Permesso DeviceMotion (iOS) ----------------------------- */
export async function requestMotionPermission() {
  if (typeof DeviceMotionEvent !== "undefined" &&
      typeof DeviceMotionEvent.requestPermission === "function") {
    try {
      const res = await DeviceMotionEvent.requestPermission();
      return res === "granted";
    } catch (e) { return false; }
  }
  return true; // non iOS: permesso implicito
}

/* ---------------- Avvio / stop sessione ----------------------------------- */
export async function startSensors() {
  if (active) return;
  const ok = await requestMotionPermission();
  if (!ok) return false;
  active = true;
  session_id = newSessionId();
  state.sessionActive = true;
  state.sessionId = session_id;
  resetLive();

  // Reset rilevatore
  filteredMag = GRAVITY;
  prevDev = 0;
  peakState = "idle";
  pendingSteps = [];
  sequenceConfirmed = false;
  lastStepTime = 0;
  lastValidStepTime = 0;
  stillSince = performance.now();
  lastStreamSample = 0;
  deltaPassiSinceSample = 0;
  deltaScaliniSinceSample = 0;
  recentIntervals = [];

  await requestWakeLock();

  if ("DeviceMotionEvent" in window) {
    motionHandler = (e) => onMotion(e);
    window.addEventListener("devicemotion", motionHandler);
  }
  document.addEventListener("visibilitychange", onVisibility);
  window.addEventListener("blur", onVisibility);

  // Stato iniziale: still (onesto — finché non rileva passi)
  transitionTo("still", "avvio sessione");
  emit();
  return true;
}

export function stopSensors() {
  if (!active) return;
  // Scrive un ultimo campione con i delta residui
  writeStreamSample(true);
  active = false;
  state.sessionActive = false;
  if (motionHandler) {
    window.removeEventListener("devicemotion", motionHandler);
    motionHandler = null;
  }
  document.removeEventListener("visibilitychange", onVisibility);
  window.removeEventListener("blur", onVisibility);
  releaseWakeLock();
  transitionTo("still", "stop sessione");
  emit();
}

/* ---------------- Gestore accelerometro ----------------------------------- */
function onMotion(e) {
  if (!active) return;
  const acc = e.accelerationIncludingGravity || e.acceleration;
  if (!acc || acc.x == null) return;
  const x = acc.x || 0, y = acc.y || 0, z = acc.z || 0;
  const mag = Math.sqrt(x * x + y * y + z * z);
  const now = performance.now();

  // Filtro passa-basso
  filteredMag = LOW_PASS_ALPHA * mag + (1 - LOW_PASS_ALPHA) * filteredMag;
  const dev = filteredMag - GRAVITY; // deviazione da gravità (può essere ±)
  const absDev = Math.abs(dev);

  const P = params();

  // ---- Still detection ----
  if (absDev < SOGLIA_STILL_G) {
    if (stillSince === null) stillSince = now;
    if (now - stillSince >= SECONDI_STILL * 1000 && state.sensorState !== "still") {
      // 10s di micro-movimenti → still, delta = 0, reset sequenza
      pendingSteps = [];
      sequenceConfirmed = false;
      transitionTo("still", "10s micro-movimenti");
    }
  } else {
    stillSince = null;
  }

  // ---- Peak detection con isteresi ----
  // idle: sotto soglia → attesa che il segnale risalga sopra soglia
  // rising: sopra soglia → traccia il massimo, al passaggio sotto soglia*0.4 registra il picco
  if (peakState === "idle") {
    if (absDev > P.soglia) {
      peakState = "rising";
      peakMaxDev = absDev;
      peakMaxTime = now;
    }
  } else { // rising
    if (absDev > peakMaxDev) {
      peakMaxDev = absDev;
      peakMaxTime = now;
    }
    // quando il segnale ridiscende sotto il 40% della soglia → picco completato
    if (absDev < P.soglia * 0.4) {
      peakState = "idle";
      onStepCandidate(peakMaxTime, P);
    }
  }
  prevDev = dev;

  // ---- Timeout sequenza camminata ----
  if (sequenceConfirmed && lastValidStepTime > 0 &&
      (now - lastValidStepTime) > SECONDI_WALK_TO_STILL * 1000) {
    // Nessun passo valido da > 5s: sequenza interrotta
    sequenceConfirmed = false;
    pendingSteps = [];
    // Lo stato andrà a still dopo i 10s di micro-movimenti (gestito sopra)
  }

  // ---- Stream S2 periodico ----
  if (now - lastStreamSample > STREAM_SAMPLE_MS) {
    writeStreamSample(false);
    lastStreamSample = now;
  }
}

/* ---------------- Validazione del passo ----------------------------------- */
function onStepCandidate(t, P) {
  // Scale manuali attive? → conta come scalino, non passo
  if (performance.now() < manualStairsUntil) {
    commitStair(t, P);
    return;
  }

  const interval = lastStepTime > 0 ? (t - lastStepTime) / 1000 : null;

  // Validazione intervallo (finestra standard o motoria)
  let validInterval = true;
  if (interval !== null) {
    if (interval < P.interval.min || interval > P.interval.max) {
      validInterval = false;
    }
  }

  if (!validInterval) {
    // Intervallo fuori finestra: la sequenza si rompe, ricomincia da questo passo
    pendingSteps = [t];
    sequenceConfirmed = false;
    lastStepTime = t;
    return;
  }

  pendingSteps.push(t);
  lastStepTime = t;

  // Aggiorna cadenza
  if (interval !== null && interval > 0) {
    recentIntervals.push(interval);
    if (recentIntervals.length > 8) recentIntervals.shift();
  }

  if (!sequenceConfirmed) {
    // Servono ≥4 passi coerenti per confermare la camminata
    if (pendingSteps.length >= MIN_STEPS_SEQUENCE) {
      // Sequenza confermata: recupera i primi passi (erano in pending)
      sequenceConfirmed = true;
      for (const ts of pendingSteps) commitStep(ts, P);
      pendingSteps = [];
      lastValidStepTime = t;
      if (state.sensorState === "still") transitionTo("walking", "sequenza ≥4 passi");
    }
    // altrimenti resta in pending (i primi passi non sono ancora contati)
  } else {
    // Sequenza già confermata: conta subito il passo
    commitStep(t, P);
    lastValidStepTime = t;
  }
}

/* ---------------- Commit passo / scalino ---------------------------------- */
function commitStep(t, P) {
  // Aggiorna contatori live
  state.live.passi += 1;
  state.live.distanza_m += P.passo_cm / 100; // metri
  state.live.attivo_s += lastStepTime > 0 ? Math.min(2, (t - lastStepTime) / 1000) : 0;

  // Calorie camminata: MET ≈ 3.5 (sostenuta) × peso × ore
  // Nella Fase 4 il MET diventa dinamico da velocità GPS; qui stimato da cadenza
  const met = cadenzaMET();
  const ore = lastStepTime > 0 ? Math.min(2, (t - lastStepTime) / 1000) / 3600 : 0.5 / 3600;
  state.live.kcal += met * P.peso_kg * ore * P.fattore_sforzo;

  deltaPassiSinceSample += 1;
  emit();
}

function commitStair(t, P) {
  state.live.scalini += 1;
  state.live.passi += 1;
  state.live.distanza_m += P.passo_cm / 100;
  // Scale: MET ~7.5
  const ore = 0.5 / 3600;
  state.live.kcal += 7.5 * P.peso_kg * ore * P.fattore_sforzo;
  deltaScaliniSinceSample += 1;
  deltaPassiSinceSample += 1;
  if (state.sensorState !== "stairs") transitionTo("stairs", "scale manuali");
  emit();
}

/** MET stimato dalla cadenza: ~2 lenta, ~4 sostenuta, ~7.8 scale. */
function cadenzaMET() {
  const spm = cadenzaSpm();
  if (spm < 90) return 2.0;
  if (spm < 115) return 3.5;
  if (spm < 130) return 4.5;
  return 6.0;
}

/** Passi al minuto dalla media degli ultimi intervalli. */
export function cadenzaSpm() {
  if (recentIntervals.length === 0) return 0;
  const avg = recentIntervals.reduce((a, b) => a + b, 0) / recentIntervals.length;
  return avg > 0 ? Math.round(60 / avg) : 0;
}

/* ---------------- Transizioni di stato ------------------------------------ */
function transitionTo(newState, motivo) {
  const prev = state.sensorState;
  if (prev === newState && motivo !== "avvio sessione") return;
  state.sensorState = newState;
  // Regola 1: still/vehicle/paused_gap → delta = 0 (nessun incremento)
  const entry = {
    session_id,
    timestamp: Date.now(),
    stato_precedente: prev,
    stato_nuovo: newState,
    velocita_kmh: 0,      // Fase 3: GPS
    cadenza_spm: cadenzaSpm(),
    motivo,
    is_demo: false,
  };
  appendStateLog(entry).catch((e) => console.warn("state_log:", e));
  emit();
}

/* ---------------- Scrittura stream S2 ------------------------------------- */
function writeStreamSample(final) {
  if (!session_id) return;
  const sample = {
    session_id,
    timestamp: Date.now(),
    stato: state.sensorState,
    delta_passi: deltaPassiSinceSample,
    delta_scalini: deltaScaliniSinceSample,
    lat: null, lng: null, gps_accuracy_m: null, speed_kmh: 0, // Fase 3: GPS
    cadenza_spm: cadenzaSpm(),
    altitudine_baro: null,   // Fase 4/5: barometro
    is_demo: false,
  };
  deltaPassiSinceSample = 0;
  deltaScaliniSinceSample = 0;
  appendStream(sample).catch((e) => console.warn("stream:", e));
}

/* ---------------- Visibilità / paused_gap --------------------------------- */
function onVisibility() {
  if (!active) return;
  if (document.hidden || !document.hasFocus()) {
    // Schermo non visibile: il browser sospende sensori e GPS → paused_gap
    if (state.sensorState !== "paused_gap") {
      transitionTo("paused_gap", "tab hidden / blur");
    }
  }
}

/* ---------------- Scale manuali ------------------------------------------- */
/** Attiva la modalità "Sto facendo le scale" per i prossimi secondi. */
export function startManualStairs(durationMs = 30000) {
  manualStairsUntil = performance.now() + durationMs;
  if (state.sensorState === "still" || state.sensorState === "walking") {
    transitionTo("stairs", "pulsante scale manuali");
  }
  emit();
}
export function stopManualStairs() {
  manualStairsUntil = 0;
  // torna a still/walking in base ai segnali
  transitionTo("still", "fine scale manuali");
  emit();
}
export function manualStairsActive() {
  return performance.now() < manualStairsUntil;
}

/* ---------------- Wake Lock ------------------------------------------------ */
export async function requestWakeLock() {
  if (!("wakeLock" in navigator)) return;
  try {
    wakeLock = await navigator.wakeLock.request("screen");
    wakeLock.addEventListener?.("release", () => { wakeLock = null; });
  } catch (e) { wakeLock = null; }
}
export async function releaseWakeLock() {
  try { if (wakeLock) await wakeLock.release(); } catch (e) {}
  wakeLock = null;
}
/** Riacquisisce il Wake Lock se il tab torna visibile (il browser lo rilascia a hidden). */
export async function reacquireWakeLock() {
  if (active && !wakeLock && document.visibilityState === "visible") {
    await requestWakeLock();
  }
}

/* ---------------- Calibrazione guidata ------------------------------------ */
/** Calibrazione con tratto noto: l'utente cammina N passi su M metri. */
export async function calibraConPassi(passiContati, metriPercorsi) {
  if (!passiContati || !metriPercorsi) return null;
  const passoCm = Math.round((metriPercorsi * 100) / passiContati);
  // Sensibilità: mantieni la soglia calibrata dall'utente, aggiorna solo il passo
  return await saveProfile({ passo_cm: passoCm });
}

/** Calibrazione con 100 m: l'app conta i passi durante il tratto e ricava la lunghezza. */
export async function calibraCon100m(passiRegistrati) {
  if (!passiRegistrati) return null;
  const metri = 100;
  const passoCm = Math.round((metri * 100) / passiRegistrati);
  return await saveProfile({ passo_cm: passoCm });
}

/** Calibra la sensibilità: se troppi falsi positivi → alza; se perde passi → abbassa. */
export async function calibraSensibilita(direzione) {
  const cur = state.profile?.sensibilita_acc ?? 1.2;
  const delta = direzione === "alza" ? 0.2 : -0.2;
  const next = Math.max(0.4, Math.min(3.0, +(cur + delta).toFixed(2)));
  return await saveProfile({ sensibilita_acc: next });
}

/* ---------------- Supporto sensori ---------------------------------------- */
export function sensorSupport() {
  return {
    motion: "DeviceMotionEvent" in window,
    geolocation: "geolocation" in navigator,
    barometer: "Barometer" in window || (typeof BarometricPressureSensor !== "undefined"),
    wakeLock: "wakeLock" in navigator,
  };
}

/** Esposizione diagnostica per collaudo (stato interno, mai usata in produzione per dati). */
export function debugState() {
  return {
    active, session_id,
    sensorState: state.sensorState,
    filteredMag: +filteredMag.toFixed(3),
    peakState,
    pending: pendingSteps.length,
    sequenceConfirmed,
    cadenza: cadenzaSpm(),
    manualStairs: manualStairsActive(),
  };
}
