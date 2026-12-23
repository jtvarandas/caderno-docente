// Settings, Holidays, Mark Types, Rubrics, Global Notes & Resources
import { ICONS, renderAttendanceBadge } from '../icons.js';
import { esc, uid, formatShortDatePT, downloadTextFile } from '../utils.js';
import { openImportPackageModal } from './gradebook.js';

export function renderSettingsView(container, ctx) {
  const s = ctx.state.settings || {};
  const cloudStatus = ctx.vault.cloudAvailable
    ? `Ligado (${ctx.vault.syncEndpoint}) · Revisão #${ctx.vault.revision}`
    : 'Modo local (sem servidor remoto detetado — dados encriptados no dispositivo)';

  container.innerHTML = `
    <div class="settings-stage">
      <div class="settings-card">
        <h1 class="card-section-title">Configuração</h1>

        <div class="settings-section">
          <h3>Segurança, Palavra-passe e Sincronização Online</h3>
          <div class="settings-info-box">
            <div><strong>Encriptação:</strong> AES-256-GCM (PBKDF2-SHA256) no teu dispositivo</div>
            <div><strong>Sincronização:</strong> ${esc(cloudStatus)}</div>
          </div>

          <div class="settings-actions-grid">
            <button class="btn-primary-coral" id="set-sync-now">Sincronizar agora</button>
            <button class="btn-primary-coral" id="set-import-pkg" style="background:var(--teal)">Importar pacote Additio (.enc)</button>
            <button class="btn-secondary" id="set-change-pwd">Alterar palavra-passe</button>
            <button class="btn-secondary" id="set-export-enc">Exportar cópia completa (.enc)</button>
            <button class="btn-secondary" id="set-import-enc">Restaurar cópia completa (.enc)</button>
            <input type="file" id="set-import-file" class="hidden" />
          </div>
        </div>

        <div class="settings-section">
          <h3>Modo Offline no iPad (Instalação PWA)</h3>
          <ol class="ipad-steps-list">
            <li>Abre o endereço online desta aplicação no <strong>Safari do iPad</strong> e entra com a tua palavra-passe.</li>
            <li>Toca no botão <strong>Partilhar</strong> (quadrado com seta para cima) e escolhe <strong>Adicionar ao ecrã principal</strong>.</li>
            <li>A partir desse momento, a app abre em ecrã inteiro e funciona <strong>100% sem internet</strong>; quando voltares a ter Wi-Fi ou 4G/5G, sincroniza automaticamente.</li>
          </ol>
        </div>

        <div class="settings-section">
          <h3>Preferências do Caderno e Calendário</h3>
          <label class="settings-toggle-row">
            <span>Não mostrar fins de semana na Programação e Horário</span>
            <input type="checkbox" id="pref-hide-weekends" ${s.hideWeekends ? 'checked' : ''} />
          </label>
          <label class="settings-toggle-row">
            <span>Mostrar fotografias/avatares dos alunos nas tabelas</span>
            <input type="checkbox" id="pref-show-photos" ${s.showPhotos !== false ? 'checked' : ''} />
          </label>
          <label class="settings-toggle-row">
            <span>Aluno aleatório: ciclo completo (não repetir até saírem todos)</span>
            <input type="checkbox" id="pref-rand-cycle" ${s.randomFullCycle !== false ? 'checked' : ''} />
          </label>
        </div>

        <div class="settings-section">
          <h3>Atalhos rápidos</h3>
          <div class="settings-links-list">
            <button class="settings-link-row" data-go-route="holidays"><span>Configurar dias de férias e feriados (${(ctx.state.holidays || []).length})</span>${ICONS.chevronRight}</button>
            <button class="settings-link-row" data-go-route="marktypes"><span>Tipos de avaliação e ícones de Assiduidade</span>${ICONS.chevronRight}</button>
            <button class="settings-link-row" data-go-route="rubrics"><span>Rubricas de avaliação (${(ctx.state.rubrics || []).length})</span>${ICONS.chevronRight}</button>
          </div>
        </div>
      </div>
    </div>
  `;

  container.querySelector('#pref-hide-weekends').addEventListener('change', (e) => {
    ctx.state.settings.hideWeekends = e.target.checked;
    ctx.save();
  });
  container.querySelector('#pref-show-photos').addEventListener('change', (e) => {
    ctx.state.settings.showPhotos = e.target.checked;
    ctx.save();
  });
  container.querySelector('#pref-rand-cycle').addEventListener('change', (e) => {
    ctx.state.settings.randomFullCycle = e.target.checked;
    ctx.save();
  });

  container.querySelectorAll('[data-go-route]').forEach(btn => {
    btn.addEventListener('click', () => ctx.navigate(btn.dataset.goRoute));
  });

  container.querySelector('#set-sync-now').addEventListener('click', async () => {
    const ok = await ctx.vault.pushToCloud(false);
    if (ok) ctx.toast('Sincronizado com sucesso!');
    else ctx.toast('Guardado localmente no dispositivo (sem nuvem ou offline).');
    ctx.rerender();
  });

  container.querySelector('#set-import-pkg').addEventListener('click', () => {
    openImportPackageModal(ctx);
  });

  container.querySelector('#set-export-enc').addEventListener('click', async () => {
    const enc = await ctx.vault.exportEncryptedBackup();
    const stamp = new Date().toISOString().slice(0, 10);
    downloadTextFile(`caderno-docente-${stamp}.enc`, enc, 'application/json');
    ctx.toast('Cópia encriptada descarregada!');
  });

  const impFile = container.querySelector('#set-import-file');
  container.querySelector('#set-import-enc').addEventListener('click', () => impFile.click());
  impFile.addEventListener('change', async () => {
    const f = impFile.files?.[0];
    if (!f) return;
    const text = await f.text();
    const pwd = prompt('Introduz a palavra-passe dessa cópia de segurança:');
    if (!pwd) return;
    try {
      await ctx.vault.importEncryptedBackup(text, pwd);
      ctx.toast('Cópia restaurada com sucesso!');
      ctx.refreshSidebar();
      ctx.rerender();
    } catch (err) {
      ctx.toast(err.message || 'Erro ao restaurar cópia.');
    }
  });

  container.querySelector('#set-change-pwd').addEventListener('click', () => {
    ctx.openModal(`
      <div class="modal-header"><h2>Alterar palavra-passe</h2><button class="modal-close" data-close-modal>${ICONS.close}</button></div>
      <form id="chpwd-form" class="modal-body">
        <div class="form-field"><label>Palavra-passe atual</label><input type="password" id="cp-old" required /></div>
        <div class="form-field"><label>Nova palavra-passe (mín. 4 caracteres)</label><input type="password" id="cp-new" required minlength="4" /></div>
        <div class="form-field"><label>Confirmar nova palavra-passe</label><input type="password" id="cp-conf" required minlength="4" /></div>
        <div class="modal-footer">
          <span></span>
          <div class="modal-footer-right">
            <button type="button" class="btn-secondary" data-close-modal>Cancelar</button>
            <button type="submit" class="btn-primary-coral">Atualizar</button>
          </div>
        </div>
      </form>
    `, (dialog) => {
      dialog.querySelector('#chpwd-form').addEventListener('submit', async (e) => {
        e.preventDefault();
        const oldP = dialog.querySelector('#cp-old').value;
        const newP = dialog.querySelector('#cp-new').value;
        const confP = dialog.querySelector('#cp-conf').value;
        if (newP !== confP) { ctx.toast('As palavras-passe novas não coincidem.'); return; }
        try {
          await ctx.vault.changePassword(oldP, newP);
          ctx.closeModal();
          ctx.toast('Palavra-passe atualizada e cofre re-encriptado!');
        } catch (err) {
          ctx.toast(err.message);
        }
      });
    });
  });
}

