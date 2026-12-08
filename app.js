/* ============================================================================
   Contapassi PWA — Entry point (Fase 1)
   Inizializza lo store, disegna il drawer, mostra la home e gestisce l'onboarding.
   ========================================================================== */
import { initStore, state, subscribe, webmaster } from "./store.js";
import { renderPage } from "./pages.js";
import { fetchAuthState } from "./auth.js";
import { ICONS } from "./ui.js";

/* ---------------- Navigazione drawer --------------------------------------- */
const NAV = [
  { page: "home", label: "Home", icon: "🏠" },
  { page: "mappa", label: "Percorso e mappa", icon: "🗺️" },
  { page: "profilo", label: "Profilo", icon: "👤" },
  { page: "giornaliero", label: "Giornaliero", icon: "📅" },
  { page: "benessere", label: "Benessere", icon: "❤️" },
  { page: "alimenti", label: "Alimenti", icon: "🍎" },
  { page: "certificati", label: "Certificati", icon: "🏅" },
  { page: "contatti", label: "Contatti", icon: "☎️" },
  { page: "faq", label: "FAQ", icon: "❓" },
];

function renderDrawer() {
  const p = state.profile || {};
  const head = document.getElementById("drawerHead");
  const nav = document.getElementById("drawerNav");
  if (!head || !nav) return;

  head.innerHTML = `
    <div class="drawer__head">
      <div class="drawer__avatar ${p.avatar_tipo === "foto" ? "initials" : ""}" aria-hidden="true">${p.nome ? p.nome.slice(0, 1).toUpperCase() : "?"}</div>
      <div>
        <div class="drawer__name">${p.nome || "Ospite"}</div>
        <div class="drawer__sub">Contapassi — PWA</div>
      </div>
      <button id="drawerClose" class="drawer__close" aria-label="Chiudi menu">${ICONS.close}</button>
    </div>`;

  let navItems = NAV.map((n) =>
    `<li><a href="#" data-page="${n.page}" class="drawer__nav-item">${n.icon} <span>${n.label}</span></a></li>`
  ).join("");

  if (webmaster.authenticated) {
    navItems += `<li><a href="#" data-page="webmaster" class="drawer__nav-item">⚙️ <span>Webmaster</span></a></li>`;
  }

  nav.innerHTML = navItems;

  document.getElementById("drawerClose")?.addEventListener("click", () => {
    document.getElementById("drawer")?.classList.remove("open");
    document.getElementById("drawerScrim")?.classList.remove("open");
  });
  document.getElementById("drawerScrim")?.addEventListener("click", () => {
    document.getElementById("drawer")?.classList.remove("open");
    document.getElementById("drawerScrim")?.classList.remove("open");
  });
  nav.querySelectorAll("a").forEach((a) => {
    a.addEventListener("click", (ev) => {
      ev.preventDefault();
      renderPage(a.dataset.page);
      document.getElementById("drawer")?.classList.remove("open");
      document.getElementById("drawerScrim")?.classList.remove("open");
    });
  });
}

/* ---------------- Onboarding ---------------------------------------------- */
async function initOnboard() {
  const form = document.getElementById("onboardForm");
  const backdrop = document.getElementById("onboard");
  const input = document.getElementById("on-nome");
  if (!form || !backdrop || !input) return;

  if (state.profile && state.profile.nome) {
    backdrop.hidden = true;
    return;
  }

  form.addEventListener("submit", async (ev) => {
    ev.preventDefault();
    const nome = (input.value || "").trim();
    if (!nome) return;
    await window.contapassiUpdateProfile?.({ nome }) || fetch("/api/profile", { method: "POST", body: JSON.stringify({ nome }) }).catch(() => {});
    backdrop.hidden = true;
    location.reload();
  });
}

/* ---------------- Avvio ---------------------------------------------------- */
(async () => {
  try {
    await initStore();

    // Fase 7: Verifica stato auth webmaster al caricamento
    const auth = await fetchAuthState();
    if (auth.authenticated) {
      const { setWebmaster } = await import("./store.js");
      setWebmaster(true, auth.email);
    }

    renderDrawer();
    renderPage("home");
    initOnboard();

    // Esponi updateProfile globalmente per l'onboarding
    window.contapassiUpdateProfile = async (patch) => {
      const { updateProfile } = await import("./store.js");
      await updateProfile(patch);
    };

    subscribe(() => {
      renderDrawer();
    });
  } catch (e) {
    console.error("Contapassi avvio fallito:", e);
  }
})();
