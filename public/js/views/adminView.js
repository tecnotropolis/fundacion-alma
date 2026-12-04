import { api } from '../api.js';

function esc(str = '') {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export async function renderAdminView(container, ctx) {
  const { state, showToast, updateEngineBadge } = ctx;
  container.classList.remove('view-container--chat');

  container.innerHTML = `
    <div class="page-header">
      <div>
        <h1>Panel Web · Fundación Alma</h1>
        <p class="page-lead">
          Supervisión clínica anónima, cola de derivación/crisis y configuración en vivo del motor web multiagente.
        </p>
      </div>
      <button class="btn btn--secondary btn--sm" id="admin-refresh-btn" type="button">Actualizar datos</button>
    </div>
    <div class="surface-card"><p style="color:var(--text-secondary);">Cargando métricas anónimas del motor…</p></div>
  `;

  try {
    const overview = await api.getAdminOverview();
    const { adminAccount, kpis, registeredUsersList = [], driveStatus, agentDistribution, alerts, aiConfig, agents } = overview;
    const maxAgentCount = Math.max(1, ...agentDistribution.map((a) => a.count));
    const syncedText = driveStatus?.lastSyncedAt
      ? new Date(driveStatus.lastSyncedAt).toLocaleString('es-ES', {
          day: 'numeric',
          month: 'short',
          hour: '2-digit',
          minute: '2-digit'
        })
      : 'Pendiente de primera sincronización';

    container.innerHTML = `
      <div class="page-header">
        <div>
          <h1>Panel Web · Fundación Alma</h1>
          <p class="page-lead">
            Coordinación clínica, registro de usuarios, respaldo automático en Google Drive y configuración en vivo del motor multiagente.
          </p>
        </div>
        <button class="btn btn--secondary btn--sm" id="admin-refresh-btn" type="button">Actualizar panel</button>
      </div>

      <section class="drive-sync-card" aria-label="Alojamiento en Google Drive">
        <div>
          <div style="font-size:0.75rem; font-weight:700; text-transform:uppercase; letter-spacing:0.05em; color:var(--sage-700);">
            Alojamiento activo · Google Drive
          </div>
          <div style="font-family:var(--font-display); font-size:1.1rem; font-weight:600; margin-top:2px;">
            Carpeta «Fundación Alma» sincronizada en la nube
          </div>
          <div style="font-size:0.8rem; color:var(--text-secondary); margin-top:3px;">
            Último respaldo: <strong>${esc(syncedText)}</strong> · Base de datos JSON y listado CSV de usuarios registrados.
          </div>
        </div>
        <div style="display:flex; gap:8px; flex-wrap:wrap; align-items:center;">
          ${
            driveStatus?.rootFolderUrl
              ? `<a class="btn btn--secondary btn--sm" href="${esc(driveStatus.rootFolderUrl)}" target="_blank" rel="noopener noreferrer" style="text-decoration:none;">Abrir carpeta en Drive</a>`
              : ''
          }
          <button class="btn btn--primary btn--sm" id="admin-drive-sync-btn" type="button">Sincronizar ahora</button>
        </div>
      </section>

      <section class="kpi-grid" aria-label="Indicadores principales">
        <div class="kpi-card">
          <div class="kpi-label">Usuarios registrados</div>
          <div class="kpi-value">${kpis.registeredUsers ?? 0}</div>
          <div class="kpi-sub">Respaldados en Google Drive</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label">Sesiones acompañadas</div>
          <div class="kpi-value">${kpis.totalSessions}</div>
          <div class="kpi-sub">${kpis.totalInteractions} mensajes atendidos</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label">Derivaciones humanas</div>
          <div class="kpi-value">${kpis.humanReferrals}</div>
          <div class="kpi-sub">${kpis.completedExercises} ejercicios guiados</div>
        </div>
        <div class="kpi-card" style="${kpis.activeCrisisAlerts > 0 ? 'border-color:var(--crisis-border); background:var(--crisis-100);' : ''}">
          <div class="kpi-label">Alertas / Cola activa</div>
          <div class="kpi-value" style="${kpis.activeCrisisAlerts > 0 ? 'color:var(--crisis-600);' : ''}">${kpis.activeCrisisAlerts}</div>
          <div class="kpi-sub">Protocolo Faro y derivaciones</div>
        </div>
      </section>

      <div class="two-col-grid">
        <!-- Left Column: Registered Users + Agent Distribution + Crisis Queue -->
        <div style="display:flex; flex-direction:column; gap:20px;">
          <section class="surface-card">
            <h2 style="font-size:1.15rem; margin-bottom:6px;">Usuarios registrados en Fundación Alma</h2>
            <p style="font-size:0.8rem; color:var(--text-secondary); margin-bottom:12px;">
              Contraseñas cifradas con scrypt (nunca visibles). Exportación automática a <code>usuarios-registrados.csv</code> en Google Drive.
            </p>
            ${
              !registeredUsersList.length
                ? `<p style="font-size:0.85rem; color:var(--text-muted);">Aún no hay cuentas registradas.</p>`
                : `<div class="users-list">
                    ${registeredUsersList
                      .map(
                        (u) => `
                      <div class="user-row-item">
                        <div>
                          <div style="font-weight:600; font-size:0.88rem;">${esc(u.name)}</div>
                          <div style="font-size:0.78rem; color:var(--text-secondary);">${esc(u.email)}</div>
                        </div>
                        <div style="text-align:right; font-size:0.76rem; color:var(--text-muted);">
                          <div>${u.sessionsCount} sesión(es)</div>
                          <div>${new Date(u.createdAt).toLocaleDateString('es-ES', { day: 'numeric', month: 'short' })}</div>
                        </div>
                      </div>`
                      )
                      .join('')}
                  </div>`
            }
          </section>

          <section class="surface-card">
            <h2 style="font-size:1.15rem; margin-bottom:6px;">Mi cuenta oculta de Administrador</h2>
            <p style="font-size:0.8rem; color:var(--text-secondary); margin-bottom:12px;">
              Solo tú ves este panel al entrar desde «Iniciar sesión». Puedes personalizar tu correo y contraseña de administrador aquí.
            </p>
            <form id="admin-creds-form">
              <div class="field-group">
                <label class="field-label" for="adm-email">Correo de administrador</label>
                <input id="adm-email" type="email" class="text-input" value="${esc(adminAccount?.email || '')}" required />
              </div>
              <div class="field-group">
                <label class="field-label" for="adm-pass">Nueva contraseña (opcional, mín. 8 caracteres)</label>
                <input id="adm-pass" type="password" class="text-input" placeholder="Deja vacío para mantener la actual" minlength="8" autocomplete="new-password" />
              </div>
              <button type="submit" class="btn btn--secondary btn--sm" id="save-admin-creds-btn">
                Actualizar credenciales y sincronizar
              </button>
            </form>
          </section>

          <section class="surface-card">
            <h2 style="font-size:1.15rem; margin-bottom:14px;">Distribución del motor multiagente</h2>
            ${agentDistribution
              .map((a) => {
                const pct = Math.round((a.count / maxAgentCount) * 100);
                return `
                  <div class="bar-row">
                    <div class="bar-label-row">
                      <span><strong>${esc(a.name)}</strong> · ${esc(a.role)} ${!a.enabled ? '(Pausado)' : ''}</span>
                      <strong>${a.count}</strong>
                    </div>
                    <div class="bar-track">
                      <div class="bar-fill" style="width:${pct}%; background:${esc(a.color)};"></div>
                    </div>
                  </div>
                `;
              })
              .join('')}
          </section>

          <section class="surface-card">
            <h2 style="font-size:1.15rem; margin-bottom:6px;">Cola de crisis y derivaciones humanas</h2>
            <p style="font-size:0.82rem; color:var(--text-secondary); margin-bottom:14px;">
              Registros anónimos generados por el Protocolo Faro, botón SOS o reservas de cita.
            </p>

            <div class="alert-list">
              ${alerts
                .map(
                  (al) => `
                <article class="alert-item ${al.severity === 'high' ? 'alert-item--high' : ''}">
                  <div class="alert-head">
                    <div>
                      <strong>${esc(al.code)}</strong>
                      <span style="font-size:0.76rem; color:var(--text-muted); margin-left:6px;">
                        ${new Date(al.createdAt).toLocaleString('es-ES', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}
                      </span>
                    </div>
                    <span class="status-pill status-pill--${esc(al.status)}">${esc(al.status.replace('_', ' '))}</span>
                  </div>
                  <p style="font-size:0.85rem;">${esc(al.summary)}</p>
                  <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; flex-wrap:wrap;">
                    <span style="font-size:0.76rem; color:var(--text-secondary);">Canal: ${esc(al.contactHint)}</span>
                    <div style="display:flex; gap:6px;">
                      <button class="btn btn--secondary btn--sm" type="button" data-alert-id="${esc(al.id)}" data-alert-status="en_atencion">En atención</button>
                      <button class="btn btn--primary btn--sm" type="button" data-alert-id="${esc(al.id)}" data-alert-status="resuelto">Resolver</button>
                    </div>
                  </div>
                </article>`
                )
                .join('')}
            </div>
          </section>
        </div>

        <!-- Right Column: Live AI Engine & Multi-Agent Prompts Configurator -->
        <section class="surface-card">
          <h2 style="font-size:1.15rem; margin-bottom:6px;">Configuración del Motor Web de IA</h2>
          <p style="font-size:0.82rem; color:var(--text-secondary); margin-bottom:16px;">
            Cambia en tiempo real entre el modo clínico integrado, Google Gemini u OpenAI y ajusta el comportamiento de cada agente.
          </p>

          <form id="admin-config-form">
            <div class="field-group">
              <label class="field-label" for="cfg-provider">Proveedor de Inteligencia Artificial</label>
              <select id="cfg-provider" class="select-input">
                <option value="demo" ${aiConfig.provider === 'demo' ? 'selected' : ''}>Modo Clínico Interactivo Integrado (sin API Key)</option>
                <option value="gemini" ${aiConfig.provider === 'gemini' ? 'selected' : ''}>Google Gemini API</option>
                <option value="openai" ${aiConfig.provider === 'openai' ? 'selected' : ''}>OpenAI ChatGPT API</option>
              </select>
            </div>

            <div class="field-group" id="gemini-fields" ${aiConfig.provider !== 'gemini' ? 'hidden' : ''}>
              <label class="field-label" for="cfg-gemini-model">Modelo Gemini</label>
              <input id="cfg-gemini-model" class="text-input" value="${esc(aiConfig.geminiModel)}" placeholder="gemini-2.5-flash" />
              <label class="field-label" for="cfg-gemini-key" style="margin-top:8px;">
                API Key Gemini ${aiConfig.hasGeminiKey ? '(ya configurada en servidor)' : '(ingresar para activar)'}
              </label>
              <input id="cfg-gemini-key" type="password" class="text-input" placeholder="AIza… (deja vacío para conservar la actual)" autocomplete="off" />
            </div>

            <div class="field-group" id="openai-fields" ${aiConfig.provider !== 'openai' ? 'hidden' : ''}>
              <label class="field-label" for="cfg-openai-model">Modelo OpenAI</label>
              <input id="cfg-openai-model" class="text-input" value="${esc(aiConfig.openaiModel)}" placeholder="gpt-4o-mini" />
              <label class="field-label" for="cfg-openai-key" style="margin-top:8px;">
                API Key OpenAI ${aiConfig.hasOpenaiKey ? '(ya configurada en servidor)' : '(ingresar para activar)'}
              </label>
              <input id="cfg-openai-key" type="password" class="text-input" placeholder="sk-… (deja vacío para conservar la actual)" autocomplete="off" />
            </div>

            <div class="field-group">
              <label class="field-label" for="cfg-temp">Temperatura clínica: <strong id="cfg-temp-val">${aiConfig.temperature}</strong></label>
              <input id="cfg-temp" type="range" min="0.1" max="1" step="0.05" value="${aiConfig.temperature}" />
            </div>

            <div style="display:flex; gap:8px; margin-bottom:18px; flex-wrap:wrap;">
              <button type="button" class="btn btn--secondary btn--sm" id="test-provider-btn">Probar conexión del motor</button>
              <span id="test-provider-result" style="font-size:0.8rem; color:var(--sage-700); align-self:center;"></span>
            </div>

            <h3 style="font-size:1rem; margin-bottom:10px;">Agentes especializados activos</h3>

            ${agents
              .map(
                (a) => `
              <div class="agent-config-card" data-agent-block="${esc(a.id)}">
                <div class="agent-config-head">
                  <div style="display:flex; align-items:center; gap:8px;">
                    <span class="agent-dot" style="background:${esc(a.badgeColor)}; width:10px; height:10px;"></span>
                    <strong>${esc(a.name)} · ${esc(a.role)}</strong>
                  </div>
                  <label style="font-size:0.78rem; display:inline-flex; align-items:center; gap:5px;">
                    <input type="checkbox" class="agent-enabled-input" ${a.enabled ? 'checked' : ''} ${
                      a.id === 'crisis' ? 'disabled' : ''
                    } />
                    <span>${a.id === 'crisis' ? 'Siempre activo (seguridad)' : 'Activo'}</span>
                  </label>
                </div>
                <label class="field-label" style="font-size:0.75rem;">Prompt clínico del agente</label>
                <textarea class="text-area agent-prompt-input" style="min-height:82px; font-size:0.8rem;">${esc(
                  a.systemPrompt
                )}</textarea>
              </div>`
              )
              .join('')}

            <button type="submit" class="btn btn--primary" id="save-admin-config-btn" style="width:100%;">
              Guardar configuración del motor multiagente
            </button>
          </form>
        </section>
      </div>
    `;

    // Refresh
    container.querySelector('#admin-refresh-btn').addEventListener('click', () => renderAdminView(container, ctx));

    // Update hidden admin credentials
    container.querySelector('#admin-creds-form')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const btn = container.querySelector('#save-admin-creds-btn');
      btn.disabled = true;
      try {
        const res = await api.updateAdminCredentials({
          email: container.querySelector('#adm-email').value.trim(),
          newPassword: container.querySelector('#adm-pass').value
        });
        if (res.adminAccount && state.user) {
          state.user.email = res.adminAccount.email;
          const railEmail = document.getElementById('rail-user-email');
          if (railEmail) railEmail.textContent = res.adminAccount.email;
        }
        container.querySelector('#adm-pass').value = '';
        showToast('Credenciales de administrador actualizadas y sincronizadas con Drive');
      } catch (err) {
        showToast(err.message);
      } finally {
        btn.disabled = false;
      }
    });

    // Manual Google Drive sync
    container.querySelector('#admin-drive-sync-btn')?.addEventListener('click', async (e) => {
      const btn = e.currentTarget;
      btn.disabled = true;
      btn.textContent = 'Sincronizando…';
      try {
        const res = await api.syncDriveNow();
        if (res.ok) {
          showToast('Base de datos y usuarios sincronizados con Google Drive');
        } else {
          showToast('Aviso al sincronizar: ' + (res.error || 'intenta de nuevo'));
        }
        renderAdminView(container, ctx);
      } catch (err) {
        showToast(err.message);
        btn.disabled = false;
        btn.textContent = 'Sincronizar ahora';
      }
    });

    // Update alert status
    container.querySelectorAll('[data-alert-id]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        try {
          await api.updateAlertStatus(btn.dataset.alertId, btn.dataset.alertStatus);
          showToast('Estado de alerta actualizado');
          renderAdminView(container, ctx);
        } catch (err) {
          showToast(err.message);
        }
      });
    });

    // Provider field visibility
    const providerSelect = container.querySelector('#cfg-provider');
    const geminiFields = container.querySelector('#gemini-fields');
    const openaiFields = container.querySelector('#openai-fields');
    providerSelect.addEventListener('change', () => {
      geminiFields.hidden = providerSelect.value !== 'gemini';
      openaiFields.hidden = providerSelect.value !== 'openai';
    });

    // Temperature readout
    const tempInput = container.querySelector('#cfg-temp');
    const tempVal = container.querySelector('#cfg-temp-val');
    tempInput.addEventListener('input', () => {
      tempVal.textContent = tempInput.value;
    });

    // Test connection
    container.querySelector('#test-provider-btn').addEventListener('click', async () => {
      const resultEl = container.querySelector('#test-provider-result');
      resultEl.textContent = 'Probando conexión…';
      try {
        const res = await api.testProvider({
          provider: providerSelect.value,
          geminiModel: container.querySelector('#cfg-gemini-model')?.value,
          openaiModel: container.querySelector('#cfg-openai-model')?.value,
          geminiApiKey: container.querySelector('#cfg-gemini-key')?.value || undefined,
          openaiApiKey: container.querySelector('#cfg-openai-key')?.value || undefined
        });
        resultEl.style.color = res.ok ? 'var(--sage-700)' : 'var(--crisis-600)';
        resultEl.textContent = res.message;
      } catch (err) {
        resultEl.style.color = 'var(--crisis-600)';
        resultEl.textContent = err.message;
      }
    });

    // Save config
    container.querySelector('#admin-config-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const saveBtn = container.querySelector('#save-admin-config-btn');
      saveBtn.disabled = true;

      const updatedAgents = [...container.querySelectorAll('[data-agent-block]')].map((block) => ({
        id: block.dataset.agentBlock,
        enabled: block.querySelector('.agent-enabled-input').checked,
        systemPrompt: block.querySelector('.agent-prompt-input').value.trim()
      }));

      try {
        const res = await api.saveAdminConfig({
          provider: providerSelect.value,
          geminiModel: container.querySelector('#cfg-gemini-model')?.value,
          openaiModel: container.querySelector('#cfg-openai-model')?.value,
          geminiApiKey: container.querySelector('#cfg-gemini-key')?.value || '',
          openaiApiKey: container.querySelector('#cfg-openai-key')?.value || '',
          temperature: Number(tempInput.value),
          agents: updatedAgents
        });

        state.aiStatus = res.aiConfig;
        state.agents = res.agents;
        updateEngineBadge();
        showToast('Configuración del motor guardada y aplicada en vivo');
        renderAdminView(container, ctx);
      } catch (err) {
        showToast(err.message);
        saveBtn.disabled = false;
      }
    });
  } catch (err) {
    container.innerHTML = `<div class="surface-card"><p>Error cargando el panel: ${esc(err.message)}</p></div>`;
  }
}
