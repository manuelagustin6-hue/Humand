/* ===== COMPRAS ===== */
// Helper de tarjeta KPI (bento) reutilizable en las vistas de Compras.
function _cmpKpi(ico, fa, num, lbl, tag, dir) {
  return '<div class="kpi-card"><div class="kpi-top"><div class="kpi-ico ' + ico + '"><i class="fas ' + fa + '"></i></div>' +
    (tag ? '<span class="kpi-tag ' + (dir||'') + '">' + tag + '</span>' : '') + '</div>' +
    '<div class="kpi-body"><div class="kpi-lbl">' + lbl + '</div><div class="kpi-num">' + num + '</div></div></div>';
}
function renderCompras() {
  document.getElementById('content').innerHTML = `
<div class="page-header">
  <div>
    <div class="page-eyebrow"><i class="fas fa-cart-shopping" style="font-size:14px"></i> Abastecimiento</div>
    <div class="page-title">Compras</div>
    <div class="page-subtitle">Pedidos de materiales, órdenes de compra y facturas de proveedores</div>
  </div>
  <div class="page-actions">
    <button class="btn btn-secondary" onclick="openSupplierForm()"><i class="fas fa-truck"></i> Nuevo Proveedor</button>
    <button class="btn btn-secondary" onclick="openPOForm()"><i class="fas fa-file-alt"></i> Nueva OC</button>
    <button class="btn btn-secondary" onclick="openSIForm()"><i class="fas fa-file-invoice"></i> Nueva Factura</button>
    <button class="btn btn-primary" onclick="openRequisitionForm()"><i class="fas fa-plus"></i> Nuevo Pedido</button>
  </div>
</div>

<div id="compras-tabs">
  <div class="tabs">
    <button class="tab-btn" data-tab="tab-pedidos">Pedidos de Materiales</button>
    <button class="tab-btn" data-tab="tab-oc">Órdenes de Compra</button>
    <button class="tab-btn" data-tab="tab-facturas">Facturas Proveedor</button>
    <button class="tab-btn" data-tab="tab-suppliers">Proveedores</button>
  </div>
  <div id="tab-pedidos" class="tab-content">
    ${renderRequisitionsTab()}
  </div>
  <div id="tab-oc" class="tab-content">
    ${renderPOTable()}
  </div>
  <div id="tab-facturas" class="tab-content">
    ${renderSupplierInvoicesTab()}
  </div>
  <div id="tab-suppliers" class="tab-content">
    ${renderSuppliersTable()}
  </div>
</div>
  `;
  initTabs('compras-tabs');
}

// ==== STANDALONE PAGE RENDERS (for sidebar navigation) ====

function renderPedidos() {
  if (typeof renderOrdenesPedido === 'function') { renderOrdenesPedido(); return; }
  document.getElementById('content').innerHTML = '<div class="empty-state"><i class="fas fa-list-check"></i><p>Módulo cargando...</p></div>';
}

function renderOrdenesCompra() {
  document.getElementById('content').innerHTML = `
<div class="page-header">
  <div>
    <div class="page-eyebrow"><i class="fas fa-file-alt" style="font-size:14px"></i> Abastecimiento</div>
    <div class="page-title">Órdenes de Compra</div>
    <div class="page-subtitle">Órdenes de compra emitidas a proveedores</div>
  </div>
  <div class="page-actions">
    <button class="btn btn-secondary" onclick="openSupplierForm()"><i class="fas fa-truck"></i> Proveedor</button>
    <button class="btn btn-primary" onclick="openPOForm()"><i class="fas fa-plus"></i> Nueva OC</button>
  </div>
</div>
<div id="oc-page-content">
  ${renderPOTable()}
</div>`;
}

function _refreshCurrentComprasView() {
  var mod = window.APP_STATE && window.APP_STATE.currentModule;
  if (mod === 'central_prov' && typeof renderCentralProveedores === 'function') renderCentralProveedores();
  else if (mod === 'pedidos' && typeof renderOrdenesPedido === 'function') renderOrdenesPedido();
  else if (mod === 'pedidos') renderPedidos();
  else if (mod === 'ordenes_compra') renderOrdenesCompra();
  else renderCompras();
}

// ==== REQUISITIONS (PEDIDOS DE MATERIALES) ====

function renderRequisitionsTab() {
  const reqs = DB.getAll('purchaseRequisitions');
  const projects = DB.getAll('projects');

  const pending = reqs.filter(r => r.status === 'submitted').length;
  const approved = reqs.filter(r => r.status === 'approved').length;
  const converted = reqs.filter(r => r.status === 'converted').length;
  const totalAmt = reqs.reduce((s, r) => s + (r.total || 0), 0);

  return `
<div class="kpi-grid" style="grid-template-columns:repeat(4,1fr);margin-bottom:16px">
  ${_cmpKpi('blue','fa-clipboard-list', reqs.length, 'Total Pedidos', '')}
  ${_cmpKpi('yellow','fa-clock', pending, 'Pendientes Aprobación', pending>0?'a revisar':'', pending>0?'down':'')}
  ${_cmpKpi('green','fa-check-circle', approved, 'Aprobados', '', 'up')}
  ${_cmpKpi('cyan','fa-exchange-alt', fmtMoney(totalAmt), 'Monto Total Est.', '')}
</div>
<div class="filter-bar">
  <div class="search-input-wrap">
    <i class="fas fa-search"></i>
    <input type="text" placeholder="Buscar pedido, proyecto, solicitante..." oninput="filterRequisitions(this.value)">
  </div>
  <select class="form-control" style="width:170px" onchange="filterRequisitions(undefined, this.value)">
    <option value="">Todos los estados</option>
    <option value="draft">Borrador</option>
    <option value="submitted">Enviado</option>
    <option value="approved">Aprobado</option>
    <option value="rejected">Rechazado</option>
    <option value="converted">Convertido a OC</option>
  </select>
  <select class="form-control" style="width:130px" onchange="filterRequisitions(undefined, undefined, this.value)">
    <option value="">Toda prioridad</option>
    <option value="normal">Normal</option>
    <option value="urgent">Urgente</option>
    <option value="critical">Crítico</option>
  </select>
  <button class="btn btn-secondary" onclick="exportRequisitions()"><i class="fas fa-download"></i> Exportar</button>
</div>
<div class="card">
  <div class="card-body" style="padding:0">
    <div class="table-wrap" id="req-table-wrap">
      ${buildRequisitionRows(reqs, projects)}
    </div>
  </div>
</div>`;
}

function reqPriorityBadge(priority) {
  const map = { normal: ['badge-gray','Normal'], urgent: ['badge-yellow','Urgente'], critical: ['badge-red','Crítico'] };
  const [cls, label] = map[priority] || ['badge-gray', priority];
  return `<span class="badge ${cls}">${label}</span>`;
}

function buildRequisitionRows(reqs, projects) {
  if (!reqs.length) return `<div class="empty-state"><i class="fas fa-clipboard-list"></i><p>No hay pedidos de materiales</p></div>`;
  return `<table class="rcard"><thead><tr>
    <th>Número</th><th>Proyecto</th><th>Solicitado por</th><th>Prioridad</th><th>Fecha Nec.</th><th>Total Est.</th><th>Estado</th><th>Acciones</th>
  </tr></thead>
  <tbody>
  ${reqs.map(req => {
    const proj = projects.find(p => p.id === req.project_id);
    return `<tr>
      <td><strong>${req.number}</strong></td>
      <td>${proj ? proj.name : '-'}</td>
      <td style="font-size:12px">${req.requested_by || '-'}</td>
      <td>${reqPriorityBadge(req.priority)}</td>
      <td>${fmtDate(req.required_date)}</td>
      <td class="number-cell"><strong>${fmtMoney(req.total || 0)}</strong></td>
      <td>${statusBadge(req.status)}</td>
      <td><div class="table-actions">
        <button class="btn-ghost btn btn-sm" title="Ver detalle" onclick="viewRequisition('${req.id}')"><i class="fas fa-eye"></i></button>
        ${req.status === 'draft' ? `
          <button class="btn-ghost btn btn-sm" title="Editar" onclick="openRequisitionForm('${req.id}')"><i class="fas fa-edit"></i></button>
          <button class="btn btn-sm btn-primary" onclick="submitRequisition('${req.id}')"><i class="fas fa-paper-plane"></i> Enviar</button>
        ` : ''}
        ${req.status === 'submitted' ? `
          <button class="btn btn-sm btn-secondary" onclick="navigate('aprobaciones')" title="Ir al módulo de Aprobaciones"><i class="fas fa-check-double"></i> Ver Aprobación</button>
        ` : ''}
        ${req.status === 'approved' ? `
          <button class="btn btn-sm btn-primary" onclick="convertRequisitionToOC('${req.id}')"><i class="fas fa-file-alt"></i> Generar OC</button>
        ` : ''}
        ${['draft', 'rejected'].includes(req.status) ? `
          <button class="btn-ghost btn btn-sm danger" onclick="deleteRequisition('${req.id}')"><i class="fas fa-trash"></i></button>
        ` : ''}
      </div></td>
    </tr>`;
  }).join('')}
  </tbody></table>`;
}

window._reqFilters = { q: '', status: '', priority: '' };
function filterRequisitions(q, status, priority) {
  if (q !== undefined) window._reqFilters.q = q.toLowerCase();
  if (status !== undefined) window._reqFilters.status = status;
  if (priority !== undefined) window._reqFilters.priority = priority;
  let reqs = DB.getAll('purchaseRequisitions');
  const projects = DB.getAll('projects');
  const f = window._reqFilters;
  if (f.q) reqs = reqs.filter(r => {
    const proj = projects.find(p => p.id === r.project_id);
    return r.number.toLowerCase().includes(f.q)
      || (r.requested_by || '').toLowerCase().includes(f.q)
      || (proj && proj.name.toLowerCase().includes(f.q));
  });
  if (f.status) reqs = reqs.filter(r => r.status === f.status);
  if (f.priority) reqs = reqs.filter(r => r.priority === f.priority);
  const wrap = document.getElementById('req-table-wrap');
  if (wrap) wrap.innerHTML = buildRequisitionRows(reqs, projects);
}

function viewRequisition(id) {
  const req = DB.getById('purchaseRequisitions', id);
  const proj = DB.getById('projects', req.project_id);
  const linkedPO = req.po_id ? DB.getById('purchaseOrders', req.po_id) : null;

  openModal(`Pedido ${req.number}`, `
<div style="display:grid;grid-template-columns:1fr 1fr;gap:16px;margin-bottom:16px">
  <div>
    <div class="form-label">Proyecto</div><p>${proj?.name || '-'}</p>
    <div class="form-label mt-1">Solicitado por</div><p>${req.requested_by || '-'}</p>
    <div class="form-label mt-1">Prioridad</div><p>${reqPriorityBadge(req.priority)}</p>
  </div>
  <div>
    <div class="form-label">Fecha de Necesidad</div><p>${fmtDate(req.required_date)}</p>
    <div class="form-label mt-1">Estado</div><p>${statusBadge(req.status)}</p>
    ${req.approved_by ? `<div class="form-label mt-1">Aprobado por</div><p>${req.approved_by} — ${fmtDate(req.approved_date)}</p>` : ''}
    ${req.rejection_reason ? `<div class="form-label mt-1">Motivo rechazo</div><p class="text-danger">${req.rejection_reason}</p>` : ''}
    ${linkedPO ? `<div class="form-label mt-1">OC Generada</div><p style="color:var(--primary);font-weight:600">${linkedPO.number}</p>` : ''}
  </div>
</div>
${req.notes ? `<div style="margin-bottom:12px;padding:10px;background:var(--bg);border-radius:6px;font-size:13px"><strong>Notas:</strong> ${req.notes}</div>` : ''}
<div class="table-wrap">
<table><thead><tr>
  <th>Descripción</th><th>Rubro</th><th>Unidad</th>
  <th class="text-right">Cantidad</th><th class="text-right">P.Est. Unit.</th><th class="text-right">Total Est.</th>
</tr></thead>
<tbody>
${(req.items || []).map(it => `<tr>
  <td>${it.description}</td>
  <td style="font-size:11px;color:var(--text-muted)">${it.rubro || '-'}</td>
  <td>${it.unit}</td>
  <td class="number-cell text-right">${fmtNum(it.quantity)}</td>
  <td class="number-cell text-right">${fmtMoney(it.unit_price)}</td>
  <td class="number-cell text-right"><strong>${fmtMoney(it.total)}</strong></td>
</tr>`).join('')}
<tr class="total-row">
  <td colspan="5" class="text-right"><strong>TOTAL ESTIMADO</strong></td>
  <td class="number-cell text-right"><strong>${fmtMoney(req.total || 0)}</strong></td>
</tr>
</tbody></table>
</div>
`, 'modal-lg', `
<button class="btn btn-secondary" onclick="closeModal()">Cerrar</button>
${req.status === 'draft' ? `<button class="btn btn-secondary" onclick="closeModal(); openRequisitionForm('${req.id}')"><i class="fas fa-edit"></i> Editar</button><button class="btn btn-primary" onclick="closeModal(); submitRequisition('${req.id}')"><i class="fas fa-paper-plane"></i> Enviar</button>` : ''}
${req.status === 'submitted' ? `
  <button class="btn btn-secondary" onclick="closeModal(); navigate('aprobaciones')"><i class="fas fa-check-double"></i> Ver en Aprobaciones</button>
` : ''}
${req.status === 'approved' ? `<button class="btn btn-primary" onclick="closeModal(); convertRequisitionToOC('${req.id}')"><i class="fas fa-file-alt"></i> Generar OC</button>` : ''}
<button class="btn btn-secondary" onclick="window.print()"><i class="fas fa-print"></i> Imprimir</button>
`);
}

// ---- REQUISITION FORM ----
function openRequisitionForm(id = null) {
  const req = id ? DB.getById('purchaseRequisitions', id) : null;
  const projects = DB.getAll('projects');
  const rubros = DB.getAll('rubros');
  const _yrOP = new Date().getFullYear();
  const nextNum = `OP-${_yrOP}-${String(nextDocSeq(DB.getAll('purchaseRequisitions'),'number','OP-'+_yrOP)).padStart(3, '0')}`;
  const items = req?.items || [{ description: '', rubro: '', unit: 'un', quantity: 1, unit_price: 0, total: 0 }];
  const rubroOpts = rubros.map(r => `<option value="${r.name}">${r.code} — ${r.name}</option>`).join('');

  openModal(req ? 'Editar Pedido' : 'Nuevo Pedido de Materiales', `
<div class="form-grid form-grid-2">
  <div class="form-group">
    <label class="form-label">Número</label>
    <input class="form-control" id="req-num" value="${req?.number || nextNum}">
  </div>
  <div class="form-group">
    <label class="form-label">Prioridad</label>
    <select class="form-control" id="req-priority">
      <option value="normal" ${!req || req.priority === 'normal' ? 'selected' : ''}>Normal</option>
      <option value="urgent" ${req?.priority === 'urgent' ? 'selected' : ''}>Urgente</option>
      <option value="critical" ${req?.priority === 'critical' ? 'selected' : ''}>Crítico</option>
    </select>
  </div>
  <div class="form-group">
    <label class="form-label">Proyecto *</label>
    <select class="form-control" id="req-project">
      <option value="">Seleccionar...</option>
      ${projects.map(p => `<option value="${p.id}" ${req?.project_id === p.id ? 'selected' : ''}>${p.name}</option>`).join('')}
    </select>
  </div>
  <div class="form-group">
    <label class="form-label">Fecha de Necesidad *</label>
    <input class="form-control" id="req-date" type="date" value="${req?.required_date || addDays(todayStr(), 7)}">
  </div>
  <div class="form-group">
    <label class="form-label">Solicitado por</label>
    <input class="form-control" id="req-by" value="${req?.requested_by || ''}">
  </div>
  <div class="form-group">
    <label class="form-label">Notas</label>
    <input class="form-control" id="req-notes" value="${req?.notes || ''}">
  </div>
</div>

<div class="divider"></div>
<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px">
  <strong style="font-size:13px">Ítems Solicitados</strong>
  <button class="btn btn-sm btn-secondary" onclick="addReqItem()"><i class="fas fa-plus"></i> Agregar ítem</button>
</div>
<div id="req-items">
  <div style="display:grid;grid-template-columns:2.5fr 1.5fr 70px 80px 110px 110px 34px;gap:5px;margin-bottom:4px;font-size:10px;font-weight:600;color:var(--text-muted)">
    <span>Descripción</span><span>Rubro</span><span>Unidad</span><span>Cant.</span><span>P.Est.Unit.</span><span>Total Est.</span><span></span>
  </div>
  ${items.map((it, i) => reqItemRow(it, i, rubroOpts)).join('')}
</div>
<div class="divider"></div>
<div id="req-totals" style="text-align:right;font-size:13px">
  ${calcReqTotalsHtml(items)}
</div>
`, 'modal-lg', `
<button class="btn btn-secondary" onclick="closeModal()">Cancelar</button>
<button class="btn btn-primary" onclick="saveRequisition('${id || ''}')"><i class="fas fa-save"></i> Guardar</button>
`);
  window._reqItems = [...items];
}