export function renderHolidaysView(container, ctx) {
  const list = (ctx.state.holidays || []).slice().sort((a, b) => a.start.localeCompare(b.start));

  container.innerHTML = `
    <div class="settings-stage">
      <div class="settings-card">
        <div class="subpage-head">
          <h1 class="card-section-title">Lista de feriados e interrupções letivas</h1>
          <button class="btn-primary-coral" id="add-holiday-btn">+ Novo feriado</button>
        </div>
        <p class="muted-small" style="margin-bottom:14px">Os dias configurados aqui aparecem sombreados a rosa no Calendário e ocultam automaticamente as aulas na Programação e no Horário.</p>
        <div class="simple-list">
          ${list.map(h => `
            <div class="simple-list-row">
              <div>
                <strong>${esc(h.title)}</strong>
                <div class="muted-small">${formatShortDatePT(h.start)}${h.end && h.end !== h.start ? ` – ${formatShortDatePT(h.end)}` : ''}</div>
              </div>
              <button class="icon-btn-danger" data-del-hol="${esc(h.id)}" title="Remover">${ICONS.trash}</button>
            </div>
          `).join('')}
        </div>
      </div>
    </div>
  `;

  container.querySelector('#add-holiday-btn').addEventListener('click', () => {
    ctx.openModal(`
      <div class="modal-header"><h2>Novo feriado / pausa</h2><button class="modal-close" data-close-modal>${ICONS.close}</button></div>
      <form id="hol-form" class="modal-body">
        <div class="form-field"><label>Descrição</label><input type="text" id="hf-title" required placeholder="Ex.: Pausa da Páscoa" /></div>
        <div class="form-row-2">
          <div class="form-field"><label>Início</label><input type="date" id="hf-start" required /></div>
          <div class="form-field"><label>Fim</label><input type="date" id="hf-end" required /></div>
        </div>
        <div class="modal-footer"><span></span><div class="modal-footer-right"><button type="button" class="btn-secondary" data-close-modal>Cancelar</button><button type="submit" class="btn-primary-coral">Guardar</button></div></div>
      </form>
    `, (dialog) => {
      dialog.querySelector('#hf-start').addEventListener('change', (e) => {
        const end = dialog.querySelector('#hf-end');
        if (!end.value) end.value = e.target.value;
      });
      dialog.querySelector('#hol-form').addEventListener('submit', (e) => {
        e.preventDefault();
        ctx.state.holidays.push({
          id: uid('hol'),
          title: dialog.querySelector('#hf-title').value.trim(),
          start: dialog.querySelector('#hf-start').value,
          end: dialog.querySelector('#hf-end').value
        });
        ctx.save();
        ctx.closeModal();
        ctx.rerender();
      });
    });
  });

  container.querySelectorAll('[data-del-hol]').forEach(btn => {
    btn.addEventListener('click', () => {
      ctx.state.holidays = ctx.state.holidays.filter(h => h.id !== btn.dataset.delHol);
      ctx.save();
      ctx.rerender();
    });
  });
}

