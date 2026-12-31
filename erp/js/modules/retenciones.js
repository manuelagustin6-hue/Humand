/* ===== RETENCIONES ===== */

// State for ARCA / historial filters
window._retFilters = { q: '', dateFrom: '', dateTo: '', type: '' };

// Base de cálculo por defecto según el tipo (Ganancias→neto, IVA→sobre el IVA, resto→bruto).
function _retDefaultBase(type) {
  var t = (type || '').toLowerCase();
  if (t.indexOf('ganancia') !== -1) return 'neto';
  if (t.indexOf('iva') !== -1) return 'iva';
  return 'bruto';
}
// Base efectiva de una regla (respeta lo guardado, si no infiere por tipo).
function retRuleBase(rule) {
  return (rule && rule.base) || _retDefaultBase(rule && rule.type);
}

function renderRetenciones() {
  if (typeof DB.ensureAllCompaniesLoaded === 'function' && !window._retLoadedAll) {
    window._retLoadedAll = true;
    DB.ensureAllCompaniesLoaded().then(function(ok){ if (ok) { try { renderRetenciones(); } catch(e) {} } });
  }
  const retentions = DB.getAll('retentions');   // reglas: config por empresa
  const paymentOrders = rsScoped('paymentOrders', 'retenciones');   // historial: consolidado
  // Keyeado por empresa+id: los IDs de proveedor se repiten entre razones sociales,
  // y resolver por id solo mezclaría nombre/CUIT de otra empresa en la salida fiscal.
  var supById = {};
  ((typeof DB.getAllConsolidated === 'function') ? DB.getAllConsolidated('suppliers') : DB.getAll('suppliers')).forEach(function(s){ supById[(s._company_id||'') + '|' + s.id] = s; });
  function _retSup(o) { return supById[(o._company_id||'') + '|' + o.supplier_id] || supById['|' + o.supplier_id]; }

  // Build full applied list with supplier details
  const applied = [];
  paymentOrders.forEach(o => {
    const sup = _retSup(o);
    (o.retentions||[]).forEach(r => {
      applied.push({
        ...r,
        date: o.date,
        order_id: o.id,
        order_number: o.number,
        _company_id: o._company_id || '',
        company_name: o._company_name || '',
        currency: rsCur(o),
        supplier: sup ? sup.name : '-',
        supplier_cuit: sup ? (sup.cuit||'') : '',
        gross_amount: o.gross_amount,
        net_payment: o.net_amount,
      });
    });
  });

  // Certificados de retención importados (migración Lebane). No cuelgan de una orden
  // de pago: son el histórico de retenciones ya practicadas, cada uno con su razón
  // social (agente). Se cargan consolidados (sin filtro de proyecto, no lo tienen) y
  // se filtran por la razón social elegida, para que fluyan al Historial y al ARCA.
  var _retCerts = (typeof DB.getAllConsolidated === 'function')
    ? DB.getAllConsolidated('retentionCertificates')
    : DB.getAll('retentionCertificates');
  var _retRs = rsGet('retenciones');
  _retCerts.forEach(function(c) {
    if (_retRs && c._company_id !== _retRs) return;
    var base = (c.base != null && c.base !== '') ? c.base : c.importe_retenido;
    applied.push({
      _imported: true,
      id: c.id,
      name: c.tipo || 'Ganancias',
      regimen: c.regimen || '',
      rate: (c.base ? Math.round((c.importe_retenido / c.base) * 10000) / 100 : ''),
      date: c.fecha,
      order_id: '',
      order_number: c.numero || '',
      comp_pago: c.comp_pago || '',
      _company_id: c._company_id || '',
      company_name: c._company_name || c.razon_social || '',
      currency: c.currency || 'ARS',
      supplier: c.proveedor || '-',
      supplier_cuit: c.cuit || '',
      gross_amount: base,
      amount: c.importe_retenido,
      net_payment: null,
    });
  });

  const totalApplied = applied.reduce((s,r) => s + (r.amount||0), 0);
  // Total por moneda (no se suman ARS/USD/UYU entre sí).
  const _totApplByCur = applied.reduce((m,r) => { var c = r.currency || 'ARS'; m[c] = (m[c]||0) + (r.amount||0); return m; }, {});
  const _totApplStr = Object.keys(_totApplByCur).length ? Object.keys(_totApplByCur).sort().map(c => fmtMoney(_totApplByCur[c], c)).join(' · ') : fmtMoney(0);
  const retTypes = [...new Set(applied.map(r => r.name))].sort();
  const _multiCur = [...new Set(paymentOrders.map(o => rsCur(o)))].length > 1;

  document.getElementById('content').innerHTML = `
<div class="page-header">
  <div>
    <div class="page-eyebrow"><i class="fas fa-percentage" style="font-size:14px"></i> Impuestos</div>
    <div class="page-title">Retenciones</div>
    <div class="page-subtitle">Reglas de retención impositiva, historial y exportación ARCA</div>
  </div>
  <div class="page-actions">
    <button class="btn btn-primary" onclick="openRetentionForm()"><i class="fas fa-plus"></i> Nueva Retención</button>
  </div>
</div>

${rsSelectorHtml('retenciones', _multiCur ? '<span style="font-size:11px;color:var(--warning)"><i class="fas fa-triangle-exclamation"></i> Historial en varias monedas — filtrá por razón social para totales exactos</span>' : '')}

<div class="stats-grid" style="grid-template-columns:repeat(4,1fr)">
  <div class="stat-card"><div class="stat-icon blue"><i class="fas fa-percentage"></i></div><div>
    <div class="stat-value">${retentions.length}</div><div class="stat-label">Tipos de Retención</div>
    <div class="stat-delta up">${retentions.filter(r=>r.active).length} activas</div></div></div>
  <div class="stat-card"><div class="stat-icon yellow"><i class="fas fa-coins"></i></div><div>
    <div class="stat-value" style="font-size:${Object.keys(_totApplByCur).length>1?'15px':''}">${_totApplStr}</div><div class="stat-label">Total Retenido</div></div></div>
  <div class="stat-card"><div class="stat-icon cyan"><i class="fas fa-receipt"></i></div><div>
    <div class="stat-value">${applied.length}</div><div class="stat-label">Aplicaciones Totales</div></div></div>
  <div class="stat-card"><div class="stat-icon green"><i class="fas fa-check-circle"></i></div><div>
    <div class="stat-value">${retentions.filter(r=>r.active).length}</div><div class="stat-label">Reglas Activas</div></div></div>
</div>

<div id="ret-tabs">
  <div class="tabs">
    <button class="tab-btn" data-tab="tab-ret-rules">Reglas de Retención</button>
    <button class="tab-btn" data-tab="tab-ret-history">Historial Aplicado</button>
    <button class="tab-btn" data-tab="tab-ret-arca">Exportar ARCA</button>
  </div>

  <div id="tab-ret-rules" class="tab-content">
    <div class="card"><div class="card-body" style="padding:0"><div class="table-wrap">
      <table><thead><tr>
        <th>Nombre</th><th>Tipo</th><th>Tasa</th><th>Aplica a</th><th>Estado</th><th>Acciones</th>
      </tr></thead>
      <tbody>
        ${retentions.length ? retentions.map(r => `<tr>
          <td><strong>${r.name}</strong></td>
          <td><span class="badge badge-blue">${r.type}</span></td>
          <td style="font-size:15px;font-weight:700;color:var(--primary)">${r.rate}%</td>
          <td><span class="badge badge-gray">${r.applies_to === 'payment' ? 'Pago a proveedor' : r.applies_to === 'certificate' ? 'Certificación' : r.applies_to}</span></td>
          <td>${r.active ? '<span class="badge badge-green">Activa</span>' : '<span class="badge badge-gray">Inactiva</span>'}</td>
          <td><div class="table-actions">
            <button class="btn-ghost btn btn-sm" onclick="openRetentionForm('${r.id}')"><i class="fas fa-edit"></i></button>
            <button class="btn-ghost btn btn-sm" onclick="toggleRetention('${r.id}', ${!r.active})">
              <i class="fas fa-${r.active?'pause':'play'}"></i>
            </button>
            <button class="btn-ghost btn btn-sm danger" onclick="deleteRetention('${r.id}')"><i class="fas fa-trash"></i></button>
          </div></td>
        </tr>`).join('') : `<tr><td colspan="6"><div class="empty-state"><i class="fas fa-percentage"></i><p>Sin reglas de retención</p></div></td></tr>`}
      </tbody></table>
    </div></div></div>
  </div>

  <div id="tab-ret-history" class="tab-content">
    <div class="filter-bar" style="margin-bottom:12px">
      <div class="search-input-wrap" style="flex:1;min-width:180px">
        <i class="fas fa-search"></i>
        <input type="text" placeholder="Buscar por razón social..." oninput="filterRetHistory('q',this.value)">
      </div>
      <select class="form-control" style="width:160px" onchange="filterRetHistory('type',this.value)">
        <option value="">Todos los tipos</option>
        ${retTypes.map(t => `<option value="${t}">${t}</option>`).join('')}
      </select>
      <input type="date" class="form-control" style="width:140px" title="Desde" onchange="filterRetHistory('dateFrom',this.value)">
      <input type="date" class="form-control" style="width:140px" title="Hasta" onchange="filterRetHistory('dateTo',this.value)">
    </div>
    <div class="card"><div class="card-body" style="padding:0"><div class="table-wrap">
      <div id="ret-history-wrap">${buildRetHistoryTable(applied)}</div>
    </div></div></div>
  </div>

  <div id="tab-ret-arca" class="tab-content">
    <div class="card">
      <div class="card-body">
        <div style="font-size:14px;font-weight:700;margin-bottom:4px">Exportar para ARCA / SICORE</div>
        <div style="font-size:12px;color:var(--text-muted);margin-bottom:20px">Generá el archivo de retenciones practicadas para presentar en ARCA (ex-AFIP). Seleccioná la razón social del grupo para la que presentás y filtrá por período.</div>

        <div style="background:#eff6ff;border:1px solid #bfdbfe;border-radius:8px;padding:14px 18px;margin-bottom:18px">
          <div style="font-size:11px;font-weight:700;color:#1e40af;text-transform:uppercase;letter-spacing:.1em;margin-bottom:10px">Agente de Retención (presentante)</div>
          <div class="form-grid form-grid-2" style="margin:0">
            <div class="form-group" style="margin:0">
              <label class="form-label">Razón Social del Grupo *</label>
              <select class="form-control" id="arca-company" onchange="renderArcaPreview()">
                ${(function() {
                  try {
                    return DB.getAllCompanies().map(c => '<option value="' + c.id + '" data-cuit="' + (c.cuit||'') + '" data-name="' + escapeHtml(c.name) + '">' + escapeHtml(c.name) + (c.cuit ? ' — ' + c.cuit : '') + '</option>').join('');
                  } catch(e) { return ''; }
                })()}
              </select>
            </div>
            <div class="form-group" style="margin:0">
              <label class="form-label">CUIT Agente</label>
              <input class="form-control" id="arca-company-cuit" placeholder="Se completa automático" readonly style="background:#f8fafc">
            </div>
          </div>
        </div>

        <div class="form-grid form-grid-2" style="margin-bottom:16px">
          <div class="form-group">
            <label class="form-label">Filtrar por proveedor</label>
            <input class="form-control" id="arca-q" placeholder="Nombre del proveedor..." oninput="renderArcaPreview()">
          </div>
          <div class="form-group">
            <label class="form-label">Tipo de Retención</label>
            <select class="form-control" id="arca-type" onchange="renderArcaPreview()">
              <option value="">Todos los tipos</option>
              ${retTypes.map(t => `<option value="${t}">${t}</option>`).join('')}
            </select>
          </div>
          <div class="form-group">
            <label class="form-label">Período desde</label>
            <input class="form-control" id="arca-from" type="date" onchange="renderArcaPreview()">
          </div>
          <div class="form-group">
            <label class="form-label">Período hasta</label>
            <input class="form-control" id="arca-to" type="date" onchange="renderArcaPreview()">
          </div>
        </div>

        <div style="display:flex;gap:10px;margin-bottom:20px;flex-wrap:wrap">
          <button class="btn btn-primary" onclick="exportARCAExcel()"><i class="fas fa-file-excel"></i> Exportar Excel (ARCA)</button>
          <button class="btn btn-secondary" onclick="exportARCATxt()"><i class="fas fa-file-alt"></i> Exportar SICORE .txt</button>
        </div>

        <div id="arca-preview-wrap"></div>
      </div>
    </div>
  </div>
</div>
  `;
  initTabs('ret-tabs');
  window._arcaApplied = applied;
  renderArcaPreview();
}

