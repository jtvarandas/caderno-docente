// "Calendário" — faithful Additio SEMANA / MÊS view with coral-pink holidays & custom events
import { ICONS } from '../icons.js';
import {
  esc, uid, toISODate, parseISODate, addDays, getMondayOfWeek,
  MONTHS_PT, WEEKDAYS_PT, getHolidayForDate, getSessionsForDate
} from '../utils.js';

export function renderCalendarView(container, ctx) {
  const viewMode = ctx.routeParams.viewMode || 'month'; // 'week' | 'month'
  const anchorISO = ctx.routeParams.anchorDate || toISODate(new Date());
  const anchor = parseISODate(anchorISO);
  const todayISO = toISODate(new Date());

  let navTitle = `${MONTHS_PT[anchor.getMonth()]} ${anchor.getFullYear()}`;
  let bodyHtml = '';

  if (viewMode === 'month') {
    const firstOfMonth = new Date(anchor.getFullYear(), anchor.getMonth(), 1, 12, 0, 0);
    const gridStart = getMondayOfWeek(firstOfMonth);
    const cells = Array.from({ length: 42 }, (_, i) => addDays(gridStart, i));

    bodyHtml = `
      <div class="cal-month-head">
        <span>seg</span><span>ter</span><span>qua</span><span>qui</span><span>sex</span><span>sab</span><span>dom</span>
      </div>
      <div class="cal-month-grid">
        ${cells.map(d => {
          const iso = toISODate(d);
          const inMonth = d.getMonth() === anchor.getMonth();
          const isToday = iso === todayISO;
          const holiday = getHolidayForDate(iso, ctx.state.holidays);
          const sessions = getSessionsForDate(iso, ctx.state);
          const events = (ctx.state.calendarEvents || []).filter(e => e.date === iso);

          return `
            <div class="cal-day-cell ${!inMonth ? 'out-month' : ''} ${holiday ? 'is-holiday' : ''}" data-cal-day="${esc(iso)}">
              <div class="cal-day-num-row">
                ${holiday ? `<span class="cal-holiday-label" title="${esc(holiday.title)}">${esc(holiday.title)}</span>` : '<span></span>'}
                <span class="cal-day-num ${isToday ? 'is-today' : ''}">${String(d.getDate()).padStart(2, '0')}</span>
              </div>
              <div class="cal-day-items">
                ${sessions.map(s => `
                  <div class="cal-sess-line" data-go-plan="${esc(iso)}">
                    <span class="cal-sess-time">${esc(s.start)}</span>
                    <span class="cal-sess-group" style="color:${esc(s.groupColor)}">${esc(s.groupTitle)}</span>
                  </div>
                `).join('')}
                ${events.map(ev => `
                  <div class="cal-event-pill" data-edit-event="${esc(ev.id)}" title="${esc(ev.notes || '')}">
                    • ${ev.time ? esc(ev.time) + ' ' : ''}${esc(ev.title)}
                  </div>
                `).join('')}
              </div>
            </div>
          `;
        }).join('')}
      </div>
    `;
  } else {
    const monday = getMondayOfWeek(anchor);
    const days = Array.from({ length: 7 }, (_, i) => addDays(monday, i));
    bodyHtml = `
      <div class="cal-week-list">
        ${days.map(d => {
          const iso = toISODate(d);
          const holiday = getHolidayForDate(iso, ctx.state.holidays);
          const sessions = getSessionsForDate(iso, ctx.state);
          const events = (ctx.state.calendarEvents || []).filter(e => e.date === iso);

          return `
            <div class="cal-week-day ${holiday ? 'is-holiday-row' : ''}">
              <div class="cal-week-day-title">
                <span>${WEEKDAYS_PT[d.getDay()].toLowerCase()}, ${d.getDate()} ${MONTHS_PT[d.getMonth()].toLowerCase()}</span>
                ${holiday ? `<span class="holiday-pill small">${esc(holiday.title)}</span>` : ''}
              </div>
              ${sessions.length || events.length ? `
                <div class="cal-week-items">
                  ${sessions.map(s => `
                    <div class="cal-week-item" style="border-left:3.5px solid ${esc(s.groupColor)}" data-go-plan="${esc(iso)}">
                      <strong>${esc(s.start)} - ${esc(s.end)}</strong>
                      <span style="color:${esc(s.groupColor)};font-weight:600">${esc(s.groupTitle)}</span>
                      ${s.plan?.title ? `<span class="muted-small">— ${esc(s.plan.title)}</span>` : ''}
                    </div>
                  `).join('')}
                  ${events.map(ev => `
                    <div class="cal-week-item is-event" data-edit-event="${esc(ev.id)}">
                      <strong>${esc(ev.time || 'Evento')}</strong>
                      <span>${esc(ev.title)}</span>
                      ${ev.notes ? `<span class="muted-small">— ${esc(ev.notes)}</span>` : ''}
                    </div>
                  `).join('')}
                </div>
              ` : `<div class="muted-small" style="padding:6px 0">Não há eventos para este dia</div>`}
            </div>
          `;
        }).join('')}
      </div>
    `;
  }

  container.innerHTML = `
    <div class="calendar-view">
      <div class="cal-top-switch">
        <button class="cal-switch-btn ${viewMode === 'week' ? 'active' : ''}" data-cal-mode="week">SEMANA</button>
        <span class="cal-switch-sep">|</span>
        <button class="cal-switch-btn ${viewMode === 'month' ? 'active' : ''}" data-cal-mode="month">MÊS</button>
      </div>

      <div class="week-nav-bar centered">
        <button class="nav-arrow-btn" id="cal-prev">${ICONS.chevronLeft}</button>
        <span class="week-nav-title">${esc(navTitle)}</span>
        <button class="nav-arrow-btn" id="cal-next">${ICONS.chevronRight}</button>
        <button class="btn-chip-subtle" id="cal-today">Hoje</button>
      </div>

      ${bodyHtml}

      <button class="fab-coral" id="cal-add-event-fab" title="Novo evento">${ICONS.plus}</button>
    </div>
  `;

  container.querySelectorAll('[data-cal-mode]').forEach(btn => {
    btn.addEventListener('click', () => {
      ctx.navigate('calendar', { viewMode: btn.dataset.calMode, anchorDate: anchorISO });
    });
  });

  container.querySelector('#cal-prev').addEventListener('click', () => {
    const next = viewMode === 'month'
      ? new Date(anchor.getFullYear(), anchor.getMonth() - 1, 1, 12, 0, 0)
      : addDays(anchor, -7);
    ctx.navigate('calendar', { viewMode, anchorDate: toISODate(next) });
  });

  container.querySelector('#cal-next').addEventListener('click', () => {
    const next = viewMode === 'month'
      ? new Date(anchor.getFullYear(), anchor.getMonth() + 1, 1, 12, 0, 0)
      : addDays(anchor, 7);
    ctx.navigate('calendar', { viewMode, anchorDate: toISODate(next) });
  });

  container.querySelector('#cal-today').addEventListener('click', () => {
    ctx.navigate('calendar', { viewMode, anchorDate: todayISO });
  });

  container.querySelectorAll('[data-go-plan]').forEach(el => {
    el.addEventListener('click', (e) => {
      e.stopPropagation();
      ctx.navigate('planning', { anchorDate: el.dataset.goPlan });
    });
  });

  container.querySelectorAll('[data-edit-event]').forEach(el => {
    el.addEventListener('click', (e) => {
      e.stopPropagation();
      const ev = (ctx.state.calendarEvents || []).find(x => x.id === el.dataset.editEvent);
      if (ev) openEventModal(ev, ev.date, ctx);
    });
  });

  container.querySelectorAll('[data-cal-day]').forEach(cell => {
    cell.addEventListener('dblclick', () => openEventModal(null, cell.dataset.calDay, ctx));
  });

  container.querySelector('#cal-add-event-fab').addEventListener('click', () => {
    openEventModal(null, todayISO, ctx);
  });
}

