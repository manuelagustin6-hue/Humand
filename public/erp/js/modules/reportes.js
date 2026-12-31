/* ===== REPORTES ===== */

// ── Helpers de ALCANCE (permisos por proyecto) y MONEDA base ──────────────────
// getAccessibleProjectIds() devuelve null (sin restricción) o la lista de proyectos
// que el usuario puede ver. Los reportes respetan ese alcance para no filtrar datos
// de obras ajenas, y convierten los montos a la moneda base de la empresa activa.
function _repScopeIds() { return (typeof getAccessibleProjectIds === 'function') ? getAccessibleProjectIds() : null; }
function _repInScope(pid) { var ids = _repScopeIds(); return !ids || (!!pid && ids.indexOf(pid) !== -1); }
function _repProjects() {
  var ids = _repScopeIds(); var ps = DB.getAll('projects');
  return ids ? ps.filter(function(p){ return ids.indexOf(p.id) !== -1; }) : ps;
}
function _repData(col, pidField) {
  var ids = _repScopeIds(); var arr = DB.getAll(col);
  if (!ids) return arr;
  pidField = pidField || 'project_id';
  return arr.filter(function(r){ return _repInScope(r[pidField]); });
}
function _repCollections() {
  var ids = _repScopeIds(); var cols = DB.getAll('collections');
  if (!ids) return cols;
  var invInScope = {};
  DB.getAll('invoices').forEach(function(i){ if (_repInScope(i.project_id)) invInScope[i.id] = true; });
  return cols.filter(function(c){ return (c.project_id && _repInScope(c.project_id)) || (c.invoice_id && invInScope[c.invoice_id]); });
}
// Reportes = balance de la razón social ACTIVA → moneda local (ARS, o UYU para las
// uruguayas) por defecto, con opción de alternar a USD (toggle en el encabezado).
function _repCur() {
  if (typeof rsDisplayCur === 'function') return rsDisplayCur('reportes', 'active');
  try { var comps = DB.getAllCompanies(); var a = comps.find(function(c){ return c.id === DB._companyId; }); return (a && a.currency) || (comps[0] && comps[0].currency) || 'ARS'; }
  catch(e) { return 'ARS'; }
}
// Formatea en la moneda de display del reporte (símbolo correcto ARS/UYU/US$).
function _repM(n) { return fmtMoney(n, _repCur()); }
function _repToBase(amount, rec, dateField) {
  if (!amount) return amount || 0;
  var base = _repCur();
  if (typeof rsConvTo === 'function') return rsConvTo(amount, rec, dateField, base);
  var from = (rec && (rec.currency || rec._company_currency)) || base;
  if (from === base) return amount;
  var d = (rec && dateField && rec[dateField]) || (typeof todayStr === 'function' ? todayStr() : '');
  return (typeof DB.convertCurrency === 'function') ? DB.convertCurrency(amount, from, base, d) : amount;
}

function renderReportes() {
  const projects = _repProjects();
  const invoices = _repData('invoices');
  const collections = _repCollections();
  const actualCosts = _repData('actualCosts');
  const totalBilled = invoices.reduce((s, i) => s + _repToBase(i.total || 0, i, 'date'), 0);
  const totalBilledNet = invoices.reduce((s, i) => s + _repToBase(i.subtotal != null ? i.subtotal : (i.total || 0), i, 'date'), 0);
  const totalCollected = collections.reduce((s, c) => s + _repToBase(c.amount || 0, c, 'date'), 0);
  const totalActual = actualCosts.reduce((s, a) => s + _repToBase(a.amount || 0, a, 'date'), 0);
  const grossMargin = totalBilledNet - totalActual;
  const marginPct = totalBilledNet > 0 ? (grossMargin / totalBilledNet * 100) : 0;

  document.getElementById('content').innerHTML = `
<div class="page-header">
  <div>
    <div class="page-eyebrow"><i class="fas fa-chart-line" style="font-size:14px"></i> Análisis</div>
    <div class="page-title">Reportes</div>
    <div class="page-subtitle">Informes gerenciales, contables y de control de obra</div>
  </div>
  <div class="page-actions" style="align-items:center;gap:12px">
    ${typeof rsCurSelectorHtml === 'function' ? rsCurSelectorHtml('reportes', 'active') : ''}
    <button class="btn btn-secondary" onclick="window.print()"><i class="fas fa-print"></i> Imprimir</button>
  </div>
</div>

<!-- EXECUTIVE KPIs -->
<div class="stats-grid" style="grid-template-columns:repeat(4,1fr);margin-bottom:20px">
  <div class="stat-card">
    <div class="stat-icon blue"><i class="fas fa-file-invoice-dollar"></i></div>
    <div><div class="stat-value" style="font-size:16px">${_repM(totalBilled)}</div><div class="stat-label">Facturado Total</div></div>
  </div>
  <div class="stat-card">
    <div class="stat-icon green"><i class="fas fa-hand-holding-dollar"></i></div>
    <div><div class="stat-value" style="font-size:16px">${_repM(totalCollected)}</div><div class="stat-label">Cobrado Total</div></div>
  </div>
  <div class="stat-card">
    <div class="stat-icon yellow"><i class="fas fa-wrench"></i></div>
    <div><div class="stat-value" style="font-size:16px">${_repM(totalActual)}</div><div class="stat-label">Costo Real Total</div></div>
  </div>
  <div class="stat-card">
    <div class="stat-icon ${marginPct >= 15 ? 'green' : marginPct >= 0 ? 'cyan' : 'red'}"><i class="fas fa-percentage"></i></div>
    <div>
      <div class="stat-value ${marginPct >= 0 ? 'text-success' : 'text-danger'}" style="font-size:16px">${fmtPct(marginPct)}</div>
      <div class="stat-label">Margen Bruto (${_repM(grossMargin)})</div>
    </div>
  </div>
</div>

<div id="rep-tabs">
  <div class="tabs" style="flex-wrap:wrap">
    <button class="tab-btn" data-tab="tab-rentabilidad">Rentabilidad</button>
    <button class="tab-btn" data-tab="tab-proyecto">Resumen por Proyecto</button>
    <button class="tab-btn" data-tab="tab-sumas">Sumas y Saldos</button>
    <button class="tab-btn" data-tab="tab-flujo">Flujo Proyectado</button>
    <button class="tab-btn" data-tab="tab-certs-rep">Certificaciones</button>
    <button class="tab-btn" data-tab="tab-aging-rep">Aging Deudores</button>
    <button class="tab-btn" data-tab="tab-compras-rep">Compras</button>
  </div>

  <div id="tab-rentabilidad" class="tab-content">${renderReporteRentabilidad()}</div>
  <div id="tab-proyecto" class="tab-content">${renderReporteProyecto()}</div>
  <div id="tab-sumas" class="tab-content">${renderSumasYSaldos()}</div>
  <div id="tab-flujo" class="tab-content">${renderFlujoCaja()}</div>
  <div id="tab-certs-rep" class="tab-content">${renderReporteCertificaciones()}</div>
  <div id="tab-aging-rep" class="tab-content">${renderReporteAging()}</div>
  <div id="tab-compras-rep" class="tab-content">${renderReporteCompras()}</div>
</div>
  `;
  initTabs('rep-tabs');
  setTimeout(() => {
    renderFlujoCajaChart();
    renderRentabilidadChart();
  }, 120);
}

