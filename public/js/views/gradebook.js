// Group View: Caderno de Avaliação (Guias), Assiduidade (14 ícones), Anotações & Recursos
import { ICONS, renderAttendanceBadge } from '../icons.js';
import { openGroupEditorModal } from './groups.js';
import {
  esc, uid, toISODate, formatColDatePT, computeFormulaValue,
  computeAttendanceSummary, studentInitials, downloadTextFile, hexToRgba,
  formatBirthdatePT, computeAge, isBirthdayOnDate
} from '../utils.js';

export function renderGroupView(container, ctx) {
  const group = ctx.state.groups.find(g => g.id === ctx.routeParams.groupId) || ctx.state.groups[0];
  if (!group) {
    ctx.navigate('groups');
    return;
  }

  const mode = ctx.routeParams.mode || 'tabs'; // 'tabs' | 'attendance' | 'notes' | 'resources'
  if (!group.tabs || !group.tabs.length) {
    group.tabs = [{ id: uid('tab'), title: '1.º Semestre', columns: [] }];
  }
  const activeTabId = ctx.routeParams.tabId && group.tabs.some(t => t.id === ctx.routeParams.tabId)
    ? ctx.routeParams.tabId
    : group.tabs[0].id;
  const activeTab = group.tabs.find(t => t.id === activeTabId);
  const searchQuery = (ctx.searchQuery || '').trim().toLowerCase();

  // Configure colored Additio group header
  ctx.setGroupHeader(group, mode, {
    activeTabId,
    onSelectTab: (tid) => ctx.navigate('group', { groupId: group.id, mode: 'tabs', tabId: tid }),
    onAddTab: () => openNewTabModal(group, ctx),
    onRandomStudent: () => openRandomStudentModal(group, ctx),
    onManageStudents: () => openManageStudentsModal(group, ctx),
    onImportStudents: () => openImportStudentsModal(group, ctx),
    onImportPackage: () => openImportPackageModal(ctx),
    onAddStudent: () => openStudentModal(group, null, ctx),
    onExportCsv: () => exportGroupCsv(group, activeTab, mode, ctx),
    onEditGroup: () => openGroupEditorModal(group, ctx),
    onClearDemo: () => {
      const hasDemo = (group.students || []).some(s => s.id.startsWith('st_demo_'));
      if (!hasDemo) { ctx.toast('Não existem alunos de demonstração neste grupo.'); return; }
      if (!confirm('Remover os alunos de demonstração deste grupo?')) return;
      group.students = group.students.filter(s => !s.id.startsWith('st_demo_'));
      ctx.save();
      ctx.rerender();
      ctx.toast('Alunos de demonstração removidos.');
    }
  });

  const filteredStudents = (group.students || []).filter(s =>
    !searchQuery
    || s.name.toLowerCase().includes(searchQuery)
    || String(s.number).includes(searchQuery)
    || String(s.processNumber || '').toLowerCase().includes(searchQuery)
  );

  let mainBodyHtml = '';
  if (mode === 'tabs') {
    mainBodyHtml = renderGradebookGrid(group, activeTab, filteredStudents, ctx);
  } else if (mode === 'attendance') {
    mainBodyHtml = renderAttendanceGrid(group, filteredStudents, ctx);
  } else if (mode === 'notes') {
    mainBodyHtml = renderGroupNotes(group, ctx);
  } else if (mode === 'resources') {
    mainBodyHtml = renderGroupResources(group, ctx);
  }

  const fabOpen = Boolean(ctx.uiCache.groupFabOpen);

  container.innerHTML = `
    <div class="group-view" style="--group-color:${esc(group.color || '#007681')};--group-tint:${hexToRgba(group.color || '#007681', 0.08)}">
      <div class="group-subheader">
        <div class="group-subheader-left">
          <div class="group-sub-title">${esc(group.title)}</div>
          <div class="group-sub-subtitle">${esc(group.subtitle || '')}</div>
        </div>
        <div class="group-subheader-tools">
          ${mode === 'attendance' ? `<button class="tool-icon-btn" id="att-mark-all-btn" title="Marcar todos Presente na última coluna">${ICONS.check}<span>Todos Presente</span></button>` : ''}
          ${mode === 'tabs' ? `<button class="tool-icon-btn" id="gb-edit-tab-btn" title="Renomear ou apagar guia">${ICONS.edit}</button>` : ''}
          ${(mode === 'tabs' || mode === 'attendance') ? `<button class="tool-icon-btn" id="gb-scroll-end-btn" title="Ir para a última coluna">${ICONS.scrollEnd}</button>` : ''}
        </div>
      </div>

      ${mainBodyHtml}

      <!-- Additio-style Speed-Dial FAB -->
      <div class="fab-speed-dial ${fabOpen ? 'open' : ''}">
        <div class="fab-dial-items">
          <button class="fab-mini-row" data-fab-mode="resources">
            <span class="fab-mini-label">Recursos</span>
            <span class="fab-mini-circle" style="background:${esc(group.color)}">${ICONS.folder}</span>
          </button>
          <button class="fab-mini-row" data-fab-mode="calendar">
            <span class="fab-mini-label">Calendário</span>
            <span class="fab-mini-circle" style="background:${esc(group.color)}">${ICONS.calendar}</span>
          </button>
          <button class="fab-mini-row" data-fab-mode="notes">
            <span class="fab-mini-label">Anotações</span>
            <span class="fab-mini-circle" style="background:${esc(group.color)}">${ICONS.notes}</span>
          </button>
          <button class="fab-mini-row" data-fab-mode="attendance">
            <span class="fab-mini-label">Assiduidade</span>
            <span class="fab-mini-circle" style="background:${esc(group.color)}">${ICONS.attendance}</span>
          </button>
          ${mode !== 'tabs' ? `
            <button class="fab-mini-row" data-fab-mode="tabs">
              <span class="fab-mini-label">Caderno / Guias</span>
              <span class="fab-mini-circle" style="background:${esc(group.color)}">${ICONS.edit}</span>
            </button>
          ` : ''}
        </div>
        <button class="fab-main-group" id="group-fab-toggle" style="background:${esc(group.color)}" aria-label="Menu do grupo">
          ${fabOpen ? ICONS.close : ICONS.menu}
        </button>
      </div>
    </div>
  `;

  // FAB bindings
  container.querySelector('#group-fab-toggle').addEventListener('click', () => {
    ctx.uiCache.groupFabOpen = !ctx.uiCache.groupFabOpen;
    ctx.rerender();
  });
  container.querySelectorAll('[data-fab-mode]').forEach(btn => {
    btn.addEventListener('click', () => {
      ctx.uiCache.groupFabOpen = false;
      const target = btn.dataset.fabMode;
      if (target === 'calendar') {
        ctx.navigate('calendar');
      } else {
        ctx.navigate('group', { groupId: group.id, mode: target, tabId: activeTabId });
      }
    });
  });

  // Scroll end button
  const scrollBtn = container.querySelector('#gb-scroll-end-btn');
  if (scrollBtn) {
    scrollBtn.addEventListener('click', () => {
      const scroller = container.querySelector('.grid-scroll-wrap');
      if (scroller) scroller.scrollTo({ left: scroller.scrollWidth, behavior: 'smooth' });
    });
  }

  // Bind mode-specific interactions
  if (mode === 'tabs') {
    bindGradebookEvents(container, group, activeTab, ctx);
  } else if (mode === 'attendance') {
    bindAttendanceEvents(container, group, ctx);
  } else if (mode === 'notes') {
    bindGroupNotesEvents(container, group, ctx);
  } else if (mode === 'resources') {
    bindGroupResourcesEvents(container, group, ctx);
  }
}