function reqItemRow(it, i, rubroOpts) {
  const ro = rubroOpts || DB.getAll('rubros').map(r => `<option value="${r.name}">${r.code} — ${r.name}</option>`).join('');
  return `<div id="reqitem-row-${i}" style="display:grid;grid-template-columns:2.5fr 1.5fr 70px 80px 110px 110px 34px;gap:5px;margin-bottom:6px;align-items:center">
    <input class="form-control" style="font-size:12px" placeholder="Descripción del material" value="${it.description || ''}" oninput="updateReqItem(${i},'description',this.value)">
    <select class="form-control" style="font-size:11px" onchange="updateReqItem(${i},'rubro',this.value)">
      <option value="">Sin rubro</option>${ro}
    </select>
    <input class="form-control" style="font-size:12px" value="${it.unit || 'un'}" oninput="updateReqItem(${i},'unit',this.value)">
    <input class="form-control" style="font-size:12px" type="number" min="0" value="${it.quantity || 1}" oninput="updateReqItem(${i},'quantity',+this.value)">
    <input class="form-control" style="font-size:12px" type="number" min="0" value="${it.unit_price || 0}" placeholder="0" oninput="updateReqItem(${i},'unit_price',+this.value)">
    <input class="form-control" style="font-size:12px;background:#f8fafc" readonly value="${fmtMoney(it.total || 0)}" id="reqitem-total-${i}">
    <button class="btn-ghost btn danger" onclick="removeReqItem(${i})"><i class="fas fa-times"></i></button>
  </div>`;
}

window._reqItems = [];
function addReqItem() {
  window._reqItems.push({ description: '', rubro: '', unit: 'un', quantity: 1, unit_price: 0, total: 0 });
  const i = window._reqItems.length - 1;
  const cont = document.getElementById('req-items');
  const ro = DB.getAll('rubros').map(r => `<option value="${r.name}">${r.code} — ${r.name}</option>`).join('');
  const div = document.createElement('div');
  div.innerHTML = reqItemRow({ description: '', rubro: '', unit: 'un', quantity: 1, unit_price: 0, total: 0 }, i, ro);
  cont.appendChild(div.firstElementChild);
}

function updateReqItem(i, field, val) {
  if (!window._reqItems[i]) window._reqItems[i] = { description: '', rubro: '', unit: 'un', quantity: 1, unit_price: 0, total: 0 };
  window._reqItems[i][field] = val;
  window._reqItems[i].total = (window._reqItems[i].quantity || 0) * (window._reqItems[i].unit_price || 0);
  const totEl = document.getElementById(`reqitem-total-${i}`);
  if (totEl) totEl.value = fmtMoney(window._reqItems[i].total);
  document.getElementById('req-totals').innerHTML = calcReqTotalsHtml(window._reqItems.filter(Boolean));
}

function removeReqItem(i) {
  const row = document.getElementById(`reqitem-row-${i}`);
  if (row) row.remove();
  window._reqItems[i] = null;
  document.getElementById('req-totals').innerHTML = calcReqTotalsHtml(window._reqItems.filter(Boolean));
}

function calcReqTotalsHtml(items) {
  const valid = items.filter(Boolean);
  const total = valid.reduce((s, it) => s + (it.total || 0), 0);
  return `<span>Ítems: <strong>${valid.length}</strong> &nbsp;|&nbsp; TOTAL ESTIMADO: <strong style="font-size:15px;color:var(--primary)">${fmtMoney(total)}</strong></span>`;
}

function saveRequisition(id) {
  const projectId = document.getElementById('req-project').value;
  if (!projectId) { toast('El proyecto es obligatorio', 'error'); return; }

  const items = window._reqItems.filter(Boolean).filter(it => it.description);
  if (!items.length) {
    document.querySelectorAll('[id^="reqitem-row-"]').forEach(row => {
      const inputs = row.querySelectorAll('input');
      const selects = row.querySelectorAll('select');
      if (inputs[0]?.value) items.push({
        description: inputs[0].value,
        rubro: selects[0]?.value || '',
        unit: inputs[1]?.value || 'un',
        quantity: +inputs[2]?.value || 1,
        unit_price: +inputs[3]?.value || 0,
        total: (+inputs[2]?.value || 1) * (+inputs[3]?.value || 0),
      });
    });
  }
  if (!items.length) { toast('Agregá al menos un ítem', 'error'); return; }

  const total = items.reduce((s, it) => s + (it.total || 0), 0);
  const data = {
    number: document.getElementById('req-num').value,
    project_id: projectId,
    priority: document.getElementById('req-priority').value,
    required_date: document.getElementById('req-date').value,
    requested_by: document.getElementById('req-by').value.trim(),
    notes: document.getElementById('req-notes').value.trim(),
    status: id ? (DB.getById('purchaseRequisitions', id)?.status || 'draft') : 'draft',
    items,
    total,
  };

  if (id) { DB.update('purchaseRequisitions', id, data); toast('Pedido actualizado', 'success'); }
  else { DB.insert('purchaseRequisitions', data); toast('Pedido creado', 'success'); }

  window._reqItems = [];
  closeModal();
  _refreshCurrentComprasView();
}

// ---- WORKFLOW ACTIONS ----
function submitRequisition(id) {
  confirmDialog('¿Enviar el pedido para aprobación?', () => {
    DB.update('purchaseRequisitions', id, { submitted_date: todayStr() });
    submitForApproval('purchase_requisition', id);
    _refreshCurrentComprasView();
  });
}

function approveRequisition(id) {
  const inst = getApprovalInstance('purchase_requisition', id);
  if (inst && inst.status === 'pending') {
    navigate('aprobaciones');
    return;
  }
  navigate('aprobaciones');
}

function openRejectRequisition(id) {
  openModal('Rechazar Pedido', `
<div class="form-group">
  <label class="form-label">Motivo del rechazo *</label>
  <textarea class="form-control" id="reject-reason" rows="3" placeholder="Indicá el motivo del rechazo..."></textarea>
</div>
`, '', `
<button class="btn btn-secondary" onclick="closeModal()">Cancelar</button>
<button class="btn btn-danger" onclick="rejectRequisition('${id}')"><i class="fas fa-times"></i> Rechazar</button>
`);
}

function rejectRequisition(id) {
  const reason = document.getElementById('reject-reason').value.trim();
  if (!reason) { toast('El motivo del rechazo es obligatorio', 'error'); return; }
  DB.update('purchaseRequisitions', id, {
    status: 'rejected',
    rejection_reason: reason,
    rejected_date: todayStr(),
  });
  toast('Pedido rechazado', 'warning');
  closeModal();
  _refreshCurrentComprasView();
}

function convertRequisitionToOC(reqId) {
  const req = DB.getById('purchaseRequisitions', reqId);
  if (!req) return;
  const suppliers = DB.getAll('suppliers').filter(s => s.status === 'active');

  openModal('Convertir Pedido a Orden de Compra', `
<p style="margin-bottom:14px;font-size:13px;padding:10px;background:var(--bg);border-radius:6px">
  <strong>${req.number}</strong> — ${req.items?.length || 0} ítems — Total estimado: <strong>${fmtMoney(req.total || 0)}</strong>
</p>
<div class="form-grid form-grid-2">
  <div class="form-group">
    <label class="form-label">Proveedor *</label>
    <select class="form-control" id="req-conv-supplier">
      <option value="">Seleccionar proveedor...</option>
      ${suppliers.map(s => `<option value="${s.id}">${s.name}</option>`).join('')}
    </select>
  </div>
  <div class="form-group">
    <label class="form-label">Fecha de Entrega Estimada</label>
    <input class="form-control" type="date" id="req-conv-date" value="${req.required_date || addDays(todayStr(), 15)}">
  </div>
</div>
`, '', `
<button class="btn btn-secondary" onclick="closeModal()">Cancelar</button>
<button class="btn btn-primary" onclick="doConvertToOC('${reqId}')"><i class="fas fa-file-alt"></i> Crear OC</button>
`);
}

function doConvertToOC(reqId) {
  const req = DB.getById('purchaseRequisitions', reqId);
  const supplierId = document.getElementById('req-conv-supplier').value;
  const expectedDate = document.getElementById('req-conv-date').value;
  if (!supplierId) { toast('Seleccioná un proveedor', 'error'); return; }

  const allRubros = DB.getAll('rubros');
  const items = (req.items || []).map(it => ({
    description: it.description,
    unit: it.unit,
    quantity: it.quantity,
    unit_price: it.unit_price,
    total: it.total,
    rubro_id: (allRubros.find(r => r.name === it.rubro || r.id === it.rubro_id) || {}).id || '',
  }));
  const subtotal = items.reduce((s, it) => s + (it.total || 0), 0);
  const tax = subtotal * _defIvaRate() / 100;
  const _yrOC = new Date().getFullYear();
  const nextNum = `OC-${_yrOC}-${String(nextDocSeq(DB.getAll('purchaseOrders'),'number','OC-'+_yrOC)).padStart(3, '0')}`;

  const po = DB.insert('purchaseOrders', {
    number: nextNum,
    project_id: req.project_id,
    supplier_id: supplierId,
    req_id: reqId,         // link back to purchase requisition (used in approval conditions)
    status: 'draft',
    date: todayStr(),
    expected_date: expectedDate,
    notes: `Generada desde pedido ${req.number}`,
    items,
    subtotal,
    tax,
    total: subtotal + tax,
  });

  DB.update('purchaseRequisitions', reqId, { status: 'converted', po_id: po.id });

  // Auto-submit PO for approval if a workflow is configured
  const poDoc = DB.getById('purchaseOrders', po.id);
  if (poDoc && apprGetWorkflow('purchase_order', poDoc)) {
    submitForApproval('purchase_order', po.id);
    toast(`OC ${nextNum} creada y enviada a aprobación`, 'success');
  } else {
    toast(`OC ${nextNum} creada correctamente`, 'success');
  }
  closeModal();
  _refreshCurrentComprasView();
}

function deleteRequisition(id) {
  confirmDialog('¿Eliminar este pedido?', () => {
    DB.remove('purchaseRequisitions', id);
    toast('Pedido eliminado', 'warning');
    _refreshCurrentComprasView();
  });
}

function exportRequisitions() {
  const reqs = DB.getAll('purchaseRequisitions');
  const projects = DB.getAll('projects');
  exportXLSX('pedidos_materiales.xlsx',
    ['Número', 'Proyecto', 'Solicitado por', 'Prioridad', 'Fecha Necesidad', 'Total Est.', 'Estado'],
    reqs.map(r => [
      r.number,
      projects.find(p => p.id === r.project_id)?.name || '',
      r.requested_by || '',
      r.priority,
      r.required_date,
      r.total || 0,
      r.status,
    ])
  );
}

// ---- PURCHASE ORDERS ----
window._poCompany = window._poCompany || '';   // filtro razón social ('' = todas)
function _poCur(po) { return (po && (po.currency || po._company_currency)) || (typeof _activeCurrency === 'function' ? _activeCurrency() : 'ARS'); }
function _poScopedPOs() {
  var pos = filterByActiveProject((typeof DB.getAllConsolidated === 'function') ? DB.getAllConsolidated('purchaseOrders') : DB.getAll('purchaseOrders'));
  if (window._poCompany) pos = pos.filter(function(p){ return p._company_id === window._poCompany; });
  return pos;
}
function _poCompanyOptions() {
  return '<option value="">Todas las razones sociales</option>' +
    (DB.getAllCompanies() || []).map(function(c){ return '<option value="'+c.id+'"'+(window._poCompany===c.id?' selected':'')+'>'+escapeHtml(c.legalName||c.name)+'</option>'; }).join('');
}
function compSetCompany(id) {
  window._poCompany = id || '';
  if (id) { DB.setCompany(id); if (window.APP_STATE) window.APP_STATE.activeCompany = id; }
  renderCompras();
}
function _poEnsureCompany(id) {
  if (DB.getById('purchaseOrders', id)) return true;
  var found = (typeof DB.getAllConsolidated === 'function' ? DB.getAllConsolidated('purchaseOrders') : []).find(function(p){ return p.id === id; });
  if (found && found._company_id && found._company_id !== DB._companyId) {
    DB.setCompany(found._company_id); if (window.APP_STATE) window.APP_STATE.activeCompany = found._company_id; return true;
  }
  return !!found;
}

function renderPOTable() {
  if (typeof DB.ensureAllCompaniesLoaded === 'function' && !window._poLoadedAll) {
    window._poLoadedAll = true;
    DB.ensureAllCompaniesLoaded().then(function(ok){ if (ok) { try { renderCompras(); } catch(e) {} } });
  }
  const pos = _poScopedPOs();
  const projects = (typeof DB.getAllProjectsConsolidated === 'function') ? DB.getAllProjectsConsolidated() : DB.getAll('projects');
  const suppliers = (typeof DB.getAllConsolidated === 'function') ? DB.getAllConsolidated('suppliers') : DB.getAll('suppliers');
  const _multiCur = !window._poCompany && Object.keys(pos.reduce(function(m,p){ m[_poCur(p)]=1; return m; }, {})).length > 1;

  const totalPending = pos.filter(p => ['draft','sent'].includes(p.status)).reduce((s,p) => s+p.total, 0);
  const totalReceived = pos.filter(p => p.status === 'received').reduce((s,p) => s+p.total, 0);

  return `
<div style="display:flex;align-items:center;gap:8px;margin-bottom:10px">
  <i class="fas fa-city" style="color:var(--primary)"></i><span style="font-size:12px;font-weight:600;color:var(--text-muted)">Razón Social</span>
  <select class="form-control" style="width:230px" onchange="compSetCompany(this.value)">${_poCompanyOptions()}</select>
  ${_multiCur ? '<span style="font-size:11px;color:var(--warning)"><i class="fas fa-triangle-exclamation"></i> Montos en varias monedas — ver cada OC</span>' : ''}
</div>

<div class="kpi-grid" style="grid-template-columns:repeat(4,1fr);margin-bottom:16px">
  ${_cmpKpi('blue','fa-file-alt', pos.length, 'OC Totales', '')}
  ${_cmpKpi('yellow','fa-clock', pos.filter(p=>p.status==='sent').length, 'Enviadas', '')}
  ${_cmpKpi('green','fa-check', fmtMoney(totalReceived), 'Total Recibido', '', 'up')}
  ${_cmpKpi('red','fa-hourglass', fmtMoney(totalPending), 'Pendiente Recepción', '')}
</div>
<div class="filter-bar">
  <div class="search-input-wrap">
    <i class="fas fa-search"></i>
    <input type="text" placeholder="Buscar OC, proveedor..." oninput="filterPOs(this.value)">
  </div>
  <select class="form-control" style="width:140px" onchange="filterPOs(undefined, this.value)">
    <option value="">Todos los estados</option>
    <option value="draft">Borrador</option>
    <option value="sent">Enviada</option>
    <option value="received">Recibida</option>
    <option value="cancelled">Cancelada</option>
  </select>
  <button class="btn btn-secondary" onclick="exportPOs()"><i class="fas fa-download"></i> Exportar</button>
</div>
<div class="card">
  <div class="card-body" style="padding:0">
    <div class="table-wrap" id="po-table-wrap">
      ${buildPORows(pos, projects, suppliers)}
    </div>
  </div>
</div>`;
}