// ---- SUMAS Y SALDOS ----
function renderSumasYSaldos() {
  const accounts = DB.getAll('accounts');
  const entries = DB.getAll('journalEntries').filter(e => e.status === 'posted');

  // Calc debits and credits per account from posted entries
  const debits = {}, credits = {};
  accounts.forEach(a => { debits[a.code] = 0; credits[a.code] = 0; });

  entries.forEach(e => {
    e.lines.forEach(l => {
      if (!l.account_code) return;
      debits[l.account_code] = (debits[l.account_code]||0) + (l.debit||0);
      credits[l.account_code] = (credits[l.account_code]||0) + (l.credit||0);
    });
  });

  const totalDebit = Object.values(debits).reduce((s,v) => s+v, 0);
  const totalCredit = Object.values(credits).reduce((s,v) => s+v, 0);
  const balanced = Math.abs(totalDebit - totalCredit) < 1;

  const typeLabel = { asset: 'ACTIVO', liability: 'PASIVO', equity: 'PATRIMONIO', revenue: 'INGRESO', expense: 'EGRESO' };
  const typeColor = { asset: 'badge-blue', liability: 'badge-red', equity: 'badge-green', revenue: 'badge-cyan', expense: 'badge-yellow' };

  return `
<div class="card">
  <div class="card-header">
    <span class="card-title"><i class="fas fa-balance-scale text-primary"></i> Sumas y Saldos — Balance de Comprobación</span>
    <div style="display:flex;gap:8px;align-items:center">
      <span style="font-size:11px;color:var(--text-muted)">Solo asientos contabilizados</span>
      <span class="badge ${balanced?'badge-green':'badge-red'}">${balanced?'✓ Cuadrado':'⚠ Desbalanceado'}</span>
      <button class="btn btn-sm btn-secondary" onclick="exportSumasYSaldos()"><i class="fas fa-download"></i> Exportar</button>
    </div>
  </div>
  <div class="card-body" style="padding:0">
    <div class="table-wrap">
      <table><thead><tr>
        <th>Código</th><th>Cuenta</th><th>Tipo</th>
        <th class="text-right">Débitos Acum.</th><th class="text-right">Créditos Acum.</th>
        <th class="text-right">Saldo Deudor</th><th class="text-right">Saldo Acreedor</th>
      </tr></thead>
      <tbody>
        ${accounts.sort((a,b)=>a.code.localeCompare(b.code)).filter(a => debits[a.code]||credits[a.code]).map(a => {
          const d = debits[a.code]||0;
          const c = credits[a.code]||0;
          const saldoD = d > c ? d - c : 0;
          const saldoC = c > d ? c - d : 0;
          return `<tr>
            <td><strong>${a.code}</strong></td>
            <td style="padding-left:${(a.code.split('.').length-1)*12+4}px">${a.name}</td>
            <td><span class="badge ${typeColor[a.type]||'badge-gray'}">${typeLabel[a.type]||a.type}</span></td>
            <td class="number-cell text-right">${d ? _repM(d) : '-'}</td>
            <td class="number-cell text-right">${c ? _repM(c) : '-'}</td>
            <td class="number-cell text-right ${saldoD?'text-primary':''}">${saldoD ? _repM(saldoD) : '-'}</td>
            <td class="number-cell text-right ${saldoC?'text-primary':''}">${saldoC ? _repM(saldoC) : '-'}</td>
          </tr>`;
        }).join('')}
      </tbody>
      <tfoot>
        <tr class="total-row">
          <td colspan="3"><strong>TOTALES</strong></td>
          <td class="number-cell text-right"><strong>${_repM(totalDebit)}</strong></td>
          <td class="number-cell text-right"><strong>${_repM(totalCredit)}</strong></td>
          <td class="number-cell text-right"><strong>${_repM(Object.values(debits).map((d,i) => { const c = Object.values(credits)[i]; return d>c?d-c:0; }).reduce((s,v)=>s+v,0))}</strong></td>
          <td class="number-cell text-right"><strong>${_repM(Object.values(credits).map((c,i) => { const d = Object.values(debits)[i]; return c>d?c-d:0; }).reduce((s,v)=>s+v,0))}</strong></td>
        </tr>
        ${!balanced ? `<tr><td colspan="7" class="text-danger text-right">⚠ El libro no cuadra — revisá los asientos</td></tr>` : ''}
      </tfoot>
      </table>
    </div>
  </div>
</div>`;
}