function renderStudentCell(s, groupColor, showPhotos) {
  const avatar = showPhotos
    ? (s.photo
      ? `<img class="student-avatar-img" src="${esc(s.photo)}" alt="" style="border-color:${esc(groupColor)}" />`
      : `<span class="student-avatar-initials" style="border-color:${esc(groupColor)};color:${esc(groupColor)};background:${hexToRgba(groupColor, 0.12)}">${esc(studentInitials(s.name))}</span>`)
    : '';
  const bdayToday = isBirthdayOnDate(s.birthdate);
  const metaParts = [];
  if (s.processNumber) metaParts.push(`Proc. ${esc(s.processNumber)}`);
  if (s.birthdate) metaParts.push(`${bdayToday ? '🎂 ' : ''}${esc(formatBirthdatePT(s.birthdate))}`);
  const metaHtml = metaParts.length ? `<span class="student-meta-sub">${metaParts.join(' · ')}</span>` : '';
  return `
    <div class="student-cell-inner" data-edit-student="${esc(s.id)}">
      <div class="student-name-col">
        <span class="student-name-text">${esc(s.number)}. ${esc(s.name)}${bdayToday ? ' 🎂' : ''}</span>
        ${metaHtml}
      </div>
      ${avatar}
    </div>
  `;
}

function renderGradebookGrid(group, tab, students, ctx) {
  const cols = tab.columns || [];
  const showPhotos = ctx.state.settings?.showPhotos !== false;
  const statusMap = new Map(ctx.state.attendanceStatuses.map(s => [s.id, s]));

  const headerCells = cols.map(c => `
    <th class="gb-col-head ${c.type === 'formula' ? 'is-formula' : ''}" data-edit-col="${esc(c.id)}">
      <div class="gb-col-title">${esc(c.title)}</div>
      <div class="gb-col-sub">${esc(c.subtitle || c.type)}</div>
    </th>
  `).join('');

  const rowsHtml = students.map((s, idx) => {
    const cells = cols.map(c => {
      if (c.type === 'formula') {
        const val = computeFormulaValue(c, s.id, tab, ctx.state);
        return `<td class="gb-cell is-formula-cell">${val !== null ? `<strong>${val.toFixed(1)}</strong>` : '<span class="cell-empty">—</span>'}</td>`;
      }
      const raw = c.values?.[s.id];
      let display = '';
      if (c.type === 'icons' && raw) {
        display = renderAttendanceBadge(statusMap.get(raw), 26);
      } else if (c.type === 'rubric' && raw && typeof raw === 'object') {
        display = `<span class="rubric-score-pill">${Number(raw.score).toFixed(1)}</span>`;
      } else if (c.type === 'selector' && raw) {
        const mt = ctx.state.markTypes.find(m => m.id === c.markTypeId);
        const opt = mt?.options?.find(o => o.value === raw);
        display = `<span class="qual-pill" style="color:${opt?.color || '#333'};background:${hexToRgba(opt?.color || '#666', 0.13)}">${esc(raw)}</span>`;
      } else if (raw !== undefined && raw !== null && raw !== '') {
        display = `<span class="cell-val">${esc(raw)}</span>`;
      }
      return `<td class="gb-cell" data-col-id="${esc(c.id)}" data-student-id="${esc(s.id)}">${display}</td>`;
    }).join('');

    return `
      <tr class="${idx % 2 === 1 ? 'row-alt' : ''}">
        <td class="gb-sticky-col">${renderStudentCell(s, group.color, showPhotos)}</td>
        ${cells}
        <td class="gb-add-spacer"></td>
      </tr>
    `;
  }).join('');

  // Class average footer row
  const avgCells = cols.map(c => {
    const nums = [];
    for (const s of students) {
      if (c.type === 'formula') {
        const v = computeFormulaValue(c, s.id, tab, ctx.state);
        if (v !== null) nums.push(v);
      } else if (c.type === 'rubric') {
        const v = c.values?.[s.id]?.score;
        if (v !== undefined && v !== null) nums.push(Number(v));
      } else if (c.type === 'numeric') {
        const v = parseFloat(String(c.values?.[s.id] ?? '').replace(',', '.'));
        if (!Number.isNaN(v)) nums.push(v);
      }
    }
    if (!nums.length) return `<td class="gb-avg-cell">—</td>`;
    const avg = nums.reduce((a, b) => a + b, 0) / nums.length;
    return `<td class="gb-avg-cell">${avg.toFixed(1)}</td>`;
  }).join('');

  if (!group.students.length) {
    return `
      <div class="group-empty-state">
        <h3>${esc(tab.title)}</h3>
        <p>Este grupo ainda não tem alunos. Importa a tua lista ou adiciona alunos manualmente.</p>
        <div class="empty-actions-row">
          <button class="btn-primary-coral" id="empty-import-students">Importar lista de alunos</button>
          <button class="btn-secondary" id="empty-add-student">+ Adicionar aluno</button>
        </div>
      </div>
    `;
  }

  return `
    <div class="grid-scroll-wrap">
      <table class="additio-grid">
        <thead>
          <tr>
            <th class="gb-sticky-col gb-corner-head">
              <div class="corner-tab-row">
                <span class="corner-tab-name">${esc(tab.title)}</span>
                <button class="circle-add-btn" id="gb-add-col-btn" title="Nova coluna de avaliação">${ICONS.plus}</button>
              </div>
            </th>
            ${headerCells}
            <th class="gb-add-col-th">
              <button class="circle-add-btn subtle" id="gb-add-col-btn-end" title="Nova coluna">${ICONS.plus}</button>
            </th>
          </tr>
        </thead>
        <tbody>
          ${rowsHtml}
          <tr class="gb-add-student-row">
            <td class="gb-sticky-col">
              <button class="add-student-inline-btn" id="gb-add-student-btn">+ Adicionar aluno</button>
            </td>
            <td colspan="${cols.length + 1}"></td>
          </tr>
          ${cols.length ? `
            <tr class="gb-avg-row">
              <td class="gb-sticky-col"><strong>Média da turma</strong></td>
              ${avgCells}
              <td></td>
            </tr>
          ` : ''}
        </tbody>
      </table>
    </div>
  `;
}

function renderAttendanceGrid(group, students, ctx) {
  const cols = group.attendanceColumns || [];
  const showPhotos = ctx.state.settings?.showPhotos !== false;
  const statusMap = new Map(ctx.state.attendanceStatuses.map(s => [s.id, s]));

  if (!group.students.length) {
    return `
      <div class="group-empty-state">
        <h3>Assiduidade</h3>
        <p>Adiciona ou importa alunos primeiro para registar presenças e comportamento.</p>
        <div class="empty-actions-row">
          <button class="btn-primary-coral" id="empty-import-students">Importar alunos</button>
          <button class="btn-secondary" id="empty-add-student">+ Adicionar aluno</button>
        </div>
      </div>
    `;
  }

  const headerCells = cols.map(c => `
    <th class="att-col-head" data-att-col-head="${esc(c.id)}">
      <div class="att-col-date">${esc(formatColDatePT(c.date))}</div>
      <div class="att-col-time">${esc(c.time || '')}</div>
    </th>
  `).join('');

  const rowsHtml = students.map((s, idx) => {
    const cells = cols.map(c => {
      const stId = c.values?.[s.id];
      const st = stId ? statusMap.get(stId) : null;
      return `<td class="gb-cell att-cell" data-att-col="${esc(c.id)}" data-student-id="${esc(s.id)}">${st ? renderAttendanceBadge(st, 28) : ''}</td>`;
    }).join('');

    const sum = computeAttendanceSummary(group, s.id, ctx.state.attendanceStatuses);

    return `
      <tr class="${idx % 2 === 1 ? 'row-alt' : ''}">
        <td class="gb-sticky-col">${renderStudentCell(s, group.color, showPhotos)}</td>
        ${cells}
        <td class="att-summary-cell">
          <button class="att-summary-btn" data-att-summary="${esc(s.id)}" title="Ver resumo de assiduidade (${sum.totalMarked} registos · ${sum.score} pts)">
            ${ICONS.attendance}
          </button>
        </td>
        <td class="gb-add-spacer"></td>
      </tr>
    `;
  }).join('');

  return `
    <div class="grid-scroll-wrap">
      <table class="additio-grid">
        <thead>
          <tr>
            <th class="gb-sticky-col gb-corner-head">
              <div class="corner-tab-row">
                <span class="corner-tab-name">Assiduidade</span>
              </div>
            </th>
            ${headerCells}
            <th class="att-summary-head">Sumário</th>
            <th class="gb-add-col-th">
              <button class="circle-add-btn" id="att-add-col-btn" title="Nova sessão de assiduidade">${ICONS.plus}</button>
            </th>
          </tr>
        </thead>
        <tbody>
          ${rowsHtml}
        </tbody>
      </table>
    </div>
  `;
}