function buildRetHistoryTable(rows) {
  if (!rows.length) return '<div class="empty-state"><i class="fas fa-history"></i><p>Sin historial de retenciones</p></div>';
  const sorted = rows.slice().sort((a,b)=>(b.date||'').localeCompare(a.date||''));
  const showCompany = !rsGet('retenciones') && [...new Set(rows.map(r => r.company_name || ''))].filter(Boolean).length > 1;
  // Total por moneda (consolidado puede mezclar ARS/USD/UYU)
  const byCur = {};
  rows.forEach(r => { const c = r.currency || 'ARS'; byCur[c] = (byCur[c]||0) + (r.amount||0); });
  const totalCells = Object.keys(byCur).map(c => fmtMoney(byCur[c], c)).join(' · ');
  const colspanTotal = showCompany ? 8 : 7;
  return '<table><thead><tr>' +
    '<th>Fecha</th><th>Orden de Pago</th>' + (showCompany ? '<th>Razón Social (Grupo)</th>' : '') + '<th>Proveedor</th><th>CUIT</th><th>Tipo Retención</th><th>Tasa</th><th style="text-align:right">Base Imponible</th><th style="text-align:right">Importe Retenido</th><th></th>' +
    '</tr></thead><tbody>' +
    sorted.map(r => '<tr>' +
      '<td>' + fmtDate(r.date) + '</td>' +
      '<td><strong>' + escapeHtml(r.order_number) + '</strong>' +
        (r._imported ? ' <span class="badge badge-gray" style="font-weight:500" title="Certificado migrado (Lebane)">cert.</span>' : '') + '</td>' +
      (showCompany ? '<td style="font-size:11px;color:#64748b">' + escapeHtml(r.company_name || '') + '</td>' : '') +
      '<td>' + escapeHtml(r.supplier) + '</td>' +
      '<td style="font-size:11px;color:#64748b">' + escapeHtml(r.supplier_cuit) + '</td>' +
      '<td><span class="badge badge-blue">' + escapeHtml(r.name) + '</span>' +
        (r._imported && r.regimen ? '<div style="font-size:10px;color:#94a3b8;margin-top:2px">' + escapeHtml(r.regimen) + '</div>' : '') + '</td>' +
      '<td>' + (r.rate === '' || r.rate == null ? '—' : r.rate + '%') + '</td>' +
      '<td style="text-align:right;font-variant-numeric:tabular-nums">' + fmtMoney(r.gross_amount, r.currency) + '</td>' +
      '<td style="text-align:right;font-variant-numeric:tabular-nums;color:#d97706"><strong>' + fmtMoney(r.amount, r.currency) + '</strong></td>' +
      '<td>' + (r._imported
        ? '<span title="Certificado migrado — sin orden de pago asociada" style="color:#cbd5e1"><i class="fas fa-file-import"></i></span>'
        : '<button class="btn-ghost btn btn-sm" title="Comprobante PDF" onclick="printRetencion(\'' + r.order_id + '\')"><i class="fas fa-file-pdf"></i></button>') + '</td>' +
    '</tr>').join('') +
    '<tr class="total-row"><td colspan="' + colspanTotal + '">Total Retenido</td><td style="text-align:right">' + totalCells + '</td><td></td></tr>' +
    '</tbody></table>';
}

