// "Horário" — faithful Additio weekly hourly timetable grid
import { ICONS } from '../icons.js';
import {
  esc, uid, toISODate, parseISODate, addDays, getMondayOfWeek,
  getISOWeekNumber, MONTHS_PT, WEEKDAYS_PT,
  getHolidayForDate, getSessionsForDate, timeToMinutes, hexToRgba
} from '../utils.js';

const START_HOUR = 8;
const END_HOUR = 19;
const HOUR_HEIGHT = 64; // px per hour

export function renderSchedulerView(container, ctx) {
  const anchorISO = ctx.routeParams.anchorDate || toISODate(new Date());
  const monday = getMondayOfWeek(parseISODate(anchorISO));
  const weekNum = getISOWeekNumber(monday);
  const monthLabel = `${MONTHS_PT[monday.getMonth()]} ${monday.getFullYear()} - Semana ${weekNum}`;

  const hideWeekends = Boolean(ctx.state.settings?.hideWeekends);
  const dayCount = hideWeekends ? 5 : 7;
  const days = Array.from({ length: dayCount }, (_, i) => addDays(monday, i));
  const hours = Array.from({ length: END_HOUR - START_HOUR + 1 }, (_, i) => START_HOUR + i);
  const totalHeight = (END_HOUR - START_HOUR) * HOUR_HEIGHT;

  const hoursRailHtml = hours.map((h, i) => `
    <div class="sched-hour-label" style="top:${i * HOUR_HEIGHT}px">${String(h).padStart(2, '0')}:00</div>
  `).join('');

  const dayHeadersHtml = days.map(d => {
    const isToday = toISODate(d) === toISODate(new Date());
    return `<div class="sched-day-head ${isToday ? 'is-today' : ''}">${WEEKDAYS_PT[d.getDay()]} ${d.getDate()}</div>`;
  }).join('');

  const dayColsHtml = days.map(d => {
    const iso = toISODate(d);
    const holiday = getHolidayForDate(iso, ctx.state.holidays);
    const sessions = getSessionsForDate(iso, ctx.state);

    const gridLines = hours.slice(0, -1).map((_, i) =>
      `<div class="sched-grid-line" style="top:${i * HOUR_HEIGHT}px;height:${HOUR_HEIGHT}px"></div>`
    ).join('');

    const blocksHtml = holiday
      ? `<div class="sched-holiday-band"><span>${esc(holiday.title)}</span></div>`
      : sessions.map(s => {
          const startMin = timeToMinutes(s.start);
          const endMin = Math.max(startMin + 25, timeToMinutes(s.end));
          const top = ((startMin - START_HOUR * 60) / 60) * HOUR_HEIGHT;
          const height = Math.max(32, ((endMin - startMin) / 60) * HOUR_HEIGHT - 2);
          const bg = hexToRgba(s.groupColor, 0.34);

          return `
            <button class="sched-block"
              style="top:${top}px;height:${height}px;background:${bg};border-left:3.5px solid ${s.groupColor}"
              data-group="${esc(s.groupId)}" data-date="${esc(iso)}" data-time="${esc(s.start)}" data-title="${esc(s.groupTitle)}">
              <div class="sched-block-title" style="color:${s.groupColor}">${esc(s.groupTitle)}</div>
              <div class="sched-block-time">${esc(s.start)} - ${esc(s.end)}</div>
              ${s.plan?.title ? `<div class="sched-block-note">${esc(s.plan.title)}</div>` : ''}
            </button>
          `;
        }).join('');

    return `<div class="sched-day-col" style="height:${totalHeight}px">${gridLines}${blocksHtml}</div>`;
  }).join('');

  container.innerHTML = `
    <div class="scheduler-view">
      <div class="week-nav-bar centered">
        <button class="nav-arrow-btn" id="sched-prev" title="Semana anterior">${ICONS.chevronLeft}</button>
        <span class="week-nav-title">${esc(monthLabel)}</span>
        <button class="nav-arrow-btn" id="sched-next" title="Semana seguinte">${ICONS.chevronRight}</button>
        <button class="btn-chip-subtle" id="sched-today">Hoje</button>
      </div>

      <div class="sched-table-wrap">
        <div class="sched-header-row cols-${dayCount}">
          <div class="sched-corner"></div>
          ${dayHeadersHtml}
        </div>
        <div class="sched-body-row cols-${dayCount}">
          <div class="sched-hours-col" style="height:${totalHeight}px">${hoursRailHtml}</div>
          ${dayColsHtml}
        </div>
      </div>
    </div>
  `;

  container.querySelector('#sched-prev').addEventListener('click', () => {
    ctx.navigate('scheduler', { anchorDate: toISODate(addDays(monday, -7)) });
  });
  container.querySelector('#sched-next').addEventListener('click', () => {
    ctx.navigate('scheduler', { anchorDate: toISODate(addDays(monday, 7)) });
  });
  container.querySelector('#sched-today').addEventListener('click', () => {
    ctx.navigate('scheduler', { anchorDate: toISODate(new Date()) });
  });

  container.querySelectorAll('.sched-block').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const gid = btn.dataset.group;
      const date = btn.dataset.date;
      const time = btn.dataset.time;
      ctx.openPopoverMenu(btn, [
        {
          label: 'Abrir Programação / Sumário',
          onClick: () => ctx.navigate('planning', { anchorDate: date })
        },
        {
          label: 'Marcar Assiduidade desta aula',
          onClick: () => {
            const g = ctx.state.groups.find(x => x.id === gid);
            if (g) {
              g.attendanceColumns = g.attendanceColumns || [];
              if (!g.attendanceColumns.some(c => c.date === date && c.time === time)) {
                g.attendanceColumns.push({ id: uid('att'), date, time, values: {} });
                ctx.save();
              }
            }
            ctx.navigate('group', { groupId: gid, mode: 'attendance' });
          }
        },
        {
          label: 'Abrir Caderno do Grupo',
          onClick: () => ctx.navigate('group', { groupId: gid, mode: 'tabs' })
        }
      ]);
    });
  });
}
