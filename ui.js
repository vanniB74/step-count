/* ============================================================================
   Contapassi PWA — UI kit (Fase 1)
   Componenti condivisi: icone SVG, toast, avatar, ring, progress, pagina "coming soon".
   Nessuna logica di sensore o di business: solo markup e presentazione.
   ========================================================================== */

export const ICONS = {
  burger: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="3" y1="12" x2="21" y2="12"></line><line x1="3" y1="6" x2="21" y2="6"></line><line x1="3" y1="18" x2="21" y2="18"></line></svg>`,
  close: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>`,
  play: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="5 3 19 12 5 21 5 3"></polygon></svg>`,
  stop: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="6" y="6" width="12" height="12"></rect></svg>`,
  stairs: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 3l18 18"></path></svg>`,
  water: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 8 8 10 8 10z"></path></svg>`,
  bolt: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M13 2L3 14h9l-1 8 10-12h-9l1-8z"></path></svg>`,
  calendar: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"></rect><line x1="16" y1="2" x2="16" y2="6"></line><line x1="8" y1="2" x2="8" y2="6"></line><line x1="3" y1="10" x2="21" y2="10"></line></svg>`,
  heart: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"></path></svg>`,
  award: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" y1="8" cy="7" r="4"></circle><polyline points="8.21 13.89 7 23 12 20 17 23 15.79 13.88"></polyline></svg>`.replace('y1="8"', 'cy="8"'),
  map: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="1 6 1 22 8 18 16 22 23 18 23 2 16 6 8 2 1 6"></polygon><line x1="8" y1="2" x2="8" y2="18"></line><line x1="16" y1="6" x2="16" y2="18"></line></svg>`,
  user: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"></path><circle cx="12" cy="7" r="4"></circle></svg>`,
  food: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 13h18M2 7h18"></path><path d="M22 19v-5c0-1.1-0.9-2-2-2H4c-1.1 0-2 0.9-2 2v5z"></path></svg>`,
  chevronRight: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="9 18 15 12 9 6"></polyline></svg>`,
  lock: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"></rect><path d="M7 11V7a5 5 0 0 1 10 0v4"></path></svg>`,
  info: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"></circle><line x1="12" y1="16" x2="12" y2="12"></line><line x1="12" y1="8" x2="12.01" y2="8"></line></svg>`,
};

let toastTimer = null;

/** Mostra un toast temporaneo in fondo allo schermo. */
export function toast(msg, ms = 2500) {
  const el = document.getElementById("toast");
  if (!el) return;
  el.textContent = msg;
  el.classList.add("show");
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove("show"), ms);
}

/** Avatar HTML per un profilo: iniziali o immagine. */
export function avatarHTML(p) {
  const src = p.avatar_tipo === "foto" && p.avatar_ref ? p.avatar_ref
    : p.avatar_tipo === "avatar" && p.avatar_ref ? `assets/img/avatars/${p.avatar_ref}.png`
    : null;
  if (src) return `<img class="hero__avatar" src="${src}" alt="Foto profilo">`;
  const initial = (p.nome || "O").slice(0, 1).toUpperCase();
  return `<div class="hero__avatar initials" aria-hidden="true">${initial}</div>`;
}

/** Barra di progresso lineare. */
export function progress(valore, massimo, tipo = "") {
  const pct = massimo <= 0 ? 0 : Math.min(100, Math.round((valore / massimo) * 100));
  return `<div class="progress ${tipo}"><span style="width:${pct}%"></span></div>`;
}

/** Anello circolare di percentuale. */
export function ring(valore, massimo, tipo = "") {
  const pct = massimo <= 0 ? 0 : Math.min(100, Math.round((valore / massimo) * 100));
  return `<div class="ring" style="--p:${pct}" title="${tipo}"><div class="ring__inner"><div class="big">${valore}</div><div class="sm">${tipo}</div></div></div>`;
}

/** Pagina "coming soon" per le fasi future. */
export function pageComingSoon(titolo, fase, desc, icona = "info") {
  return `<section class="page"><header class="app-topbar"><h1 class="app-topbar__title">${titolo}</h1><button id="burgerBtn" class="burger" aria-label="Apri menu">${ICONS.burger}</button></header><div class="card mt-3"><h3 class="card__title">${ICONS[icona] || ICONS.info} ${titolo}</h3><p class="text-muted" style="font-size:var(--fs-sm)">${desc}</p><p class="text-muted" style="font-size:var(--fs-xs)">Disponibile dalla ${fase}.</p></div></section>`;
}