function filterRetHistory(key, val) {
  if (!window._retFilters) window._retFilters = {};
  window._retFilters[key] = val;
  const wrap = document.getElementById('ret-history-wrap');
  if (!wrap) return;
  let rows = (window._arcaApplied || []);
  const f = window._retFilters;
  if (f.q) rows = rows.filter(r => r.supplier.toLowerCase().includes(f.q.toLowerCase()));
  if (f.type) rows = rows.filter(r => r.name === f.type);
  if (f.dateFrom) rows = rows.filter(r => (r.date||'') >= f.dateFrom);
  if (f.dateTo) rows = rows.filter(r => (r.date||'') <= f.dateTo);
  wrap.innerHTML = buildRetHistoryTable(rows);
}

function _arcaFilteredRows() {
  let rows = (window._arcaApplied || []);
  // SICORE se presenta por CUIT: acotar al agente elegido para no mezclar razones
  // sociales en un mismo archivo. Sólo filtra si las filas traen _company_id.
  const agId = document.getElementById('arca-company')?.value || '';
  if (agId && rows.some(r => r._company_id)) rows = rows.filter(r => r._company_id === agId);
  const q = (document.getElementById('arca-q')?.value || '').toLowerCase();
  const type = document.getElementById('arca-type')?.value || '';
  const from = document.getElementById('arca-from')?.value || '';
  const to = document.getElementById('arca-to')?.value || '';
  if (q) rows = rows.filter(r => r.supplier.toLowerCase().includes(q));
  if (type) rows = rows.filter(r => r.name === type);
  if (from) rows = rows.filter(r => (r.date||'') >= from);
  if (to) rows = rows.filter(r => (r.date||'') <= to);
  return rows;
}