function buildPORows(pos, projects, suppliers) {
  if (!pos.length) return `<div class="empty-state"><i class="fas fa-shopping-cart"></i><p>No hay órdenes de compra</p></div>`;
  const _showRS = !window._poCompany;
  return `<table class="rcard"><thead><tr>
    <th>Número</th>${_showRS ? '<th>Razón Social</th>' : ''}<th>Proyecto</th><th>Proveedor</th><th>Fecha</th><th>Entrega Est.</th><th>Total</th><th>Estado</th><th>Acciones</th>
  </tr></thead>
  <tbody>
  ${pos.map(po => {
    const proj = projects.find(p => p.id === po.project_id);
    const sup = suppliers.find(s => s.id === po.supplier_id);
    const srcReq = po.req_id ? DB.getById('purchaseRequisitions', po.req_id) : null;
    return `<tr>
      <td><strong>${po.number}</strong>${srcReq ? `<div style="font-size:10px;color:var(--text-muted);margin-top:2px"><i class="fas fa-clipboard-list" style="font-size:9px"></i> ${srcReq.number}</div>` : ''}</td>
      ${_showRS ? `<td style="font-size:12px">${escapeHtml(po._company_name || '—')}</td>` : ''}
      <td>${proj ? escapeHtml(proj.name) : '-'}</td>
      <td>${sup ? escapeHtml(sup.name) : '-'}</td>
      <td>${fmtDate(po.date)}</td>
      <td>${fmtDate(po.expected_date)}</td>
      <td class="number-cell"><strong>${fmtMoney(po.total, _poCur(po))}</strong></td>
      <td>${statusBadge(po.status)}</td>
      <td><div class="table-actions">
        <button class="btn-ghost btn btn-sm" onclick="viewPO('${po.id}')"><i class="fas fa-eye"></i></button>
        <button class="btn-ghost btn btn-sm" onclick="openPOForm('${po.id}')"><i class="fas fa-edit"></i></button>
        ${po.status === 'sent' ? `<button class="btn btn-sm btn-success" onclick="receivePO('${po.id}')"><i class="fas fa-check"></i> Recibir</button>` : ''}
        ${po.status === 'received' && !DB.getAll('supplierInvoices').some(si => si.po_id === po.id) ? `<button class="btn btn-sm btn-primary" onclick="generateSIFromPO('${po.id}')"><i class="fas fa-file-invoice"></i> Factura</button>` : ''}
        <button class="btn-ghost btn btn-sm danger" onclick="deletePO('${po.id}')"><i class="fas fa-trash"></i></button>
      </div></td>
    </tr>`;
  }).join('')}
  </tbody></table>`;
}

window._poFilters = { q: '', status: '' };
function filterPOs(q, status) {
  if (q !== undefined) window._poFilters.q = q.toLowerCase();
  if (status !== undefined) window._poFilters.status = status;
  let pos = _poScopedPOs();
  const suppliers = (typeof DB.getAllConsolidated === 'function') ? DB.getAllConsolidated('suppliers') : DB.getAll('suppliers');
  const f = window._poFilters;
  if (f.q) pos = pos.filter(po => {
    const s = suppliers.find(s => s.id === po.supplier_id);
    return po.number.toLowerCase().includes(f.q) || (s && s.name.toLowerCase().includes(f.q));
  });
  if (f.status) pos = pos.filter(po => po.status === f.status);
  const _projs = (typeof DB.getAllProjectsConsolidated === 'function') ? DB.getAllProjectsConsolidated() : DB.getAll('projects');
  const wrap = document.getElementById('po-table-wrap');
  if (wrap) wrap.innerHTML = buildPORows(pos, _projs, suppliers);
}

function viewPO(id) {
  _poEnsureCompany(id);
  const po = DB.getById('purchaseOrders', id);
  const proj = DB.getById('projects', po.project_id);
  const sup = DB.getById('suppliers', po.supplier_id);
  const srcReq = po.req_id ? DB.getById('purchaseRequisitions', po.req_id) : null;
  openModal(`OC ${po.number}`, `
<div style="display:grid;grid-template-columns:1fr 1fr;gap:16px;margin-bottom:16px">
  <div>
    <div class="form-label">Proyecto</div><p>${proj?.name || '-'}</p>
    <div class="form-label mt-1">Proveedor</div><p>${sup?.name || '-'}</p>
    <div class="form-label mt-1">CUIT Proveedor</div><p>${sup?.cuit || '-'}</p>
    ${srcReq ? `<div class="form-label mt-1">Pedido de Origen</div><p style="color:var(--primary);font-weight:600"><i class="fas fa-clipboard-list"></i> ${srcReq.number}</p>` : ''}
  </div>
  <div>
    <div class="form-label">Fecha OC</div><p>${fmtDate(po.date)}</p>
    <div class="form-label mt-1">Entrega Estimada</div><p>${fmtDate(po.expected_date)}</p>
    <div class="form-label mt-1">Estado</div><p>${statusBadge(po.status)}</p>
  </div>
</div>
<div class="table-wrap">
<table><thead><tr><th>Descripción</th><th>Unidad</th><th>Cantidad</th><th>P. Unitario</th><th>Total</th></tr></thead>
<tbody>
${po.items.map(it => `<tr>
  <td>${it.description}</td>
  <td>${it.unit}</td>
  <td class="number-cell">${fmtNum(it.quantity)}</td>
  <td class="number-cell">${fmtMoney(it.unit_price)}</td>
  <td class="number-cell"><strong>${fmtMoney(it.total)}</strong></td>
</tr>`).join('')}
<tr class="total-row">
  <td colspan="4" class="text-right">Subtotal</td><td class="number-cell">${fmtMoney(po.subtotal)}</td>
</tr>
<tr class="total-row">
  <td colspan="4" class="text-right">IVA (21%)</td><td class="number-cell">${fmtMoney(po.tax)}</td>
</tr>
<tr class="total-row">
  <td colspan="4" class="text-right fw-bold">TOTAL</td><td class="number-cell fw-bold">${fmtMoney(po.total)}</td>
</tr>
</tbody></table>
</div>
${po.notes ? `<div class="mt-2"><strong>Notas:</strong> ${po.notes}</div>` : ''}
`, 'modal-lg',
  `<button class="btn btn-secondary" onclick="closeModal()">Cerrar</button>
   <button class="btn btn-primary" onclick="window.print()"><i class="fas fa-print"></i> Imprimir</button>`);
}

function openPOForm(id) {
  id = (id != null && id !== '') ? id : null;
  try {
  if (id) _poEnsureCompany(id);
  const po = id ? DB.getById('purchaseOrders', id) : null;
  DB.markEdit('purchaseOrders', id);   // control de concurrencia: revisión base al abrir
  const projects = DB.getAll('projects');
  const suppliers = DB.getAll('suppliers');
  const items = po ? (po.items || []) : [{ description: '', unit: 'un', quantity: 1, unit_price: 0, total: 0 }];
  const _yrOC2 = new Date().getFullYear();
  const nextNum = 'OC-' + _yrOC2 + '-' + String(nextDocSeq(DB.getAll('purchaseOrders'),'number','OC-'+_yrOC2)).padStart(3, '0');
  window._poItems = items.map(function(it) { return Object.assign({}, it); });

  const LBL = 'font-size:10px;font-weight:700;color:#94a3b8;letter-spacing:.6px;text-transform:uppercase;display:block;margin-bottom:5px';
  const FIELD = 'font-size:13px;border:1px solid #e2e8f0;border-radius:8px';
  openModal(po ? 'Editar OC' : 'Nueva Orden de Compra', `
<!-- Header fields -->
<div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:10px;padding:16px 18px;margin-bottom:14px">
  <div class="form-grid form-grid-2" style="gap:14px 20px">
    <div class="form-group">
      <label style="${LBL}">Número OC</label>
      <input class="form-control" id="po-num" value="${po?.number || nextNum}" style="${FIELD}">
    </div>
    <div class="form-group">
      <label style="${LBL}">Estado</label>
      <select class="form-control" id="po-status" style="${FIELD}">
        ${['draft','sent','received','cancelled'].map(s => `<option value="${s}" ${po?.status===s?'selected':''}>${statusBadge(s).replace(/<[^>]+>/g,'')}</option>`).join('')}
      </select>
    </div>
    <div class="form-group">
      <label style="${LBL}">Proyecto *</label>
      <select class="form-control" id="po-project" style="${FIELD}">
        <option value="">Seleccionar...</option>
        ${projects.map(p => `<option value="${p.id}" ${po?.project_id===p.id?'selected':''}>${p.name}</option>`).join('')}
      </select>
    </div>
    <div class="form-group">
      <label style="${LBL}">Proveedor *</label>
      <select class="form-control" id="po-supplier" style="${FIELD}">
        <option value="">Seleccionar...</option>
        ${suppliers.map(s => `<option value="${s.id}" ${po?.supplier_id===s.id?'selected':''}>${s.name}</option>`).join('')}
      </select>
    </div>
    <div class="form-group">
      <label style="${LBL}">Fecha OC</label>
      <input class="form-control" id="po-date" type="date" value="${po?.date || todayStr()}" style="${FIELD}">
    </div>
    <div class="form-group">
      <label style="${LBL}">Entrega Estimada</label>
      <input class="form-control" id="po-expected" type="date" value="${po?.expected_date || addDays(todayStr(), 15)}" style="${FIELD}">
    </div>
    <div class="form-group full">
      <label style="${LBL}">Notas</label>
      <textarea class="form-control" id="po-notes" rows="2" style="${FIELD}">${po?.notes || ''}</textarea>
    </div>
  </div>
</div>

<!-- Items table -->
<div style="border:1px solid #e2e8f0;border-radius:10px;overflow:hidden">
  <div style="padding:10px 14px;background:#f8f9fb;border-bottom:1px solid #e2e8f0;display:flex;justify-content:space-between;align-items:center">
    <span style="font-size:12px;font-weight:600;color:#1e293b">Ítems de la Orden</span>
    <button class="btn btn-sm btn-secondary" onclick="addPOItem()"><i class="fas fa-plus"></i> Agregar ítem</button>
  </div>
  <div style="overflow-x:auto">
    <table style="width:100%;border-collapse:collapse;min-width:700px">
      <thead><tr style="background:#f8f9fb">
        <th style="width:32px;padding:8px;border-bottom:1px solid #e2e8f0"></th>
        <th style="padding:8px 10px;text-align:left;font-size:10px;font-weight:700;color:#94a3b8;letter-spacing:.5px;border-bottom:1px solid #e2e8f0;text-transform:uppercase">Descripción</th>
        <th style="padding:8px 10px;text-align:left;font-size:10px;font-weight:700;color:#94a3b8;letter-spacing:.5px;border-bottom:1px solid #e2e8f0;text-transform:uppercase;min-width:120px">Rubro</th>
        <th style="padding:8px 10px;text-align:left;font-size:10px;font-weight:700;color:#94a3b8;letter-spacing:.5px;border-bottom:1px solid #e2e8f0;text-transform:uppercase;width:60px">Unidad</th>
        <th style="padding:8px 10px;text-align:right;font-size:10px;font-weight:700;color:#94a3b8;letter-spacing:.5px;border-bottom:1px solid #e2e8f0;text-transform:uppercase;width:75px">Cantidad</th>
        <th style="padding:8px 10px;text-align:right;font-size:10px;font-weight:700;color:#94a3b8;letter-spacing:.5px;border-bottom:1px solid #e2e8f0;text-transform:uppercase;width:100px">P. Unitario</th>
        <th style="padding:8px 10px;text-align:right;font-size:10px;font-weight:700;color:#94a3b8;letter-spacing:.5px;border-bottom:1px solid #e2e8f0;text-transform:uppercase;width:100px">Total</th>
      </tr></thead>
      <tbody id="po-items">
        ${items.map((it, i) => poItemRow(it, i)).join('')}
      </tbody>
    </table>
  </div>
  <div id="po-totals" style="padding:10px 16px;text-align:right;font-size:13px;border-top:2px solid #e2e8f0;background:#f8f9fb">
    ${_calcPOItemsTotals(items)}
  </div>
</div>
`, 'modal-lg', `
<button class="btn btn-secondary" onclick="closeModal()">Cancelar</button>
<button class="btn btn-primary" onclick="savePO('${id||''}')"><i class="fas fa-save"></i> Guardar</button>
`);
  } catch(e) { console.error('openPOForm error:', e); toast('Error al abrir formulario: ' + e.message, 'error'); }
}

function poItemRow(it, i) {
  const rubros = DB.getAll('rubros').filter(r => r.active !== false).sort((a,b) => (a.code||'').localeCompare(b.code||''));
  const rubroOpts = '<option value="" style="color:#94a3b8">+ Seleccionar</option>' +
    rubros.map(r => '<option value="' + r.id + '"' + (it.rubro_id === r.id ? ' selected' : '') + '>' + r.code + ' — ' + r.name + '</option>').join('');
  const rowBg = i % 2 === 0 ? '#fff' : '#f8f9fb';
  const C = 'padding:8px 10px;border-bottom:1px solid #f1f5f9;vertical-align:middle';
  const INP = 'border:none;background:transparent;font-size:12px;width:100%;outline:none;color:#1e293b';
  return '<tr id="poi-row-' + i + '" style="background:' + rowBg + '" onmouseenter="this.style.background=\'#eef4ff\'" onmouseleave="this.style.background=\'' + rowBg + '\'">' +
    '<td style="' + C + ';text-align:center;width:32px">' +
      '<button onclick="removePOItem(' + i + ')" style="background:none;border:none;color:#cbd5e1;cursor:pointer;padding:2px 4px;font-size:13px;line-height:1"><i class="fas fa-times"></i></button>' +
    '</td>' +
    '<td style="' + C + '">' +
      '<input style="' + INP + '" placeholder="Descripción del ítem..." value="' + (it.description||'') + '" oninput="updatePOItem(' + i + ',\'description\',this.value)">' +
    '</td>' +
    '<td style="' + C + '">' +
      '<select style="border:none;background:transparent;font-size:11px;width:100%;outline:none;cursor:pointer;color:' + (it.rubro_id?'#1e293b':'#94a3b8') + '" onchange="updatePOItem(' + i + ',\'rubro_id\',this.value)">' + rubroOpts + '</select>' +
    '</td>' +
    '<td style="' + C + '">' +
      '<input style="' + INP + ';width:55px" value="' + (it.unit||'un') + '" oninput="updatePOItem(' + i + ',\'unit\',this.value)">' +
    '</td>' +
    '<td style="' + C + ';text-align:right">' +
      '<input type="number" min="0" style="' + INP + ';width:65px;text-align:right" value="' + (it.quantity||1) + '" oninput="updatePOItem(' + i + ',\'quantity\',+this.value)">' +
    '</td>' +
    '<td style="' + C + ';text-align:right">' +
      '<input type="number" min="0" style="' + INP + ';width:90px;text-align:right" value="' + (it.unit_price||0) + '" oninput="updatePOItem(' + i + ',\'unit_price\',+this.value)">' +
    '</td>' +
    '<td style="' + C + ';text-align:right">' +
      '<span style="font-size:10px;color:#94a3b8">ARS </span><strong id="poi-total-' + i + '" style="font-size:12px;color:#1e293b">' + Math.round(it.total||0).toLocaleString('es-AR') + '</strong>' +
    '</td>' +
  '</tr>';
}