export function renderMarkTypesView(container, ctx) {
  container.innerHTML = `
    <div class="settings-stage">
      <div class="settings-card">
        <div class="subpage-head">
          <h1 class="card-section-title">Tipos de avaliação</h1>
          <button class="btn-primary-coral" id="add-mt-btn">+ Novo tipo numérico</button>
        </div>

        <div class="simple-list" style="margin-bottom:24px">
          ${ctx.state.markTypes.map(mt => `
            <div class="simple-list-row">
              <div>
                <strong>${esc(mt.name)}</strong>
                <div class="muted-small">${mt.kind === 'numeric' ? `Escala ${mt.min} a ${mt.max}` : mt.kind}</div>
              </div>
              <span class="badge-type">${esc(mt.kind)}</span>
            </div>
          `).join('')}
        </div>

        <h3 style="margin-bottom:10px">Ícones de Assiduidade e Comportamento (14 configurados)</h3>
        <p class="muted-small" style="margin-bottom:12px">Podes ajustar o valor numérico de cada ícone diretamente abaixo.</p>
        <div class="att-config-grid">
          ${ctx.state.attendanceStatuses.map((st, idx) => `
            <div class="att-config-row">
              ${renderAttendanceBadge(st, 28)}
              <span class="att-config-name">${esc(st.name)}</span>
              <input type="number" step="0.1" class="att-weight-inp" data-att-idx="${idx}" value="${st.numericValue}" />
            </div>
          `).join('')}
        </div>
      </div>
    </div>
  `;

  container.querySelectorAll('.att-weight-inp').forEach(inp => {
    inp.addEventListener('change', () => {
      ctx.state.attendanceStatuses[Number(inp.dataset.attIdx)].numericValue = Number(inp.value);
      ctx.save();
      ctx.toast('Peso atualizado.');
    });
  });

  container.querySelector('#add-mt-btn').addEventListener('click', () => {
    ctx.openModal(`
      <div class="modal-header"><h2>Novo tipo de avaliação numérico</h2><button class="modal-close" data-close-modal>${ICONS.close}</button></div>
      <form id="mt-form" class="modal-body">
        <div class="form-field"><label>Nome</label><input type="text" id="mt-name" required placeholder="Ex.: Escala 0-5" /></div>
        <div class="form-row-2">
          <div class="form-field"><label>Mínimo</label><input type="number" id="mt-min" value="0" required /></div>
          <div class="form-field"><label>Máximo</label><input type="number" id="mt-max" value="20" required /></div>
        </div>
        <div class="modal-footer"><span></span><div class="modal-footer-right"><button type="button" class="btn-secondary" data-close-modal>Cancelar</button><button type="submit" class="btn-primary-coral">Criar</button></div></div>
      </form>
    `, (dialog) => {
      dialog.querySelector('#mt-form').addEventListener('submit', (e) => {
        e.preventDefault();
        ctx.state.markTypes.push({
          id: uid('mt'),
          name: dialog.querySelector('#mt-name').value.trim(),
          kind: 'numeric',
          min: Number(dialog.querySelector('#mt-min').value),
          max: Number(dialog.querySelector('#mt-max').value),
          step: 0.1
        });
        ctx.save();
        ctx.closeModal();
        ctx.rerender();
      });
    });
  });
}