function _arcaSelectedCompany() {
  const sel = document.getElementById('arca-company');
  if (!sel || !sel.value) {
    try { return DB.getAllCompanies()[0] || {}; } catch(e) { return {}; }
  }
  try {
    const companies = DB.getAllCompanies();
    const c = companies.find(function(c) { return c.id === sel.value; });
    // Sync CUIT field
    const cuitEl = document.getElementById('arca-company-cuit');
    if (cuitEl) cuitEl.value = c ? (c.cuit||'') : '';
    return c || {};
  } catch(e) { return {}; }
}

function renderArcaPreview() {
  // Sync company CUIT on every render
  _arcaSelectedCompany();
  const wrap = document.getElementById('arca-preview-wrap');
  if (!wrap) return;
  const rows = _arcaFilteredRows();
  if (!rows.length) {
    wrap.innerHTML = '<div style="text-align:center;padding:24px;color:var(--text-muted);font-size:13px"><i class="fas fa-filter" style="font-size:24px;margin-bottom:8px;display:block"></i>Sin registros con los filtros actuales</div>';
    return;
  }
  const total = rows.reduce((s,r)=>s+(r.amount||0),0);
  const co = _arcaSelectedCompany();
  const agLabel = co.name ? (escapeHtml(co.name) + (co.cuit ? ' · ' + co.cuit : '')) : '—';
  wrap.innerHTML =
    '<div style="background:#f0f9ff;border:1px solid #bae6fd;border-radius:6px;padding:8px 14px;font-size:12px;margin-bottom:10px;color:#0369a1">' +
      '<strong>Agente de retención:</strong> ' + agLabel + '</div>' +
    '<div style="font-size:12px;color:var(--text-muted);margin-bottom:8px">' + rows.length + ' registros · Total retenido: <strong>' + fmtMoney(total) + '</strong></div>' +
    '<div class="table-wrap"><table><thead><tr>' +
    '<th>Período</th><th>N° OP</th><th>Fecha</th><th>Sujeto Retenido</th><th>CUIT Retenido</th><th>Tipo Retención</th><th style="text-align:right">Base Imponible</th><th style="text-align:right">Alícuota</th><th style="text-align:right">Importe Retenido</th>' +
    '</tr></thead><tbody>' +
    rows.map(r => '<tr>' +
      '<td style="font-size:11px">' + (r.date ? r.date.slice(0,7).replace('-','/') : '-') + '</td>' +
      '<td><strong>' + escapeHtml(r.order_number) + '</strong></td>' +
      '<td style="white-space:nowrap">' + fmtDate(r.date) + '</td>' +
      '<td>' + escapeHtml(r.supplier) + '</td>' +
      '<td style="font-size:11px;color:#64748b">' + escapeHtml(r.supplier_cuit) + '</td>' +
      '<td><span class="badge badge-blue">' + escapeHtml(r.name) + '</span></td>' +
      '<td style="text-align:right;font-variant-numeric:tabular-nums">' + fmtMoney(r.base_amount != null ? r.base_amount : r.gross_amount) + '</td>' +
      '<td style="text-align:right">' + r.rate + '%</td>' +
      '<td style="text-align:right;font-variant-numeric:tabular-nums;color:#d97706"><strong>' + fmtMoney(r.amount) + '</strong></td>' +
    '</tr>').join('') +
    '</tbody></table></div>';
}