function renderGroupNotes(group) {
  const notes = group.notes || [];
  return `
    <div class="group-subpage">
      <div class="subpage-head">
        <h2>Anotações do grupo</h2>
        <button class="btn-primary-coral" id="add-group-note-btn">+ Nova anotação</button>
      </div>
      <div class="notes-grid">
        ${notes.length ? notes.map(n => `
          <div class="note-card">
            <div class="note-card-head">
              <strong>${esc(n.title || 'Sem título')}</strong>
              <button class="icon-btn-danger" data-del-gnote="${esc(n.id)}" title="Apagar">${ICONS.trash}</button>
            </div>
            <p class="note-card-body">${esc(n.body)}</p>
            <div class="muted-small">${new Date(n.createdAt).toLocaleDateString('pt-PT')}</div>
          </div>
        `).join('') : `<div class="empty-inline">Atualmente não existe nenhuma anotação neste grupo.</div>`}
      </div>
    </div>
  `;
}

function renderGroupResources(group) {
  const resources = group.resources || [];
  return `
    <div class="group-subpage">
      <div class="subpage-head">
        <h2>Recursos do grupo</h2>
        <button class="btn-primary-coral" id="add-group-res-btn">+ Novo recurso</button>
      </div>
      <div class="notes-grid">
        ${resources.length ? resources.map(r => `
          <div class="note-card">
            <div class="note-card-head">
              <strong>${esc(r.title)}</strong>
              <button class="icon-btn-danger" data-del-gres="${esc(r.id)}" title="Apagar">${ICONS.trash}</button>
            </div>
            ${r.url ? `<a class="resource-link" href="${esc(r.url)}" target="_blank" rel="noopener noreferrer">${esc(r.url)}</a>` : ''}
            ${r.notes ? `<p class="note-card-body">${esc(r.notes)}</p>` : ''}
          </div>
        `).join('') : `<div class="empty-inline">Atualmente não existe nenhum recurso associado a este grupo.</div>`}
      </div>
    </div>
  `;
}

function bindGradebookEvents(container, group, tab, ctx) {
  const editTabBtn = container.querySelector('#gb-edit-tab-btn');
  if (editTabBtn) editTabBtn.addEventListener('click', () => openEditTabModal(group, tab, ctx));

  const addColBtns = container.querySelectorAll('#gb-add-col-btn, #gb-add-col-btn-end');
  addColBtns.forEach(b => b.addEventListener('click', () => openColumnModal(group, tab, null, ctx)));

  const emptyImp = container.querySelector('#empty-import-students');
  if (emptyImp) emptyImp.addEventListener('click', () => openImportStudentsModal(group, ctx));

  const emptyAdd = container.querySelector('#empty-add-student');
  if (emptyAdd) emptyAdd.addEventListener('click', () => openStudentModal(group, null, ctx));

  const inlineAddSt = container.querySelector('#gb-add-student-btn');
  if (inlineAddSt) inlineAddSt.addEventListener('click', () => openStudentModal(group, null, ctx));

  // Click student name to edit
  container.querySelectorAll('[data-edit-student]').forEach(el => {
    el.addEventListener('click', () => {
      const s = group.students.find(x => x.id === el.dataset.editStudent);
      if (s) openStudentModal(group, s, ctx);
    });
  });

  // Click column header to edit/delete
  container.querySelectorAll('[data-edit-col]').forEach(th => {
    th.addEventListener('click', () => {
      const col = tab.columns.find(c => c.id === th.dataset.editCol);
      if (col) openColumnModal(group, tab, col, ctx);
    });
  });

  // Click evaluation cell
  container.querySelectorAll('.gb-cell[data-col-id]').forEach(td => {
    td.addEventListener('click', (e) => {
      e.stopPropagation();
      const col = tab.columns.find(c => c.id === td.dataset.colId);
      const student = group.students.find(s => s.id === td.dataset.studentId);
      if (!col || !student) return;
      openCellEditor(td, col, student, ctx);
    });
  });
}

function openCellEditor(anchorEl, col, student, ctx) {
  col.values = col.values || {};
  const current = col.values[student.id];

  if (col.type === 'rubric') {
    const rubric = ctx.state.rubrics.find(r => r.id === col.rubricId) || ctx.state.rubrics[0];
    if (!rubric) { ctx.toast('Cria primeiro uma rubrica em Instrumentos de avaliação.'); return; }
    openRubricEvalModal(rubric, col, student, ctx);
    return;
  }

  if (col.type === 'icons') {
    const html = `
      <div class="popover-icon-grid">
        <div class="popover-title">${esc(student.name)} · ${esc(col.title)}</div>
        <div class="att-picker-grid">
          ${ctx.state.attendanceStatuses.map(st => `
            <button class="att-pick-item ${current === st.id ? 'selected' : ''}" data-pick-icon="${esc(st.id)}">
              ${renderAttendanceBadge(st, 26)}
              <span>${esc(st.name)}</span>
            </button>
          `).join('')}
        </div>
        <button class="popover-clear-btn" data-pick-icon="">Limpar célula</button>
      </div>
    `;
    ctx.openPopoverHtml(anchorEl, html, (pop) => {
      pop.querySelectorAll('[data-pick-icon]').forEach(btn => {
        btn.addEventListener('click', () => {
          const val = btn.dataset.pickIcon;
          if (val) col.values[student.id] = val;
          else delete col.values[student.id];
          ctx.closePopover();
          ctx.save();
          ctx.rerender();
        });
      });
    });
    return;
  }

  if (col.type === 'selector') {
    const mt = ctx.state.markTypes.find(m => m.id === col.markTypeId);
    const opts = mt?.options || [
      { label: 'Não Satisfaz', value: 'NS', color: '#D93025' },
      { label: 'Satisfaz', value: 'S', color: '#D97706' },
      { label: 'Bom', value: 'B', color: '#0284C7' },
      { label: 'Muito Bom', value: 'MB', color: '#1B8A4B' }
    ];
    const html = `
      <div class="popover-box">
        <div class="popover-title">${esc(student.name)}</div>
        <div class="qual-picker-list">
          ${opts.map(o => `
            <button class="qual-pick-btn ${current === o.value ? 'selected' : ''}" style="border-left:4px solid ${o.color}" data-pick-val="${esc(o.value)}">
              <strong>${esc(o.value)}</strong> — ${esc(o.label)}
            </button>
          `).join('')}
        </div>
        <button class="popover-clear-btn" data-pick-val="">Limpar</button>
      </div>
    `;
    ctx.openPopoverHtml(anchorEl, html, (pop) => {
      pop.querySelectorAll('[data-pick-val]').forEach(btn => {
        btn.addEventListener('click', () => {
          if (btn.dataset.pickVal) col.values[student.id] = btn.dataset.pickVal;
          else delete col.values[student.id];
          ctx.closePopover();
          ctx.save();
          ctx.rerender();
        });
      });
    });
    return;
  }

  // Numeric or Text inline popover (super fast on iPad & desktop)
  const isNum = col.type === 'numeric';
  const html = `
    <form class="popover-box" id="cell-inline-form">
      <div class="popover-title">${esc(student.name)} · ${esc(col.title)}</div>
      ${isNum
        ? `<input type="number" step="any" min="${col.min ?? 0}" max="${col.max ?? 100}" id="cell-inp" class="cell-pop-input" value="${esc(current ?? '')}" placeholder="${col.min ?? 0} – ${col.max ?? 20}" />`
        : `<textarea id="cell-inp" class="cell-pop-input" rows="3" placeholder="Observação...">${esc(current ?? '')}</textarea>`
      }
      <div class="popover-actions">
        <button type="button" class="btn-secondary small" id="cell-clear">Limpar</button>
        <button type="submit" class="btn-primary-coral small">OK</button>
      </div>
    </form>
  `;
  ctx.openPopoverHtml(anchorEl, html, (pop) => {
    const inp = pop.querySelector('#cell-inp');
    inp.focus();
    if (inp.select) inp.select();
    pop.querySelector('#cell-clear').addEventListener('click', () => {
      delete col.values[student.id];
      ctx.closePopover();
      ctx.save();
      ctx.rerender();
    });
    pop.querySelector('#cell-inline-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const val = inp.value.trim();
      if (val === '') delete col.values[student.id];
      else col.values[student.id] = val;
      ctx.closePopover();
      ctx.save();
      ctx.rerender();
    });
  });
}