function exportSumasYSaldos() {
  const accounts = DB.getAll('accounts');
  const entries = DB.getAll('journalEntries').filter(e => e.status === 'posted');
  const debits = {}, credits = {};
  accounts.forEach(a => { debits[a.code] = 0; credits[a.code] = 0; });
  entries.forEach(e => e.lines.forEach(l => {
    if (!l.account_code) return;
    debits[l.account_code] = (debits[l.account_code]||0) + (l.debit||0);
    credits[l.account_code] = (credits[l.account_code]||0) + (l.credit||0);
  }));
  exportXLSX('sumas_y_saldos.xlsx',
    ['Código','Cuenta','Tipo','Débitos Acum.','Créditos Acum.','Saldo Deudor','Saldo Acreedor'],
    accounts.sort((a,b)=>a.code.localeCompare(b.code)).filter(a=>debits[a.code]||credits[a.code]).map(a => {
      const d = debits[a.code]||0, c = credits[a.code]||0;
      return [a.code, a.name, a.type, d, c, d>c?d-c:0, c>d?c-d:0];
    })
  );
}

// ---- RESUMEN POR PROYECTO ----
function renderReporteProyecto() {
  const projects = _repProjects();
  const boqItems = _repData('boqItems');
  const actualCosts = _repData('actualCosts');
  const invoices = _repData('invoices');
  const collections = _repCollections();
  const certificates = _repData('certificates');

  return `<div class="card">
    <div class="card-header">
      <span class="card-title"><i class="fas fa-building text-primary"></i> Resumen Ejecutivo por Proyecto</span>
      <button class="btn btn-sm btn-secondary" onclick="exportReporteProyecto()"><i class="fas fa-download"></i> Exportar CSV</button>
    </div>
    <div class="card-body" style="padding:0"><div class="table-wrap">
      <table><thead><tr>
        <th>Proyecto</th><th>Cliente</th><th>Estado</th>
        <th class="text-right">Presupuesto</th><th class="text-right">Costo Real</th><th class="text-right">Desvío</th>
        <th class="text-right">Certificado</th><th class="text-right">Facturado</th><th class="text-right">Cobrado</th>
      </tr></thead>
      <tbody>
        ${projects.map(p => {
          const boqTotal = boqItems.filter(b=>b.project_id===p.id).reduce((s,b)=>s+_repToBase(b.total||0,b,'date'),0);
          const actualTotal = actualCosts.filter(a=>a.project_id===p.id).reduce((s,a)=>s+_repToBase(a.amount||0,a,'date'),0);
          const certTotal = certificates.filter(c=>c.project_id===p.id&&c.status==='approved').reduce((s,c)=>s+_repToBase(c.subtotal||0,c,'date'),0);
          const invTotal = invoices.filter(i=>i.project_id===p.id).reduce((s,i)=>s+_repToBase(i.total||0,i,'date'),0);
          const budget = (p.budget != null ? _repToBase(p.budget,p,'created_at') : 0) || boqTotal;
          const deviation = actualTotal - budget;
          const invIds = invoices.filter(i=>i.project_id===p.id).map(i=>i.id);
          const collected = collections.filter(c=>invIds.includes(c.invoice_id)).reduce((s,c)=>s+_repToBase(c.amount||0,c,'date'),0);

          return `<tr>
            <td><strong>${p.name}</strong></td>
            <td style="font-size:12px">${p.client||'-'}</td>
            <td>${statusBadge(p.status)}</td>
            <td class="number-cell text-right">${_repM(budget)}</td>
            <td class="number-cell text-right">${_repM(actualTotal)}</td>
            <td class="number-cell text-right ${deviation>0?'text-danger':'text-success'}">
              ${deviation>0?'+':''}${_repM(deviation)}
            </td>
            <td class="number-cell text-right">${_repM(certTotal)}</td>
            <td class="number-cell text-right">${_repM(invTotal)}</td>
            <td class="number-cell text-right text-success">${_repM(collected)}</td>
          </tr>`;
        }).join('')}
      </tbody>
      <tfoot><tr class="total-row">
        <td colspan="3"><strong>TOTALES</strong></td>
        <td class="number-cell text-right"><strong>${_repM(projects.reduce((s,p)=>s+_repToBase(p.budget||0,p,'created_at'),0))}</strong></td>
        <td class="number-cell text-right"><strong>${_repM(actualCosts.reduce((s,a)=>s+_repToBase(a.amount||0,a,'date'),0))}</strong></td>
        <td></td>
        <td class="number-cell text-right"><strong>${_repM(certificates.filter(c=>c.status==='approved').reduce((s,c)=>s+_repToBase(c.subtotal||0,c,'date'),0))}</strong></td>
        <td class="number-cell text-right"><strong>${_repM(invoices.reduce((s,i)=>s+_repToBase(i.total||0,i,'date'),0))}</strong></td>
        <td class="number-cell text-right"><strong>${_repM(collections.reduce((s,c)=>s+_repToBase(c.amount||0,c,'date'),0))}</strong></td>
      </tr></tfoot>
    </table></div></div></div>`;
}

