// "Avaliação e grupos" — Additio-style group list + group/schedule creator/editor
import { ICONS } from '../icons.js';
import { GROUP_PALETTE } from '../defaults.js';
import { esc, uid, hexToRgba, WEEKDAYS_PT } from '../utils.js';

export function renderGroupsView(container, ctx) {
  const showArchived = Boolean(ctx.routeParams.showArchived);
  const activeGroups = ctx.state.groups.filter(g => !g.archived);
  const archivedGroups = ctx.state.groups.filter(g => g.archived);
  const visibleGroups = showArchived ? ctx.state.groups : activeGroups;

  // Configure top-right more_vert menu on header
  ctx.setHeaderMoreMenu([
    {
      label: showArchived ? 'Ocultar grupos arquivados' : `Mostrar grupos arquivados (${archivedGroups.length})`,
      onClick: () => ctx.navigate('groups', { showArchived: !showArchived })
    },
    {
      label: 'Novo grupo',
      onClick: () => openGroupEditorModal(null, ctx)
    }
  ]);

  const rowsHtml = visibleGroups.length
    ? visibleGroups.map(g => {
        const bg = hexToRgba(g.color || '#007681', 0.16);
        const studentsCount = (g.students || []).length;
        const slotsCount = (g.schedule || []).length;
        return `
          <div class="group-list-row ${g.archived ? 'is-archived' : ''}" style="background:${bg}" data-group-id="${esc(g.id)}">
            <div class="group-row-main">
              <div class="group-row-title" style="color:${esc(g.color || '#007681')}">${esc(g.title)}</div>
              <div class="group-row-meta">
                ${g.subtitle ? `<span>${esc(g.subtitle)}</span> · ` : ''}
                <span>${studentsCount} ${studentsCount === 1 ? 'aluno' : 'alunos'}</span> ·
                <span>${slotsCount} ${slotsCount === 1 ? 'bloco/sem' : 'blocos/sem'}</span>
                ${g.archived ? ' · <span class="badge-archived">Arquivado</span>' : ''}
              </div>
            </div>
            <div class="group-row-actions">
              <button class="icon-btn-row" data-edit-group="${esc(g.id)}" title="Editar grupo e horário">${ICONS.edit}</button>
            </div>
          </div>
        `;
      }).join('')
    : `<div class="empty-inline">Ainda não existem grupos. Carrega no botão + para criar o primeiro grupo.</div>`;

  container.innerHTML = `
    <div class="pastel-stage">
      <div class="groups-card">
        <div class="groups-card-header">
          <h1 class="card-section-title">Lista de grupos</h1>
          ${showArchived ? `<button class="btn-chip" id="hide-archived-btn">Ocultar arquivados</button>` : ''}
        </div>
        <div class="groups-list">${rowsHtml}</div>
      </div>

      <button class="fab-coral" id="add-group-fab" title="Novo grupo" aria-label="Novo grupo">
        ${ICONS.plus}
      </button>
    </div>
  `;

  container.querySelectorAll('.group-list-row').forEach(row => {
    row.addEventListener('click', (e) => {
      if (e.target.closest('[data-edit-group]')) return;
      ctx.navigate('group', { groupId: row.dataset.groupId, mode: 'tabs' });
    });
  });

  container.querySelectorAll('[data-edit-group]').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const g = ctx.state.groups.find(x => x.id === btn.dataset.editGroup);
      if (g) openGroupEditorModal(g, ctx);
    });
  });

  const hideBtn = container.querySelector('#hide-archived-btn');
  if (hideBtn) hideBtn.addEventListener('click', () => ctx.navigate('groups', { showArchived: false }));

  container.querySelector('#add-group-fab').addEventListener('click', () => openGroupEditorModal(null, ctx));
}