function openRubricEvalModal(rubric, col, student, ctx) {
  const existing = col.values[student.id] || { picks: {}, score: 0 };
  const picks = { ...(existing.picks || {}) };

  function calcScore() {
    let totalW = 0;
    let sum = 0;
    for (const cr of rubric.criteria) {
      const pts = picks[cr.id];
      if (pts !== undefined) {
        sum += Number(pts) * Number(cr.weight || 1);
        totalW += Number(cr.weight || 1);
      }
    }
    return totalW > 0 ? Math.round((sum / totalW) * 100) / 100 : 0;
  }

  const html = `
    <div class="modal-header">
      <h2>${esc(rubric.name)} — ${esc(student.name)}</h2>
      <button class="modal-close" data-close-modal>${ICONS.close}</button>
    </div>
    <div class="modal-body">
      <div class="rubric-live-score">Classificação calculada: <strong id="rub-live-val">${calcScore().toFixed(1)}</strong> / ${rubric.maxScore || 20}</div>
      ${rubric.criteria.map(cr => `
        <div class="rubric-crit-block">
          <div class="rubric-crit-title">${esc(cr.name)} <span class="muted-small">(${cr.weight}%)</span></div>
          <div class="rubric-levels-row">
            ${cr.levels.map(lv => `
              <button type="button" class="rubric-level-card ${Number(picks[cr.id]) === Number(lv.points) ? 'selected' : ''}" data-crit="${esc(cr.id)}" data-pts="${lv.points}">
                <div class="rl-top"><strong>${esc(lv.label)}</strong><span>${lv.points}</span></div>
                <div class="rl-desc">${esc(lv.desc || '')}</div>
              </button>
            `).join('')}
          </div>
        </div>
      `).join('')}
      <div class="modal-footer">
        <button type="button" class="btn-danger-outline" id="rub-clear-btn">Limpar</button>
        <div class="modal-footer-right">
          <button type="button" class="btn-secondary" data-close-modal>Cancelar</button>
          <button type="button" class="btn-primary-coral" id="rub-save-btn">Guardar avaliação</button>
        </div>
      </div>
    </div>
  `;

  ctx.openModal(html, (dialog) => {
    dialog.querySelectorAll('.rubric-level-card').forEach(card => {
      card.addEventListener('click', () => {
        const cid = card.dataset.crit;
        picks[cid] = Number(card.dataset.pts);
        dialog.querySelectorAll(`.rubric-level-card[data-crit="${cid}"]`).forEach(c => c.classList.remove('selected'));
        card.classList.add('selected');
        dialog.querySelector('#rub-live-val').textContent = calcScore().toFixed(1);
      });
    });

    dialog.querySelector('#rub-clear-btn').addEventListener('click', () => {
      delete col.values[student.id];
      ctx.save();
      ctx.closeModal();
      ctx.rerender();
    });

    dialog.querySelector('#rub-save-btn').addEventListener('click', () => {
      col.values[student.id] = { picks, score: calcScore() };
      ctx.save();
      ctx.closeModal();
      ctx.rerender();
    });
  });
}

function bindAttendanceEvents(container, group, ctx) {
  const emptyImp = container.querySelector('#empty-import-students');
  if (emptyImp) emptyImp.addEventListener('click', () => openImportStudentsModal(group, ctx));

  const emptyAdd = container.querySelector('#empty-add-student');
  if (emptyAdd) emptyAdd.addEventListener('click', () => openStudentModal(group, null, ctx));

  const addAttColBtn = container.querySelector('#att-add-col-btn');
  if (addAttColBtn) {
    addAttColBtn.addEventListener('click', () => openAddAttendanceColModal(group, ctx));
  }

  const markAllBtn = container.querySelector('#att-mark-all-btn');
  if (markAllBtn) {
    markAllBtn.addEventListener('click', () => {
      const cols = group.attendanceColumns || [];
      if (!cols.length) {
        openAddAttendanceColModal(group, ctx);
        return;
      }
      const lastCol = cols[cols.length - 1];
      lastCol.values = lastCol.values || {};
      const presentId = ctx.state.attendanceStatuses[0]?.id || 'att_presente';
      for (const s of group.students) {
        if (!lastCol.values[s.id]) lastCol.values[s.id] = presentId;
      }
      ctx.save();
      ctx.rerender();
      ctx.toast(`Todos marcados como Presente em ${formatColDatePT(lastCol.date)}.`);
    });
  }

  // Click attendance column header -> mark all present or delete column
  container.querySelectorAll('[data-att-col-head]').forEach(th => {
    th.addEventListener('click', (e) => {
      e.stopPropagation();
      const col = group.attendanceColumns.find(c => c.id === th.dataset.attColHead);
      if (!col) return;
      ctx.openPopoverMenu(th, [
        {
          label: 'Marcar todos Presente ✓',
          onClick: () => {
            col.values = col.values || {};
            const presentId = ctx.state.attendanceStatuses[0]?.id || 'att_presente';
            group.students.forEach(s => { col.values[s.id] = presentId; });
            ctx.save();
            ctx.rerender();
          }
        },
        {
          label: 'Limpar esta coluna',
          onClick: () => {
            col.values = {};
            ctx.save();
            ctx.rerender();
          }
        },
        {
          label: 'Eliminar sessão',
          danger: true,
          onClick: () => {
            group.attendanceColumns = group.attendanceColumns.filter(c => c.id !== col.id);
            ctx.save();
            ctx.rerender();
          }
        }
      ]);
    });
  });

  // Tap attendance cell -> 14 custom icons popover!
  container.querySelectorAll('.att-cell').forEach(td => {
    td.addEventListener('click', (e) => {
      e.stopPropagation();
      const col = group.attendanceColumns.find(c => c.id === td.dataset.attCol);
      const student = group.students.find(s => s.id === td.dataset.studentId);
      if (!col || !student) return;
      col.values = col.values || {};
      const current = col.values[student.id] || '';

      const html = `
        <div class="popover-icon-grid">
          <div class="popover-title">${esc(student.name)} · ${esc(formatColDatePT(col.date))} ${esc(col.time || '')}</div>
          <div class="att-picker-grid">
            ${ctx.state.attendanceStatuses.map(st => `
              <button class="att-pick-item ${current === st.id ? 'selected' : ''}" data-pick-att="${esc(st.id)}">
                ${renderAttendanceBadge(st, 26)}
                <span>${esc(st.name)}</span>
              </button>
            `).join('')}
          </div>
          <button class="popover-clear-btn" data-pick-att="">Limpar registo</button>
        </div>
      `;

      ctx.openPopoverHtml(td, html, (pop) => {
        pop.querySelectorAll('[data-pick-att]').forEach(btn => {
          btn.addEventListener('click', () => {
            const v = btn.dataset.pickAtt;
            if (v) col.values[student.id] = v;
            else delete col.values[student.id];
            ctx.closePopover();
            ctx.save();
            ctx.rerender();
          });
        });
      });
    });
  });

  // Student summary modal
  container.querySelectorAll('[data-att-summary]').forEach(btn => {
    btn.addEventListener('click', () => {
      const student = group.students.find(s => s.id === btn.dataset.attSummary);
      if (!student) return;
      const summary = computeAttendanceSummary(group, student.id, ctx.state.attendanceStatuses);
      const rows = ctx.state.attendanceStatuses
        .filter(st => summary.counts[st.id] > 0)
        .map(st => `
          <div class="att-sum-row">
            <div class="att-sum-left">${renderAttendanceBadge(st, 26)} <span>${esc(st.name)}</span></div>
            <strong>${summary.counts[st.id]}×</strong>
          </div>
        `).join('') || `<div class="muted-small">Ainda sem registos de assiduidade para este aluno.</div>`;

      ctx.openModal(`
        <div class="modal-header">
          <h2>Sumário de Assiduidade — ${esc(student.name)}</h2>
          <button class="modal-close" data-close-modal>${ICONS.close}</button>
        </div>
        <div class="modal-body">
          <div class="att-sum-kpi">
            <div><span>Sessões registadas</span><strong>${summary.totalMarked}</strong></div>
            <div><span>Pontuação acumulada</span><strong>${summary.score}</strong></div>
          </div>
          <div class="att-sum-list">${rows}</div>
          <div class="modal-footer">
            <span></span>
            <button class="btn-primary-coral" data-close-modal>Fechar</button>
          </div>
        </div>
      `);
    });
  });

  // Student edit on click
  container.querySelectorAll('[data-edit-student]').forEach(el => {
    el.addEventListener('click', () => {
      const s = group.students.find(x => x.id === el.dataset.editStudent);
      if (s) openStudentModal(group, s, ctx);
    });
  });
}