export function renderRubricsView(container, ctx) {
  container.innerHTML = `
    <div class="settings-stage">
      <div class="settings-card">
        <div class="subpage-head">
          <h1 class="card-section-title">Lista de rubricas</h1>
          <button class="btn-primary-coral" id="add-rubric-btn">+ Nova rubrica</button>
        </div>
        <div class="simple-list">
          ${ctx.state.rubrics.map(r => `
            <div class="rubric-list-card">
              <div class="note-card-head">
                <strong>${esc(r.name)}</strong>
                <button class="icon-btn-danger" data-del-rub="${esc(r.id)}" title="Remover">${ICONS.trash}</button>
              </div>
              <div class="muted-small" style="margin-bottom:8px">Escala máxima: ${r.maxScore || 20} · ${r.criteria.length} critérios</div>
              <div class="rubric-crit-pills">
                ${r.criteria.map(c => `<span class="btn-chip">${esc(c.name)} (${c.weight}%)</span>`).join('')}
              </div>
            </div>
          `).join('')}
        </div>
      </div>
    </div>
  `;

  container.querySelectorAll('[data-del-rub]').forEach(btn => {
    btn.addEventListener('click', () => {
      if (!confirm('Eliminar esta rubrica?')) return;
      ctx.state.rubrics = ctx.state.rubrics.filter(r => r.id !== btn.dataset.delRub);
      ctx.save();
      ctx.rerender();
    });
  });

  container.querySelector('#add-rubric-btn').addEventListener('click', () => {
    ctx.openModal(`
      <div class="modal-header"><h2>Nova rubrica</h2><button class="modal-close" data-close-modal>${ICONS.close}</button></div>
      <form id="new-rub-form" class="modal-body">
        <div class="form-row-2">
          <div class="form-field"><label>Nome da rubrica</label><input type="text" id="nr-name" required placeholder="Ex.: Relatório Laboratorial" /></div>
          <div class="form-field"><label>Nota máxima</label><input type="number" id="nr-max" value="20" required /></div>
        </div>
        <div class="form-field">
          <label>Critérios (um por linha)</label>
          <textarea id="nr-crits" rows="4" required placeholder="Rigor científico&#10;Tratamento de dados&#10;Apresentação e escrita"></textarea>
        </div>
        <div class="modal-footer"><span></span><div class="modal-footer-right"><button type="button" class="btn-secondary" data-close-modal>Cancelar</button><button type="submit" class="btn-primary-coral">Criar rubrica</button></div></div>
      </form>
    `, (dialog) => {
      dialog.querySelector('#new-rub-form').addEventListener('submit', (e) => {
        e.preventDefault();
        const name = dialog.querySelector('#nr-name').value.trim();
        const maxScore = Number(dialog.querySelector('#nr-max').value) || 20;
        const lines = dialog.querySelector('#nr-crits').value.split(/\r?\n/).map(x => x.trim()).filter(Boolean);
        const w = Math.round(100 / Math.max(1, lines.length));
        ctx.state.rubrics.push({
          id: uid('rub'),
          name,
          maxScore,
          criteria: lines.map(cName => ({
            id: uid('cr'),
            name: cName,
            weight: w,
            levels: [
              { label: 'Fraco', points: Math.round(maxScore * 0.25), desc: '' },
              { label: 'Suficiente', points: Math.round(maxScore * 0.55), desc: '' },
              { label: 'Bom', points: Math.round(maxScore * 0.8), desc: '' },
              { label: 'Excelente', points: maxScore, desc: '' }
            ]
          }))
        });
        ctx.save();
        ctx.closeModal();
        ctx.rerender();
      });
    });
  });
}