// ---- FLUJO PROYECTADO ----
function renderFlujoCaja() {
  const projections = DB.getAll('cashflowProjections').filter(p => _repInScope(p.project_id));
  const txs = DB.getAll('treasuryTx');
  const projects = _repProjects();

  const _prob = p => (p.probability != null ? p.probability : 100);
  const totalIncomeProj = projections.filter(p=>p.type==='income').reduce((s,p)=>s+(_repToBase(p.amount||0,p,'expected_date')*_prob(p)/100),0);
  const totalExpenseProj = projections.filter(p=>p.type==='expense').reduce((s,p)=>s+(_repToBase(p.amount||0,p,'expected_date')*_prob(p)/100),0);

  return `
<div class="stats-grid" style="grid-template-columns:repeat(3,1fr);margin-bottom:16px">
  <div class="stat-card"><div class="stat-icon green"><i class="fas fa-arrow-down"></i></div><div>
    <div class="stat-value text-success">${_repM(totalIncomeProj)}</div><div class="stat-label">Ingresos Proyectados (ponderado)</div></div></div>
  <div class="stat-card"><div class="stat-icon red"><i class="fas fa-arrow-up"></i></div><div>
    <div class="stat-value text-danger">${_repM(totalExpenseProj)}</div><div class="stat-label">Egresos Proyectados (ponderado)</div></div></div>
  <div class="stat-card"><div class="stat-icon ${totalIncomeProj-totalExpenseProj>=0?'cyan':'red'}"><i class="fas fa-balance-scale"></i></div><div>
    <div class="stat-value ${totalIncomeProj-totalExpenseProj>=0?'text-success':'text-danger'}">${_repM(totalIncomeProj-totalExpenseProj)}</div><div class="stat-label">Resultado Neto Proyectado</div></div></div>
</div>

<div class="card mb-2">
  <div class="card-header">
    <span class="card-title"><i class="fas fa-chart-bar text-primary"></i> Flujo de Caja Proyectado</span>
    <button class="btn btn-sm btn-primary" onclick="openProjectionForm()"><i class="fas fa-plus"></i> Proyección</button>
  </div>
  <div class="card-body"><div style="height:280px"><canvas id="flujo-chart"></canvas></div></div>
</div>

<div class="card">
  <div class="card-header"><span class="card-title">Detalle de Proyecciones</span></div>
  <div class="card-body" style="padding:0"><div class="table-wrap">
    <table><thead><tr>
      <th>Fecha Esperada</th><th>Tipo</th><th>Proyecto</th><th>Descripción</th><th>Categoría</th>
      <th class="text-right">Monto</th><th class="text-right">Probabilidad</th><th class="text-right">Ponderado</th><th>Acciones</th>
    </tr></thead>
    <tbody>
      ${projections.slice().sort((a,b)=>(a.expected_date||'').localeCompare(b.expected_date||'')).map(p => {
        const proj = projects.find(x=>x.id===p.project_id);
        const ponderado = _repToBase(p.amount||0,p,'expected_date') * (p.probability!=null?p.probability:100) / 100;
        return `<tr>
          <td>${fmtDate(p.expected_date)}</td>
          <td>${statusBadge(p.type)}</td>
          <td style="font-size:11px">${proj?.name||'-'}</td>
          <td>${p.description}</td>
          <td><span class="badge badge-gray">${p.category||'-'}</span></td>
          <td class="number-cell text-right">${_repM(p.amount)}</td>
          <td class="text-right">
            <div class="progress-bar" style="width:80px;display:inline-block">
              <div class="progress-fill ${p.probability>=80?'green':p.probability>=50?'':''}" style="width:${p.probability||100}%"></div>
            </div>
            <span style="font-size:11px;margin-left:4px">${p.probability||100}%</span>
          </td>
          <td class="number-cell text-right ${p.type==='income'?'text-success':'text-danger'}"><strong>${_repM(ponderado)}</strong></td>
          <td><button class="btn-ghost btn btn-sm danger" onclick="deleteProjection('${p.id}')"><i class="fas fa-trash"></i></button></td>
        </tr>`;
      }).join('')}
    </tbody></table>
  </div></div>
</div>`;
}

function renderFlujoCajaChart() {
  const ctx = document.getElementById('flujo-chart');
  if (!ctx) return;
  const projections = DB.getAll('cashflowProjections').filter(p => _repInScope(p.project_id));

  // Group by month
  const months = {};
  projections.forEach(p => {
    const m = p.expected_date?.slice(0,7) || '';
    if (!m) return;
    if (!months[m]) months[m] = { income: 0, expense: 0 };
    const val = _repToBase(p.amount||0,p,'expected_date') * (p.probability!=null?p.probability:100) / 100;
    if (p.type === 'income') months[m].income += val;
    else months[m].expense += val;
  });

  const labels = Object.keys(months).sort().map(m => {
    const d = new Date(m + '-01');
    return d.toLocaleDateString('es-AR', { month: 'short', year: '2-digit' });
  });
  const income = Object.keys(months).sort().map(m => months[m].income);
  const expense = Object.keys(months).sort().map(m => months[m].expense);
  const net = income.map((v,i) => v - expense[i]);

  new Chart(ctx, {
    type: 'bar',
    data: {
      labels,
      datasets: [
        { label: 'Ingresos', data: income, backgroundColor: 'rgba(16,185,129,.7)', borderRadius: 4 },
        { label: 'Egresos', data: expense, backgroundColor: 'rgba(239,68,68,.7)', borderRadius: 4 },
        { label: 'Neto', data: net, type: 'line', borderColor: '#2563eb', backgroundColor: 'transparent', tension: .4, pointRadius: 4 },
      ]
    },
    options: {
      responsive: true, maintainAspectRatio: false,
      plugins: { legend: { labels: { font: { size: 11 } } } },
      scales: {
        y: { ticks: { callback: v => _repM(v), font: { size: 10 } }, grid: { color: '#f1f5f9' } },
        x: { ticks: { font: { size: 10 } }, grid: { display: false } }
      }
    }
  });
}

function openProjectionForm() {
  const projects = DB.getAll('projects');
  openModal('Nueva Proyección de Flujo', `
<div class="form-grid form-grid-2">
  <div class="form-group">
    <label class="form-label">Tipo *</label>
    <select class="form-control" id="pj-type">
      <option value="income">Ingreso</option>
      <option value="expense">Egreso</option>
    </select>
  </div>
  <div class="form-group">
    <label class="form-label">Categoría</label>
    <input class="form-control" id="pj-cat" placeholder="Certificación, Pago proveedor...">
  </div>
  <div class="form-group full">
    <label class="form-label">Descripción *</label>
    <input class="form-control" id="pj-desc" placeholder="Descripción de la proyección">
  </div>
  <div class="form-group">
    <label class="form-label">Proyecto</label>
    <select class="form-control" id="pj-proj">
      <option value="">Sin proyecto</option>
      ${projects.map(p=>`<option value="${p.id}">${p.name}</option>`).join('')}
    </select>
  </div>
  <div class="form-group">
    <label class="form-label">Fecha Esperada</label>
    <input class="form-control" id="pj-date" type="date" value="${todayStr()}">
  </div>
  <div class="form-group">
    <label class="form-label">Monto *</label>
    <input class="form-control" id="pj-amount" type="number" min="0" placeholder="0">
  </div>
  <div class="form-group">
    <label class="form-label">Probabilidad (%)</label>
    <input class="form-control" id="pj-prob" type="number" min="0" max="100" value="80">
  </div>
</div>
`, '', `
<button class="btn btn-secondary" onclick="closeModal()">Cancelar</button>
<button class="btn btn-primary" onclick="saveProjection()"><i class="fas fa-save"></i> Guardar</button>
`);
}

