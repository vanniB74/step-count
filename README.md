# step-count
# 👟 Contapassi (`step-count`)

> **Passi veri, privacy sul dispositivo.**  
> Progressive Web App (PWA) installabile per il monitoraggio reale di passi, scalini, calorie e percorso, progettata con approccio *local-first* per mantenere i dati sul dispositivo dell'utente.

---

## ✨ Caratteristiche principali

- **Rilevamento reale (`sensors.js`):** conteggio accurato di passi, scalini, calorie bruciate e tracciamento del percorso tramite i sensori del dispositivo.
- **Privacy *Local-First* (`db.js`, `store.js`):** i dati personali, il profilo e lo storico delle attività restano memorizzati localmente sul dispositivo.
- **PWA Installabile (`manifest.webmanifest`, `sw.js`):** supporto completo all'installazione su Android, iOS e Desktop in modalità `standalone` con tema scuro nativo (`#0B1628`) e funzionamento offline.
- **Interfaccia Modulare & Accessibile:**
  - Schermata di avvio animata (*Splash Screen*) e flusso di onboarding guidato al primo accesso.
  - Menu di navigazione a cassetto (*Drawer*) con pulsante dedicato per l'installazione rapida dell'app.
  - Design dark-mode ottimizzato per schermi mobili (`viewport-fit=cover`).
- **Autenticazione & Backend Serverless:** integrazione Google OAuth e endpoint serverless (`/api/auth`, `/api/heartbeat`, `/api/config`) predisposti per **Vercel** e **Netlify Functions**.

---

## 🛠️ Stack Tecnologico

- **Frontend:** HTML5 semantico, CSS3 (`styles/app.css`), JavaScript ES Modules (`app/app.js`)
- **Architettura Client:** `sensors.js`, `db.js`, `store.js`, `pages.js`, `ui.js`, `sw.js`
- **Serverless & Auth:** Google Identity / OAuth, Vercel Serverless Functions (`/api`), Netlify Functions (`/netlify/functions`)
- **CI/CD & Hosting:** GitHub Actions (`.github/workflows/blank.yml`), Vercel, Netlify

---

## 📂 Struttura del Progetto

```text
step-count/
├── .github/
│   └── workflows/
│       └── blank.yml          # Pipeline CI su push/PR verso main
├── api/
│   ├── auth/
│   │   └── [...action].js     # Endpoint autenticazione & verifica OTP
│   ├── config.js              # Configurazione client/server
│   └── heartbeat.js           # Health-check servizio
├── app/
│   ├── app.js                 # Entry point applicativo (ES Module)
│   ├── db.js                  # Gestione database locale
│   ├── pages.js               # Routing e viste dell'applicazione
│   ├── sensors.js             # Lettura sensori di movimento/passi
│   ├── store.js               # Gestione stato globale
│   └── ui.js                  # Componenti UI, drawer e notifiche toast
├── assets/
│   └── img/                   # Icone PWA, favicon, splash logo e hero image
├── netlify/
│   └── functions/             # Mirror serverless per deploy su Netlify
├── styles/
│   └── app.css                # Stili globali e tema dark (#0B1628)
├── index.html                 # App shell principale
├── manifest.webmanifest       # Manifest PWA (standalone, portrait)
├── sw.js                      # Service Worker per caching e offline
└── README.md
