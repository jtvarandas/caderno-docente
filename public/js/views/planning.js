// "Programação e acompanhamento" — faithful Additio weekly planner & sumários + units
import { ICONS } from '../icons.js';
import {
  esc, uid, toISODate, parseISODate, addDays, getMondayOfWeek,
  getISOWeekNumber, MONTHS_PT, WEEKDAYS_PT,
  getHolidayForDate, getSessionsForDate, hexToRgba,
  formatShortDatePT, getLessonNumber
} from '../utils.js';

const DEFAULT_SECTIONS = () => [
  { id: uid('sec'), title: 'Objetivos', content: '' },
  { id: uid('sec'), title: 'Recursos', content: '' },
  { id: uid('sec'), title: 'Atividades', content: '' },
  { id: uid('sec'), title: 'Acompanhamento', content: '' }
];

export function renderPlanningView(container, ctx) {
  const onlyGroupId = ctx.routeParams.groupId || null;
  const subtab = ctx.routeParams.subtab || 'week'; // 'week' | 'units'
  const anchorISO = ctx.routeParams.anchorDate || toISODate(new Date());
  const monday = getMondayOfWeek(parseISODate(anchorISO));
  const weekNum = getISOWeekNumber(monday);
  const monthLabel = `${MONTHS_PT[monday.getMonth()]} ${monday.getFullYear()} - Semana ${weekNum}`;
  const expandedKeys = ctx.uiCache.expandedPlanningKeys || (ctx.uiCache.expandedPlanningKeys = new Set());

  const hideWeekends = Boolean(ctx.state.settings?.hideWeekends);
  const dayCount = hideWeekends ? 5 : 7;
  const days = Array.from({ length: dayCount }, (_, i) => addDays(monday, i));

  const activeGroups = ctx.state.groups.filter(g => !g.archived);
  const currentGroup = onlyGroupId ? ctx.state.groups.find(g => g.id === onlyGroupId) : null;

  if (currentGroup) {
    ctx.setGroupHeader(currentGroup, 'planning');
  }

  let contentHtml = '';

  if (subtab === 'week') {
    const colsHtml = days.map(d => {
      const iso = toISODate(d);
      const isToday = iso === toISODate(new Date());
      const holiday = getHolidayForDate(iso, ctx.state.holidays);
      const sessions = getSessionsForDate(iso, ctx.state, onlyGroupId);

      const cardsHtml = holiday
        ? `<div class="planning-holiday-box">${esc(holiday.title)}</div>`
        : sessions.map(s => {
            const plan = ctx.state.planning[s.key] || { lessonNumber: '', title: '', sections: DEFAULT_SECTIONS() };
            const isOpen = expandedKeys.has(s.key);
            const bg = hexToRgba(s.groupColor, 0.14);
            const border = hexToRgba(s.groupColor, 0.55);
            const lessonNum = getLessonNumber(plan);

            const sectionsHtml = isOpen ? `
              <div class="plan-sections">
                ${(plan.sections || []).map((sec, idx) => `
                  <div class="plan-section-item">
                    <input class="plan-sec-title" data-plan-key="${esc(s.key)}" data-sec-idx="${idx}" value="${esc(sec.title)}" placeholder="Secção" />
                    <textarea class="plan-sec-body" rows="2" data-plan-key="${esc(s.key)}" data-sec-idx="${idx}" placeholder="Escrever...">${esc(sec.content || '')}</textarea>
                  </div>
                `).join('')}
                <button class="plan-add-sec-btn" data-add-sec="${esc(s.key)}">+ Adicionar secção</button>
              </div>
            ` : '';

            return `
              <div class="plan-card" style="background:${bg};border-color:${border}" data-card-key="${esc(s.key)}">
                <div class="plan-card-head">
                  <div class="plan-card-time" style="color:${s.groupColor}">${esc(s.start)} - ${esc(s.end)}${s.room ? ` · ${esc(s.room)}` : ''}</div>
                  <button class="plan-card-gear" style="color:${s.groupColor}" data-plan-gear="${esc(s.key)}" data-group-id="${esc(s.groupId)}" data-date="${esc(iso)}" data-time="${esc(s.start)}" title="Opções da sessão">
                    ${ICONS.gear}
                  </button>
                </div>
                <div class="plan-card-group-row">
                  <div class="plan-card-group" style="color:${s.groupColor}">${esc(s.groupTitle)}</div>
                  <label class="plan-lesson-pill" title="Número da lição">
                    <span>Lição</span>
                    <input type="text" class="plan-lesson-input" data-plan-lesson="${esc(s.key)}" value="${esc(lessonNum)}" placeholder="n.º" />
                  </label>
                </div>
                <div class="plan-card-title-row">
                  <textarea class="plan-title-input" rows="2" placeholder="Título / Sumário..." data-plan-title="${esc(s.key)}" data-group-id="${esc(s.groupId)}" data-date="${esc(iso)}" data-start="${esc(s.start)}" data-end="${esc(s.end)}">${esc(plan.title || '')}</textarea>
                  <button class="plan-expand-btn ${isOpen ? 'open' : ''}" data-toggle-expand="${esc(s.key)}" title="Expandir secções">
                    ${ICONS.chevronDown}
                  </button>
                </div>
                ${sectionsHtml}
              </div>
            `;
          }).join('');

      return `
        <div class="planning-day-col ${isToday ? 'is-today' : ''}">
          <div class="planning-day-head">
            <div class="planning-weekday">${WEEKDAYS_PT[d.getDay()]}</div>
            <div class="planning-daynum">${d.getDate()} ${MONTHS_PT[d.getMonth()].toLowerCase()}</div>
          </div>
          <div class="planning-day-cards">
            ${cardsHtml}
            ${!holiday ? `<button class="plan-add-extra-btn" data-add-extra="${esc(iso)}" title="Adicionar sessão extra">+ Sessão</button>` : ''}
          </div>
        </div>
      `;
    }).join('');

    contentHtml = `<div class="planning-week-grid cols-${dayCount}">${colsHtml}</div>`;
  } else if (subtab === 'summaries') {
    const sumSearch = (ctx.uiCache.summarySearch || '').trim().toLowerCase();
    const sortDesc = ctx.uiCache.summarySortDesc !== false;
    const groupMap = new Map(ctx.state.groups.map(g => [g.id, g]));

    const entries = [];
    for (const [key, plan] of Object.entries(ctx.state.planning || {})) {
      if (!plan) continue;
      const parts = key.split('__');
      const gid = plan.groupId || parts[0];
      const date = plan.date || parts[1] || '';
      const time = plan.start || parts[2] || '';
      if (onlyGroupId && gid !== onlyGroupId) continue;
      const lessonNum = getLessonNumber(plan);
      const titleText = String(plan.title || '').trim();
      const nonEmptySections = (plan.sections || []).filter(sec => sec.content && sec.content.trim());
      if (!titleText && !lessonNum && !nonEmptySections.length) continue;

      const g = groupMap.get(gid);
      if (sumSearch) {
        const hay = `${lessonNum} ${titleText} ${date} ${g?.title || ''} ${nonEmptySections.map(x => x.content).join(' ')}`.toLowerCase();
        if (!hay.includes(sumSearch)) continue;
      }
      entries.push({
        key,
        gid,
        groupTitle: g?.title || gid,
        groupColor: g?.color || '#007681',
        date,
        time,
        lessonNum,
        lessonNumInt: parseInt(lessonNum, 10) || 0,
        title: titleText,
        sections: nonEmptySections
      });
    }

    entries.sort((a, b) => {
      const cmp = `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`) || (a.lessonNumInt - b.lessonNumInt);
      return sortDesc ? -cmp : cmp;
    });

    contentHtml = `
      <div class="summaries-stage">
        <div class="summaries-toolbar">
          <input type="search" id="sum-search-inp" class="summaries-search" value="${esc(ctx.uiCache.summarySearch || '')}" placeholder="Filtrar por n.º de lição, data ou texto do sumário..." />
          <button class="btn-secondary small" id="sum-sort-btn">${sortDesc ? 'Mais recentes primeiro' : 'Ordem cronológica (1 → N)'}</button>
          <span class="muted-small">${entries.length} sumários registados</span>
        </div>
        <div class="summaries-list">
          ${entries.length ? entries.map(e => `
            <div class="summary-log-card" style="border-left:4px solid ${esc(e.groupColor)}">
              <div class="summary-log-head">
                <div class="summary-log-meta">
                  ${e.lessonNum ? `<span class="lesson-num-badge" style="background:${esc(e.groupColor)}">Lição n.º ${esc(e.lessonNum)}</span>` : ''}
                  <strong style="color:${esc(e.groupColor)}">${esc(e.groupTitle)}</strong>
                  <span class="muted-small">${esc(formatShortDatePT(e.date))}${e.time ? ` · ${esc(e.time)}` : ''}</span>
                </div>
                <button class="btn-chip-subtle" data-jump-week="${esc(e.date)}">Ver na semana</button>
              </div>
              <div class="summary-log-body">${esc(e.title).replace(/\n/g, '<br/>')}</div>
              ${e.sections.length ? `
                <div class="summary-log-sections">
                  ${e.sections.map(sec => `<div><strong>${esc(sec.title)}:</strong> ${esc(sec.content)}</div>`).join('')}
                </div>
              ` : ''}
            </div>
          `).join('') : `<div class="empty-inline">Sem sumários registados para este filtro.</div>`}
        </div>
      </div>
    `;
  } else {
    // Units view
    const targetGroups = currentGroup ? [currentGroup] : activeGroups;
    contentHtml = `
      <div class="units-stage">
        ${targetGroups.map(g => `
          <div class="units-group-card">
            <div class="units-group-head" style="border-left:4px solid ${g.color}">
              <div>
                <h3 style="color:${g.color}">${esc(g.title)}</h3>
                <div class="muted-small">${esc(g.subtitle || '')}</div>
              </div>
              <button class="btn-chip" data-add-unit="${esc(g.id)}">+ Nova unidade</button>
            </div>
            <div class="units-list">
              ${(g.units || []).length ? g.units.map(u => `
                <div class="unit-item">
                  <div class="unit-item-main">
                    <div class="unit-item-title">${esc(u.title)}</div>
                    <div class="muted-small">${u.sessionsPlanned || 0} sessões previstas ${u.notes ? `· ${esc(u.notes)}` : ''}</div>
                  </div>
                  <button class="icon-btn-danger" data-del-unit="${esc(g.id)}:${esc(u.id)}" title="Remover">${ICONS.trash}</button>
                </div>
              `).join('') : `<div class="muted-small" style="padding:12px 0">Sem unidades criadas para este grupo.</div>`}
            </div>
          </div>
        `).join('')}
      </div>
    `;
  }

  container.innerHTML = `
    <div class="planning-view">
      <div class="week-nav-bar">
        <button class="nav-arrow-btn" id="plan-prev-week" title="Semana anterior">${ICONS.chevronLeft}</button>
        <div class="week-nav-center">
          <span class="week-nav-title">${esc(monthLabel)}</span>
          <button class="btn-chip-subtle" id="plan-today-btn">Hoje</button>
          <select id="plan-group-filter" class="inline-select" title="Filtrar por grupo">
            <option value="">Todos os grupos</option>
            ${activeGroups.map(g => `<option value="${esc(g.id)}" ${onlyGroupId === g.id ? 'selected' : ''}>${esc(g.title)}</option>`).join('')}
          </select>
        </div>
        <button class="nav-arrow-btn" id="plan-next-week" title="Semana seguinte">${ICONS.chevronRight}</button>
      </div>

      <div class="subtabs-bar">
        <button class="subtab-btn ${subtab === 'week' ? 'active' : ''}" data-subtab="week">Semana</button>
        <button class="subtab-btn ${subtab === 'summaries' ? 'active' : ''}" data-subtab="summaries">Sumários</button>
        <button class="subtab-btn ${subtab === 'units' ? 'active' : ''}" data-subtab="units">Unidades</button>
      </div>

      ${contentHtml}
    </div>
  `;

  // Navigation
  container.querySelector('#plan-prev-week').addEventListener('click', () => {
    ctx.navigate('planning', { groupId: onlyGroupId, subtab, anchorDate: toISODate(addDays(monday, -7)) });
  });
  container.querySelector('#plan-next-week').addEventListener('click', () => {
    ctx.navigate('planning', { groupId: onlyGroupId, subtab, anchorDate: toISODate(addDays(monday, 7)) });
  });
  container.querySelector('#plan-today-btn').addEventListener('click', () => {
    ctx.navigate('planning', { groupId: onlyGroupId, subtab, anchorDate: toISODate(new Date()) });
  });
  container.querySelector('#plan-group-filter').addEventListener('change', (e) => {
    ctx.navigate('planning', { groupId: e.target.value || null, subtab, anchorDate: anchorISO });
  });
  container.querySelectorAll('[data-subtab]').forEach(btn => {
    btn.addEventListener('click', () => {
      ctx.navigate('planning', { groupId: onlyGroupId, subtab: btn.dataset.subtab, anchorDate: anchorISO });
    });
  });

  // Helper to ensure plan record exists
  function ensurePlan(key, meta = {}) {
    if (!ctx.state.planning[key]) {
      ctx.state.planning[key] = {
        title: '',
        sections: DEFAULT_SECTIONS(),
        ...meta
      };
    }
    return ctx.state.planning[key];
  }

  // Inline auto-resize + save for sumários & lesson numbers
  container.querySelectorAll('.plan-lesson-input').forEach(inp => {
    inp.addEventListener('input', () => {
      const plan = ensurePlan(inp.dataset.planLesson);
      plan.lessonNumber = inp.value.trim();
      ctx.save();
    });
  });

  const sumSearchInp = container.querySelector('#sum-search-inp');
  if (sumSearchInp) {
    sumSearchInp.addEventListener('input', (e) => {
      ctx.uiCache.summarySearch = e.target.value;
      ctx.rerender();
      const restored = container.querySelector('#sum-search-inp');
      if (restored) {
        restored.focus();
        restored.setSelectionRange(restored.value.length, restored.value.length);
      }
    });
  }
  const sumSortBtn = container.querySelector('#sum-sort-btn');
  if (sumSortBtn) {
    sumSortBtn.addEventListener('click', () => {
      ctx.uiCache.summarySortDesc = ctx.uiCache.summarySortDesc === false;
      ctx.rerender();
    });
  }
  container.querySelectorAll('[data-jump-week]').forEach(btn => {
    btn.addEventListener('click', () => {
      ctx.navigate('planning', { groupId: onlyGroupId, subtab: 'week', anchorDate: btn.dataset.jumpWeek });
    });
  });

  container.querySelectorAll('.plan-title-input').forEach(ta => {
    const autoSize = () => {
      ta.style.height = 'auto';
      ta.style.height = Math.max(44, ta.scrollHeight) + 'px';
    };
    autoSize();
    ta.addEventListener('input', () => {
      autoSize();
      const plan = ensurePlan(ta.dataset.planTitle);
      plan.title = ta.value;
      ctx.save();
    });
  });

  // Expand / collapse sections
  container.querySelectorAll('[data-toggle-expand]').forEach(btn => {
    btn.addEventListener('click', () => {
      const k = btn.dataset.toggleExpand;
      if (expandedKeys.has(k)) expandedKeys.delete(k);
      else expandedKeys.add(k);
      ctx.rerender();
    });
  });

  // Section edits
  container.querySelectorAll('.plan-sec-title').forEach(inp => {
    inp.addEventListener('input', () => {
      const plan = ensurePlan(inp.dataset.planKey);
      plan.sections[Number(inp.dataset.secIdx)].title = inp.value;
      ctx.save();
    });
  });
  container.querySelectorAll('.plan-sec-body').forEach(ta => {
    ta.addEventListener('input', () => {
      const plan = ensurePlan(ta.dataset.planKey);
      plan.sections[Number(ta.dataset.secIdx)].content = ta.value;
      ctx.save();
    });
  });
  container.querySelectorAll('[data-add-sec]').forEach(btn => {
    btn.addEventListener('click', () => {
      const plan = ensurePlan(btn.dataset.addSec);
      plan.sections.push({ id: uid('sec'), title: 'Nova secção', content: '' });
      ctx.save();
      ctx.rerender();
    });
  });

  // Gear menu on each session card
  container.querySelectorAll('[data-plan-gear]').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const key = btn.dataset.planGear;
      const groupId = btn.dataset.groupId;
      const date = btn.dataset.date;
      const time = btn.dataset.time;
      const existingPlan = ctx.state.planning[key];

      const items = [
        {
          label: 'Abrir Assiduidade desta aula',
          onClick: () => {
            const g = ctx.state.groups.find(x => x.id === groupId);
            if (g) {
              g.attendanceColumns = g.attendanceColumns || [];
              if (!g.attendanceColumns.some(c => c.date === date && c.time === time)) {
                g.attendanceColumns.push({ id: uid('att'), date, time, values: {} });
                ctx.save();
              }
            }
            ctx.navigate('group', { groupId, mode: 'attendance' });
          }
        },
        {
          label: 'Copiar texto do sumário',
          onClick: () => {
            const txt = existingPlan?.title || '';
            if (navigator.clipboard && txt) navigator.clipboard.writeText(txt);
            ctx.toast(txt ? 'Sumário copiado!' : 'Sumário vazio.');
          }
        },
        {
          label: 'Abrir Caderno do grupo',
          onClick: () => ctx.navigate('group', { groupId, mode: 'tabs' })
        }
      ];

      if (existingPlan?.custom) {
        items.push({
          label: 'Eliminar sessão extra',
          danger: true,
          onClick: () => {
            delete ctx.state.planning[key];
            ctx.save();
            ctx.rerender();
          }
        });
      }
      ctx.openPopoverMenu(btn, items);
    });
  });

  // Add extra custom session on a day
  container.querySelectorAll('[data-add-extra]').forEach(btn => {
    btn.addEventListener('click', () => {
      const date = btn.dataset.addExtra;
      if (!activeGroups.length) {
        ctx.toast('Cria primeiro um grupo.');
        return;
      }
      ctx.openModal(`
        <div class="modal-header">
          <h2>Nova sessão extra (${esc(date)})</h2>
          <button class="modal-close" data-close-modal>${ICONS.close}</button>
        </div>
        <form id="extra-sess-form" class="modal-body">
          <div class="form-field">
            <label>Grupo</label>
            <select id="es-group">
              ${activeGroups.map(g => `<option value="${esc(g.id)}" ${onlyGroupId === g.id ? 'selected' : ''}>${esc(g.title)}</option>`).join('')}
            </select>
          </div>
          <div class="form-row-2">
            <div class="form-field"><label>Início</label><input type="time" id="es-start" value="09:00" required /></div>
            <div class="form-field"><label>Fim</label><input type="time" id="es-end" value="09:50" required /></div>
          </div>
          <div class="form-field">
            <label>Título / Sumário</label>
            <input type="text" id="es-title" placeholder="Ex.: Aula de revisão ou reunião" />
          </div>
          <div class="modal-footer">
            <span></span>
            <div class="modal-footer-right">
              <button type="button" class="btn-secondary" data-close-modal>Cancelar</button>
              <button type="submit" class="btn-primary-coral">Adicionar</button>
            </div>
          </div>
        </form>
      `, (dialog) => {
        dialog.querySelector('#extra-sess-form').addEventListener('submit', (e) => {
          e.preventDefault();
          const gid = dialog.querySelector('#es-group').value;
          const start = dialog.querySelector('#es-start').value;
          const end = dialog.querySelector('#es-end').value;
          const title = dialog.querySelector('#es-title').value.trim();
          const key = `${gid}__${date}__${start}__${Date.now().toString(36)}`;
          ctx.state.planning[key] = {
            custom: true,
            groupId: gid,
            date,
            start,
            end,
            title,
            sections: DEFAULT_SECTIONS()
          };
          ctx.save();
          ctx.closeModal();
          ctx.rerender();
        });
      });
    });
  });

  // Units handlers
  container.querySelectorAll('[data-add-unit]').forEach(btn => {
    btn.addEventListener('click', () => {
      const g = ctx.state.groups.find(x => x.id === btn.dataset.addUnit);
      if (!g) return;
      ctx.openModal(`
        <div class="modal-header">
          <h2>Nova unidade — ${esc(g.title)}</h2>
          <button class="modal-close" data-close-modal>${ICONS.close}</button>
        </div>
        <form id="unit-form" class="modal-body">
          <div class="form-field"><label>Título da unidade / módulo</label><input type="text" id="uf-title" required placeholder="Ex.: Módulo 3 — Reações químicas" /></div>
          <div class="form-field"><label>Sessões previstas</label><input type="number" id="uf-sess" min="1" value="10" /></div>
          <div class="form-field"><label>Notas</label><textarea id="uf-notes" rows="3" placeholder="Conteúdos principais..."></textarea></div>
          <div class="modal-footer">
            <span></span>
            <div class="modal-footer-right">
              <button type="button" class="btn-secondary" data-close-modal>Cancelar</button>
              <button type="submit" class="btn-primary-coral">Guardar</button>
            </div>
          </div>
        </form>
      `, (dialog) => {
        dialog.querySelector('#unit-form').addEventListener('submit', (e) => {
          e.preventDefault();
          g.units = g.units || [];
          g.units.push({
            id: uid('unit'),
            title: dialog.querySelector('#uf-title').value.trim(),
            sessionsPlanned: Number(dialog.querySelector('#uf-sess').value) || 0,
            notes: dialog.querySelector('#uf-notes').value.trim()
          });
          ctx.save();
          ctx.closeModal();
          ctx.rerender();
        });
      });
    });
  });

  container.querySelectorAll('[data-del-unit]').forEach(btn => {
    btn.addEventListener('click', () => {
      const [gid, uidVal] = btn.dataset.delUnit.split(':');
      const g = ctx.state.groups.find(x => x.id === gid);
      if (!g) return;
      g.units = (g.units || []).filter(u => u.id !== uidVal);
      ctx.save();
      ctx.rerender();
    });
  });
}