function openAddAttendanceColModal(group, ctx) {
  const today = toISODate(new Date());
  const defaultTime = group.schedule?.[0]?.start || '09:00';
  ctx.openModal(`
    <div class="modal-header">
      <h2>Nova sessão de Assiduidade</h2>
      <button class="modal-close" data-close-modal>${ICONS.close}</button>
    </div>
    <form id="att-col-form" class="modal-body">
      <div class="form-row-2">
        <div class="form-field"><label>Data</label><input type="date" id="ac-date" value="${today}" required /></div>
        <div class="form-field"><label>Hora</label><input type="time" id="ac-time" value="${esc(defaultTime)}" required /></div>
      </div>
      <label class="checkbox-row">
        <input type="checkbox" id="ac-all-present" checked />
        <span>Pré-preencher todos os alunos como “Presente”</span>
      </label>
      <div class="modal-footer">
        <span></span>
        <div class="modal-footer-right">
          <button type="button" class="btn-secondary" data-close-modal>Cancelar</button>
          <button type="submit" class="btn-primary-coral">Adicionar</button>
        </div>
      </div>
    </form>
  `, (dialog) => {
    dialog.querySelector('#att-col-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const date = dialog.querySelector('#ac-date').value;
      const time = dialog.querySelector('#ac-time').value;
      const fillPresent = dialog.querySelector('#ac-all-present').checked;
      const values = {};
      if (fillPresent) {
        const presentId = ctx.state.attendanceStatuses[0]?.id || 'att_presente';
        group.students.forEach(s => { values[s.id] = presentId; });
      }
      group.attendanceColumns = group.attendanceColumns || [];
      group.attendanceColumns.push({ id: uid('att'), date, time, values });
      ctx.save();
      ctx.closeModal();
      ctx.rerender();
    });
  });
}

function openColumnModal(group, tab, col, ctx) {
  const isNew = !col;
  const draft = col ? structuredClone(col) : {
    id: uid('col'),
    title: '',
    subtitle: '',
    markTypeId: 'mt_0_20',
    type: 'numeric',
    min: 0,
    max: 20,
    rubricId: ctx.state.rubrics[0]?.id || '',
    formulaMode: 'weighted',
    formulaWeights: {},
    values: {}
  };

  const otherCols = (tab.columns || []).filter(c => c.id !== draft.id && c.type !== 'text');

  ctx.openModal(`
    <div class="modal-header">
      <h2>${isNew ? 'Nova coluna de avaliação' : `Editar coluna — ${esc(draft.title)}`}</h2>
      <button class="modal-close" data-close-modal>${ICONS.close}</button>
    </div>
    <form id="col-form" class="modal-body">
      <div class="form-row-2">
        <div class="form-field"><label>Título</label><input type="text" id="cf-title" required placeholder="Ex.: Teste 2, Ficha, Média" value="${esc(draft.title)}" /></div>
        <div class="form-field"><label>Subtítulo (opcional)</label><input type="text" id="cf-sub" placeholder="Ex.: 40% ou 0-20" value="${esc(draft.subtitle || '')}" /></div>
      </div>

      <div class="form-field">
        <label>Tipo de avaliação</label>
        <select id="cf-marktype">
          ${ctx.state.markTypes.map(mt => `<option value="${esc(mt.id)}" ${draft.markTypeId === mt.id ? 'selected' : ''}>${esc(mt.name)}</option>`).join('')}
        </select>
      </div>

      <div id="cf-rubric-wrap" class="form-field ${draft.type === 'rubric' ? '' : 'hidden'}">
        <label>Rubrica</label>
        <select id="cf-rubric">
          ${ctx.state.rubrics.map(r => `<option value="${esc(r.id)}" ${draft.rubricId === r.id ? 'selected' : ''}>${esc(r.name)}</option>`).join('')}
        </select>
      </div>

      <div id="cf-formula-wrap" class="form-field ${draft.type === 'formula' ? '' : 'hidden'}">
        <label>Pesos das colunas (média ponderada)</label>
        <div class="formula-weights-list">
          ${otherCols.length ? otherCols.map(oc => `
            <div class="formula-w-row">
              <span>${esc(oc.title)}</span>
              <input type="number" min="0" step="1" class="fw-input" data-ref-col="${esc(oc.id)}" value="${draft.formulaWeights?.[oc.id] ?? ''}" placeholder="0%" />
            </div>
          `).join('') : `<div class="muted-small">Cria primeiro colunas numéricas ou de rubrica para calcular a média.</div>`}
        </div>
      </div>

      <div class="modal-footer">
        ${!isNew ? `<button type="button" class="btn-danger-outline" id="cf-del-btn">Eliminar coluna</button>` : '<span></span>'}
        <div class="modal-footer-right">
          <button type="button" class="btn-secondary" data-close-modal>Cancelar</button>
          <button type="submit" class="btn-primary-coral">Guardar</button>
        </div>
      </div>
    </form>
  `, (dialog) => {
    const mtSel = dialog.querySelector('#cf-marktype');
    const rubWrap = dialog.querySelector('#cf-rubric-wrap');
    const formWrap = dialog.querySelector('#cf-formula-wrap');

    mtSel.addEventListener('change', () => {
      const mt = ctx.state.markTypes.find(m => m.id === mtSel.value);
      rubWrap.classList.toggle('hidden', mt?.kind !== 'rubric');
      formWrap.classList.toggle('hidden', mt?.kind !== 'formula');
    });

    const delBtn = dialog.querySelector('#cf-del-btn');
    if (delBtn) {
      delBtn.addEventListener('click', () => {
        if (!confirm(`Eliminar a coluna "${draft.title}"?`)) return;
        tab.columns = tab.columns.filter(c => c.id !== draft.id);
        ctx.save();
        ctx.closeModal();
        ctx.rerender();
      });
    }

    dialog.querySelector('#col-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const mt = ctx.state.markTypes.find(m => m.id === mtSel.value) || ctx.state.markTypes[0];
      draft.title = dialog.querySelector('#cf-title').value.trim();
      draft.subtitle = dialog.querySelector('#cf-sub').value.trim() || mt.name;
      draft.markTypeId = mt.id;
      draft.type = mt.kind;
      draft.min = mt.min;
      draft.max = mt.max;
      if (mt.kind === 'rubric') {
        draft.rubricId = dialog.querySelector('#cf-rubric').value;
      }
      if (mt.kind === 'formula') {
        const weights = {};
        dialog.querySelectorAll('.fw-input').forEach(inp => {
          const w = Number(inp.value);
          if (w > 0) weights[inp.dataset.refCol] = w;
        });
        draft.formulaWeights = weights;
      }
      if (isNew) {
        tab.columns.push(draft);
      } else {
        const idx = tab.columns.findIndex(c => c.id === draft.id);
        if (idx >= 0) tab.columns[idx] = draft;
      }
      ctx.save();
      ctx.closeModal();
      ctx.rerender();
    });
  });
}