export function renderGlobalNotesView(container, ctx) {
  const notes = ctx.state.globalNotes || [];
  container.innerHTML = `
    <div class="settings-stage">
      <div class="settings-card">
        <div class="subpage-head">
          <h1 class="card-section-title">Anotações</h1>
          <button class="btn-primary-coral" id="add-glob-note">+ Nova anotação</button>
        </div>
        <div class="notes-grid">
          ${notes.length ? notes.map(n => `
            <div class="note-card">
              <div class="note-card-head">
                <strong>${esc(n.title)}</strong>
                <button class="icon-btn-danger" data-del-note="${esc(n.id)}">${ICONS.trash}</button>
              </div>
              <p class="note-card-body">${esc(n.body)}</p>
              <div class="muted-small">${new Date(n.createdAt).toLocaleString('pt-PT')}</div>
            </div>
          `).join('') : `<div class="empty-inline">Sem anotações gerais.</div>`}
        </div>
      </div>
    </div>
  `;

  container.querySelector('#add-glob-note').addEventListener('click', () => {
    ctx.openModal(`
      <div class="modal-header"><h2>Nova anotação</h2><button class="modal-close" data-close-modal>${ICONS.close}</button></div>
      <form id="gln-form" class="modal-body">
        <div class="form-field"><label>Título</label><input type="text" id="gln-t" required /></div>
        <div class="form-field"><label>Conteúdo</label><textarea id="gln-b" rows="4" required></textarea></div>
        <div class="modal-footer"><span></span><div class="modal-footer-right"><button type="button" class="btn-secondary" data-close-modal>Cancelar</button><button type="submit" class="btn-primary-coral">Guardar</button></div></div>
      </form>
    `, (dialog) => {
      dialog.querySelector('#gln-form').addEventListener('submit', (e) => {
        e.preventDefault();
        ctx.state.globalNotes = ctx.state.globalNotes || [];
        ctx.state.globalNotes.unshift({
          id: uid('note'),
          title: dialog.querySelector('#gln-t').value.trim(),
          body: dialog.querySelector('#gln-b').value.trim(),
          createdAt: new Date().toISOString()
        });
        ctx.save();
        ctx.closeModal();
        ctx.rerender();
      });
    });
  });

  container.querySelectorAll('[data-del-note]').forEach(btn => {
    btn.addEventListener('click', () => {
      ctx.state.globalNotes = (ctx.state.globalNotes || []).filter(n => n.id !== btn.dataset.delNote);
      ctx.save();
      ctx.rerender();
    });
  });
}

export function renderGlobalResourcesView(container, ctx) {
  const resources = ctx.state.globalResources || [];
  container.innerHTML = `
    <div class="settings-stage">
      <div class="settings-card">
        <div class="subpage-head">
          <h1 class="card-section-title">Recursos</h1>
          <button class="btn-primary-coral" id="add-glob-res">+ Novo recurso</button>
        </div>
        <div class="notes-grid">
          ${resources.length ? resources.map(r => `
            <div class="note-card">
              <div class="note-card-head">
                <strong>${esc(r.title)}</strong>
                <button class="icon-btn-danger" data-del-res="${esc(r.id)}">${ICONS.trash}</button>
              </div>
              ${r.url ? `<a class="resource-link" href="${esc(r.url)}" target="_blank" rel="noopener noreferrer">${esc(r.url)}</a>` : ''}
              ${r.notes ? `<p class="note-card-body">${esc(r.notes)}</p>` : ''}
            </div>
          `).join('') : `<div class="empty-inline">Sem recursos guardados. Podes adicionar ligações para apresentações, simuladores ou documentos.</div>`}
        </div>
      </div>
    </div>
  `;

  container.querySelector('#add-glob-res').addEventListener('click', () => {
    ctx.openModal(`
      <div class="modal-header"><h2>Novo recurso</h2><button class="modal-close" data-close-modal>${ICONS.close}</button></div>
      <form id="glr-form" class="modal-body">
        <div class="form-field"><label>Nome</label><input type="text" id="glr-t" required /></div>
        <div class="form-field"><label>URL</label><input type="url" id="glr-u" placeholder="https://..." /></div>
        <div class="form-field"><label>Descrição</label><textarea id="glr-n" rows="3"></textarea></div>
        <div class="modal-footer"><span></span><div class="modal-footer-right"><button type="button" class="btn-secondary" data-close-modal>Cancelar</button><button type="submit" class="btn-primary-coral">Guardar</button></div></div>
      </form>
    `, (dialog) => {
      dialog.querySelector('#glr-form').addEventListener('submit', (e) => {
        e.preventDefault();
        ctx.state.globalResources = ctx.state.globalResources || [];
        ctx.state.globalResources.unshift({
          id: uid('res'),
          title: dialog.querySelector('#glr-t').value.trim(),
          url: dialog.querySelector('#glr-u').value.trim(),
          notes: dialog.querySelector('#glr-n').value.trim()
        });
        ctx.save();
        ctx.closeModal();
        ctx.rerender();
      });
    });
  });

  container.querySelectorAll('[data-del-res]').forEach(btn => {
    btn.addEventListener('click', () => {
      ctx.state.globalResources = (ctx.state.globalResources || []).filter(r => r.id !== btn.dataset.delRes);
      ctx.save();
      ctx.rerender();
    });
  });
}