window._poItems = [];
function addPOItem() {
  const blank = { description: '', rubro_id: '', unit: 'un', quantity: 1, unit_price: 0, total: 0 };
  window._poItems.push(blank);
  const i = window._poItems.length - 1;
  const tbody = document.getElementById('po-items');
  if (tbody) tbody.insertAdjacentHTML('beforeend', poItemRow(blank, i));
}

function updatePOItem(i, field, val) {
  if (!window._poItems[i]) window._poItems[i] = { description: '', unit: 'un', quantity: 1, unit_price: 0, total: 0 };
  window._poItems[i][field] = val;
  window._poItems[i].total = (window._poItems[i].quantity || 0) * (window._poItems[i].unit_price || 0);
  const totEl = document.getElementById('poi-total-' + i);
  if (totEl) totEl.textContent = Math.round(window._poItems[i].total).toLocaleString('es-AR');
  document.getElementById('po-totals').innerHTML = _calcPOItemsTotals(window._poItems);
}

function removePOItem(i) {
  const row = document.getElementById(`poi-row-${i}`);
  if (row) row.remove();
  window._poItems[i] = null;
  document.getElementById('po-totals').innerHTML = _calcPOItemsTotals(window._poItems.filter(Boolean));
}

function _calcPOItemsTotals(items) {
  const validItems = items.filter(Boolean);
  const subtotal = validItems.reduce((s, it) => s + (it.total || 0), 0);
  const tax = subtotal * _defIvaRate() / 100;
  const total = subtotal + tax;
  return `<span>Subtotal: <strong>${fmtMoney(subtotal)}</strong> &nbsp;|&nbsp; IVA 21%: <strong>${fmtMoney(tax)}</strong> &nbsp;|&nbsp; TOTAL: <strong style="font-size:15px;color:var(--primary)">${fmtMoney(total)}</strong></span>`;
}

function savePO(id) {
  const projectId = document.getElementById('po-project').value;
  const supplierId = document.getElementById('po-supplier').value;
  if (!projectId || !supplierId) { toast('Proyecto y proveedor son obligatorios', 'error'); return; }

  const items = window._poItems.filter(Boolean).filter(it => it.description);
  if (!items.length) {
    const rows = document.querySelectorAll('[id^="poi-row-"]');
    rows.forEach((row, i) => {
      const inputs = row.querySelectorAll('input');
      if (inputs[0]?.value) items.push({ description: inputs[0].value, unit: inputs[1]?.value || 'un', quantity: +inputs[2]?.value || 1, unit_price: +inputs[3]?.value || 0, total: (+inputs[2]?.value || 1) * (+inputs[3]?.value || 0) });
    });
  }

  const subtotal = items.reduce((s,it) => s + it.total, 0);
  const tax = subtotal * _defIvaRate() / 100;

  const data = {
    number: document.getElementById('po-num').value,
    project_id: projectId,
    supplier_id: supplierId,
    status: document.getElementById('po-status').value,
    date: document.getElementById('po-date').value,
    expected_date: document.getElementById('po-expected').value,
    notes: document.getElementById('po-notes').value,
    items,
    subtotal,
    tax,
    total: subtotal + tax,
  };

  if (id) {
    var _r = DB.update('purchaseOrders', id, data, { expectRev: DB.takeEditExpect('purchaseOrders', id) });
    if (_r && _r.__conflict) { window._poItems = []; return; }   // otro usuario la cambió
    toast('OC actualizada', 'success');
  }
  else { DB.insert('purchaseOrders', data); toast('OC creada', 'success'); }

  window._poItems = [];
  closeModal();
  _refreshCurrentComprasView();
}

function receivePO(id) {
  _poEnsureCompany(id);
  DB.update('purchaseOrders', id, { status: 'received' });
  toast('OC marcada como recibida', 'success');
  _refreshCurrentComprasView();
}

function deletePO(id) {
  _poEnsureCompany(id);
  confirmDialog('¿Eliminar esta orden de compra?', () => {
    DB.remove('purchaseOrders', id);
    toast('OC eliminada', 'warning');
    _refreshCurrentComprasView();
  });
}

function exportPOs() {
  const pos = DB.getAll('purchaseOrders');
  const projects = DB.getAll('projects');
  const suppliers = DB.getAll('suppliers');
  exportXLSX('ordenes_compra.xlsx',
    ['Número','Proyecto','Proveedor','Fecha','Entrega','Subtotal','IVA','Total','Estado'],
    pos.map(po => [
      po.number,
      projects.find(p=>p.id===po.project_id)?.name || '',
      suppliers.find(s=>s.id===po.supplier_id)?.name || '',
      po.date, po.expected_date, po.subtotal, po.tax, po.total, po.status
    ])
  );
}

// ---- SUPPLIERS ----
function renderSuppliersTable() {
  const suppliers = DB.getAll('suppliers');
  return `
<div class="filter-bar">
  <div class="search-input-wrap">
    <i class="fas fa-search"></i>
    <input type="text" placeholder="Buscar proveedor..." oninput="filterSuppliers(this.value)">
  </div>
  <button class="btn btn-primary" onclick="openSupplierForm()"><i class="fas fa-plus"></i> Nuevo Proveedor</button>
</div>
<div class="card">
  <div class="card-body" style="padding:0">
    <div class="table-wrap" id="suppliers-table-wrap">
      ${buildSupplierRows(suppliers)}
    </div>
  </div>
</div>`;
}

function buildSupplierRows(suppliers) {
  if (!suppliers.length) return `<div class="empty-state"><i class="fas fa-truck"></i><p>No hay proveedores</p></div>`;
  return `<table><thead><tr>
    <th>Razón Social</th><th>CUIT</th><th>Contacto</th><th>Email</th><th>Teléfono</th><th>Categorías</th><th>Estado</th><th>Acciones</th>
  </tr></thead>
  <tbody>
  ${suppliers.map(s => `<tr>
    <td><strong>${(SUPPLIER_COUNTRIES[s.country||'AR']||SUPPLIER_COUNTRIES.AR).flag} ${escapeHtml(s.name)}</strong>
      ${s.payment_blocked ? '<span class="badge badge-red" title="Pagos bloqueados — datos bancarios sin verificar"><i class="fas fa-lock"></i> Pago bloqueado</span>' : ''}
      ${s.review_status==='under_review' ? '<span class="badge badge-yellow" title="Cambios pendientes de aprobar"><i class="fas fa-clock"></i> En revisión</span>' : ''}</td>
    <td>${escapeHtml(s.cuit||'')}</td>
    <td>${escapeHtml(s.contact||'')}</td>
    <td>${escapeHtml(s.email||'')}</td>
    <td>${escapeHtml(s.phone||'')}</td>
    <td>${(s.category || []).map(c => `<span class="badge badge-gray">${escapeHtml(c)}</span>`).join(' ')}</td>
    <td>${statusBadge(s.status)}</td>
    <td><div class="table-actions">
      <button class="btn-ghost btn btn-sm" onclick="openSupplierForm('${s.id}')"><i class="fas fa-edit"></i></button>
      <button class="btn-ghost btn btn-sm danger" onclick="deleteSupplier('${s.id}')"><i class="fas fa-trash"></i></button>
    </div></td>
  </tr>`).join('')}
  </tbody></table>`;
}

function filterSuppliers(q) {
  q = q.toLowerCase();
  let sups = DB.getAll('suppliers');
  if (q) sups = sups.filter(s => (s.name||'').toLowerCase().includes(q) || (s.cuit||'').includes(q) || (s.contact||'').toLowerCase().includes(q));
  const wrap = document.getElementById('suppliers-table-wrap');
  if (wrap) wrap.innerHTML = buildSupplierRows(sups);
}

// País del proveedor: define etiquetas fiscales y campos de pago.
var SUPPLIER_COUNTRIES = {
  AR: { flag: '🇦🇷', label: 'Argentina', taxId: 'CUIT', taxPh: '30-12345678-9',
        ivaOpts: [['RI','Responsable Inscripto'],['MO','Monotributista'],['EX','Exento'],['NR','No Responsable'],['CF','Consumidor Final']] },
  UY: { flag: '🇺🇾', label: 'Uruguay',   taxId: 'RUT',  taxPh: '210001234567',
        ivaOpts: [['IVA','IVA General'],['EX','Exento'],['MO','Monotributo']] },
  US: { flag: '🇺🇸', label: 'USA',       taxId: 'EIN / TIN', taxPh: '12-3456789',
        ivaOpts: [['W9','W-9 (US person)'],['W8','W-8BEN (foreign)']] },
};

// HTML de los campos de pago según país (mostrados/ocultos por _supOnCountry).
function _supPaymentFieldsHtml(pd, country) {
  pd = pd || {};
  function f(id, label, val, ph) {
    return '<div class="form-group"><label class="form-label">' + label + '</label>' +
      '<input class="form-control" id="' + id + '" value="' + escapeHtml(val || '') + '" placeholder="' + (ph || '') + '"></div>';
  }
  var ar = '<div id="sf-pay-AR" class="form-grid form-grid-2" style="margin:0">' +
    f('sf-pay-cbu', 'CBU', pd.cbu, '22 dígitos') + f('sf-pay-alias', 'Alias', pd.alias, 'MI.ALIAS.CBU') +
    f('sf-pay-bank', 'Banco', pd.bank) + f('sf-pay-holder', 'Titular de la cuenta', pd.holder) + '</div>';
  var uy = '<div id="sf-pay-UY" class="form-grid form-grid-2" style="margin:0;display:none">' +
    f('sf-pay-uy-account', 'Nº de cuenta', pd.uy_account) + f('sf-pay-uy-bank', 'Banco', pd.uy_bank) +
    f('sf-pay-uy-holder', 'Titular', pd.uy_holder) +
    '<div class="form-group"><label class="form-label">Moneda</label><select class="form-control" id="sf-pay-uy-cur">' +
    ['UYU','USD'].map(function(c){return '<option value="'+c+'"'+((pd.uy_currency||'UYU')===c?' selected':'')+'>'+c+'</option>';}).join('') + '</select></div></div>';
  var us = '<div id="sf-pay-US" class="form-grid form-grid-2" style="margin:0;display:none">' +
    f('sf-pay-us-routing', 'Routing (ABA)', pd.us_routing, '9 dígitos') + f('sf-pay-us-account', 'Account number', pd.us_account) +
    f('sf-pay-us-iban', 'IBAN (internacional)', pd.us_iban) + f('sf-pay-us-swift', 'SWIFT / BIC', pd.us_swift) +
    f('sf-pay-us-holder', 'Account holder', pd.us_holder) + '</div>';
  return ar + uy + us;
}

function _supOnCountry() {
  var c = document.getElementById('sf-country').value;
  ['AR','UY','US'].forEach(function(k){ var el=document.getElementById('sf-pay-'+k); if(el) el.style.display = (k===c?'':'none'); });
  var cfg = SUPPLIER_COUNTRIES[c] || SUPPLIER_COUNTRIES.AR;
  var tl = document.getElementById('sf-taxid-label'); if (tl) tl.textContent = cfg.taxId;
  var ti = document.getElementById('sf-cuit'); if (ti) ti.placeholder = cfg.taxPh;
  var iv = document.getElementById('sf-iva');
  if (iv) iv.innerHTML = cfg.ivaOpts.map(function(o){ return '<option value="'+o[0]+'">'+o[1]+'</option>'; }).join('');
}

// Guard anti-BEC: ¿este proveedor tiene los pagos bloqueados? (datos bancarios sin
// verificar tras un cambio). Lo usa el flujo de órdenes de pago para frenar egresos.
function supplierPaymentBlocked(supplierId) {
  if (!supplierId) return false;
  var s = null;
  try { s = DB.getById('suppliers', supplierId) || (typeof DB.getAllConsolidated === 'function' ? DB.getAllConsolidated('suppliers').find(function(x){ return x.id === supplierId; }) : null); } catch(e) {}
  if (!s) return false;
  // Bloqueado por cambio bancario sin verificar, o por estar pendiente de validación
  // (un proveedor sin validar no es pagable). Los migrados (sin el campo) NO se bloquean.
  return !!(s.payment_blocked || s.verification_status === 'pending');
}
// Motivo del bloqueo (para el mensaje).
function supplierBlockReason(supplierId) {
  var s = null;
  try { s = DB.getById('suppliers', supplierId) || (typeof DB.getAllConsolidated === 'function' ? DB.getAllConsolidated('suppliers').find(function(x){ return x.id === supplierId; }) : null); } catch(e) {}
  if (!s) return '';
  if (s.payment_blocked) return 'datos bancarios cambiados y sin verificar';
  if (s.verification_status === 'pending') return 'proveedor pendiente de validación (falta validarlo en Central de Proveedores)';
  return '';
}

function openSupplierForm(id = null) {
  const s = id ? DB.getById('suppliers', id) : null;
  const country = (s && s.country) || 'AR';
  const cfg = SUPPLIER_COUNTRIES[country];
  const pd = (s && s.payment) || {};
  const blocked = s && s.payment_blocked;
  const review = s && s.review_status === 'under_review';
  var banner = '';
  if (blocked || review) {
    banner = '<div style="background:#fef2f2;border:1px solid #fecaca;border-radius:8px;padding:10px 14px;margin-bottom:14px;font-size:12px;color:#b91c1c">' +
      '<i class="fas fa-shield-halved"></i> ' +
      (blocked ? '<strong>Pagos bloqueados</strong> — datos bancarios sin verificar. ' : '') +
      (review ? '<strong>Sujeto a revisión</strong> — hay cambios pendientes de aprobar.' : '') + '</div>';
  }
  openModal(s ? 'Editar Proveedor' : 'Nuevo Proveedor', banner + `
<div class="form-grid form-grid-2">
  <div class="form-group">
    <label class="form-label">País *</label>
    <select class="form-control" id="sf-country" onchange="_supOnCountry()">
      ${Object.keys(SUPPLIER_COUNTRIES).map(function(k){ var c=SUPPLIER_COUNTRIES[k]; return '<option value="'+k+'"'+(k===country?' selected':'')+'>'+c.flag+' '+c.label+'</option>'; }).join('')}
    </select>
  </div>
  <div class="form-group">
    <label class="form-label">Estado</label>
    <select class="form-control" id="sf-status">
      <option value="active" ${s?.status==='active'?'selected':''}>Activo</option>
      <option value="inactive" ${s?.status==='inactive'?'selected':''}>Inactivo</option>
    </select>
  </div>
  <div class="form-group full">
    <label class="form-label">Razón Social *</label>
    <input class="form-control" id="sf-name" value="${escapeHtml(s?.name || '')}">
  </div>
  <div class="form-group">
    <label class="form-label"><span id="sf-taxid-label">${cfg.taxId}</span></label>
    <input class="form-control" id="sf-cuit" value="${escapeHtml(s?.cuit || '')}" placeholder="${cfg.taxPh}">
  </div>
  <div class="form-group">
    <label class="form-label">Condición fiscal</label>
    <select class="form-control" id="sf-iva">
      ${cfg.ivaOpts.map(function(o){ return '<option value="'+o[0]+'"'+((s?.iva)===o[0]?' selected':'')+'>'+o[1]+'</option>'; }).join('')}
    </select>
  </div>
  <div class="form-group">
    <label class="form-label">Contacto</label>
    <input class="form-control" id="sf-contact" value="${escapeHtml(s?.contact || '')}">
  </div>
  <div class="form-group">
    <label class="form-label">Email</label>
    <input class="form-control" id="sf-email" type="email" value="${escapeHtml(s?.email || '')}">
  </div>
  <div class="form-group">
    <label class="form-label">Teléfono</label>
    <input class="form-control" id="sf-phone" value="${escapeHtml(s?.phone || '')}">
  </div>
  <div class="form-group full">
    <label class="form-label">Dirección</label>
    <input class="form-control" id="sf-address" value="${escapeHtml(s?.address || '')}">
  </div>
  <div class="form-group full">
    <label class="form-label">Categorías (separadas por coma)</label>
    <input class="form-control" id="sf-category" value="${escapeHtml((s?.category || []).join(', '))}" placeholder="Materiales, Equipos, Servicios">
  </div>
</div>
<div style="margin:16px 0 8px;font-size:12px;font-weight:700;color:var(--text-muted);text-transform:uppercase;letter-spacing:.05em">
  <i class="fas fa-university"></i> Datos de pago
</div>
${_supPaymentFieldsHtml(pd, country)}
`, '', `
<button class="btn btn-secondary" onclick="closeModal()">Cancelar</button>
<button class="btn btn-primary" onclick="saveSupplier('${id||''}')"><i class="fas fa-save"></i> Guardar</button>
`);
  _supOnCountry();
}