function openNewTabModal(group, ctx) {
  ctx.openModal(`
    <div class="modal-header">
      <h2>Nova guia (separador)</h2>
      <button class="modal-close" data-close-modal>${ICONS.close}</button>
    </div>
    <form id="new-tab-form" class="modal-body">
      <div class="form-field"><label>Nome da guia</label><input type="text" id="nt-title" required placeholder="Ex.: 2.º Semestre, Avaliação Prática" /></div>
      <div class="modal-footer">
        <span></span>
        <div class="modal-footer-right">
          <button type="button" class="btn-secondary" data-close-modal>Cancelar</button>
          <button type="submit" class="btn-primary-coral">Criar guia</button>
        </div>
      </div>
    </form>
  `, (dialog) => {
    dialog.querySelector('#new-tab-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const t = { id: uid('tab'), title: dialog.querySelector('#nt-title').value.trim(), columns: [] };
      group.tabs.push(t);
      ctx.save();
      ctx.closeModal();
      ctx.navigate('group', { groupId: group.id, mode: 'tabs', tabId: t.id });
    });
  });
}

function openEditTabModal(group, tab, ctx) {
  ctx.openModal(`
    <div class="modal-header">
      <h2>Editar guia</h2>
      <button class="modal-close" data-close-modal>${ICONS.close}</button>
    </div>
    <form id="edit-tab-form" class="modal-body">
      <div class="form-field"><label>Nome da guia</label><input type="text" id="et-title" required value="${esc(tab.title)}" /></div>
      <div class="modal-footer">
        ${group.tabs.length > 1 ? `<button type="button" class="btn-danger-outline" id="et-del">Eliminar guia</button>` : '<span></span>'}
        <div class="modal-footer-right">
          <button type="button" class="btn-secondary" data-close-modal>Cancelar</button>
          <button type="submit" class="btn-primary-coral">Guardar</button>
        </div>
      </div>
    </form>
  `, (dialog) => {
    const delBtn = dialog.querySelector('#et-del');
    if (delBtn) {
      delBtn.addEventListener('click', () => {
        if (!confirm(`Eliminar a guia "${tab.title}"?`)) return;
        group.tabs = group.tabs.filter(t => t.id !== tab.id);
        ctx.save();
        ctx.closeModal();
        ctx.navigate('group', { groupId: group.id, mode: 'tabs', tabId: group.tabs[0].id });
      });
    }
    dialog.querySelector('#edit-tab-form').addEventListener('submit', (e) => {
      e.preventDefault();
      tab.title = dialog.querySelector('#et-title').value.trim();
      ctx.save();
      ctx.closeModal();
      ctx.rerender();
    });
  });
}