export function openGroupEditorModal(group, ctx) {
  const isNew = !group;
  const draft = group ? structuredClone(group) : {
    id: uid('grp'),
    title: '',
    subtitle: '',
    color: GROUP_PALETTE[0],
    archived: false,
    schedule: [],
    students: [],
    randomPickedIds: [],
    tabs: [{ id: uid('tab'), title: '1.º Semestre', columns: [] }],
    attendanceColumns: [],
    notes: [],
    resources: [],
    units: []
  };

  function renderScheduleRows() {
    if (!draft.schedule.length) {
      return `<div class="muted-small">Sem blocos de horário definidos. Adiciona os tempos letivos semanais.</div>`;
    }
    return draft.schedule.map((slot, idx) => `
      <div class="schedule-edit-row" data-idx="${idx}">
        <select class="slot-weekday">
          ${[1, 2, 3, 4, 5, 6, 0].map(d => `<option value="${d}" ${Number(slot.weekday) === d ? 'selected' : ''}>${WEEKDAYS_PT[d]}</option>`).join('')}
        </select>
        <input type="time" class="slot-start" value="${esc(slot.start || '09:00')}" />
        <span>–</span>
        <input type="time" class="slot-end" value="${esc(slot.end || '09:50')}" />
        <button type="button" class="icon-btn-danger slot-remove" title="Remover">${ICONS.trash}</button>
      </div>
    `).join('');
  }

  const html = `
    <div class="modal-header">
      <h2>${isNew ? 'Novo grupo' : `Editar grupo — ${esc(draft.title)}`}</h2>
      <button class="modal-close" data-close-modal>${ICONS.close}</button>
    </div>
    <form id="group-editor-form" class="modal-body">
      <div class="form-row-2">
        <div class="form-field">
          <label>Nome do grupo</label>
          <input type="text" id="ge-title" required placeholder="Ex.: 10ºA FQ A" value="${esc(draft.title)}" />
        </div>
        <div class="form-field">
          <label>Disciplina / Subtítulo</label>
          <input type="text" id="ge-subtitle" placeholder="Ex.: Física e Química A" value="${esc(draft.subtitle)}" />
        </div>
      </div>

      <div class="form-field">
        <label>Cor do grupo</label>
        <div class="color-swatch-row" id="ge-colors">
          ${GROUP_PALETTE.map(c => `
            <button type="button" class="color-swatch ${draft.color === c ? 'selected' : ''}" data-color="${c}" style="background:${c}"></button>
          `).join('')}
        </div>
      </div>

      <div class="form-field">
        <div class="field-head-inline">
          <label>Horário semanal</label>
          <button type="button" class="btn-chip" id="ge-add-slot">+ Adicionar bloco</button>
        </div>
        <div id="ge-schedule-list" class="schedule-edit-list">${renderScheduleRows()}</div>
      </div>

      ${!isNew ? `
        <label class="checkbox-row">
          <input type="checkbox" id="ge-archived" ${draft.archived ? 'checked' : ''} />
          <span>Arquivar grupo (ocultar da lista ativa e do horário)</span>
        </label>
      ` : ''}

      <div class="modal-footer">
        ${!isNew ? `<button type="button" class="btn-danger-outline" id="ge-delete-btn">Eliminar grupo</button>` : '<span></span>'}
        <div class="modal-footer-right">
          <button type="button" class="btn-secondary" data-close-modal>Cancelar</button>
          <button type="submit" class="btn-primary-coral">Guardar</button>
        </div>
      </div>
    </form>
  `;

  ctx.openModal(html, (dialog) => {
    const colorsEl = dialog.querySelector('#ge-colors');
    colorsEl.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-color]');
      if (!btn) return;
      draft.color = btn.dataset.color;
      colorsEl.querySelectorAll('.color-swatch').forEach(b => b.classList.toggle('selected', b === btn));
    });

    const schedList = dialog.querySelector('#ge-schedule-list');
    function bindScheduleListeners() {
      schedList.querySelectorAll('.schedule-edit-row').forEach(row => {
        const idx = Number(row.dataset.idx);
        row.querySelector('.slot-weekday').addEventListener('change', (e) => { draft.schedule[idx].weekday = Number(e.target.value); });
        row.querySelector('.slot-start').addEventListener('change', (e) => { draft.schedule[idx].start = e.target.value; });
        row.querySelector('.slot-end').addEventListener('change', (e) => { draft.schedule[idx].end = e.target.value; });
        row.querySelector('.slot-remove').addEventListener('click', () => {
          draft.schedule.splice(idx, 1);
          schedList.innerHTML = renderScheduleRows();
          bindScheduleListeners();
        });
      });
    }
    bindScheduleListeners();

    dialog.querySelector('#ge-add-slot').addEventListener('click', () => {
      draft.schedule.push({ id: uid('slot'), weekday: 2, start: '09:00', end: '09:50', room: '' });
      schedList.innerHTML = renderScheduleRows();
      bindScheduleListeners();
    });

    const delBtn = dialog.querySelector('#ge-delete-btn');
    if (delBtn) {
      delBtn.addEventListener('click', () => {
        if (!confirm(`Eliminar permanentemente o grupo "${draft.title}"?`)) return;
        ctx.state.groups = ctx.state.groups.filter(x => x.id !== draft.id);
        ctx.save();
        ctx.closeModal();
        ctx.toast('Grupo eliminado.');
        ctx.navigate('groups');
      });
    }

    dialog.querySelector('#group-editor-form').addEventListener('submit', (e) => {
      e.preventDefault();
      draft.title = dialog.querySelector('#ge-title').value.trim();
      draft.subtitle = dialog.querySelector('#ge-subtitle').value.trim();
      if (!isNew) draft.archived = dialog.querySelector('#ge-archived').checked;
      if (!draft.title) return;

      if (isNew) {
        ctx.state.groups.push(draft);
      } else {
        const idx = ctx.state.groups.findIndex(x => x.id === draft.id);
        if (idx >= 0) ctx.state.groups[idx] = draft;
      }
      ctx.save();
      ctx.closeModal();
      ctx.toast(isNew ? 'Grupo criado!' : 'Grupo atualizado!');
      ctx.refreshSidebar();
      ctx.rerender();
    });
  });
}