// Lee los datos de pago del formulario según el país elegido.
function _supReadPayment(country) {
  function v(id){ var el=document.getElementById(id); return el ? el.value.trim() : ''; }
  if (country === 'UY') return { uy_account:v('sf-pay-uy-account'), uy_bank:v('sf-pay-uy-bank'), uy_holder:v('sf-pay-uy-holder'), uy_currency:v('sf-pay-uy-cur') };
  if (country === 'US') return { us_routing:v('sf-pay-us-routing'), us_account:v('sf-pay-us-account'), us_iban:v('sf-pay-us-iban'), us_swift:v('sf-pay-us-swift'), us_holder:v('sf-pay-us-holder') };
  return { cbu:v('sf-pay-cbu'), alias:v('sf-pay-alias'), bank:v('sf-pay-bank'), holder:v('sf-pay-holder') };
}

function saveSupplier(id) {
  const name = document.getElementById('sf-name').value.trim();
  if (!name) { toast('La razón social es obligatoria', 'error'); return; }
  const country = document.getElementById('sf-country').value;
  const newPayment = _supReadPayment(country);
  const data = {
    name,
    country: country,
    cuit: document.getElementById('sf-cuit').value.trim(),
    iva: document.getElementById('sf-iva').value,
    contact: document.getElementById('sf-contact').value.trim(),
    email: document.getElementById('sf-email').value.trim(),
    phone: document.getElementById('sf-phone').value.trim(),
    status: document.getElementById('sf-status').value,
    address: document.getElementById('sf-address').value.trim(),
    category: document.getElementById('sf-category').value.split(',').map(c => c.trim()).filter(Boolean),
  };
  if (id) {
    const prev = DB.getById('suppliers', id) || {};
    const oldPayment = prev.payment || {};
    // Control anti-BEC: si cambian datos BANCARIOS de un proveedor existente, NO se
    // aplican directo — se crean como solicitud de revisión y se bloquean los pagos.
    // El dato viejo sigue vigente para pagar hasta que se apruebe.
    var bankChanges = {};
    Object.keys(newPayment).forEach(function(k) {
      if ((oldPayment[k] || '') !== (newPayment[k] || '')) bankChanges[k] = { old: oldPayment[k] || '', new: newPayment[k] || '' };
    });
    const hadBankData = Object.keys(oldPayment).some(function(k){ return oldPayment[k]; });
    if (hadBankData && Object.keys(bankChanges).length && typeof cpCreateChangeRequest === 'function') {
      DB.update('suppliers', id, Object.assign({}, data, { review_status: 'under_review', payment_blocked: true }));
      cpCreateChangeRequest({ supplier_id: id, supplier_name: name, scope_company_id: DB._companyId, fields: bankChanges, source: 'internal' });
      closeModal();
      toast('Cambio bancario enviado a REVISIÓN. Pagos bloqueados hasta aprobar (Compras → Central de Proveedores).', 'warning');
      _refreshCurrentComprasView();
      return;
    }
    // Primera carga de datos bancarios o cambios no sensibles: se aplican directo.
    DB.update('suppliers', id, Object.assign({}, data, { payment: newPayment }));
    toast('Proveedor actualizado', 'success');
  } else {
    // Proveedor nuevo: nace PENDIENTE de validación (no pagable hasta validarlo).
    DB.insert('suppliers', Object.assign({}, data, { payment: newPayment, verification_status: 'pending' }));
    toast('Proveedor creado — queda PENDIENTE de validación (validalo en Central de Proveedores para poder pagarle).', 'info');
  }
  closeModal();
  _refreshCurrentComprasView();
}

function deleteSupplier(id) {
  // No borrar si tiene documentos asociados (dejaría facturas/OC/OP con proveedor colgado)
  var sis = DB.getAll('supplierInvoices').filter(function(x) { return x.supplier_id === id; }).length;
  var ocs = DB.getAll('purchaseOrders').filter(function(x) { return x.supplier_id === id; }).length;
  var ops = DB.getAll('paymentOrders').filter(function(x) { return x.supplier_id === id; }).length;
  var deps = sis + ocs + ops;
  if (deps > 0) {
    toast('No se puede eliminar: el proveedor tiene ' + deps + ' documento(s) asociado(s) (facturas/OC/OP). Desactivalo en su lugar.', 'error');
    return;
  }
  confirmDialog('¿Eliminar este proveedor?', () => {
    DB.remove('suppliers', id);
    toast('Proveedor eliminado', 'warning');
    _refreshCurrentComprasView();
  });
}

// ==== FACTURAS DE PROVEEDORES ====

function renderSupplierInvoicesTab() {
  const sis = DB.getAll('supplierInvoices');
  const suppliers = DB.getAll('suppliers');
  const projects = DB.getAll('projects');
  const pos = DB.getAll('purchaseOrders');

  const totalPending = sis.filter(s => s.status === 'pending').reduce((acc, s) => acc + s.total, 0);
  const totalPaid = sis.filter(s => s.status === 'paid').reduce((acc, s) => acc + s.total, 0);
  const pending = sis.filter(s => s.status === 'pending').length;

  return `
<div class="kpi-grid" style="grid-template-columns:repeat(4,1fr);margin-bottom:16px">
  ${_cmpKpi('blue','fa-file-invoice', sis.length, 'Total Facturas', '')}
  ${_cmpKpi('yellow','fa-clock', pending, 'Pendientes de Pago', pending>0?'a pagar':'', pending>0?'down':'')}
  ${_cmpKpi('red','fa-dollar-sign', fmtMoney(totalPending), 'Monto Pendiente', '')}
  ${_cmpKpi('green','fa-check-circle', fmtMoney(totalPaid), 'Monto Pagado', '', 'up')}
</div>
<div class="filter-bar">
  <div class="search-input-wrap">
    <i class="fas fa-search"></i>
    <input type="text" placeholder="Buscar factura, proveedor..." oninput="filterSIs(this.value)">
  </div>
  <select class="form-control" style="width:160px" onchange="filterSIs(undefined, this.value)">
    <option value="">Todos los estados</option>
    <option value="pending">Pendiente de pago</option>
    <option value="paid">Pagada</option>
  </select>
  <select class="form-control" style="width:160px" onchange="filterSIs(undefined, undefined, this.value)">
    <option value="">Todo el período</option>
    <option value="month">Este mes</option>
    <option value="prev_month">Mes anterior</option>
    <option value="quarter">Este trimestre</option>
    <option value="year">Este año</option>
  </select>
  <button class="btn btn-secondary" onclick="exportSIs()"><i class="fas fa-download"></i> Exportar</button>
  <button class="btn btn-primary" onclick="openSIForm()"><i class="fas fa-plus"></i> Nueva Factura</button>
</div>
<div class="card">
  <div class="card-body" style="padding:0">
    <div class="table-wrap" id="si-table-wrap">
      ${buildSITable(sis, suppliers, projects, pos)}
    </div>
  </div>
</div>`;
}

function buildSITable(sis, suppliers, projects, pos) {
  if (!sis.length) return '<div class="empty-state"><i class="fas fa-file-invoice"></i><p>No hay facturas de proveedores. Generalas desde una OC recibida, desde una certificación aprobada o creá una manualmente.</p></div>';
  const statusColor = { pending: 'badge-yellow', paid: 'badge-green' };
  const statusLabel = { pending: 'Pendiente', paid: 'Pagada' };
  const certs = DB.getAll('certificates');
  const contracts = DB.getAll('contracts');
  return '<table><thead><tr>' +
    '<th>N° Factura</th><th>Origen</th><th>Proveedor</th><th>Proyecto</th><th>Fecha</th><th>Vencimiento</th>' +
    '<th class="text-right">Subtotal</th><th class="text-right">IVA</th><th class="text-right">Total</th>' +
    '<th>Estado</th><th style="text-align:center" title="Comprobantes adjuntos"><i class="fas fa-paperclip"></i></th><th>Acciones</th>' +
  '</tr></thead><tbody>' +
  sis.sort(function(a, b) { return (b.date || '').localeCompare(a.date || ''); }).map(function(si) {
    var sup  = suppliers.find(function(s) { return s.id === si.supplier_id; });
    var proj = projects.find(function(p) { return p.id === si.project_id; });
    var po   = si.po_id   ? pos.find(function(p) { return p.id === si.po_id; }) : null;
    var cert = si.cert_id ? certs.find(function(c) { return c.id === si.cert_id; }) : null;
    var contract = cert && cert.contract_id ? contracts.find(function(ct) { return ct.id === cert.contract_id; }) : null;
    var origenHtml = '';
    if (po)   origenHtml += '<div style="font-size:11px"><a href="#" onclick="event.preventDefault();viewPO(\'' + po.id + '\')" style="color:var(--primary);text-decoration:none"><i class="fas fa-shopping-cart" style="font-size:9px"></i> ' + po.number + '</a></div>';
    if (cert) origenHtml += '<div style="font-size:11px;color:var(--primary)"><i class="fas fa-certificate" style="font-size:9px"></i> ' + cert.number + (contract ? ' (' + contract.number + ')' : '') + '</div>';
    if (!origenHtml) origenHtml = '<span style="font-size:11px;color:var(--text-muted)">—</span>';
    var isOverdueFlag = si.due_date && si.due_date < todayStr() && si.status === 'pending';
    return '<tr>' +
      '<td><strong>' + si.number + '</strong></td>' +
      '<td>' + origenHtml + '</td>' +
      '<td>' + (sup ? sup.name : '-') + '</td>' +
      '<td style="font-size:11px">' + (proj ? proj.name : '-') + '</td>' +
      '<td>' + fmtDate(si.date) + '</td>' +
      '<td style="' + (isOverdueFlag ? 'color:var(--danger);font-weight:600' : '') + '">' + fmtDate(si.due_date) + '</td>' +
      '<td class="number-cell text-right">' + fmtMoney(si.subtotal) + '</td>' +
      '<td class="number-cell text-right">' + fmtMoney(si.tax) + '</td>' +
      '<td class="number-cell text-right"><strong>' + fmtMoney(si.total) + '</strong></td>' +
      '<td><span class="badge ' + (statusColor[si.status] || 'badge-gray') + '">' + (statusLabel[si.status] || si.status) + '</span></td>' +
      '<td style="text-align:center">' + attBadge(si).replace('{col}','supplierInvoices').replace('{id}', si.id) + '</td>' +
      '<td><div class="table-actions">' +
        '<button class="btn-ghost btn btn-sm" onclick="openSIForm(\'' + si.id + '\')"><i class="fas fa-edit"></i></button>' +
        (si.status === 'pending' ? '<button class="btn btn-sm btn-primary" onclick="createOPFromSI(\'' + si.id + '\')" title="Crear Orden de Pago"><i class="fas fa-file-invoice"></i> OP</button>' : '') +
        '<button class="btn-ghost btn btn-sm danger" onclick="deleteSI(\'' + si.id + '\')"><i class="fas fa-trash"></i></button>' +
      '</div></td>' +
    '</tr>';
  }).join('') + '</tbody></table>';
}

window._siFilters = { q: '', status: '', period: '' };
function filterSIs(q, status, period) {
  if (q !== undefined) window._siFilters.q = q.toLowerCase();
  if (status !== undefined) window._siFilters.status = status;
  if (period !== undefined) window._siFilters.period = period;
  let sis = DB.getAll('supplierInvoices');
  const suppliers = DB.getAll('suppliers');
  const f = window._siFilters;
  if (f.q) sis = sis.filter(si => {
    const sup = suppliers.find(s => s.id === si.supplier_id);
    return (si.number||'').toLowerCase().includes(f.q) || (sup && sup.name.toLowerCase().includes(f.q));
  });
  if (f.status) sis = sis.filter(si => si.status === f.status);
  if (f.period) { const r = _periodRange(f.period); sis = sis.filter(si => si.date && si.date >= r.from && si.date <= r.to); }
  const wrap = document.getElementById('si-table-wrap');
  if (wrap) wrap.innerHTML = buildSITable(sis, suppliers, DB.getAll('projects'), DB.getAll('purchaseOrders'));
}

function generateSIFromPO(poId) {
  _poEnsureCompany(poId);
  openSIForm(null, poId);
}

function createOPFromSI(siId) {
  navigate('ordenes_pago');
  setTimeout(function() {
    if (typeof openPaymentOrderForm === 'function') openPaymentOrderForm(null, siId);
  }, 250);
}

// Al cambiar la sociedad emisora de la factura de proveedor: trabajamos en el
// contexto (proyectos/rubros/libro) de esa empresa. Una factura ya creada no se mueve.
function siOnCompanyChange(sel) {
  var cid = sel ? sel.value : '';
  if (!cid) return;
  if (window._siEditId) {
    toast('No se puede cambiar la sociedad de una factura ya creada', 'error');
    sel.value = (DB.getById('supplierInvoices', window._siEditId) || {}).company_id || DB._companyId;
    return;
  }
  if (cid === DB._companyId) return;
  var co = DB.getAllCompanies().find(function(c){ return c.id === cid; });
  confirmDialog(
    'Vas a registrar la factura en <b>' + escapeHtml(co ? co.name : cid) + '</b>. El formulario se recargará con los proyectos y rubros de esa sociedad. ¿Continuar?',
    function() {
      DB.setCompany(cid);
      window.APP_STATE.activeCompany = cid;
      try { localStorage.setItem('erp_active_company', cid); } catch(e) {}
      if (typeof populateCompanySelector === 'function') populateCompanySelector();
      if (typeof populateProjectSelector === 'function') populateProjectSelector();
      closeModal();
      openSIForm();
    }
  );
}