function openStudentModal(group, student, ctx) {
  const isNew = !student;
  const nextNum = (group.students || []).reduce((m, s) => Math.max(m, Number(s.number) || 0), 0) + 1;
  const draft = student
    ? structuredClone(student)
    : { id: uid('st'), number: nextNum, name: '', processNumber: '', birthdate: '', note: '', photo: '' };
  const initialAge = computeAge(draft.birthdate);

  ctx.openModal(`
    <div class="modal-header">
      <h2>${isNew ? 'Adicionar aluno' : `Ficha do aluno n.º ${esc(draft.number)}`}</h2>
      <button class="modal-close" data-close-modal>${ICONS.close}</button>
    </div>
    <form id="student-form" class="modal-body">
      <div class="form-row-2">
        <div class="form-field">
          <label>Número de aluno (fixo)</label>
          <input type="number" id="sf-num" value="${esc(draft.number)}" min="1" required />
        </div>
        <div class="form-field">
          <label>Número de processo</label>
          <input type="text" id="sf-proc" value="${esc(draft.processNumber || '')}" placeholder="Ex.: 12345" />
        </div>
      </div>
      <div class="form-row-2">
        <div class="form-field">
          <label>Nome</label>
          <input type="text" id="sf-name" value="${esc(draft.name)}" required placeholder="Nome do aluno" />
        </div>
        <div class="form-field">
          <label>Data de aniversário <span id="sf-age-hint" class="muted-small">${initialAge !== null ? `(${initialAge} anos)` : ''}</span></label>
          <input type="date" id="sf-bday" value="${esc(draft.birthdate || '')}" />
        </div>
      </div>
      <div class="form-field">
        <label>Fotografia (guardada localmente e encriptada)</label>
        <input type="file" id="sf-photo" accept="image/*" />
        <div id="sf-photo-preview-wrap">
          ${draft.photo ? `<div class="photo-preview-row"><img src="${esc(draft.photo)}" class="student-avatar-img large" /><button type="button" class="btn-link-subtle" id="sf-clear-photo">Remover foto</button></div>` : ''}
        </div>
      </div>
      <div class="form-field">
        <label>Observações privadas</label>
        <textarea id="sf-note" rows="3" placeholder="Anotações pedagógicas...">${esc(draft.note || '')}</textarea>
      </div>
      ${!isNew ? `<p class="muted-small" style="margin:0 0 8px">Nota: eliminar este aluno remove-o da turma sem alterar a numeração dos restantes alunos.</p>` : ''}
      <div class="modal-footer">
        ${!isNew ? `<button type="button" class="btn-danger-outline" id="sf-del">Eliminar aluno</button>` : '<span></span>'}
        <div class="modal-footer-right">
          <button type="button" class="btn-secondary" data-close-modal>Cancelar</button>
          <button type="submit" class="btn-primary-coral">Guardar</button>
        </div>
      </div>
    </form>
  `, (dialog) => {
    const bdayInp = dialog.querySelector('#sf-bday');
    const ageHint = dialog.querySelector('#sf-age-hint');
    bdayInp.addEventListener('change', () => {
      const a = computeAge(bdayInp.value);
      ageHint.textContent = a !== null ? `(${a} anos)` : '';
    });

    const previewWrap = dialog.querySelector('#sf-photo-preview-wrap');
    const bindClearPhoto = () => {
      const btn = previewWrap.querySelector('#sf-clear-photo');
      if (btn) btn.addEventListener('click', () => { draft.photo = ''; previewWrap.innerHTML = ''; });
    };
    bindClearPhoto();

    const fileInp = dialog.querySelector('#sf-photo');
    fileInp.addEventListener('change', () => {
      const f = fileInp.files?.[0];
      if (!f) return;
      const reader = new FileReader();
      reader.onload = () => {
        // Compress to small 120x120 JPEG for fast offline IndexedDB & sync
        const img = new Image();
        img.onload = () => {
          const canvas = document.createElement('canvas');
          const sz = 120;
          canvas.width = sz;
          canvas.height = sz;
          const c2d = canvas.getContext('2d');
          const minSide = Math.min(img.width, img.height);
          const sx = (img.width - minSide) / 2;
          const sy = (img.height - minSide) / 2;
          c2d.drawImage(img, sx, sy, minSide, minSide, 0, 0, sz, sz);
          draft.photo = canvas.toDataURL('image/jpeg', 0.72);
          previewWrap.innerHTML = `<div class="photo-preview-row"><img src="${esc(draft.photo)}" class="student-avatar-img large" /><button type="button" class="btn-link-subtle" id="sf-clear-photo">Remover foto</button></div>`;
          bindClearPhoto();
          ctx.toast('Fotografia preparada.');
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(f);
    });

    const delBtn = dialog.querySelector('#sf-del');
    if (delBtn) {
      delBtn.addEventListener('click', () => {
        if (!confirm(`Eliminar "${draft.number}. ${draft.name}" da turma?\n\nA numeração dos restantes alunos mantém-se exatamente igual.`)) return;
        group.students = group.students.filter(s => s.id !== draft.id);
        group.randomPickedIds = (group.randomPickedIds || []).filter(id => id !== draft.id);
        ctx.save();
        ctx.closeModal();
        ctx.rerender();
        ctx.toast(`Aluno n.º ${draft.number} eliminado (numeração da turma mantida).`);
      });
    }

    dialog.querySelector('#student-form').addEventListener('submit', (e) => {
      e.preventDefault();
      draft.number = Number(dialog.querySelector('#sf-num').value) || nextNum;
      draft.processNumber = dialog.querySelector('#sf-proc').value.trim();
      draft.name = dialog.querySelector('#sf-name').value.trim();
      draft.birthdate = dialog.querySelector('#sf-bday').value || '';
      draft.note = dialog.querySelector('#sf-note').value.trim();
      if (!draft.name) return;
      if (isNew) {
        group.students.push(draft);
      } else {
        const idx = group.students.findIndex(s => s.id === draft.id);
        if (idx >= 0) group.students[idx] = draft;
      }
      group.students.sort((a, b) => (Number(a.number) || 0) - (Number(b.number) || 0));
      ctx.save();
      ctx.closeModal();
      ctx.rerender();
    });
  });
}

function openManageStudentsModal(group, ctx) {
  const students = (group.students || []).slice().sort((a, b) => (Number(a.number) || 0) - (Number(b.number) || 0));

  ctx.openModal(`
    <div class="modal-header">
      <h2>Gerir alunos — ${esc(group.title)} (${students.length})</h2>
      <button class="modal-close" data-close-modal>${ICONS.close}</button>
    </div>
    <div class="modal-body">
      <div class="manage-students-hint">
        Eliminar um aluno remove-o da lista <strong>sem alterar o número dos restantes alunos</strong>.
      </div>
      <div class="manage-students-list">
        ${students.length ? students.map(s => {
          const meta = [
            s.processNumber ? `Proc. ${esc(s.processNumber)}` : '',
            s.birthdate ? `🎂 ${esc(formatBirthdatePT(s.birthdate))}` : ''
          ].filter(Boolean).join(' · ');
          const av = s.photo
            ? `<img class="student-avatar-img" src="${esc(s.photo)}" alt="" style="border-color:${esc(group.color)}" />`
            : `<span class="student-avatar-initials" style="border-color:${esc(group.color)};color:${esc(group.color)};background:${hexToRgba(group.color, 0.12)}">${esc(studentInitials(s.name))}</span>`;
          return `
            <div class="manage-student-row">
              <div class="manage-student-left">
                ${av}
                <div>
                  <div class="manage-student-name"><strong>${esc(s.number)}.</strong> ${esc(s.name)}</div>
                  ${meta ? `<div class="muted-small">${meta}</div>` : ''}
                </div>
              </div>
              <div class="manage-student-actions">
                <button type="button" class="btn-secondary small" data-ms-edit="${esc(s.id)}">Editar</button>
                <button type="button" class="icon-btn-danger" data-ms-del="${esc(s.id)}" title="Eliminar aluno mantendo numeração">${ICONS.trash}</button>
              </div>
            </div>
          `;
        }).join('') : `<div class="empty-inline">Sem alunos nesta turma.</div>`}
      </div>
      <div class="modal-footer">
        <button type="button" class="btn-secondary" id="ms-add-new">+ Adicionar aluno</button>
        <div class="modal-footer-right">
          <button type="button" class="btn-primary-coral" data-close-modal>Concluir</button>
        </div>
      </div>
    </div>
  `, (dialog) => {
    dialog.querySelector('#ms-add-new').addEventListener('click', () => {
      openStudentModal(group, null, ctx);
    });
    dialog.querySelectorAll('[data-ms-edit]').forEach(btn => {
      btn.addEventListener('click', () => {
        const st = group.students.find(x => x.id === btn.dataset.msEdit);
        if (st) openStudentModal(group, st, ctx);
      });
    });
    dialog.querySelectorAll('[data-ms-del]').forEach(btn => {
      btn.addEventListener('click', () => {
        const st = group.students.find(x => x.id === btn.dataset.msDel);
        if (!st) return;
        if (!confirm(`Eliminar "${st.number}. ${st.name}"?\n\nA numeração dos restantes alunos mantém-se intacta.`)) return;
        group.students = group.students.filter(x => x.id !== st.id);
        group.randomPickedIds = (group.randomPickedIds || []).filter(id => id !== st.id);
        ctx.save();
        ctx.rerender();
        ctx.toast(`Aluno n.º ${st.number} eliminado (numeração mantida).`);
        openManageStudentsModal(group, ctx);
      });
    });
  });
}

export function openImportPackageModal(ctx) {
  ctx.openModal(`
    <div class="modal-header">
      <h2>Importar pacote Additio (turma + sumários)</h2>
      <button class="modal-close" data-close-modal>${ICONS.close}</button>
    </div>
    <form id="pkg-imp-form" class="modal-body">
      <p class="muted-small">Carrega um ficheiro de importação encriptado (<code>.enc</code>) preparado a partir do Additio. Os alunos, fotografias e sumários são integrados no teu cofre atual, mantendo a tua palavra-passe pessoal e sincronizando automaticamente com a nuvem.</p>
      <div class="form-field">
        <label>Ficheiro do pacote (.enc ou .json)</label>
        <input type="file" id="pkg-file" required />
      </div>
      <div class="form-field">
        <label>Código de transferência do ficheiro (.enc)</label>
        <input type="password" id="pkg-pwd" placeholder="Código fornecido com o ficheiro" />
      </div>
      <div id="pkg-err" class="lock-error hidden"></div>
      <div class="modal-footer">
        <span></span>
        <div class="modal-footer-right">
          <button type="button" class="btn-secondary" data-close-modal>Cancelar</button>
          <button type="submit" class="btn-primary-coral" id="pkg-submit">Importar e sincronizar</button>
        </div>
      </div>
    </form>
  `, (dialog) => {
    dialog.querySelector('#pkg-imp-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const errEl = dialog.querySelector('#pkg-err');
      const submitBtn = dialog.querySelector('#pkg-submit');
      errEl.classList.add('hidden');
      const f = dialog.querySelector('#pkg-file').files?.[0];
      if (!f) return;
      const pwd = dialog.querySelector('#pkg-pwd').value;
      submitBtn.disabled = true;
      submitBtn.textContent = 'A importar...';
      try {
        const text = await f.text();
        const res = await ctx.vault.importTransferPackage(text, pwd);
        ctx.closeModal();
        ctx.refreshSidebar();
        ctx.rerender();
        ctx.toast(`Importados ${res.importedStudents} alunos e ${res.importedSummaries} sumários!`);
      } catch (err) {
        errEl.textContent = err.message || 'Erro ao desencriptar ou importar o ficheiro.';
        errEl.classList.remove('hidden');
        submitBtn.disabled = false;
        submitBtn.textContent = 'Importar e sincronizar';
      }
    });
  });
}

function openImportStudentsModal(group, ctx) {
  ctx.openModal(`
    <div class="modal-header">
      <h2>Importar alunos — ${esc(group.title)}</h2>
      <button class="modal-close" data-close-modal>${ICONS.close}</button>
    </div>
    <form id="imp-students-form" class="modal-body">
      <p class="muted-small">Cola um nome por linha (ou formato <code>1. Nome Completo</code> / CSV). Os dados ficam apenas no teu cofre encriptado.</p>
      <div class="form-field">
        <textarea id="imp-text" rows="8" required placeholder="1. Ana Silva&#10;2. Bruno Santos&#10;3. Carla Pereira"></textarea>
      </div>
      <label class="checkbox-row">
        <input type="checkbox" id="imp-replace-demo" checked />
        <span>Remover alunos de demonstração existentes</span>
      </label>
      <div class="modal-footer">
        <span></span>
        <div class="modal-footer-right">
          <button type="button" class="btn-secondary" data-close-modal>Cancelar</button>
          <button type="submit" class="btn-primary-coral">Importar</button>
        </div>
      </div>
    </form>
  `, (dialog) => {
    dialog.querySelector('#imp-students-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const replaceDemo = dialog.querySelector('#imp-replace-demo').checked;
      if (replaceDemo) {
        group.students = group.students.filter(s => !s.id.startsWith('st_demo_'));
      }
      const lines = dialog.querySelector('#imp-text').value
        .split(/\r?\n/)
        .map(l => l.trim())
        .filter(Boolean);
      let nextNum = group.students.reduce((m, s) => Math.max(m, Number(s.number) || 0), 0) + 1;
      for (const line of lines) {
        const m = line.match(/^(\d+)[\.\-\t,;:\s]+(.+)$/);
        const num = m ? Number(m[1]) : nextNum++;
        const name = (m ? m[2] : line).replace(/^[;,]+/, '').trim();
        if (name) {
          group.students.push({ id: uid('st'), number: num, name, note: '', photo: '' });
          if (num >= nextNum) nextNum = num + 1;
        }
      }
      group.students.sort((a, b) => (a.number || 0) - (b.number || 0));
      ctx.save();
      ctx.closeModal();
      ctx.rerender();
      ctx.toast(`${lines.length} alunos importados!`);
    });
  });
}