function exportARCAExcel() {
  const rows = _arcaFilteredRows();
  if (!rows.length) { toast('Sin registros para exportar', 'warning'); return; }
  var company = _arcaSelectedCompany();
  exportXLSX('retenciones_arca.xlsx',
    ['Período','Tipo Comprobante','N° Comprobante','Fecha','CUIT Agente Retención','Agente Retención','CUIT Sujeto Retenido','Razón Social','Tipo Retención','Base Imponible','Alícuota (%)','Importe Retenido'],
    rows.map(function(r) {
      return [
        r.date ? r.date.slice(0,7).replace('-','') : '',
        'Orden de Pago',
        r.order_number,
        r.date,
        company.cuit || '',
        company.name || '',
        r.supplier_cuit,
        r.supplier,
        r.name,
        r.base_amount != null ? r.base_amount : r.gross_amount,
        r.rate,
        r.amount,
      ];
    }),
    'Retenciones ARCA'
  );
  toast('Archivo Excel generado', 'success');
}

function _siCodImpuesto(retName) {
  var n = (retName || '').toLowerCase();
  if (n.includes('ganancia')) return '217';
  if (n.includes('iva'))      return '767';
  if (n.includes('iibb') || n.includes('ingresos brutos')) return '219';
  if (n.includes('sello'))    return '221';
  if (n.includes('municipal'))return '221';
  return '217';
}