function openSIForm(id, prefillPoId, prefillCertId) {
  id = id || null; prefillPoId = prefillPoId || null; prefillCertId = prefillCertId || null;
  window._siPendingFiles = [];   // reset pending uploads on each open
  window._siEditId = id;
  const si        = id ? DB.getById('supplierInvoices', id) : null;
  // Build set of PO ids that already have a SI (excluding the current SI being edited)
  const invoicedPoIds = new Set(
    DB.getAll('supplierInvoices').filter(function(s) { return s.po_id && s.id !== id; }).map(function(s) { return s.po_id; })
  );
  // Pendiente de facturar = received with no SI yet; also show sent (en camino) without SI
  // Always include the OC already linked to this SI (for editing)
  const pos = DB.getAll('purchaseOrders').filter(function(p) {
    if (si && si.po_id === p.id) return true;
    if (p.status !== 'sent' && p.status !== 'received') return false;
    return !invoicedPoIds.has(p.id);
  });
  // Sort: received first (pendiente de facturar), then sent (pendiente de entrega)
  pos.sort(function(a, b) {
    if (a.status === b.status) return 0;
    return a.status === 'received' ? -1 : 1;
  });
  const suppliers = DB.getAll('suppliers');
  const projects  = DB.getAll('projects');
  const _yrFP = new Date().getFullYear();
  const nextNum   = 'FPROV-' + _yrFP + '-' + String(nextDocSeq(DB.getAll('supplierInvoices'),'number','FPROV-'+_yrFP)).padStart(3, '0');
  const _siCountry = (typeof fiscalCountry === 'function') ? fiscalCountry() : 'AR';
  const _siInfo    = (typeof fiscalFormatInfo === 'function') ? fiscalFormatInfo(_siCountry) : { example: '', hint: '' };
  // Tipo por defecto es 'A' (fiscal) → el N° debe ser el real del proveedor con formato legal.
  const _siTipo    = (si && si.tipo_comprobante) || 'A';
  const _siLegal   = (typeof fiscalIsLegalType !== 'function') || fiscalIsLegalType(_siTipo);
  const _siNumVal  = (si && si.number) ? si.number : (_siLegal ? '' : nextNum);

  // certs that are approved and either not linked or are the current si's cert
  const certs     = DB.getAll('certificates').filter(function(c) {
    return c.status === 'approved' && (!c.supplier_invoice_id || c.supplier_invoice_id === id);
  });
  const contracts = DB.getAll('contracts');

  const prefillPO   = prefillPoId   ? DB.getById('purchaseOrders', prefillPoId)   : null;
  const prefillCert = prefillCertId ? DB.getById('certificates',   prefillCertId) : null;
  const prefillContractForCert = prefillCert && prefillCert.contract_id ? DB.getById('contracts', prefillCert.contract_id) : null;

  var selectedPoId       = (si && si.po_id)       || prefillPoId       || '';
  var selectedCertId     = (si && si.cert_id)      || prefillCertId     || '';
  var selectedSupplierId = (si && si.supplier_id)  || (prefillPO && prefillPO.supplier_id) || (prefillContractForCert && prefillContractForCert.contractor_id) || '';
  var selectedProjectId  = (si && si.project_id)   || (prefillPO && prefillPO.project_id)  || (prefillCert && prefillCert.project_id) || '';
  var defaultSubtotal    = si ? si.subtotal : (prefillPO ? (prefillPO.subtotal || 0) : (prefillCert ? (prefillCert.net_amount || 0) : 0));
  var defaultIvaRate     = si ? (si.iva_rate != null ? si.iva_rate : 21) : _defIvaRate();
  var defaultTax         = si ? si.tax      : (prefillPO ? (prefillPO.tax || 0) : (prefillCert ? ((prefillCert.net_amount || 0) * _defIvaRate() / 100) : 0));
  var defaultPercIva     = si ? (si.perc_iva  || 0) : 0;
  var defaultPercIibb    = si ? (si.perc_iibb || 0) : 0;
  var defaultTotal       = si ? si.total    : defaultSubtotal + defaultTax + defaultPercIva + defaultPercIibb;
  var defaultImputacion  = si ? (si.imputacion || []) : [];
  var rubros             = DB.getAll('rubros').filter(function(r) { return r.active !== false; }).sort(function(a, b) { return a.code.localeCompare(b.code); });

  var defaultTaxLines = [];
  if (si && si.taxes && si.taxes.length) {
    defaultTaxLines = si.taxes.map(function(t) { return Object.assign({}, t); });
  } else if (si) {
    if (defaultPercIva  > 0) defaultTaxLines.push({ type: 'perc_iva',  amount: defaultPercIva });
    if (defaultPercIibb > 0) defaultTaxLines.push({ type: 'perc_iibb', amount: defaultPercIibb });
  }

  window._siImpLines  = defaultImputacion.map(function(l) { return Object.assign({}, l); });
  window._siTaxLines  = defaultTaxLines.map(function(t) { return Object.assign({}, t); });

  openModal(si ? 'Editar Factura Proveedor' : 'Nueva Factura de Proveedor',
    '<div class="form-grid form-grid-2">' +
      '<div class="form-group"><label class="form-label">N° Factura Proveedor</label>' +
        '<input class="form-control" id="si-num" value="' + escapeHtml(_siNumVal) + '" placeholder="' + escapeHtml(_siInfo.example || '') + '">' +
        '<small style="color:var(--text-muted)" id="si-num-hint">' + (_siLegal ? _siInfo.hint : 'Comprobante no fiscal — formato libre') + '</small></div>' +
      '<div class="form-group"><label class="form-label">Tipo de Comprobante</label>' +
        '<select class="form-control" id="si-tipo-comp" onchange="_siUpdateNumHint()">' +
          '<option value="A"'        + ((si && si.tipo_comprobante === 'A')        ? ' selected' : (!si ? ' selected' : '')) + '>Factura A (IVA discriminado)</option>' +
          '<option value="B"'        + ((si && si.tipo_comprobante === 'B')        ? ' selected' : '') + '>Factura B</option>' +
          '<option value="C"'        + ((si && si.tipo_comprobante === 'C')        ? ' selected' : '') + '>Factura C (Monotributo)</option>' +
          '<option value="M"'        + ((si && si.tipo_comprobante === 'M')        ? ' selected' : '') + '>Factura M</option>' +
          '<option value="X"'        + ((si && si.tipo_comprobante === 'X')        ? ' selected' : '') + '>Sin IVA / No AFIP</option>' +
          '<option value="informal"' + ((si && si.tipo_comprobante === 'informal') ? ' selected' : '') + '>Informal / Sin comprobante</option>' +
        '</select>' +
        '<small style="color:var(--text-muted)">A/B/C/M van al Libro IVA. X e Informal se excluyen.</small>' +
      '</div>' +
      '<div class="form-group"><label class="form-label">Estado</label>' +
        '<div style="padding:7px 12px;background:var(--bg);border-radius:var(--radius-sm);font-size:13px;display:flex;align-items:center;gap:8px;border:1px solid var(--border)">' +
          (si && si.status === 'paid'
            ? '<span class="badge badge-green">Pagada</span><span style="font-size:11px;color:var(--text-muted)">El pago se registra a través de la Orden de Pago</span>'
            : '<span class="badge badge-yellow">Pendiente de pago</span><span style="font-size:11px;color:var(--text-muted)">Se actualiza automáticamente al pagar</span>') +
        '</div></div>' +
      '<div class="form-group"><label class="form-label"><i class="fas fa-shopping-cart" style="font-size:10px;color:var(--text-muted)"></i> OC de Origen</label>' +
        '<select class="form-control" id="si-po" onchange="prefillSIFromPO(this.value)">' +
          '<option value="">Sin OC de referencia</option>' +
          pos.map(function(p) {
            var sName = (suppliers.find(function(s) { return s.id === p.supplier_id; }) || {}).name || '';
            var stateLabel = p.status === 'received' ? '✓ Pend. de facturar' : '⏳ Pend. de entrega';
            return '<option value="' + p.id + '"' + (selectedPoId === p.id ? ' selected' : '') + '>' + p.number + ' — ' + sName + ' [' + stateLabel + ']</option>';
          }).join('') +
        '</select></div>' +
      '<div class="form-group"><label class="form-label"><i class="fas fa-certificate" style="font-size:10px;color:var(--primary)"></i> Certificado de Obra</label>' +
        '<select class="form-control" id="si-cert" onchange="prefillSIFromCert(this.value)">' +
          '<option value="">Sin certificado de referencia</option>' +
          certs.map(function(c) {
            var ct = c.contract_id ? contracts.find(function(ct) { return ct.id === c.contract_id; }) : null;
            return '<option value="' + c.id + '"' + (selectedCertId === c.id ? ' selected' : '') + '>' +
              c.number + ' — ' + fmtMoney(c.net_amount || 0) + (ct ? ' [' + ct.number + ']' : '') + '</option>';
          }).join('') +
        '</select></div>' +
      '<div class="form-group"><label class="form-label">Proveedor *</label>' +
        '<select class="form-control" id="si-supplier">' +
          '<option value="">Seleccionar...</option>' +
          suppliers.map(function(s) { return '<option value="' + s.id + '"' + (selectedSupplierId === s.id ? ' selected' : '') + '>' + s.name + '</option>'; }).join('') +
        '</select></div>' +
      '<div class="form-group"><label class="form-label">Razón Social *</label>' +
        '<select class="form-control" id="si-company" onchange="siOnCompanyChange(this)">' +
          (function() { try {
            var actId = si ? (si.company_id || DB._companyId) : DB._companyId;
            return DB.getAllCompanies().map(function(c) { var sel = actId === c.id ? ' selected' : ''; return '<option value="' + c.id + '"' + sel + '>' + escapeHtml(c.name) + '</option>'; }).join('');
          } catch(e) { return ''; } })() +
        '</select>' +
        '<small style="color:var(--text-muted)">La factura y su asiento se registran en el libro de esta sociedad.</small></div>' +
      '<div class="form-group"><label class="form-label">Proyecto</label>' +
        '<select class="form-control" id="si-project">' +
          '<option value="">Sin proyecto</option>' +
          projects.map(function(p) { return '<option value="' + p.id + '"' + (selectedProjectId === p.id ? ' selected' : '') + '>' + p.name + '</option>'; }).join('') +
        '</select></div>' +
      '<div class="form-group"><label class="form-label">Fecha Factura</label>' +
        '<input class="form-control" id="si-date" type="date" value="' + ((si && si.date) || todayStr()) + '"></div>' +
      '<div class="form-group"><label class="form-label">Fecha Vencimiento</label>' +
        '<input class="form-control" id="si-due" type="date" value="' + ((si && si.due_date) || addDays(todayStr(), 30)) + '"></div>' +
      '<div class="form-group"><label class="form-label">Libro Contable</label>' +
        '<select class="form-control" id="si-contab-tipo" title="Libro (A/B) del asiento automático. Se hereda de la certificación si aplica.">' +
          '<option value="A"' + ((!si || !si.contab_tipo || si.contab_tipo === 'A') ? ' selected' : '') + '>Contabilidad A</option>' +
          '<option value="B"' + ((si && si.contab_tipo === 'B') ? ' selected' : '') + '>Contabilidad B</option>' +
        '</select></div>' +
    '</div>' +

    '<div class="divider"></div>' +
    '<div style="font-size:11px;font-weight:700;color:var(--text-muted);text-transform:uppercase;letter-spacing:.5px;margin-bottom:16px"><i class="fas fa-calculator" style="margin-right:6px;color:var(--primary)"></i>Importes</div>' +

    '<div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-bottom:16px;align-items:end">' +
      '<div class="form-group" style="margin:0">' +
        '<label class="form-label" style="font-weight:700">Neto / Subtotal <small style="color:var(--text-muted);font-weight:400">(sin impuestos)</small></label>' +
        '<input class="form-control" id="si-subtotal" type="text" inputmode="decimal" value="' + numFmt(defaultSubtotal) + '" onfocus="var n=numParse(this.value);this.value=n?n:\'\'" onblur="this.value=numFmt(numParse(this.value));siRecalcFromSubtotal()" oninput="siRecalcFromSubtotal()" style="font-size:15px;font-weight:700">' +
      '</div>' +
      '<div class="form-group" style="margin:0">' +
        '<label class="form-label">IVA</label>' +
        '<div style="display:grid;grid-template-columns:130px 1fr;gap:6px">' +
          '<select class="form-control" id="si-iva-rate" onchange="siRecalcFromRate()">' +
            '<option value="21"'   + (defaultIvaRate === 21   ? ' selected' : '') + '>Alicuota 21%</option>' +
            '<option value="10.5"' + (defaultIvaRate === 10.5 ? ' selected' : '') + '>Alicuota 10.5%</option>' +
            '<option value="27"'   + (defaultIvaRate === 27   ? ' selected' : '') + '>Alicuota 27%</option>' +
            '<option value="0"'    + (defaultIvaRate === 0    ? ' selected' : '') + '>0% Exento</option>' +
          '</select>' +
          '<input class="form-control" id="si-tax" type="text" inputmode="decimal" value="' + numFmt(defaultTax) + '" onfocus="var n=numParse(this.value);this.value=n?n:\'\'" onblur="this.value=numFmt(numParse(this.value));siRecalcTotal()" oninput="siRecalcTotal()" placeholder="Monto IVA $">' +
        '</div>' +
      '</div>' +
    '</div>' +

    '<div style="margin-bottom:16px">' +
      '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px">' +
        '<span style="font-size:12px;font-weight:600;color:var(--text-muted);text-transform:uppercase;letter-spacing:.3px">Otros impuestos y percepciones</span>' +
        '<button class="btn btn-sm btn-secondary" onclick="siAddTaxLine()"><i class="fas fa-plus"></i> Agregar</button>' +
      '</div>' +
      '<div style="display:grid;grid-template-columns:1fr 150px 36px;gap:6px;margin-bottom:4px;font-size:10px;font-weight:600;color:var(--text-muted);padding:0 2px" id="si-tax-lines-header">' +
        '<span>Tipo</span><span>Importe</span><span></span>' +
      '</div>' +
      '<div id="si-tax-lines">' +
        (defaultTaxLines.length
          ? defaultTaxLines.map(function(t, i) { return buildSiTaxRow(t, i); }).join('')
          : '<div id="si-tax-empty" style="font-size:12px;color:var(--text-muted);font-style:italic;padding:6px 2px">Sin percepciones ni impuestos adicionales</div>') +
      '</div>' +
    '</div>' +

    '<div id="si-tax-summary" style="background:var(--bg);border-radius:var(--radius-sm);padding:14px 16px">' +
      buildSiTaxSummaryHtml({ sub: defaultSubtotal, iva: defaultTax, ivaRate: defaultIvaRate, taxLines: defaultTaxLines }) +
    '</div>' +

    '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px">' +
      '<div><strong style="font-size:13px">Imputacion Contable</strong>' +
        '<div style="font-size:11px;color:var(--text-muted);margin-top:2px">Asigna cada costo a un rubro (la cuenta surge del rubro)</div></div>' +
      '<button class="btn btn-sm btn-secondary" onclick="siAddImpLine()"><i class="fas fa-plus"></i> Linea</button>' +
    '</div>' +
    '<div id="si-imp-lines">' +
      '<div style="display:grid;grid-template-columns:3fr 2fr 130px 36px;gap:6px;margin-bottom:4px;font-size:11px;font-weight:600;color:var(--text-muted)">' +
        '<span>Rubro</span><span>Cuenta contable</span><span>Importe</span><span></span>' +
      '</div>' +
      defaultImputacion.map(function(l, i) { return buildSiImpRow(l, i, rubros); }).join('') +
    '</div>' +
    '<div id="si-imp-totals" style="text-align:right;font-size:12px;color:var(--text-muted);margin-top:8px">' +
      calcSiImpTotalsHtml(defaultImputacion, defaultSubtotal) +
    '</div>' +

    '<div class="form-group" style="margin-top:16px"><label class="form-label">Notas</label>' +
      '<textarea class="form-control" id="si-notes" rows="2">' + ((si && si.notes) || '') + '</textarea></div>' +

    // ── Adjuntos ──
    '<div class="form-group" style="margin-top:16px">' +
      '<label class="form-label"><i class="fas fa-paperclip" style="margin-right:6px"></i>Comprobantes adjuntos</label>' +
      // Existing attachments (when editing)
      (si && (si.attachments||[]).length ?
        '<div style="margin-bottom:8px;font-size:12px;padding:6px 10px;background:#f8fafc;border-radius:6px">' +
          '<i class="fas fa-check-circle" style="color:var(--success)"></i> ' +
          (si.attachments.length) + ' comprobante(s) ya adjunto(s). ' +
          '<a href="#" onclick="event.preventDefault();closeModal();setTimeout(function(){openAttachmentsModal(\'supplierInvoices\',\'' + si.id + '\')},100)">Ver / gestionar</a>' +
        '</div>' : '') +
      // Pending files preview
      '<div id="si-att-pending"></div>' +
      // Drop zone / file picker
      '<label style="cursor:pointer;display:inline-flex;align-items:center;gap:6px;padding:7px 14px;border:1.5px dashed var(--border);border-radius:6px;font-size:13px;color:var(--text-secondary)">' +
        '<i class="fas fa-paperclip"></i> Adjuntar comprobante' +
        '<input type="file" id="si-att-input" accept=".pdf,.jpg,.jpeg,.png,.xml" multiple style="display:none" onchange="siAttPreview()">' +
      '</label>' +
      '<span style="font-size:11px;color:var(--text-muted);margin-left:10px">PDF, imagen o XML — máx. 15 MB c/u</span>' +
    '</div>',

  'modal-lg',
    '<button class="btn btn-secondary" onclick="closeModal()">Cancelar</button>' +
    '<button class="btn btn-primary" onclick="saveSI(\'' + (id || '') + '\')"><i class="fas fa-save"></i> Guardar</button>'
  );
}