function saveProjection() {
  const desc = document.getElementById('pj-desc').value.trim();
  const amount = parseFloat(document.getElementById('pj-amount').value);
  if (!desc || !amount) { toast('Descripción y monto son obligatorios', 'error'); return; }

  DB.insert('cashflowProjections', {
    type: document.getElementById('pj-type').value,
    category: document.getElementById('pj-cat').value.trim(),
    description: desc,
    project_id: document.getElementById('pj-proj').value || '',
    expected_date: document.getElementById('pj-date').value,
    amount,
    probability: (function(){ var v = parseInt(document.getElementById('pj-prob').value); return isNaN(v) ? 80 : v; })(),
  });
  toast('Proyección guardada', 'success');
  closeModal();
  renderReportes();
}

function deleteProjection(id) {
  confirmDialog('¿Eliminar esta proyección?', () => {
    DB.remove('cashflowProjections', id);
    toast('Proyección eliminada', 'warning');
    renderReportes();
  });
}

// ---- CERTIFICACIONES REPORT ----
function renderReporteCertificaciones() {
  const certs = _repData('certificates');
  const projects = _repProjects();

  const byProject = {};
  certs.forEach(c => {
    if (!byProject[c.project_id]) byProject[c.project_id] = { approved: 0, pending: 0, totalCert: 0, totalRet: 0 };
    if (c.status === 'approved') { byProject[c.project_id].approved++; byProject[c.project_id].totalCert += _repToBase(c.subtotal||0,c,'date'); byProject[c.project_id].totalRet += _repToBase(c.retention_amount||0,c,'date'); }
    if (c.status === 'pending') byProject[c.project_id].pending++;
  });

  return `<div class="card"><div class="card-header">
    <span class="card-title"><i class="fas fa-certificate text-primary"></i> Estado de Certificaciones por Proyecto</span>
    <button class="btn btn-sm btn-secondary" onclick="exportReporteCertificaciones()"><i class="fas fa-download"></i> Exportar CSV</button>
  </div>
  <div class="card-body" style="padding:0"><div class="table-wrap">
    <table><thead><tr>
      <th>Proyecto</th><th>Presupuesto</th><th>Certificados Aprobados</th><th>Pendientes</th>
      <th class="text-right">Total Certificado</th><th class="text-right">Fondo Reparo</th><th class="text-right">% Avance</th>
    </tr></thead>
    <tbody>
      ${projects.map(p => {
        const data = byProject[p.id] || { approved:0, pending:0, totalCert:0, totalRet:0 };
        const _budg = _repToBase(p.budget||0,p,'created_at');
        const pct = _budg ? Math.min(100, data.totalCert / _budg * 100) : 0;
        return `<tr>
          <td><strong>${p.name}</strong></td>
          <td>${_repM(_budg)}</td>
          <td>${data.approved}</td>
          <td>${data.pending}</td>
          <td class="number-cell text-right">${_repM(data.totalCert)}</td>
          <td class="number-cell text-right text-warning">${_repM(data.totalRet)}</td>
          <td>
            <div class="progress-bar"><div class="progress-fill ${pct>=80?'green':''}" style="width:${pct}%"></div></div>
            <span style="font-size:11px">${fmtPct(pct)}</span>
          </td>
        </tr>`;
      }).join('')}
    </tbody></table>
  </div></div></div>`;
}

// ---- AGING REPORT ----
function renderReporteAging() {
  const invoices = _repData('invoices');
  const collections = _repCollections();
  const today = todayStr();
  const open = invoices.filter(i => ['sent','overdue'].includes(i.status));

  const buckets = [
    { label: 'Al día', min: null, max: 0, total: 0, count: 0 },
    { label: '1-30 días', min: 1, max: 30, total: 0, count: 0 },
    { label: '31-60 días', min: 31, max: 60, total: 0, count: 0 },
    { label: '61-90 días', min: 61, max: 90, total: 0, count: 0 },
    { label: '+90 días', min: 91, max: null, total: 0, count: 0 },
  ];

  open.forEach(inv => {
    const cobrado = collections.filter(c=>c.invoice_id===inv.id).reduce((s,c)=>s+_repToBase(c.amount||0,c,'date'),0);
    const balance = _repToBase(inv.total||0,inv,'date') - cobrado;
    if (balance <= 0) return;
    const days = inv.due_date < today ? daysBetween(inv.due_date, today) : 0;
    const bucket = buckets.find(b => (b.max === null || days <= b.max) && (b.min === null || days >= b.min));
    if (bucket) { bucket.total += balance; bucket.count++; }
  });

  const grandTotal = buckets.reduce((s,b)=>s+b.total,0);

  return `<div class="card"><div class="card-header">
    <span class="card-title"><i class="fas fa-clock text-warning"></i> Aging de Deudores</span>
    <button class="btn btn-sm btn-secondary" onclick="exportReporteAging()"><i class="fas fa-download"></i> Exportar CSV</button>
  </div>
  <div class="card-body" style="padding:0"><div class="table-wrap">
    <table><thead><tr><th>Rango</th><th>Facturas</th><th class="text-right">Saldo</th><th class="text-right">% del Total</th><th>Distribución</th></tr></thead>
    <tbody>
      ${buckets.map((b,i) => {
        const pct = grandTotal ? b.total/grandTotal*100 : 0;
        return `<tr>
          <td><strong>${b.label}</strong></td>
          <td>${b.count}</td>
          <td class="number-cell text-right ${i>0&&b.total>0?'text-danger':''}">${_repM(b.total)}</td>
          <td class="text-right">${fmtPct(pct)}</td>
          <td><div class="progress-bar"><div class="progress-fill ${i>=3?'red':i>=1?'yellow':''}" style="width:${pct}%"></div></div></td>
        </tr>`;
      }).join('')}
    </tbody>
    <tfoot><tr class="total-row"><td><strong>TOTAL</strong></td><td>${open.length}</td><td class="number-cell text-right"><strong>${_repM(grandTotal)}</strong></td><td colspan="2"></td></tr></tfoot>
    </table>
  </div></div></div>`;
}

