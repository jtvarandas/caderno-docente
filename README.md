# Caderno Docente — Offline-First Encrypted Teacher Gradebook (PWA)

**Live Demo / Demonstração:** [caderno-docente-jtv.netlify.app](https://caderno-docente-jtv.netlify.app/)

![Caderno Docente — Caderno de avaliação](preview-gradebook.png)

> **EN** — Privacy-first, zero-database Progressive Web App (PWA) for teachers: gradebook, weighted formulas, rubrics, 14-icon attendance & behavior tracking, weekly lesson planner & lesson summaries, timetable, holiday calendar, and random student picker. All personal data is encrypted client-side (**AES-256-GCM** with **PBKDF2-SHA256**) before being stored locally in IndexedDB or optionally synced via Netlify Blobs. Works 100% offline on iPad, iPhone, and desktop.
>
> **PT** — Aplicação web progressiva (PWA) para professores, sem base de dados em claro e com privacidade em primeiro lugar: caderno de avaliação com fórmulas ponderadas e rubricas, assiduidade e comportamento (14 ícones configuráveis), programação semanal e registo de sumários com números de lição, horário, calendário de feriados e seleção aleatória de alunos. Todos os dados são encriptados no dispositivo (**AES-256-GCM** + **PBKDF2-SHA256**) antes de serem guardados em IndexedDB ou sincronizados opcionalmente via Netlify Blobs. Funciona 100% offline no iPad, iPhone e computador.

> **Privacy Notice / Nota de Privacidade:** This repository contains **zero student data, zero personal records, and no database**. Only generic placeholder demo records (`Aluno Exemplo 1–5`) are included for first-run preview.

---

## Screenshots / Capturas de Ecrã

| Assiduidade e Comportamento (14 ícones) | Programação Semanal e Sumários |
| :---: | :---: |
| ![Assiduidade e comportamento](preview-attendance.png) | ![Programação semanal e sumários](preview-planner.png) |

| Calendário Escolar e Pausas |
| :---: |
| ![Calendário mensal com pausas escolares](preview-calendar.png) |

---

## Key Features / Funcionalidades Principais

- **End-to-End Client-Side Encryption** — Password-protected vault using Web Crypto API (`PBKDF2-SHA256`, 150,000 iterations + `AES-256-GCM`). The sync backend only receives an encrypted ciphertext envelope and a separate verifier hash.
- **Offline-First PWA (iPad / iPhone / Desktop)** — Installable via *Add to Home Screen* with a network-first Service Worker (`sw.js`) and full local cache (zero external CDN dependencies).
- **Gradebook & Evaluation** — Multiple tabs per class, numeric (`0–20`, `0–100`, `0–10`), qualitative, text, icon, rubric, and weighted-formula columns with real-time recalculation, fixed student numbering (deleting a student preserves remaining numbers), CSV export, and random student picker with full-cycle tracking.
- **Attendance & Behavior** — 14 configurable statuses with custom weights, quick *All Present* action, and per-student attendance summaries.
- **Lesson Planning & Summaries (*Sumários*)** — Weekly block planner with expandable sections (*Objetivos*, *Recursos*, *Atividades*, *Acompanhamento*), searchable *Sumários* log indexed by lesson number, and didactic units.
- **Timetable & Holiday Calendar** — Weekly schedule grid and monthly/weekly calendar with school breaks automatically suppressing classes.
- **Encrypted Portability** — Export/restore full encrypted backups (`.enc`) and import encrypted class/summary transfer packages (`.enc` / `.json`).

---

## Architecture / Arquitetura

```text
caderno-docente/
├── public/                     # Static PWA assets (zero external dependencies)
│   ├── index.html              # App shell & password lock screen
│   ├── manifest.webmanifest    # PWA manifest for iOS / iPadOS / desktop
│   ├── sw.js                   # Offline Service Worker (network-first + cache fallback)
│   ├── css/app.css             # Responsive UI styles
│   ├── icons/                  # App & Apple Touch icons
│   └── js/
│       ├── app.js              # Router, navigation & modals
│       ├── crypto.js           # PBKDF2-SHA256 + AES-256-GCM Web Crypto module
│       ├── storage.js          # IndexedDB encrypted vault & cloud sync manager
│       ├── defaults.js         # Generic initial configuration & demo placeholders
│       ├── icons.js            # Inline SVG icon set
│       ├── utils.js            # Dates, holidays, formulas & attendance calculations
│       └── views/              # Today, Groups, Gradebook, Planning, Scheduler, Calendar, Settings
├── netlify/functions/sync.mjs  # Optional serverless encrypted-blob sync (Netlify Blobs)
├── netlify.toml                # Netlify build & security headers configuration
└── dev_server.py               # Local Python dev server with local sync simulation
```

---

## Run Locally / Executar Localmente

No build step or database installation required:

```bash
python3 dev_server.py
# Open http://127.0.0.1:8765
```

Or deploy directly to **Netlify** (with Netlify Blobs enabled for automatic encrypted sync across devices).

---

## License / Licença

MIT © 2026 João Varandas