// ── Attachment helpers for the SI form ──────────────────────
function siAttPreview() {
  var input = document.getElementById('si-att-input');
  var files = Array.from(input ? input.files : []);
  window._siPendingFiles = (window._siPendingFiles || []).concat(
    files.filter(function(f) { return f.size <= 15*1024*1024; })
  );
  var oversize = files.filter(function(f) { return f.size > 15*1024*1024; });
  if (oversize.length) toast('Archivos ignorados por superar 15 MB: ' + oversize.map(function(f){return f.name;}).join(', '), 'warning');
  _siAttRenderPending();
}
function siAttRemove(idx) {
  (window._siPendingFiles || []).splice(idx, 1);
  _siAttRenderPending();
}
function _siAttRenderPending() {
  var el = document.getElementById('si-att-pending');
  if (!el) return;
  var files = window._siPendingFiles || [];
  if (!files.length) { el.innerHTML = ''; return; }
  el.innerHTML = files.map(function(f, i) {
    return '<div style="display:flex;align-items:center;gap:6px;padding:5px 8px;background:#f0f9ff;border-radius:4px;margin-bottom:4px;font-size:12px">' +
      '<i class="fas fa-paperclip" style="color:var(--primary)"></i>' +
      '<span style="flex:1">' + escapeHtml(f.name) + '</span>' +
      '<span style="color:var(--text-muted)">' + _attSize(f.size) + '</span>' +
      '<button class="btn-ghost btn btn-sm" onclick="siAttRemove(' + i + ')" title="Quitar"><i class="fas fa-times"></i></button>' +
    '</div>';
  }).join('');
}

function prefillSIFromPO(poId) {
  if (!poId) return;
  const po = DB.getById('purchaseOrders', poId);
  if (!po) return;
  // clear cert selection if PO selected
  const certEl = document.getElementById('si-cert');
  if (certEl) certEl.value = '';
  const subEl  = document.getElementById('si-subtotal');
  const taxEl  = document.getElementById('si-tax');
  const supEl  = document.getElementById('si-supplier');
  const projEl = document.getElementById('si-project');
  if (subEl)  subEl.value  = numFmt(po.subtotal || 0);
  if (taxEl)  taxEl.value  = numFmt(po.tax || 0);
  if (supEl)  supEl.value  = po.supplier_id || '';
  if (projEl) projEl.value = po.project_id || '';
  siRecalcTotal();

  // Build imputacion lines from PO items that have rubro_id
  const allRubros = DB.getAll('rubros').filter(r => r.active !== false);
  const impMap = {}; // rubro_id → accumulated amount
  (po.items || []).forEach(function(it) {
    if (!it.rubro_id) return;
    impMap[it.rubro_id] = (impMap[it.rubro_id] || 0) + (it.total || 0);
  });
  const impLines = Object.keys(impMap).map(function(rubroId) {
    const rubro = allRubros.find(r => r.id === rubroId);
    return {
      rubro_id:     rubroId,
      account_code: (rubro && rubro.account_code) || '',
      account_name: (rubro && rubro.account_name) || '',
      amount:       impMap[rubroId],
    };
  });

  if (impLines.length) {
    window._siImpLines = impLines;
    const rubros = allRubros.sort((a, b) => a.code.localeCompare(b.code));
    const cont   = document.getElementById('si-imp-lines');
    if (cont) {
      cont.innerHTML =
        '<div style="display:grid;grid-template-columns:3fr 2fr 130px 36px;gap:6px;margin-bottom:4px;font-size:11px;font-weight:600;color:var(--text-muted);padding:0 2px">' +
          '<span>Rubro</span><span>Cuenta contable</span><span>Importe</span><span></span>' +
        '</div>' +
        impLines.map(function(l, i) { return buildSiImpRow(l, i, rubros); }).join('');
    }
    const totEl = document.getElementById('si-imp-totals');
    if (totEl) totEl.innerHTML = calcSiImpTotalsHtml(impLines, numParse(subEl && subEl.value) || 0);
  }
}

function prefillSIFromCert(certId) {
  if (!certId) return;
  const cert = DB.getById('certificates', certId);
  if (!cert) return;
  const contract = cert.contract_id ? DB.getById('contracts', cert.contract_id) : null;
  // clear PO selection if cert selected
  const poEl   = document.getElementById('si-po');
  if (poEl) poEl.value = '';
  const net    = cert.net_amount || 0;
  const tax    = Math.round(net * _defIvaRate()) / 100;
  const subEl  = document.getElementById('si-subtotal');
  const taxEl  = document.getElementById('si-tax');
  const supEl  = document.getElementById('si-supplier');
  const projEl = document.getElementById('si-project');
  if (subEl)  subEl.value  = numFmt(net);
  if (taxEl)  taxEl.value  = numFmt(tax);
  if (supEl  && contract && contract.contractor_id) supEl.value  = contract.contractor_id;
  if (projEl && cert.project_id)                    projEl.value = cert.project_id;
  siRecalcTotal();
  // prefill notes
  const notesEl = document.getElementById('si-notes');
  if (notesEl && !notesEl.value) {
    notesEl.value = 'Factura de certificación ' + cert.number + (contract ? ' — Contrato ' + contract.number : '');
  }
}

function siRecalcFromSubtotal() {
  var sub  = numParse(document.getElementById('si-subtotal').value);
  var rate = _siReadIvaRate();
  var taxEl = document.getElementById('si-tax');
  if (taxEl && document.activeElement !== taxEl) taxEl.value = numFmt(Math.round(sub * rate) / 100);
  siRecalcTotal();
}

function siRecalcFromRate() {
  var sub  = numParse(document.getElementById('si-subtotal').value);
  var rate = _siReadIvaRate();
  var taxEl = document.getElementById('si-tax');
  if (taxEl) taxEl.value = numFmt(Math.round(sub * rate) / 100);
  siRecalcTotal();
}

function siRecalcTotal() {
  var summEl = document.getElementById('si-tax-summary');
  if (summEl) summEl.innerHTML = buildSiTaxSummaryHtml();
  var impTotEl = document.getElementById('si-imp-totals');
  if (impTotEl) impTotEl.innerHTML = calcSiImpTotalsHtml((window._siImpLines || []).filter(Boolean));
}

function recalcSI() { siRecalcFromSubtotal(); }

// Actualiza el hint/placeholder del N° de comprobante según el tipo elegido
function _siUpdateNumHint() {
  var tipoEl = document.getElementById('si-tipo-comp');
  var hintEl = document.getElementById('si-num-hint');
  var numEl  = document.getElementById('si-num');
  if (!tipoEl || typeof fiscalFormatInfo !== 'function') return;
  var legal = (typeof fiscalIsLegalType !== 'function') || fiscalIsLegalType(tipoEl.value);
  var info = fiscalFormatInfo(fiscalCountry());
  if (hintEl) hintEl.textContent = legal ? info.hint : 'Comprobante no fiscal — formato libre';
  if (numEl) numEl.setAttribute('placeholder', legal ? (info.example || '') : '');
}

function saveSI(id) {
  const supplierId = document.getElementById('si-supplier').value;
  if (!supplierId) { toast('El proveedor es obligatorio', 'error'); return; }

  // Validar formato del N° de comprobante para comprobantes fiscales (Contabilidad A)
  var siTipo = document.getElementById('si-tipo-comp').value;
  var siNum = document.getElementById('si-num').value.trim();
  if (typeof fiscalIsLegalType === 'function' && fiscalIsLegalType(siTipo)) {
    var siNorm = fiscalNormalizeNumber(siNum, fiscalCountry());
    if (!siNorm.ok) { toast(siNorm.message, 'error'); return; }
    siNum = siNorm.value;
  } else if (!siNum) {
    var _yrFP2 = new Date().getFullYear();
    siNum = 'FPROV-' + _yrFP2 + '-' + String(nextDocSeq(DB.getAll('supplierInvoices'),'number','FPROV-'+_yrFP2)).padStart(3, '0');
  }
  var sub       = numParse(document.getElementById('si-subtotal').value);
  var ivaRate   = _siReadIvaRate();
  var taxRaw    = numParse(document.getElementById('si-tax').value);
  var tax       = isNaN(taxRaw) ? Math.round(sub * ivaRate) / 100 : taxRaw;
  var taxes     = (window._siTaxLines || []).filter(Boolean).filter(function(t) { return t.amount > 0; });
  var percIva   = taxes.filter(function(t) { return t.type === 'perc_iva'; }).reduce(function(s, t) { return s + t.amount; }, 0);
  var percIibb  = taxes.filter(function(t) { return t.type === 'perc_iibb'; }).reduce(function(s, t) { return s + t.amount; }, 0);
  // Las RETENCIONES (Ganancias/IVA/SUSS) se practican AL PAGAR: reducen el neto a
  // pagar, NO integran el total de la factura. Las percepciones y demás sí suman.
  var retTotal      = taxes.filter(function(t) { return SI_RETENTION_TYPES.indexOf(t.type) !== -1; }).reduce(function(s, t) { return s + (t.amount || 0); }, 0);
  var addToTotal    = taxes.filter(function(t) { return SI_RETENTION_TYPES.indexOf(t.type) === -1; }).reduce(function(s, t) { return s + (t.amount || 0); }, 0);
  var certId    = document.getElementById('si-cert').value || '';
  var imputacion = (window._siImpLines || []).filter(Boolean).filter(function(l) { return l.rubro_id || l.amount; });

  if (imputacion.length) {
    var imputado = imputacion.reduce(function(s, l) { return s + (l.amount || 0); }, 0);
    if (Math.abs(imputado - sub) > 0.01) {
      toast('Imputacion incorrecta: se imputaron ' + fmtMoney(imputado) + ' pero el neto es ' + fmtMoney(sub), 'error');
      return;
    }
  }
  var data = {
    number:           siNum,
    tipo_comprobante: siTipo,
    po_id:            document.getElementById('si-po').value || '',
    cert_id:          certId,
    supplier_id:      supplierId,
    project_id:       document.getElementById('si-project').value || '',
    company_id:       document.getElementById('si-company') ? document.getElementById('si-company').value || '' : '',
    date:             document.getElementById('si-date').value,
    due_date:         document.getElementById('si-due').value,
    subtotal:         sub,
    iva_rate:         ivaRate,
    tax:         tax,
    perc_iva:    percIva,
    perc_iibb:   percIibb,
    taxes:       taxes,
    retentions_total: retTotal,
    total:       sub + tax + addToTotal,
    net_to_pay:  sub + tax + addToTotal - retTotal,
    status:      id ? ((DB.getById('supplierInvoices', id) || {}).status || 'pending') : 'pending',
    notes:       document.getElementById('si-notes').value.trim(),
    contab_tipo: document.getElementById('si-contab-tipo') ? (document.getElementById('si-contab-tipo').value || 'A') : 'A',
    imputacion:  imputacion,
  };
  var savedId;
  if (id) { DB.update('supplierInvoices', id, data); toast('Factura actualizada', 'success'); savedId = id; }
  else    { var nsi = DB.insert('supplierInvoices', data); toast('Factura creada', 'success'); savedId = nsi.id; }

  if (certId) {
    DB.update('certificates', certId, { supplier_invoice_id: savedId });
  }

  // Generate journal entry from imputacion lines. La clasificación contable (A/B/AB)
  // se hereda de la certificación asociada (si la factura la origina) para postear en
  // el libro correcto; sin cert queda en libro A.
  if (typeof autoJournalEntryABImp === 'function' || typeof autoJournalEntryFromImputacion === 'function') {
    var jeTaxes = { iva: tax };
    if (percIva  > 0) jeTaxes.percIva  = percIva;
    if (percIibb > 0) jeTaxes.percIibb = percIibb;
    // Sellos y "otro" integran el total pero antes no entraban al asiento → el pasivo
    // a Proveedores quedaba corto. Ahora se pasan para generar su propia línea.
    var _jeSellos = taxes.filter(function(t){ return t.type === 'sellos'; }).reduce(function(s,t){ return s + (t.amount||0); }, 0);
    var _jeOtros  = taxes.filter(function(t){ return t.type === 'otro'; }).reduce(function(s,t){ return s + (t.amount||0); }, 0);
    if (_jeSellos > 0) jeTaxes.sellos = _jeSellos;
    if (_jeOtros  > 0) jeTaxes.otros  = _jeOtros;
    var _sup = DB.getById('suppliers', supplierId) || {};
    var _cert = certId ? DB.getById('certificates', certId) : null;
    // La certificación con split A/B (AB) manda: define el prorrateo entre libros.
    // Si no hay split, se usa el libro elegido en la factura (heredable del cert).
    var _tipo = (_cert && _cert.contab_tipo === 'AB') ? 'AB' : (data.contab_tipo || 'A');
    var _jeOpts = {
      project_id: data.project_id || '', counterparty: _sup.name || _sup.legal_name || '', currency: data.currency || '',
      contab_tipo: _tipo, contab_pct_a: (_cert && _cert.contab_pct_a) || 0
    };
    if (typeof autoJournalEntryABImp === 'function') {
      autoJournalEntryABImp('fact_proveedor', imputacion, sub, data.total, jeTaxes, data.date, data.number, _jeOpts);
    } else {
      autoJournalEntryFromImputacion('fact_proveedor', imputacion, sub, data.total, jeTaxes, data.date, data.number, _jeOpts);
    }
  }

  // Upload pending files async (after save so we have the record ID)
  var pendingFiles = (window._siPendingFiles || []).slice();
  window._siPendingFiles = [];
  window._siImpLines = [];
  window._siTaxLines = [];
  closeModal();
  _refreshCurrentComprasView();

  if (pendingFiles.length && !_SUPA.session) {
    toast('Factura guardada, pero los comprobantes adjuntos no se subieron porque no hay sesión activa. Adjuntalos manualmente desde la factura.', 'warning');
  }
  if (pendingFiles.length && _SUPA.session) {
    (async function() {
      var record = DB.getById('supplierInvoices', savedId) || {};
      var atts = JSON.parse(JSON.stringify(record.attachments || []));
      var ok = 0, failed = [];
      for (var _f = 0; _f < pendingFiles.length; _f++) {
        var res = await _SUPA.uploadFile('supplierInvoices', savedId, pendingFiles[_f]);
        if (!res.error) {
          atts.push({ name: pendingFiles[_f].name, path: res.path, size: pendingFiles[_f].size, uploaded_at: new Date().toISOString() });
          ok++;
        } else {
          failed.push(pendingFiles[_f].name);
        }
      }
      if (ok) {
        DB.update('supplierInvoices', savedId, { attachments: atts });
        toast(ok + ' comprobante(s) adjuntado(s)', 'success');
        _refreshCurrentComprasView();
      }
      if (failed.length) {
        toast('No se pudieron subir: ' + failed.join(', '), 'error');
      }
    })();
  }
}