function exportARCATxt() {
  const rows = _arcaFilteredRows();
  if (!rows.length) { toast('Sin registros para exportar', 'warning'); return; }
  var company = _arcaSelectedCompany();
  const agenteCUIT = (company.cuit || '').replace(/[-\s]/g, '').padStart(11, '0');

  // Preload retention rules for codes
  var retRules = {};
  try { DB.getAll('retentions').forEach(function(rt) { retRules[rt.name] = rt; }); } catch(e) {}

  // SICORE semicolon-delimited format (RG 2233) — 17 campos
  // Campos: TIPO_OP;CUIT_AGENTE;COD_IMPUESTO;COD_REGIMEN;TIPO_COMP;LETRA_COMP;NRO_COMP;FECHA_COMP;
  //         CUIT_RETENIDO;DENOMINACION;CONDICION_IVA;DOMICILIO;BASE_IMPONIBLE;FECHA_RETENCION;
  //         IMPORTE_RETENCION;PORC_EXCLUSION;FECHA_EXCLUSION
  const lines = rows.map(function(r) {
    var dd = r.date ? r.date.slice(8,10) : '01';
    var mm = r.date ? r.date.slice(5,7)  : '01';
    var aa = r.date ? r.date.slice(0,4)  : '2024';
    var fecha = dd + mm + aa;
    var cuitRet = (r.supplier_cuit || '').replace(/[-\s]/g, '').padStart(11, '0');
    var denom   = (r.supplier || '').substring(0, 30);
    var base    = ((r.base_amount != null ? r.base_amount : r.gross_amount) || 0).toFixed(2).replace('.', ',');
    var imp     = (r.amount || 0).toFixed(2).replace('.', ',');
    var nroComp = (r.order_number || '').padEnd(16, ' ').substring(0, 16);
    var rule = retRules[r.name] || {};
    var codImp = rule.codigo_impuesto || _siCodImpuesto(r.name);
    var codReg = (rule.codigo_regimen || '000').toString().padStart(3, '0');
    return [
      '1',        // Tipo operación: 1=retención practicada
      agenteCUIT, // CUIT agente
      codImp,     // Código impuesto (3 dígitos)
      codReg,     // Código régimen  (3 dígitos)
      '06',       // Tipo comprobante: 06=Orden de Pago
      ' ',        // Letra comprobante
      nroComp,    // Número comprobante (16 chars)
      fecha,      // Fecha comprobante DDMMAAAA
      cuitRet,    // CUIT retenido
      denom,      // Denominación (30 chars)
      '01',       // Condición IVA: 01=Responsable Inscripto
      '',         // Domicilio (opcional)
      base,       // Base imponible (coma decimal)
      fecha,      // Fecha retención
      imp,        // Importe retención
      '0,00',     // Porcentaje exclusión
      '00000000', // Fecha exclusión
    ].join(';');
  });

  const content = lines.join('\r\n');
  const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = 'sicore_retenciones.txt'; a.click();
  URL.revokeObjectURL(url);
  toast('Archivo SICORE .txt generado (' + lines.length + ' registros)', 'success');
}