function openRandomStudentModal(group, ctx) {
  if (!group.students.length) {
    ctx.toast('Adiciona alunos primeiro.');
    return;
  }
  const fullCycle = ctx.state.settings?.randomFullCycle !== false;
  group.randomPickedIds = group.randomPickedIds || [];

  function pickOne() {
    let pool = group.students;
    if (fullCycle) {
      pool = group.students.filter(s => !group.randomPickedIds.includes(s.id));
      if (!pool.length) {
        group.randomPickedIds = [];
        pool = group.students;
      }
    }
    const chosen = pool[Math.floor(Math.random() * pool.length)];
    if (fullCycle && !group.randomPickedIds.includes(chosen.id)) {
      group.randomPickedIds.push(chosen.id);
      ctx.save();
    }
    return chosen;
  }

  let current = pickOne();

  ctx.openModal(`
    <div class="modal-header">
      <h2>Aluno aleatório — ${esc(group.title)}</h2>
      <button class="modal-close" data-close-modal>${ICONS.close}</button>
    </div>
    <div class="modal-body random-modal-body">
      <div class="random-avatar-big" id="rnd-avatar" style="background:${hexToRgba(group.color, 0.16)};color:${esc(group.color)};border-color:${esc(group.color)}">
        ${esc(studentInitials(current.name))}
      </div>
      <div class="random-name-big" id="rnd-name">${esc(current.number)}. ${esc(current.name)}</div>
      <div class="muted-small" id="rnd-cycle">Ciclo: ${group.randomPickedIds.length} / ${group.students.length}</div>
      <div class="modal-footer" style="justify-content:center;gap:10px">
        <button type="button" class="btn-secondary" id="rnd-reset">Reiniciar ciclo</button>
        <button type="button" class="btn-primary-coral" id="rnd-next">Sortear outro</button>
      </div>
    </div>
  `, (dialog) => {
    const updateUI = () => {
      dialog.querySelector('#rnd-avatar').textContent = studentInitials(current.name);
      dialog.querySelector('#rnd-name').textContent = `${current.number}. ${current.name}`;
      dialog.querySelector('#rnd-cycle').textContent = `Ciclo: ${group.randomPickedIds.length} / ${group.students.length}`;
    };
    dialog.querySelector('#rnd-next').addEventListener('click', () => {
      current = pickOne();
      updateUI();
    });
    dialog.querySelector('#rnd-reset').addEventListener('click', () => {
      group.randomPickedIds = [];
      ctx.save();
      current = pickOne();
      updateUI();
      ctx.toast('Ciclo reiniciado.');
    });
  });
}

function bindGroupNotesEvents(container, group, ctx) {
  container.querySelector('#add-group-note-btn').addEventListener('click', () => {
    ctx.openModal(`
      <div class="modal-header"><h2>Nova anotação</h2><button class="modal-close" data-close-modal>${ICONS.close}</button></div>
      <form id="gn-form" class="modal-body">
        <div class="form-field"><label>Título</label><input type="text" id="gn-title" required placeholder="Assunto..." /></div>
        <div class="form-field"><label>Texto</label><textarea id="gn-body" rows="4" required placeholder="Escreve a anotação..."></textarea></div>
        <div class="modal-footer"><span></span><div class="modal-footer-right"><button type="button" class="btn-secondary" data-close-modal>Cancelar</button><button type="submit" class="btn-primary-coral">Guardar</button></div></div>
      </form>
    `, (dialog) => {
      dialog.querySelector('#gn-form').addEventListener('submit', (e) => {
        e.preventDefault();
        group.notes = group.notes || [];
        group.notes.unshift({
          id: uid('gn'),
          title: dialog.querySelector('#gn-title').value.trim(),
          body: dialog.querySelector('#gn-body').value.trim(),
          createdAt: new Date().toISOString()
        });
        ctx.save();
        ctx.closeModal();
        ctx.rerender();
      });
    });
  });
  container.querySelectorAll('[data-del-gnote]').forEach(btn => {
    btn.addEventListener('click', () => {
      group.notes = (group.notes || []).filter(n => n.id !== btn.dataset.delGnote);
      ctx.save();
      ctx.rerender();
    });
  });
}

function bindGroupResourcesEvents(container, group, ctx) {
  container.querySelector('#add-group-res-btn').addEventListener('click', () => {
    ctx.openModal(`
      <div class="modal-header"><h2>Novo recurso</h2><button class="modal-close" data-close-modal>${ICONS.close}</button></div>
      <form id="gr-form" class="modal-body">
        <div class="form-field"><label>Título</label><input type="text" id="gr-title" required placeholder="Ex.: Simulador PhET / Ficha PDF" /></div>
        <div class="form-field"><label>Ligação (URL)</label><input type="url" id="gr-url" placeholder="https://..." /></div>
        <div class="form-field"><label>Notas</label><textarea id="gr-notes" rows="3"></textarea></div>
        <div class="modal-footer"><span></span><div class="modal-footer-right"><button type="button" class="btn-secondary" data-close-modal>Cancelar</button><button type="submit" class="btn-primary-coral">Guardar</button></div></div>
      </form>
    `, (dialog) => {
      dialog.querySelector('#gr-form').addEventListener('submit', (e) => {
        e.preventDefault();
        group.resources = group.resources || [];
        group.resources.unshift({
          id: uid('gr'),
          title: dialog.querySelector('#gr-title').value.trim(),
          url: dialog.querySelector('#gr-url').value.trim(),
          notes: dialog.querySelector('#gr-notes').value.trim()
        });
        ctx.save();
        ctx.closeModal();
        ctx.rerender();
      });
    });
  });
  container.querySelectorAll('[data-del-gres]').forEach(btn => {
    btn.addEventListener('click', () => {
      group.resources = (group.resources || []).filter(r => r.id !== btn.dataset.delGres);
      ctx.save();
      ctx.rerender();
    });
  });
}

function exportGroupCsv(group, tab, mode, ctx) {
  const escCsv = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const lines = [];
  if (mode === 'attendance') {
    const statusMap = new Map(ctx.state.attendanceStatuses.map(s => [s.id, s.name]));
    lines.push(['Numero', 'Nome', 'Processo', 'DataNascimento', ...group.attendanceColumns.map(c => `${c.date} ${c.time}`), 'Pontuacao'].map(escCsv).join(';'));
    for (const s of group.students) {
      const sum = computeAttendanceSummary(group, s.id, ctx.state.attendanceStatuses);
      const row = [
        s.number, s.name, s.processNumber || '', s.birthdate || '',
        ...group.attendanceColumns.map(c => statusMap.get(c.values?.[s.id]) || ''),
        sum.score
      ];
      lines.push(row.map(escCsv).join(';'));
    }
    downloadTextFile(`${group.title}_assiduidade.csv`, '\uFEFF' + lines.join('\n'), 'text/csv;charset=utf-8');
  } else {
    lines.push(['Numero', 'Nome', 'Processo', 'DataNascimento', ...tab.columns.map(c => c.title)].map(escCsv).join(';'));
    for (const s of group.students) {
      const row = [s.number, s.name, s.processNumber || '', s.birthdate || ''];
      for (const c of tab.columns) {
        if (c.type === 'formula') {
          const v = computeFormulaValue(c, s.id, tab, ctx.state);
          row.push(v !== null ? v : '');
        } else if (c.type === 'rubric') {
          row.push(c.values?.[s.id]?.score ?? '');
        } else {
          row.push(c.values?.[s.id] ?? '');
        }
      }
      lines.push(row.map(escCsv).join(';'));
    }
    downloadTextFile(`${group.title}_${tab.title}.csv`, '\uFEFF' + lines.join('\n'), 'text/csv;charset=utf-8');
  }
  ctx.toast('CSV exportado!');
}
