// Portuguese (pt-PT) date, ISO week, holiday, schedule & formula helpers

export const MONTHS_PT = [
  'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
  'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'
];

export const MONTHS_SHORT_PT = [
  'jan', 'fev', 'mar', 'abr', 'mai', 'jun',
  'jul', 'ago', 'set', 'out', 'nov', 'dez'
];

export const WEEKDAYS_PT = [
  'Domingo', 'Segunda-Feira', 'Terça-Feira', 'Quarta-Feira',
  'Quinta-Feira', 'Sexta-Feira', 'Sábado'
];

export const WEEKDAYS_SHORT_PT = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];

export function uid(prefix = 'id') {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

export function esc(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function toISODate(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function parseISODate(iso) {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d, 12, 0, 0);
}

export function addDays(date, days) {
  const d = new Date(date.getTime());
  d.setDate(d.getDate() + days);
  return d;
}

export function getMondayOfWeek(date) {
  const d = new Date(date.getFullYear(), date.getMonth(), date.getDate(), 12, 0, 0);
  const day = d.getDay(); // 0=Sun .. 6=Sat
  const diff = day === 0 ? -6 : 1 - day;
  d.setDate(d.getDate() + diff);
  return d;
}

export function getISOWeekNumber(date) {
  const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const dayNum = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  return Math.ceil((((d - yearStart) / 86400000) + 1) / 7);
}

export function formatLongDatePT(date) {
  const wd = WEEKDAYS_PT[date.getDay()].toLowerCase();
  return `${wd}, ${date.getDate()} ${MONTHS_SHORT_PT[date.getMonth()]} ${date.getFullYear()}`;
}

export function formatColDatePT(isoDate) {
  const d = parseISODate(isoDate);
  const yy = String(d.getFullYear()).slice(-2);
  return `${WEEKDAYS_SHORT_PT[d.getDay()]} ${d.getDate()} ${MONTHS_SHORT_PT[d.getMonth()]} ${yy}`;
}

export function formatShortDatePT(isoDate) {
  if (!isoDate) return '';
  const [y, m, d] = isoDate.split('-');
  return `${d}/${m}/${y.slice(-2)}`;
}

export function formatBirthdatePT(isoDate) {
  if (!isoDate) return '';
  const parts = String(isoDate).split('-');
  if (parts.length !== 3) return isoDate;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

export function computeAge(isoDate, refDate = new Date()) {
  if (!isoDate) return null;
  const parts = String(isoDate).split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return null;
  const [y, m, d] = parts;
  let age = refDate.getFullYear() - y;
  const mDiff = (refDate.getMonth() + 1) - m;
  if (mDiff < 0 || (mDiff === 0 && refDate.getDate() < d)) age--;
  return age >= 0 ? age : null;
}

export function isBirthdayOnDate(isoBirthdate, refDate = new Date()) {
  if (!isoBirthdate) return false;
  const parts = String(isoBirthdate).split('-').map(Number);
  if (parts.length !== 3) return false;
  return parts[1] === (refDate.getMonth() + 1) && parts[2] === refDate.getDate();
}

export function getLessonNumber(plan) {
  if (!plan) return '';
  if (plan.lessonNumber !== undefined && plan.lessonNumber !== null && String(plan.lessonNumber).trim() !== '') {
    return String(plan.lessonNumber).trim();
  }
  const m = String(plan.title || '').trim().match(/^(\d{1,3})\s+/);
  return m ? m[1] : '';
}

export function timeToMinutes(hhmm) {
  const [h, m] = (hhmm || '08:00').split(':').map(Number);
  return h * 60 + (m || 0);
}

export function hexToRgba(hex, alpha = 0.14) {
  const clean = (hex || '#007681').replace('#', '');
  const full = clean.length === 3 ? clean.split('').map(c => c + c).join('') : clean;
  const num = parseInt(full, 16);
  const r = (num >> 16) & 255;
  const g = (num >> 8) & 255;
  const b = num & 255;
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export function getHolidayForDate(isoDate, holidays = []) {
  for (const h of holidays) {
    if (!h.start) continue;
    const end = h.end || h.start;
    if (isoDate >= h.start && isoDate <= end) {
      return h;
    }
  }
  return null;
}

// Generate all scheduled sessions for a given ISO date across active groups (skipping holidays)
export function getSessionsForDate(isoDate, state, onlyGroupId = null) {
  const holiday = getHolidayForDate(isoDate, state.holidays);
  if (holiday) return [];

  const dateObj = parseISODate(isoDate);
  const weekday = dateObj.getDay(); // 0=Sun, 1=Mon ... 6=Sat
  const sessions = [];

  for (const g of state.groups) {
    if (g.archived) continue;
    if (onlyGroupId && g.id !== onlyGroupId) continue;
    for (const slot of (g.schedule || [])) {
      if (Number(slot.weekday) === weekday) {
        const key = `${g.id}__${isoDate}__${slot.start}`;
        const plan = state.planning[key] || null;
        sessions.push({
          key,
          groupId: g.id,
          groupTitle: g.title,
          groupSubtitle: g.subtitle || '',
          groupColor: g.color || '#007681',
          date: isoDate,
          start: slot.start,
          end: slot.end,
          room: slot.room || '',
          plan
        });
      }
    }
  }

  // Also include manually added extra sessions for this date
  for (const [key, plan] of Object.entries(state.planning || {})) {
    if (!plan || !plan.custom || plan.date !== isoDate) continue;
    if (onlyGroupId && plan.groupId !== onlyGroupId) continue;
    const g = state.groups.find(x => x.id === plan.groupId);
    if (!g || g.archived) continue;
    if (!sessions.some(s => s.key === key)) {
      sessions.push({
        key,
        groupId: g.id,
        groupTitle: g.title,
        groupSubtitle: g.subtitle || '',
        groupColor: g.color || '#007681',
        date: isoDate,
        start: plan.start || '09:00',
        end: plan.end || '09:50',
        room: plan.room || '',
        plan
      });
    }
  }

  sessions.sort((a, b) => timeToMinutes(a.start) - timeToMinutes(b.start));
  return sessions;
}

// Compute weighted average or sum for formula columns
export function computeFormulaValue(col, studentId, tab, state) {
  const weights = col.formulaWeights || {};
  let weightedSum = 0;
  let totalWeight = 0;
  let hasAny = false;

  for (const [refColId, wRaw] of Object.entries(weights)) {
    const w = Number(wRaw);
    if (!w) continue;
    const refCol = (tab.columns || []).find(c => c.id === refColId);
    if (!refCol) continue;
    const rawVal = refCol.values?.[studentId];
    if (rawVal === undefined || rawVal === null || rawVal === '') continue;

    let num = null;
    if (refCol.type === 'formula') {
      num = computeFormulaValue(refCol, studentId, tab, state);
    } else if (refCol.type === 'rubric' && typeof rawVal === 'object') {
      num = Number(rawVal.score);
    } else if (refCol.type === 'icons') {
      const mt = state.attendanceStatuses.find(s => s.id === rawVal);
      if (mt) num = Number(mt.numericValue);
    } else {
      const parsed = parseFloat(String(rawVal).replace(',', '.'));
      if (!Number.isNaN(parsed)) num = parsed;
    }

    if (num !== null && !Number.isNaN(num)) {
      weightedSum += num * w;
      totalWeight += w;
      hasAny = true;
    }
  }

  if (!hasAny || totalWeight === 0) return null;
  const result = col.formulaMode === 'sum' ? weightedSum : weightedSum / totalWeight;
  return Math.round(result * 100) / 100;
}

// Compute attendance summary for a student across a group
export function computeAttendanceSummary(group, studentId, statuses) {
  const counts = {};
  let score = 0;
  let totalMarked = 0;
  const statusMap = new Map(statuses.map(s => [s.id, s]));

  for (const col of (group.attendanceColumns || [])) {
    const val = col.values?.[studentId];
    if (!val) continue;
    counts[val] = (counts[val] || 0) + 1;
    const st = statusMap.get(val);
    if (st) score += Number(st.numericValue || 0);
    totalMarked++;
  }

  return {
    counts,
    totalMarked,
    score: Math.round(score * 100) / 100
  };
}

export function studentInitials(name) {
  const parts = String(name || '?').replace(/\*/g, '').trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export function downloadTextFile(filename, content, mime = 'text/plain;charset=utf-8') {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  setTimeout(() => {
    URL.revokeObjectURL(url);
    a.remove();
  }, 150);
}