function markSIPaid(id) {
  DB.update('supplierInvoices', id, { status: 'paid' });
  toast('Factura marcada como pagada', 'success');
  _refreshCurrentComprasView();
}

function deleteSI(id) {
  confirmDialog('¿Eliminar esta factura de proveedor?', () => {
    DB.remove('supplierInvoices', id);
    toast('Factura eliminada', 'warning');
    _refreshCurrentComprasView();
  });
}

// ---- SI TAX TYPES ----
var SI_TAX_TYPES = [
  { id: 'perc_iva',  label: 'Percepciones IVA' },
  { id: 'perc_iibb', label: 'Percepciones IIBB / Sel. Ingresos' },
  { id: 'ret_gan',   label: 'Retencion Ganancias' },
  { id: 'ret_iva',   label: 'Retencion IVA' },
  { id: 'suss',      label: 'Retencion SUSS' },
  { id: 'sellos',    label: 'Impuesto de Sellos' },
  { id: 'otro',      label: 'Otro' },
];

// Retenciones: se practican al pagar (reducen el neto a pagar), NO integran el
// total de la factura. El resto (percepciones, sellos, otro) sí suma al total.
var SI_RETENTION_TYPES = ['ret_gan', 'ret_iva', 'suss'];

// Alícuota de IVA por defecto según el país de la empresa activa (editable en el form).
function _defIvaRate() {
  var c = (typeof fiscalCountry === 'function') ? fiscalCountry() : 'AR';
  return c === 'US' ? 0 : (c === 'UY' ? 22 : 21);
}

// Lee la alícuota del form respetando el 0% (Exento): NO usar `|| 21`, que pisa el 0.
function _siReadIvaRate() {
  var r = parseFloat((document.getElementById('si-iva-rate') || {}).value);
  return isNaN(r) ? _defIvaRate() : r;
}

window._siTaxLines = [];

// ---- SI IMPUTACION ----
window._siImpLines = [];

function buildSiImpRow(line, i, rubros) {
  var rHtml = '<option value="">— Rubro —</option>' +
    rubros.map(function(r) {
      return '<option value="' + r.id + '" data-account="' + (r.account_code || '') + '" data-aname="' + (r.account_name || '') + '"' +
        (line.rubro_id === r.id ? ' selected' : '') + '>' + r.code + ' — ' + r.name + '</option>';
    }).join('');
  var acctText = line.account_code ? (line.account_code + (line.account_name ? ' — ' + line.account_name : '')) : '—';
  return '<div id="si-imp-row-' + i + '" style="display:grid;grid-template-columns:3fr 2fr 130px 36px;gap:6px;margin-bottom:6px;align-items:center">' +
    '<select class="form-control" style="font-size:12px" onchange="siImpOnRubroChange(' + i + ',this)">' + rHtml + '</select>' +
    '<div id="si-imp-acct-' + i + '" style="font-size:11px;color:var(--text-muted);padding:2px 6px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;background:var(--bg);border-radius:var(--radius-sm);min-height:32px;display:flex;align-items:center">' + acctText + '</div>' +
    '<input class="form-control" style="font-size:12px" type="number" min="0" value="' + (line.amount || 0) + '" oninput="siImpUpdateField(' + i + ',\'amount\',+this.value)">' +
    '<button class="btn-ghost btn danger" onclick="siRemoveImpLine(' + i + ')"><i class="fas fa-times"></i></button>' +
  '</div>';
}

function siImpOnRubroChange(i, sel) {
  if (!window._siImpLines[i]) window._siImpLines[i] = {};
  var opt = sel.options[sel.selectedIndex];
  window._siImpLines[i].rubro_id     = opt.value;
  window._siImpLines[i].account_code = opt.getAttribute('data-account') || '';
  window._siImpLines[i].account_name = opt.getAttribute('data-aname')   || '';
  var el = document.getElementById('si-imp-acct-' + i);
  if (el) {
    var code = window._siImpLines[i].account_code;
    var name = window._siImpLines[i].account_name;
    el.textContent = code ? (code + (name ? ' — ' + name : '')) : '—';
    el.style.color = code ? 'var(--text)' : 'var(--text-muted)';
  }
}

function siImpUpdateField(i, field, val) {
  if (!window._siImpLines[i]) window._siImpLines[i] = {};
  window._siImpLines[i][field] = val;
  var el = document.getElementById('si-imp-totals');
  if (el) el.innerHTML = calcSiImpTotalsHtml(window._siImpLines.filter(Boolean));
}

function siAddImpLine() {
  var rubros   = DB.getAll('rubros').filter(function(r) { return r.active !== false; }).sort(function(a, b) { return a.code.localeCompare(b.code); });
  var newLine  = { rubro_id: '', account_code: '', account_name: '', amount: 0 };
  window._siImpLines.push(newLine);
  var i    = window._siImpLines.length - 1;
  var cont = document.getElementById('si-imp-lines');
  var div  = document.createElement('div');
  div.innerHTML = buildSiImpRow(newLine, i, rubros);
  cont.appendChild(div.firstElementChild);
}

function siRemoveImpLine(i) {
  var row = document.getElementById('si-imp-row-' + i);
  if (row) row.remove();
  window._siImpLines[i] = null;
  var el = document.getElementById('si-imp-totals');
  if (el) el.innerHTML = calcSiImpTotalsHtml(window._siImpLines.filter(Boolean));
}

// ---- SI TAX LINES ----
function buildSiTaxRow(line, i) {
  var typeOpts = SI_TAX_TYPES.map(function(t) {
    return '<option value="' + t.id + '"' + (line.type === t.id ? ' selected' : '') + '>' + t.label + '</option>';
  }).join('');
  return '<div id="si-tax-row-' + i + '" style="display:grid;grid-template-columns:1fr 150px 36px;gap:6px;margin-bottom:6px;align-items:center">' +
    '<select class="form-control" style="font-size:12px" onchange="siUpdateTaxLineType(' + i + ',this.value)">' + typeOpts + '</select>' +
    '<input class="form-control" style="font-size:12px;text-align:right" type="number" min="0" step="0.01" placeholder="0.00" value="' + (line.amount || 0) + '" oninput="siUpdateTaxLineAmount(' + i + ',+this.value)">' +
    '<button class="btn-ghost btn danger" onclick="siRemoveTaxLine(' + i + ')"><i class="fas fa-times"></i></button>' +
  '</div>';
}

function siAddTaxLine() {
  var newLine = { type: 'perc_iva', amount: 0 };
  window._siTaxLines.push(newLine);
  var i    = window._siTaxLines.length - 1;
  var cont = document.getElementById('si-tax-lines');
  if (!cont) return;
  var empty = document.getElementById('si-tax-empty');
  if (empty) empty.remove();
  var hdr = document.getElementById('si-tax-lines-header');
  if (hdr) hdr.style.display = '';
  var div = document.createElement('div');
  div.innerHTML = buildSiTaxRow(newLine, i);
  cont.appendChild(div.firstElementChild);
  siRecalcTotal();
}

function siRemoveTaxLine(i) {
  var row = document.getElementById('si-tax-row-' + i);
  if (row) row.remove();
  window._siTaxLines[i] = null;
  siRecalcTotal();
}

function siUpdateTaxLineType(i, typeId) {
  if (!window._siTaxLines[i]) window._siTaxLines[i] = { type: typeId, amount: 0 };
  window._siTaxLines[i].type = typeId;
  siRecalcTotal();
}

function siUpdateTaxLineAmount(i, val) {
  if (!window._siTaxLines[i]) window._siTaxLines[i] = { type: 'otro', amount: 0 };
  window._siTaxLines[i].amount = val || 0;
  siRecalcTotal();
}

function buildSiTaxSummaryHtml(opts) {
  opts = opts || {};
  var sub      = (opts.sub      !== undefined) ? opts.sub      : numParse((document.getElementById('si-subtotal') || {}).value);
  var iva      = (opts.iva      !== undefined) ? opts.iva      : numParse((document.getElementById('si-tax')      || {}).value);
  var ivaRate  = (opts.ivaRate  !== undefined) ? opts.ivaRate  : (_siReadIvaRate());
  var taxLines = (opts.taxLines !== undefined) ? opts.taxLines : ((window._siTaxLines || []).filter(Boolean).filter(function(t) { return t.amount > 0; }));
  var isRet = function(t) { return SI_RETENTION_TYPES.indexOf(t.type) !== -1; };
  var addToTotal = taxLines.filter(function(t){ return !isRet(t); }).reduce(function(s, t) { return s + (t.amount || 0); }, 0);
  var retTotal   = taxLines.filter(isRet).reduce(function(s, t) { return s + (t.amount || 0); }, 0);
  var total    = sub + iva + addToTotal;

  var rows = '<table style="width:100%;border-collapse:collapse">' +
    '<tr>' +
      '<td style="font-size:13px;color:var(--text-muted);padding:3px 0">Neto:</td>' +
      '<td style="text-align:right;font-size:13px;font-weight:600;padding:3px 0">' + fmtMoney(sub) + '</td>' +
    '</tr>' +
    '<tr>' +
      '<td style="font-size:13px;color:var(--text-muted);padding:3px 0">IVA (' + ivaRate + '%):</td>' +
      '<td style="text-align:right;font-size:13px;font-weight:600;padding:3px 0">' + fmtMoney(iva) + '</td>' +
    '</tr>';

  // Percepciones y demás que suman al total
  taxLines.filter(function(t){ return !isRet(t); }).forEach(function(t) {
    var typeInfo = SI_TAX_TYPES.find(function(x) { return x.id === t.type; }) || { label: t.type || 'Impuesto' };
    rows += '<tr>' +
      '<td style="font-size:13px;color:var(--text-muted);padding:3px 0">' + typeInfo.label + ':</td>' +
      '<td style="text-align:right;font-size:13px;font-weight:600;padding:3px 0">' + fmtMoney(t.amount) + '</td>' +
    '</tr>';
  });

  rows +=
    '<tr><td colspan="2" style="padding:6px 0 4px"><div style="border-top:2px solid var(--primary)"></div></td></tr>' +
    '<tr>' +
      '<td style="font-weight:800;font-size:15px;color:var(--primary)">TOTAL FACTURA:</td>' +
      '<td style="text-align:right;font-weight:800;font-size:16px;color:var(--primary)">' + fmtMoney(total) + '</td>' +
    '</tr>';

  // Retenciones: se descuentan al pagar (no integran el total)
  if (retTotal > 0) {
    taxLines.filter(isRet).forEach(function(t) {
      var typeInfo = SI_TAX_TYPES.find(function(x) { return x.id === t.type; }) || { label: t.type || 'Retención' };
      rows += '<tr>' +
        '<td style="font-size:12px;color:var(--danger);padding:3px 0">− ' + typeInfo.label + ' (se retiene al pagar):</td>' +
        '<td style="text-align:right;font-size:12px;color:var(--danger);padding:3px 0">−' + fmtMoney(t.amount) + '</td>' +
      '</tr>';
    });
    rows +=
      '<tr>' +
        '<td style="font-weight:700;font-size:13px;color:var(--text)">NETO A PAGAR:</td>' +
        '<td style="text-align:right;font-weight:700;font-size:14px;color:var(--text)">' + fmtMoney(total - retTotal) + '</td>' +
      '</tr>';
  }

  rows += '</table>';
  return rows;
}

function calcSiImpTotalsHtml(lines, netoOverride) {
  var valid = lines.filter(Boolean);
  var imputado = valid.reduce(function(s, l) { return s + (l.amount || 0); }, 0);
  var neto = (netoOverride !== undefined && netoOverride !== null) ? netoOverride : (function() {
    var el = document.getElementById('si-subtotal');
    return el ? (numParse(el.value) || 0) : 0;
  })();
  if (!valid.length) {
    if (neto > 0) return '<span style="color:var(--warning,#f59e0b)"><i class="fas fa-exclamation-triangle"></i> Sin imputar — Neto a imputar: <strong>' + fmtMoney(neto) + '</strong></span>';
    return '<span style="color:var(--text-muted)">Sin lineas de imputacion</span>';
  }
  var diff = neto - imputado;
  var ok = Math.abs(diff) < 0.01;
  var color = ok ? 'var(--success,#22c55e)' : (diff > 0 ? 'var(--warning,#f59e0b)' : 'var(--danger,#ef4444)');
  return 'Neto: <strong>' + fmtMoney(neto) + '</strong> &nbsp;|&nbsp; Imputado: <strong style="color:' + color + '">' + fmtMoney(imputado) + '</strong>' +
    (ok ? ' <i class="fas fa-check-circle" style="color:' + color + '"></i>'
        : ' &nbsp;|&nbsp; <span style="color:' + color + ';font-weight:600">' + (diff > 0 ? 'Faltan ' + fmtMoney(diff) + ' por imputar' : 'Excede por ' + fmtMoney(-diff)) + '</span>');
}

function exportSIs() {
  const suppliers = DB.getAll('suppliers');
  let sis = DB.getAll('supplierInvoices');
  const f = window._siFilters || {};
  if (f.q) sis = sis.filter(si => { const sup = suppliers.find(s=>s.id===si.supplier_id); return (si.number||'').toLowerCase().includes(f.q) || (sup && sup.name.toLowerCase().includes(f.q)); });
  if (f.status) sis = sis.filter(si => si.status === f.status);
  if (f.period) { const r = _periodRange(f.period); sis = sis.filter(si => si.date && si.date >= r.from && si.date <= r.to); }
  const projects = DB.getAll('projects');
  const pos = DB.getAll('purchaseOrders');
  const companies = DB.getAllCompanies();
  const ST = { pending:'Pendiente', paid:'Pagada', cancelled:'Anulada' };
  exportXLSX('facturas_proveedores.xlsx',
    ['N° Factura','Tipo Comp.','OC Origen','Proveedor','Proyecto','Razón Social','Fecha','Vencimiento','Subtotal','IVA','Total','Estado'],
    sis.map(si => [
      si.number, si.tipo_comprobante || '',
      pos.find(p=>p.id===si.po_id)?.number || '',
      suppliers.find(s=>s.id===si.supplier_id)?.name || '',
      projects.find(p=>p.id===si.project_id)?.name || '',
      companies.find(c=>c.id===si.company_id)?.name || '',
      si.date, si.due_date,
      si.subtotal || 0, si.tax || 0, si.total || 0,
      ST[si.status] || si.status
    ])
  );
  toast(sis.length + ' facturas exportadas', 'success');
}