function openRetentionForm(id = null) {
  const r = id ? DB.getById('retentions', id) : null;
  openModal(r ? 'Editar Retención' : 'Nueva Regla de Retención', `
<div class="form-grid form-grid-2">
  <div class="form-group full">
    <label class="form-label">Nombre *</label>
    <input class="form-control" id="rt-name" value="${r?.name || ''}" placeholder="Ej: Ret. IIBB Buenos Aires">
  </div>
  <div class="form-group">
    <label class="form-label">Tipo *</label>
    <input class="form-control" id="rt-type" list="rt-type-list" value="${r?.type || ''}" placeholder="IIBB, Ganancias, IVA...">
    <datalist id="rt-type-list">
      <option value="IIBB"><option value="Ganancias"><option value="IVA">
      <option value="Fondo Reparo"><option value="Sello"><option value="Municipal">
    </datalist>
  </div>
  <div class="form-group">
    <label class="form-label">Tasa (%) *</label>
    <input class="form-control" id="rt-rate" type="number" min="0" max="100" step="0.01" value="${r?.rate || ''}">
  </div>
  <div class="form-group">
    <label class="form-label">Base de cálculo</label>
    <select class="form-control" id="rt-base">
      <option value="neto"  ${(r?.base||_retDefaultBase(r?.type))==='neto'?'selected':''}>Neto (sin IVA) — ej. Ganancias</option>
      <option value="bruto" ${(r?.base||_retDefaultBase(r?.type))==='bruto'?'selected':''}>Bruto (con IVA)</option>
      <option value="iva"   ${(r?.base||_retDefaultBase(r?.type))==='iva'?'selected':''}>Sobre el IVA — ej. Ret. IVA</option>
    </select>
  </div>
  <div class="form-group">
    <label class="form-label">Mínimo no imponible <small style="font-weight:400;color:var(--text-muted)">(monto no sujeto)</small></label>
    <input class="form-control" id="rt-min" type="number" min="0" step="0.01" value="${r?.min_amount != null ? r.min_amount : ''}" placeholder="0">
  </div>
  <div class="form-group">
    <label class="form-label">Aplica a</label>
    <select class="form-control" id="rt-applies">
      <option value="payment" ${r?.applies_to==='payment'||!r?'selected':''}>Pago a proveedor</option>
      <option value="certificate" ${r?.applies_to==='certificate'?'selected':''}>Certificación</option>
      <option value="invoice" ${r?.applies_to==='invoice'?'selected':''}>Factura</option>
    </select>
  </div>
  <div class="form-group">
    <label class="form-label">Estado</label>
    <select class="form-control" id="rt-active">
      <option value="true" ${r?.active!==false?'selected':''}>Activa</option>
      <option value="false" ${r?.active===false?'selected':''}>Inactiva</option>
    </select>
  </div>
  <div class="form-group">
    <label class="form-label">Cód. Impuesto AFIP <small style="font-weight:400;color:var(--text-muted)">(para SICORE)</small></label>
    <input class="form-control" id="rt-cod-imp" list="rt-cod-imp-list" value="${r?.codigo_impuesto || ''}" placeholder="Ej: 217">
    <datalist id="rt-cod-imp-list">
      <option value="217" label="217 — Ganancias">
      <option value="767" label="767 — IVA">
      <option value="219" label="219 — IIBB">
      <option value="221" label="221 — Sellos">
    </datalist>
  </div>
  <div class="form-group">
    <label class="form-label">Cód. Régimen AFIP <small style="font-weight:400;color:var(--text-muted)">(para SICORE)</small></label>
    <input class="form-control" id="rt-cod-reg" list="rt-cod-reg-list" value="${r?.codigo_regimen || ''}" placeholder="Ej: 110">
    <datalist id="rt-cod-reg-list">
      <option value="070" label="070 — Honorarios y compensaciones">
      <option value="110" label="110 — Locaciones de obra y servicios">
      <option value="194" label="194 — Operaciones con bolsas y mercados">
      <option value="217" label="217 — Construcción (Ganancias)">
      <option value="461" label="461 — Transporte de carga">
      <option value="767" label="767 — IVA ret. prov. de servicios">
    </datalist>
  </div>
</div>
`, '', `
<button class="btn btn-secondary" onclick="closeModal()">Cancelar</button>
<button class="btn btn-primary" onclick="saveRetention('${id||''}')"><i class="fas fa-save"></i> Guardar</button>
`);
}

