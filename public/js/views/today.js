// "Hoje" view — faithful to Additio's Today card (Ontem / Hoje / Amanhã)
import { ICONS } from '../icons.js';
import { DAILY_QUOTES } from '../defaults.js';
import {
  esc, toISODate, addDays, formatLongDatePT,
  getHolidayForDate, getSessionsForDate, hexToRgba,
  isBirthdayOnDate, getLessonNumber
} from '../utils.js';

export function renderTodayView(container, ctx) {
  const offset = ctx.routeParams.dayOffset || 0; // -1 = Ontem, 0 = Hoje, 1 = Amanhã
  const baseDate = addDays(new Date(), offset);
  const isoDate = toISODate(baseDate);
  const holiday = getHolidayForDate(isoDate, ctx.state.holidays);
  const sessions = getSessionsForDate(isoDate, ctx.state);
  const events = (ctx.state.calendarEvents || []).filter(e => e.date === isoDate);

  // Check birthdays among active groups
  const birthdayStudents = [];
  for (const g of (ctx.state.groups || [])) {
    if (g.archived) continue;
    for (const st of (g.students || [])) {
      if (isBirthdayOnDate(st.birthdate, baseDate)) {
        birthdayStudents.push({ name: st.name, number: st.number, groupTitle: g.title });
      }
    }
  }
  const birthdayBanner = birthdayStudents.length
    ? `<div class="birthday-pill">🎂 Aniversário: ${birthdayStudents.map(b => `${esc(b.name)} (${esc(b.groupTitle)})`).join(' · ')}</div>`
    : '';

  const label = offset === -1 ? 'Ontem' : offset === 1 ? 'Amanhã' : 'Hoje';
  const quoteIdx = Math.abs((baseDate.getDate() + baseDate.getMonth()) % DAILY_QUOTES.length);
  const quote = DAILY_QUOTES[quoteIdx];

  let bodyHtml = '';
  if (sessions.length === 0 && events.length === 0) {
    bodyHtml = `
      <div class="today-empty">
        ${birthdayBanner}
        ${holiday ? `<div class="holiday-pill">📅 ${esc(holiday.title)}</div>` : ''}
        <div class="today-empty-title">Não há nada agendado para ${label.toLowerCase()}</div>
        <div class="today-empty-art">${ICONS.todayEmptyArt}</div>
        <div class="today-quote">“${esc(quote.text)}”</div>
        <div class="today-quote-author">${esc(quote.author)}</div>
      </div>
    `;
  } else {
    bodyHtml = `<div class="today-list">${birthdayBanner}`;
    for (const s of sessions) {
      const lessonNum = getLessonNumber(s.plan);
      const sumario = s.plan?.title || '';
      bodyHtml += `
        <div class="today-session-card" style="background:${hexToRgba(s.groupColor, 0.13)};border-color:${hexToRgba(s.groupColor, 0.45)};border-left:4px solid ${s.groupColor}">
          <div class="today-session-top">
            <div>
              <div class="today-session-time" style="color:${s.groupColor}">
                ${esc(s.start)} - ${esc(s.end)}${s.room ? ` · Sala ${esc(s.room)}` : ''}
                ${lessonNum ? ` <span class="lesson-num-badge">Lição n.º ${esc(lessonNum)}</span>` : ''}
              </div>
              <div class="today-session-group" style="color:${s.groupColor}">${esc(s.groupTitle)} <span class="muted-sub">${esc(s.groupSubtitle)}</span></div>
            </div>
            <div class="today-session-actions">
              <button class="btn-chip" data-action="go-att" data-group="${esc(s.groupId)}" data-date="${esc(isoDate)}" data-time="${esc(s.start)}">Assiduidade</button>
              <button class="btn-chip" data-action="go-plan" data-date="${esc(isoDate)}">Sumário</button>
              <button class="btn-chip" data-action="go-group" data-group="${esc(s.groupId)}">Caderno</button>
            </div>
          </div>
          ${sumario ? `<div class="today-session-summary">${esc(sumario)}</div>` : `<div class="today-session-summary muted">Sem sumário registado</div>`}
        </div>
      `;
    }
    for (const ev of events) {
      bodyHtml += `
        <div class="today-session-card event-card">
          <div class="today-session-time" style="color:var(--coral)">${esc(ev.time || 'Todo o dia')} · Evento</div>
          <div class="today-session-group">${esc(ev.title)}</div>
          ${ev.notes ? `<div class="today-session-summary">${esc(ev.notes)}</div>` : ''}
        </div>
      `;
    }
    bodyHtml += `</div>`;
  }

  container.innerHTML = `
    <div class="pastel-stage">
      <div class="today-card">
        <div class="today-card-header">
          <h1 class="today-heading">${label}</h1>
          <div class="today-date">${esc(formatLongDatePT(baseDate))}</div>
        </div>

        <div class="today-card-body">
          ${bodyHtml}
        </div>

        <div class="today-card-tabs">
          <button class="today-tab ${offset === -1 ? 'active' : ''}" data-offset="-1">Ontem</button>
          <button class="today-tab ${offset === 0 ? 'active' : ''}" data-offset="0">Hoje</button>
          <button class="today-tab ${offset === 1 ? 'active' : ''}" data-offset="1">Amanhã</button>
        </div>
      </div>
    </div>
  `;

  container.querySelectorAll('.today-tab').forEach(btn => {
    btn.addEventListener('click', () => {
      ctx.navigate('today', { dayOffset: Number(btn.dataset.offset) });
    });
  });

  container.querySelectorAll('[data-action="go-group"]').forEach(btn => {
    btn.addEventListener('click', () => ctx.navigate('group', { groupId: btn.dataset.group, mode: 'tabs' }));
  });

  container.querySelectorAll('[data-action="go-att"]').forEach(btn => {
    btn.addEventListener('click', () => {
      const g = ctx.state.groups.find(x => x.id === btn.dataset.group);
      if (g) {
        const exists = (g.attendanceColumns || []).some(c => c.date === btn.dataset.date && c.time === btn.dataset.time);
        if (!exists) {
          g.attendanceColumns = g.attendanceColumns || [];
          g.attendanceColumns.push({ id: `att_${Date.now()}`, date: btn.dataset.date, time: btn.dataset.time, values: {} });
          ctx.save();
        }
      }
      ctx.navigate('group', { groupId: btn.dataset.group, mode: 'attendance' });
    });
  });

  container.querySelectorAll('[data-action="go-plan"]').forEach(btn => {
    btn.addEventListener('click', () => ctx.navigate('planning', { anchorDate: btn.dataset.date }));
  });
}
