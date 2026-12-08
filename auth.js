/* ============================================================================
   Contapassi PWA — app/auth.js (Fase 7)
   Logica auth lato client: login Google (ID token), richiesta OTP, verifica
   OTP, logout, lettura stato sessione. Nessuna credenziale qui: il Client ID
   Google va in variabile d'ambiente Vercel (GOOGLE_CLIENT_ID) e viene letto
   da /api/config oppure iniettato via script globale.
   ========================================================================== */

const BASE = ''; // stesso origin

/** Stato auth (memoria della sessione corrente, non persistente). */
export const authState = {
  authenticated: false,
  email: null,
};

/** Legge lo stato sessione dal server (/api/auth/me). */
export async function fetchAuthState() {
  try {
    const res = await fetch(`${BASE}/api/auth/me`, { credentials: 'include' });
    const data = await res.json();
    authState.authenticated = data.authenticated === true;
    authState.email = data.email || null;
    return authState;
  } catch (e) {
    console.error('fetchAuthState:', e);
    authState.authenticated = false;
    authState.email = null;
    return authState;
  }
}

/** Avvia il login Google: apre la finestra OAuth, ottiene l'ID token,
 *  lo invia a /api/auth/verify per generare l'OTP.
 *  `clientId` può essere passato oppure letto da window.__GOOGLE_CLIENT_ID.
 *  Restituisce { inviato: true } se l'OTP è stato richiesto. */
export async function googleLogin({ clientId, prompt = 'select_account' } = {}) {
  const cid = clientId || window.__GOOGLE_CLIENT_ID;
  if (!cid) throw new Error('GOOGLE_CLIENT_ID non configurato');

  const redirectUri = `${window.location.origin}/api/auth/verify`; // usato solo se server-side
  // Usiamo il popup implicit flow: Google restituisce l'ID token via callback.
  // Per semplicità e zero dipendenze, usiamo l'endpoint tokeninfo con ID token
  // ottenuto tramite una finestra popup OAuth 2.0 implicit.
  return new Promise((resolve, reject) => {
    const scope = 'openid email profile';
    const nonce = Math.random().toString(36).slice(2);
    const state = Math.random().toString(36).slice(2);
    const url =
      'https://accounts.google.com/o/oauth2/v2/auth' +
      `?client_id=${encodeURIComponent(cid)}` +
      `&redirect_uri=${encodeURIComponent(`${window.location.origin}/auth-callback.html`)}` +
      `&response_type=id_token` +
      `&scope=${encodeURIComponent(scope)}` +
      `&nonce=${encodeURIComponent(nonce)}` +
      `&state=${encodeURIComponent(state)}` +
      `&prompt=${encodeURIComponent(prompt)}`;

    const win = window.open(url, 'google_login', 'width=500,height=600');
    if (!win) return reject(new Error('Popup bloccato'));

    const timer = setTimeout(() => {
      win.close();
      reject(new Error('Timeout login Google'));
    }, 120000);

    const poll = setInterval(() => {
      try {
        if (win.closed) {
          clearInterval(poll);
          clearTimeout(timer);
          reject(new Error('Login annullato'));
          return;
        }
        // Legge il token dall'URL della popup dopo il redirect
        const href = win.location.href || '';
        if (href.includes('#id_token=')) {
          const hash = href.split('#')[1];
          const params = new URLSearchParams(hash);
          const idToken = params.get('id_token');
          const returnedState = params.get('state');
          win.close();
          clearInterval(poll);
          clearTimeout(timer);
          if (returnedState !== state) {
            return reject(new Error('State mismatch OAuth'));
          }
          resolve(verifyIdToken(idToken));
          return;
        }
      } catch (e) {
        // cross-origin: lettura href può fallire dopo redirect, ignoriamo
      }
    }, 500);
  });
}

/** Invia l'ID token a /api/auth/verify per generare l'OTP. */
async function verifyIdToken(idToken) {
  const res = await fetch(`${BASE}/api/auth/verify`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ id_token: idToken }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Verifica fallita');
  return data;
}

/** Inserisce l'OTP a 6 cifre e completa il login. */
export async function submitOtp(email, otp) {
  const res = await fetch(`${BASE}/api/auth/otp`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, otp }),
    credentials: 'include',
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'OTP non valido');
  authState.authenticated = true;
  authState.email = email;
  return data;
}

/** Logout: cancella cookie sessione e stato locale. */
export async function logout() {
  try {
    await fetch(`${BASE}/api/auth/logout`, {
      method: 'POST',
      credentials: 'include',
    });
  } catch (e) {
    console.error('logout:', e);
  }
  authState.authenticated = false;
  authState.email = null;
}

/** Inietta un listener per gestire il redirect callback (se usato). */
export function initAuthCallback() {
  // Placeholder per futuro auth-callback.html; per ora il popup implicit
  // gestisce tutto internamente a googleLogin().
}