// ---- COMPRAS REPORT ----
function renderReporteCompras() {
  const pos = _repData('purchaseOrders');
  const suppliers = DB.getAll('suppliers');
  const projects = _repProjects();

  const totalPOs = pos.reduce((s,o)=>s+_repToBase(o.total||0,o,'date'),0);
  const byStatus = {};
  pos.forEach(o => { byStatus[o.status] = (byStatus[o.status]||0) + _repToBase(o.total||0,o,'date'); });

  const bySupplier = {};
  pos.forEach(o => {
    const s = suppliers.find(s=>s.id===o.supplier_id)?.name||'Desconocido';
    bySupplier[s] = (bySupplier[s]||0) + _repToBase(o.total||0,o,'date');
  });

  return `
<div class="stats-grid" style="grid-template-columns:repeat(3,1fr);margin-bottom:16px">
  <div class="stat-card"><div class="stat-icon blue"><i class="fas fa-shopping-cart"></i></div><div>
    <div class="stat-value">${pos.length}</div><div class="stat-label">Órdenes de Compra</div></div></div>
  <div class="stat-card"><div class="stat-icon cyan"><i class="fas fa-dollar-sign"></i></div><div>
    <div class="stat-value">${_repM(totalPOs)}</div><div class="stat-label">Monto Total Compras</div></div></div>
  <div class="stat-card"><div class="stat-icon green"><i class="fas fa-check"></i></div><div>
    <div class="stat-value">${_repM(byStatus['received']||0)}</div><div class="stat-label">Recibido</div></div></div>
</div>

<div class="card"><div class="card-header">
  <span class="card-title"><i class="fas fa-chart-bar text-primary"></i> Compras por Proveedor</span>
  <button class="btn btn-sm btn-secondary" onclick="exportReporteCompras()"><i class="fas fa-download"></i> Exportar CSV</button>
</div>
<div class="card-body" style="padding:0"><div class="table-wrap">
  <table><thead><tr><th>Proveedor</th><th class="text-right">Total Comprado</th><th class="text-right">% del Total</th><th>Participación</th></tr></thead>
  <tbody>
    ${Object.entries(bySupplier).sort((a,b)=>b[1]-a[1]).map(([name, total]) => {
      const pct = totalPOs ? total/totalPOs*100 : 0;
      return `<tr>
        <td><strong>${name}</strong></td>
        <td class="number-cell text-right">${_repM(total)}</td>
        <td class="text-right">${fmtPct(pct)}</td>
        <td><div class="progress-bar"><div class="progress-fill" style="width:${pct}%"></div></div></td>
      </tr>`;
    }).join('')}
  </tbody>
  <tfoot><tr class="total-row"><td>TOTAL</td><td class="number-cell text-right">${_repM(totalPOs)}</td><td colspan="2"></td></tr></tfoot>
  </table>
</div></div></div>`;
}