function saveRetention(id) {
  const name = document.getElementById('rt-name').value.trim();
  const type = document.getElementById('rt-type').value.trim();
  const rate = parseFloat(document.getElementById('rt-rate').value);
  if (!name || !type || isNaN(rate)) { toast('Nombre, tipo y tasa son obligatorios', 'error'); return; }

  const data = {
    name, type, rate,
    base: (document.getElementById('rt-base')?.value || _retDefaultBase(type)),
    min_amount: parseFloat(document.getElementById('rt-min')?.value) || 0,
    applies_to: document.getElementById('rt-applies').value,
    active: document.getElementById('rt-active').value === 'true',
    codigo_impuesto: (document.getElementById('rt-cod-imp')?.value || '').trim() || _siCodImpuesto(name),
    codigo_regimen:  (document.getElementById('rt-cod-reg')?.value || '').trim(),
  };

  if (id) { DB.update('retentions', id, data); toast('Retención actualizada', 'success'); }
  else { DB.insert('retentions', data); toast('Retención creada', 'success'); }
  closeModal();
  renderRetenciones();
}

function toggleRetention(id, active) {
  DB.update('retentions', id, { active });
  toast(`Retención ${active ? 'activada' : 'desactivada'}`, active ? 'success' : 'warning');
  renderRetenciones();
}

function deleteRetention(id) {
  confirmDialog('¿Eliminar esta regla de retención?', () => {
    DB.remove('retentions', id);
    toast('Retención eliminada', 'warning');
    renderRetenciones();
  });
}