function openEventModal(ev, defaultDate, ctx) {
  const isNew = !ev;
  const draft = ev ? structuredClone(ev) : { id: uid('ev'), date: defaultDate, time: '', title: '', notes: '' };

  ctx.openModal(`
    <div class="modal-header">
      <h2>${isNew ? 'Novo evento no calendário' : 'Editar evento'}</h2>
      <button class="modal-close" data-close-modal>${ICONS.close}</button>
    </div>
    <form id="ev-form" class="modal-body">
      <div class="form-field"><label>Título</label><input type="text" id="ev-title" required value="${esc(draft.title)}" placeholder="Ex.: Conselho de Turma, Reunião, Teste..." /></div>
      <div class="form-row-2">
        <div class="form-field"><label>Data</label><input type="date" id="ev-date" required value="${esc(draft.date)}" /></div>
        <div class="form-field"><label>Hora (opcional)</label><input type="time" id="ev-time" value="${esc(draft.time || '')}" /></div>
      </div>
      <div class="form-field"><label>Notas</label><textarea id="ev-notes" rows="3">${esc(draft.notes || '')}</textarea></div>
      <div class="modal-footer">
        ${!isNew ? `<button type="button" class="btn-danger-outline" id="ev-del">Eliminar</button>` : '<span></span>'}
        <div class="modal-footer-right">
          <button type="button" class="btn-secondary" data-close-modal>Cancelar</button>
          <button type="submit" class="btn-primary-coral">Guardar</button>
        </div>
      </div>
    </form>
  `, (dialog) => {
    const delBtn = dialog.querySelector('#ev-del');
    if (delBtn) {
      delBtn.addEventListener('click', () => {
        ctx.state.calendarEvents = (ctx.state.calendarEvents || []).filter(x => x.id !== draft.id);
        ctx.save();
        ctx.closeModal();
        ctx.rerender();
      });
    }
    dialog.querySelector('#ev-form').addEventListener('submit', (e) => {
      e.preventDefault();
      draft.title = dialog.querySelector('#ev-title').value.trim();
      draft.date = dialog.querySelector('#ev-date').value;
      draft.time = dialog.querySelector('#ev-time').value;
      draft.notes = dialog.querySelector('#ev-notes').value.trim();
      ctx.state.calendarEvents = ctx.state.calendarEvents || [];
      if (isNew) ctx.state.calendarEvents.push(draft);
      else {
        const idx = ctx.state.calendarEvents.findIndex(x => x.id === draft.id);
        if (idx >= 0) ctx.state.calendarEvents[idx] = draft;
      }
      ctx.save();
      ctx.closeModal();
      ctx.rerender();
    });
  });
}