// ---- RENTABILIDAD REPORT ----
function renderReporteRentabilidad() {
  const projects = _repProjects();
  const invoices = _repData('invoices');
  const collections = _repCollections();
  const actualCosts = _repData('actualCosts');

  const rows = projects.map(p => {
    const invs = invoices.filter(i => i.project_id === p.id);
    const billed = invs.reduce((s, i) => s + _repToBase(i.subtotal != null ? i.subtotal : (i.total || 0), i, 'date'), 0);
    const invIds = invs.map(i => i.id);
    const collected = collections.filter(c => invIds.includes(c.invoice_id)).reduce((s, c) => s + _repToBase(c.amount || 0, c, 'date'), 0);
    const costs = actualCosts.filter(a => a.project_id === p.id).reduce((s, a) => s + _repToBase(a.amount || 0, a, 'date'), 0);
    const budget = _repToBase(p.budget || 0, p, 'created_at');
    const margin = billed - costs;
    const marginPct = billed > 0 ? margin / billed * 100 : 0;
    const budgetVar = budget > 0 ? (budget - costs) / budget * 100 : 0;
    return { p, billed, collected, costs, budget, margin, marginPct, budgetVar };
  });

  const totBilled = rows.reduce((s, r) => s + r.billed, 0);
  const totCosts = rows.reduce((s, r) => s + r.costs, 0);
  const totMargin = totBilled - totCosts;
  const totMarginPct = totBilled > 0 ? totMargin / totBilled * 100 : 0;

  return `
<div class="grid-2 mb-2">
  <div class="card">
    <div class="card-header">
      <span class="card-title"><i class="fas fa-chart-bar text-primary"></i> Margen por Proyecto (%)</span>
      <button class="btn btn-sm btn-secondary" onclick="exportReporteRentabilidad()"><i class="fas fa-download"></i> Exportar CSV</button>
    </div>
    <div class="card-body"><div style="height:280px"><canvas id="chart-rentabilidad"></canvas></div></div>
  </div>
  <div class="card">
    <div class="card-header"><span class="card-title"><i class="fas fa-info-circle text-primary"></i> Indicadores Globales</span></div>
    <div class="card-body">
      <div style="display:grid;gap:12px">
        <div style="display:flex;justify-content:space-between;padding:10px;background:var(--bg);border-radius:8px">
          <span style="font-size:13px;color:var(--text-muted)">Facturado Total</span>
          <strong>${_repM(totBilled)}</strong>
        </div>
        <div style="display:flex;justify-content:space-between;padding:10px;background:var(--bg);border-radius:8px">
          <span style="font-size:13px;color:var(--text-muted)">Costo Real Total</span>
          <strong class="text-danger">${_repM(totCosts)}</strong>
        </div>
        <div style="display:flex;justify-content:space-between;padding:10px;background:${totMargin >= 0 ? 'var(--success-light)' : 'var(--danger-light)'};border-radius:8px;border:1px solid ${totMargin >= 0 ? 'var(--success)' : 'var(--danger)'}">
          <span style="font-size:13px;font-weight:600">Margen Bruto</span>
          <strong class="${totMargin >= 0 ? 'text-success' : 'text-danger'}">${_repM(totMargin)} (${fmtPct(totMarginPct)})</strong>
        </div>
        <div style="margin-top:8px">
          <div style="font-size:11px;color:var(--text-muted);margin-bottom:6px">MARGEN GLOBAL</div>
          <div class="progress-bar" style="height:12px">
            <div class="progress-fill ${totMarginPct >= 20 ? 'green' : totMarginPct >= 10 ? '' : totMarginPct >= 0 ? 'yellow' : 'red'}" style="width:${Math.max(0,Math.min(100,totMarginPct))}%"></div>
          </div>
          <span style="font-size:11px;color:var(--text-muted)">${fmtPct(totMarginPct)}</span>
        </div>
      </div>
    </div>
  </div>
</div>

<div class="card">
  <div class="card-header">
    <span class="card-title"><i class="fas fa-table text-primary"></i> Análisis Detallado de Rentabilidad</span>
  </div>
  <div class="card-body" style="padding:0"><div class="table-wrap">
    <table><thead><tr>
      <th>Proyecto</th><th>Estado</th>
      <th class="text-right">Presupuesto</th>
      <th class="text-right">Costo Real</th>
      <th class="text-right">Var. Ppto.</th>
      <th class="text-right">Facturado</th>
      <th class="text-right">Cobrado</th>
      <th class="text-right">Margen $</th>
      <th class="text-right">Margen %</th>
    </tr></thead>
    <tbody>
      ${rows.map(r => `<tr>
        <td><strong>${r.p.name}</strong><br><span style="font-size:11px;color:var(--text-muted)">${r.p.client || ''}</span></td>
        <td>${statusBadge(r.p.status)}</td>
        <td class="number-cell text-right">${_repM(r.budget)}</td>
        <td class="number-cell text-right">${_repM(r.costs)}</td>
        <td class="number-cell text-right ${r.budgetVar >= 0 ? 'text-success' : 'text-danger'}">
          ${r.budgetVar >= 0 ? '+' : ''}${fmtPct(r.budgetVar)}
        </td>
        <td class="number-cell text-right">${_repM(r.billed)}</td>
        <td class="number-cell text-right text-success">${_repM(r.collected)}</td>
        <td class="number-cell text-right ${r.margin >= 0 ? 'text-success' : 'text-danger'}">${_repM(r.margin)}</td>
        <td class="text-right">
          <div class="progress-bar" style="width:80px;display:inline-block;vertical-align:middle">
            <div class="progress-fill ${r.marginPct >= 20 ? 'green' : r.marginPct >= 10 ? '' : r.marginPct >= 0 ? 'yellow' : 'red'}" style="width:${Math.max(0, Math.min(100, r.marginPct))}%"></div>
          </div>
          <span style="font-size:11px;margin-left:4px;color:${r.marginPct >= 0 ? 'var(--success)' : 'var(--danger)'}">${fmtPct(r.marginPct)}</span>
        </td>
      </tr>`).join('')}
    </tbody>
    <tfoot><tr class="total-row">
      <td colspan="2"><strong>TOTALES</strong></td>
      <td class="number-cell text-right"><strong>${_repM(rows.reduce((s,r)=>s+r.budget,0))}</strong></td>
      <td class="number-cell text-right"><strong>${_repM(totCosts)}</strong></td>
      <td></td>
      <td class="number-cell text-right"><strong>${_repM(totBilled)}</strong></td>
      <td class="number-cell text-right"><strong>${_repM(rows.reduce((s,r)=>s+r.collected,0))}</strong></td>
      <td class="number-cell text-right ${totMargin >= 0 ? 'text-success' : 'text-danger'}"><strong>${_repM(totMargin)}</strong></td>
      <td class="text-right ${totMarginPct >= 0 ? 'text-success' : 'text-danger'}"><strong>${fmtPct(totMarginPct)}</strong></td>
    </tr></tfoot>
  </table></div></div>
</div>`;
}

function renderRentabilidadChart() {
  const ctx = document.getElementById('chart-rentabilidad');
  if (!ctx) return;
  const projects = _repProjects();
  const invoices = _repData('invoices');
  const actualCosts = _repData('actualCosts');

  const data = projects.map(p => {
    const billed = invoices.filter(i => i.project_id === p.id).reduce((s, i) => s + _repToBase(i.subtotal != null ? i.subtotal : (i.total || 0), i, 'date'), 0);
    const costs = actualCosts.filter(a => a.project_id === p.id).reduce((s, a) => s + _repToBase(a.amount || 0, a, 'date'), 0);
    return { name: p.name.length > 18 ? p.name.slice(0, 18) + '…' : p.name, pct: billed > 0 ? (billed - costs) / billed * 100 : 0 };
  }).sort((a, b) => b.pct - a.pct);

  new Chart(ctx, {
    type: 'bar',
    data: {
      labels: data.map(d => d.name),
      datasets: [{
        label: 'Margen %',
        data: data.map(d => parseFloat(d.pct.toFixed(1))),
        backgroundColor: data.map(d => d.pct >= 20 ? 'rgba(16,185,129,.75)' : d.pct >= 10 ? 'rgba(37,99,235,.65)' : d.pct >= 0 ? 'rgba(245,158,11,.75)' : 'rgba(239,68,68,.75)'),
        borderRadius: 6,
      }]
    },
    options: {
      responsive: true, maintainAspectRatio: false, indexAxis: 'y',
      plugins: {
        legend: { display: false },
        tooltip: { callbacks: { label: ctx => ' ' + ctx.parsed.x.toFixed(1) + '%' } }
      },
      scales: {
        x: { ticks: { callback: v => v + '%', font: { size: 10 } }, grid: { color: '#f1f5f9' } },
        y: { ticks: { font: { size: 11 } }, grid: { display: false } }
      }
    }
  });
}

// ---- EXPORT FUNCTIONS ----
function exportReporteProyecto() {
  const projects = _repProjects();
  const boqItems = _repData('boqItems');
  const actualCosts = _repData('actualCosts');
  const invoices = _repData('invoices');
  const collections = _repCollections();
  const certificates = _repData('certificates');
  exportXLSX('reporte_proyectos.xlsx',
    ['Proyecto', 'Cliente', 'Estado', 'Presupuesto', 'Costo Real', 'Desviacion', 'Certificado', 'Facturado', 'Cobrado'],
    projects.map(p => {
      const boqTotal = boqItems.filter(b=>b.project_id===p.id).reduce((s,b)=>s+b.total,0);
      const actualTotal = actualCosts.filter(a=>a.project_id===p.id).reduce((s,a)=>s+a.amount,0);
      const certTotal = certificates.filter(c=>c.project_id===p.id&&c.status==='approved').reduce((s,c)=>s+c.subtotal,0);
      const invTotal = invoices.filter(i=>i.project_id===p.id).reduce((s,i)=>s+i.total,0);
      const budget = p.budget || boqTotal;
      const invIds = invoices.filter(i=>i.project_id===p.id).map(i=>i.id);
      const collected = collections.filter(c=>invIds.includes(c.invoice_id)).reduce((s,c)=>s+c.amount,0);
      return [p.name, p.client||'', p.status, budget, actualTotal, actualTotal-budget, certTotal, invTotal, collected];
    })
  );
}

function exportReporteCertificaciones() {
  const projects = _repProjects();
  const certs = _repData('certificates');
  const byProject = {};
  certs.forEach(c => {
    if (!byProject[c.project_id]) byProject[c.project_id] = { approved:0, pending:0, totalCert:0, totalRet:0 };
    if (c.status==='approved') { byProject[c.project_id].approved++; byProject[c.project_id].totalCert+=c.subtotal; byProject[c.project_id].totalRet+=c.retention_amount||0; }
    if (c.status==='pending') byProject[c.project_id].pending++;
  });
  exportXLSX('reporte_certificaciones.xlsx',
    ['Proyecto', 'Presupuesto', 'Certificados Aprobados', 'Pendientes', 'Total Certificado', 'Fondo Reparo', 'Avance %'],
    projects.map(p => {
      const d = byProject[p.id] || { approved:0,pending:0,totalCert:0,totalRet:0 };
      const pct = p.budget ? Math.min(100, d.totalCert/p.budget*100) : 0;
      return [p.name, p.budget||0, d.approved, d.pending, d.totalCert, d.totalRet, pct.toFixed(1)+'%'];
    })
  );
}

function exportReporteAging() {
  const invoices = _repData('invoices');
  const collections = _repCollections();
  const projects = _repProjects();
  const today = todayStr();
  const open = invoices.filter(i => ['sent','overdue'].includes(i.status));
  exportXLSX('reporte_aging.xlsx',
    ['Factura', 'Proyecto', 'Cliente', 'Total', 'Cobrado', 'Saldo', 'Vencimiento', 'Dias Mora'],
    open.map(inv => {
      const cobrado = collections.filter(c=>c.invoice_id===inv.id).reduce((s,c)=>s+c.amount,0);
      const balance = inv.total - cobrado;
      const proj = projects.find(p=>p.id===inv.project_id);
      const days = inv.due_date < today ? daysBetween(inv.due_date, today) : 0;
      return [inv.number, proj?.name||'', inv.client_name||'', inv.total, cobrado, balance, inv.due_date, days];
    })
  );
}

function exportReporteCompras() {
  const pos = _repData('purchaseOrders');
  const suppliers = DB.getAll('suppliers');
  const projects = _repProjects();
  exportXLSX('reporte_compras.xlsx',
    ['OC Numero', 'Proveedor', 'Proyecto', 'Estado', 'Fecha', 'Total'],
    pos.map(o => {
      const sup = suppliers.find(s=>s.id===o.supplier_id);
      const proj = projects.find(p=>p.id===o.project_id);
      return [o.number||'', sup?.name||'', proj?.name||'', o.status, o.date||'', o.total];
    })
  );
}

function exportReporteRentabilidad() {
  const projects = _repProjects();
  const invoices = _repData('invoices');
  const collections = _repCollections();
  const actualCosts = _repData('actualCosts');
  exportXLSX('reporte_rentabilidad.xlsx',
    ['Proyecto', 'Cliente', 'Estado', 'Presupuesto', 'Costo Real', 'Var Ppto %', 'Facturado', 'Cobrado', 'Margen $', 'Margen %'],
    projects.map(p => {
      const invs = invoices.filter(i=>i.project_id===p.id);
      const billed = invs.reduce((s,i)=>s+i.total,0);
      const invIds = invs.map(i=>i.id);
      const collected = collections.filter(c=>invIds.includes(c.invoice_id)).reduce((s,c)=>s+c.amount,0);
      const costs = actualCosts.filter(a=>a.project_id===p.id).reduce((s,a)=>s+a.amount,0);
      const margin = billed - costs;
      const marginPct = billed > 0 ? margin/billed*100 : 0;
      const budgetVar = p.budget > 0 ? (p.budget-costs)/p.budget*100 : 0;
      return [p.name, p.client||'', p.status, p.budget||0, costs, budgetVar.toFixed(1)+'%', billed, collected, margin, marginPct.toFixed(1)+'%'];
    })
  );
}
