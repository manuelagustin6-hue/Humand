/* ===== MÓDULO: ASIENTOS AUTOMÁTICOS ===== */

// Próximo número de asiento por AÑO calculado como max+1 sobre los existentes
// (no length+1, que repite números al borrar o al mezclar auto+manual).
function nextJournalNumber() {
  var year = new Date().getFullYear();
  var prefix = 'AS-' + year + '-';
  var max = 0;
  DB.getAll('journalEntries').forEach(function(e) {
    var n = (e && e.number) || '';
    if (n.indexOf(prefix) === 0) {
      var num = parseInt(n.slice(prefix.length), 10);
      if (!isNaN(num) && num > max) max = num;
    }
  });
  return prefix + String(max + 1).padStart(4, '0');
}

var AJ_TYPES = [
  { id: 'fact_emitida',        name: 'Factura Emitida',          desc: 'Al emitir factura a cliente',           icon: 'fa-file-invoice-dollar', default_side: 'debit', side_label: 'Cuenta a Cobrar (AR) — contraparte de cada rubro de venta', has_iva: true },
  { id: 'nc_emitida',          name: 'Nota de Credito Emitida',  desc: 'Al emitir nota de credito a cliente',   icon: 'fa-file-circle-minus',   default_side: 'debit',  side_label: 'Cuenta de Ventas (devolucion)' },
  { id: 'nd_emitida',          name: 'Nota de Debito Emitida',   desc: 'Al emitir nota de debito a cliente',    icon: 'fa-file-circle-plus',    default_side: 'debit',  side_label: 'Cuenta a Cobrar (AR)' },
  { id: 'nc_proveedor',        name: 'Nota de Credito Recibida', desc: 'Al recibir nota de credito de proveedor',icon: 'fa-file-circle-minus',  default_side: 'debit',  side_label: 'Cuenta a Pagar (AP) — devolucion' },
  { id: 'nd_proveedor',        name: 'Nota de Debito Recibida',  desc: 'Al recibir nota de debito de proveedor', icon: 'fa-file-circle-plus',   default_side: 'credit', side_label: 'Cuenta a Pagar (AP) — cargo adicional' },
  { id: 'cobro_cliente',       name: 'Cobro de Cliente',         desc: 'Al registrar cobro de cliente',         icon: 'fa-hand-holding-dollar', default_side: 'debit',  side_label: 'Cuenta Caja / Banco (ingreso)' },
  { id: 'certificacion',       name: 'Certificacion de Obra',    desc: 'Al aprobar certificacion',              icon: 'fa-certificate',         default_side: 'credit', side_label: 'Cuenta de Certificaciones' },
  { id: 'fact_proveedor',      name: 'Factura Proveedor',        desc: 'Al cargar factura de proveedor',        icon: 'fa-file-invoice',        default_side: 'credit', side_label: 'Cuenta a Pagar (AP) — contraparte de cada rubro de costo', has_iva: true, has_percepciones: true },
  { id: 'orden_pago',          name: 'Orden de Pago',            desc: 'Al emitir pago a proveedor',            icon: 'fa-money-bill-wave',     default_side: 'credit', side_label: 'Cuenta Caja / Banco (egreso)' },
  { id: 'retencion_iva',       name: 'Retencion IVA',            desc: 'Al generar retencion de IVA',           icon: 'fa-percentage',          default_side: 'credit', side_label: 'Cuenta IVA Retenido' },
  { id: 'retencion_ganancias', name: 'Retencion Ganancias',      desc: 'Al generar retencion de Ganancias',     icon: 'fa-percentage',          default_side: 'credit', side_label: 'Cuenta Ret. Ganancias' },
  { id: 'ingreso_caja',        name: 'Ingreso Caja / Banco',     desc: 'Al registrar ingreso en caja o banco',  icon: 'fa-landmark',            default_side: 'debit',  side_label: 'Cuenta Caja / Banco' },
  { id: 'egreso_caja',         name: 'Egreso Caja / Banco',      desc: 'Al registrar egreso de caja o banco',   icon: 'fa-landmark',            default_side: 'credit', side_label: 'Cuenta Caja / Banco' },
];

function renderAsientos() {
  var content = document.getElementById('content');
  content.innerHTML =
    '<div class="page-header"><div>' +
      '<div class="page-title"><i class="fas fa-magic" style="margin-right:8px;color:var(--primary)"></i>Asientos Automaticos</div>' +
      '<div class="page-subtitle">Asigne una cuenta contable por tipo de operacion. El sistema generara el asiento automaticamente al registrar cada operacion.</div>' +
    '</div></div>' +
    ajBuildPendingSection() +
    '<div class="card">' +
      '<table class="table">' +
        '<thead><tr>' +
          '<th>Tipo de Operacion</th>' +
          '<th>Cuenta Contable</th>' +
          '<th>Lado</th>' +
          '<th>Concepto Modelo</th>' +
          '<th>Estado</th>' +
          '<th style="width:110px"></th>' +
        '</tr></thead>' +
        '<tbody id="aj-tbody">' + ajBuildRows() + '</tbody>' +
      '</table>' +
    '</div>';
  // Re-enganchar el selector de columnas: este módulo se re-dibuja solo al
  // configurar una fila (sin pasar por navigate()), así que lo llamamos acá.
  if (typeof autoAttachColumnChoosers === 'function') autoAttachColumnChoosers('asientos');
}

function ajBuildRows() {
  var html = '';
  AJ_TYPES.forEach(function(type) {
    var cfg = ajGetConfig(type.id);
    var isConfigured = cfg && cfg.account;
    var statusHtml = !isConfigured
      ? '<span class="badge badge-gray">Sin configurar</span>'
      : (cfg.active
          ? '<span class="badge badge-green">Activo</span>'
          : '<span class="badge badge-yellow">Inactivo</span>');
    var accountCell = isConfigured
      ? '<b>' + cfg.account + '</b><br><span style="color:var(--text-muted);font-size:11px">' + (cfg.account_name || '') + '</span>'
      : '<span style="color:var(--border)">—</span>';
    var sideCell = isConfigured
      ? (cfg.account_side === 'debit'
          ? '<span class="badge badge-blue" style="font-size:11px">Debito</span>'
          : '<span class="badge badge-cyan" style="font-size:11px">Credito</span>')
      : '';
    var conceptCell = (cfg && cfg.concept_template)
      ? '<span style="font-size:12px">' + cfg.concept_template + '</span>'
      : '<span style="color:var(--border)">—</span>';
    html +=
      '<tr>' +
        '<td><i class="fas ' + type.icon + '" style="color:var(--primary);margin-right:8px"></i>' +
          '<b>' + type.name + '</b>' +
          '<br><span style="font-size:11px;color:var(--text-muted)">' + type.desc + '</span>' +
        '</td>' +
        '<td style="font-size:12px;">' + accountCell + '</td>' +
        '<td>' + sideCell + '</td>' +
        '<td style="font-size:12px;">' + conceptCell + '</td>' +
        '<td>' + statusHtml + '</td>' +
        '<td><button class="btn btn-sm btn-secondary" onclick="ajEditType(\'' + type.id + '\')"><i class="fas fa-cog"></i> Configurar</button></td>' +
      '</tr>';
  });
  return html;
}

// ---- CONFIG STORAGE ----
function ajGetConfig(operationId) {
  var configs = DB.getAll('autoJournalConfig');
  return configs.find(function(c) { return c.operation_id === operationId; }) || null;
}

function ajSaveConfig(operationId, config) {
  var db = DB.get();
  if (!db.autoJournalConfig) db.autoJournalConfig = [];
  var idx = db.autoJournalConfig.findIndex(function(c) { return c.operation_id === operationId; });
  var record = Object.assign({}, config, { operation_id: operationId, updated_at: now() });
  if (idx === -1) {
    record.created_at = now();
    db.autoJournalConfig.push(record);
  } else {
    db.autoJournalConfig[idx] = Object.assign({}, db.autoJournalConfig[idx], record);
  }
  DB.save(db);
}

// ---- PENDIENTES (asientos que no se pudieron generar por falta de config) ----
// En vez de descartar en silencio, se guardan con el motivo para no perderlos y
// poder reintentarlos una vez mapeada la cuenta.
function _recordPendingJournal(opType, amount, date, ref, desc, opts, reason) {
  try {
    opts = opts || {};
    var rec = {
      operation_type: opType, amount: amount, date: date || now().split('T')[0],
      reference: ref || '', description: desc || '',
      project_id: opts.project_id || '', counterparty: opts.counterparty || '',
      currency: opts.currency || '', book: opts.book || 'A',
      counter_account: opts.counterAccount || '', counter_name: opts.counterName || '',
      reason: reason || '', status: 'pending',
    };
    if (opts._imputacion) { rec.kind = 'imputacion'; rec.imputacion = opts._imputacion; rec.neto = opts._neto; rec.total = opts._total; rec.taxes = opts._taxes; }
    else { rec.kind = 'simple'; }
    DB.insert('pendingJournalEntries', rec);
  } catch (e) { console.error('pendingJournal:', e); }
}

function ajPendingCount() {
  return DB.getAll('pendingJournalEntries').filter(function (p) { return p.status !== 'done'; }).length;
}

function _ajRepost(p) {
  var opts = { project_id: p.project_id, counterparty: p.counterparty, currency: p.currency, book: p.book, counterAccount: p.counter_account, counterName: p.counter_name, _noPend: true };
  return (p.kind === 'imputacion')
    ? autoJournalEntryFromImputacion(p.operation_type, p.imputacion || [], p.neto, p.total, p.taxes, p.date, p.reference, opts)
    : autoJournalEntry(p.operation_type, p.amount, p.date, p.reference, p.description, opts);
}

function ajRetryPending(id) {
  var p = DB.getById('pendingJournalEntries', id);
  if (!p) return;
  if (_ajRepost(p)) { DB.remove('pendingJournalEntries', id); toast('Asiento generado', 'success'); }
  else { toast('Todavía falta configurar la cuenta de este tipo', 'warning'); }
  renderAsientos();
}

function ajRetryAllPending() {
  var pend = DB.getAll('pendingJournalEntries').filter(function (p) { return p.status !== 'done'; });
  var ok = 0;
  pend.forEach(function (p) { if (_ajRepost(p)) { DB.remove('pendingJournalEntries', p.id); ok++; } });
  toast(ok + ' asiento(s) generado(s)' + (ok < pend.length ? ' · ' + (pend.length - ok) + ' siguen pendientes' : ''), ok ? 'success' : 'warning');
  renderAsientos();
}

function ajDiscardPending(id) {
  confirmDialog('¿Descartar este asiento pendiente? No se registrará.', function () {
    DB.remove('pendingJournalEntries', id);
    toast('Pendiente descartado', 'warning');
    renderAsientos();
  });
}

function ajBuildPendingSection() {
  var pend = DB.getAll('pendingJournalEntries').filter(function (p) { return p.status !== 'done'; });
  if (!pend.length) return '';
  var typeName = function (id) { var t = AJ_TYPES.find(function (x) { return x.id === id; }); return t ? t.name : id; };
  var rows = pend.map(function (p) {
    return '<tr>' +
      '<td>' + escapeHtml(typeName(p.operation_type)) + '</td>' +
      '<td>' + fmtDate(p.date) + '</td>' +
      '<td style="font-size:12px">' + escapeHtml(p.reference || '') + (p.counterparty ? ' · ' + escapeHtml(p.counterparty) : '') + '</td>' +
      '<td class="number-cell text-right">' + fmtMoney(p.amount, p.currency) + '</td>' +
      '<td style="font-size:12px;color:var(--danger)">' + escapeHtml(p.reason || '') + '</td>' +
      '<td style="white-space:nowrap">' +
        '<button class="btn btn-sm btn-primary" onclick="ajRetryPending(\'' + p.id + '\')"><i class="fas fa-rotate"></i> Reintentar</button> ' +
        '<button class="btn btn-sm btn-ghost danger" onclick="ajDiscardPending(\'' + p.id + '\')"><i class="fas fa-trash"></i></button>' +
      '</td></tr>';
  }).join('');
  return '<div class="card" style="margin-bottom:16px;border-left:4px solid var(--warning,#f59e0b)">' +
    '<div class="card-header" style="display:flex;justify-content:space-between;align-items:center">' +
      '<span class="card-title"><i class="fas fa-triangle-exclamation" style="color:var(--warning)"></i> Asientos pendientes de ajustar (' + pend.length + ')</span>' +
      '<button class="btn btn-sm btn-secondary" onclick="ajRetryAllPending()"><i class="fas fa-rotate"></i> Reintentar todos</button>' +
    '</div>' +
    '<div class="card-body" style="padding:0"><div class="table-wrap"><table class="table">' +
      '<thead><tr><th>Tipo</th><th>Fecha</th><th>Referencia</th><th class="text-right">Importe</th><th>Motivo</th><th></th></tr></thead>' +
      '<tbody>' + rows + '</tbody></table></div></div></div>';
}

// ---- EDIT MODAL ----
function ajEditType(typeId) {
  var type = AJ_TYPES.find(function(t) { return t.id === typeId; });
  if (!type) return;
  var cfg = ajGetConfig(typeId) || {};
  var accounts = DB.getAll('accounts').sort(function(a, b) { return a.code.localeCompare(b.code); });
  var aoHtml = '<option value="">— Seleccionar cuenta —</option>' +
    accounts.map(function(a) {
      return '<option value="' + a.code + '" data-name="' + (a.name || '') + '">' + a.code + ' — ' + a.name + '</option>';
    }).join('');

  var currentSide = cfg.account_side || type.default_side;

  var body =
    '<div style="background:var(--bg);border-radius:var(--radius-sm);padding:10px 14px;margin-bottom:20px">' +
      '<div style="font-size:14px;font-weight:600;margin-bottom:4px">' +
        '<i class="fas ' + type.icon + '" style="color:var(--primary);margin-right:8px"></i>' + type.name +
      '</div>' +
      '<div style="font-size:12px;color:var(--text-muted);margin-bottom:6px">' + type.desc + '</div>' +
      '<div style="font-size:12px;color:var(--primary)">' +
        '<i class="fas fa-info-circle" style="margin-right:4px"></i>Configure: <b>' + type.side_label + '</b>' +
      '</div>' +
    '</div>' +
    '<div class="form-group">' +
      '<label>Cuenta Contable *</label>' +
      '<select id="aj-account" class="form-control" onchange="ajOnAccountChange()">' + aoHtml + '</select>' +
      '<input type="hidden" id="aj-account-name">' +
    '</div>' +
    '<div class="form-group">' +
      '<label>Lado del Asiento</label>' +
      '<select id="aj-side" class="form-control">' +
        '<option value="debit"' + (currentSide === 'debit' ? ' selected' : '') + '>Debito (cargo)</option>' +
        '<option value="credit"' + (currentSide === 'credit' ? ' selected' : '') + '>Credito (abono)</option>' +
      '</select>' +
    '</div>' +
    '<div class="form-group">' +
      '<label>Plantilla de Concepto</label>' +
      '<input type="text" id="aj-concept" class="form-control" value="' + (cfg.concept_template || '') + '" placeholder="Ej: Factura {ref} — {date}">' +
      '<small style="color:var(--text-muted);font-size:11px">Variables: {ref} = referencia, {date} = fecha, {amount} = importe</small>' +
    '</div>' +
    '<div class="form-group">' +
      '<label style="display:flex;align-items:center;gap:10px;cursor:pointer;">' +
        '<input type="checkbox" id="aj-active"' + (cfg.active ? ' checked' : '') + ' style="width:16px;height:16px;">' +
        '<span>Activo: generar asiento automaticamente al guardar</span>' +
      '</label>' +
    '</div>';

  var taxAoHtml = '<option value="">— No configurar (omitir) —</option>' +
    accounts.map(function(a) {
      return '<option value="' + a.code + '" data-name="' + (a.name || '') + '">' + a.code + ' — ' + a.name + '</option>';
    }).join('');

  if (type.has_iva) {
    body +=
      '<div class="divider" style="margin:12px 0 16px"></div>' +
      '<div style="font-size:12px;font-weight:700;color:var(--text-muted);text-transform:uppercase;letter-spacing:.5px;margin-bottom:10px">Cuentas de Impuestos</div>' +
      '<div class="form-group">' +
        '<label>Cuenta IVA (Credito / Debito Fiscal)</label>' +
        '<select id="aj-iva-account" class="form-control">' + taxAoHtml + '</select>' +
        '<small style="color:var(--text-muted);font-size:11px">Se generara una linea adicional en el asiento para el IVA de la factura</small>' +
      '</div>';
  }
  if (type.has_percepciones) {
    body +=
      '<div class="form-group">' +
        '<label>Cuenta Percepciones IVA</label>' +
        '<select id="aj-perc-iva-account" class="form-control">' + taxAoHtml + '</select>' +
      '</div>' +
      '<div class="form-group">' +
        '<label>Cuenta Percepciones IIBB / Sel. Ingresos</label>' +
        '<select id="aj-perc-iibb-account" class="form-control">' + taxAoHtml + '</select>' +
      '</div>' +
      '<div class="form-group">' +
        '<label>Cuenta Impuesto de Sellos</label>' +
        '<select id="aj-sellos-account" class="form-control">' + taxAoHtml + '</select>' +
      '</div>' +
      '<div class="form-group">' +
        '<label>Cuenta Otros Impuestos</label>' +
        '<select id="aj-otros-account" class="form-control">' + taxAoHtml + '</select>' +
        '<small style="color:var(--text-muted);font-size:11px">Sellos y otros impuestos integran el total de la factura. Si no se mapea una cuenta, se imputan a una cuenta de impuestos por defecto para que el pasivo a Proveedores cuadre con el total.</small>' +
      '</div>';
  }

  var footer =
    '<button class="btn btn-secondary" onclick="closeModal()">Cancelar</button>' +
    '<button class="btn btn-primary" onclick="ajSaveEdit(\'' + typeId + '\')"><i class="fas fa-save"></i> Guardar</button>';

  openModal('Configurar: ' + type.name, body, 'modal-md', footer);

  setTimeout(function() {
    if (cfg.account) {
      var sel = document.getElementById('aj-account');
      if (sel) { sel.value = cfg.account; ajOnAccountChange(); }
    }
    if (cfg.account_name) {
      var nf = document.getElementById('aj-account-name');
      if (nf) nf.value = cfg.account_name;
    }
    if (cfg.iva_account) {
      var s2 = document.getElementById('aj-iva-account');
      if (s2) s2.value = cfg.iva_account;
    }
    if (cfg.perc_iva_account) {
      var s3 = document.getElementById('aj-perc-iva-account');
      if (s3) s3.value = cfg.perc_iva_account;
    }
    if (cfg.perc_iibb_account) {
      var s4 = document.getElementById('aj-perc-iibb-account');
      if (s4) s4.value = cfg.perc_iibb_account;
    }
    if (cfg.sellos_account) {
      var s5 = document.getElementById('aj-sellos-account');
      if (s5) s5.value = cfg.sellos_account;
    }
    if (cfg.otros_imp_account) {
      var s6 = document.getElementById('aj-otros-account');
      if (s6) s6.value = cfg.otros_imp_account;
    }
  }, 50);
}

function ajOnAccountChange() {
  var sel = document.getElementById('aj-account');
  var nameField = document.getElementById('aj-account-name');
  if (!sel || !nameField) return;
  var opt = sel.options[sel.selectedIndex];
  nameField.value = opt ? (opt.getAttribute('data-name') || '') : '';
}

function ajSaveEdit(typeId) {
  var account = (document.getElementById('aj-account') || {}).value || '';
  var accountName = (document.getElementById('aj-account-name') || {}).value || '';
  var accountSide = (document.getElementById('aj-side') || {}).value || 'debit';
  var concept = ((document.getElementById('aj-concept') || {}).value || '').trim();
  var active = !!(document.getElementById('aj-active') || {}).checked;

  if (!account) { toast('Debe seleccionar una cuenta contable', 'error'); return; }

  var typeForSave = AJ_TYPES.find(function(t) { return t.id === typeId; });
  var configData = {
    account: account,
    account_name: accountName,
    account_side: accountSide,
    concept_template: concept,
    active: active
  };
  if (typeForSave && typeForSave.has_iva) {
    var ivaEl = document.getElementById('aj-iva-account');
    configData.iva_account = ivaEl ? ivaEl.value : '';
    configData.iva_account_name = (ivaEl && ivaEl.selectedIndex >= 0)
      ? (ivaEl.options[ivaEl.selectedIndex].getAttribute('data-name') || '') : '';
  }
  if (typeForSave && typeForSave.has_percepciones) {
    var pIvaEl  = document.getElementById('aj-perc-iva-account');
    var pIibbEl = document.getElementById('aj-perc-iibb-account');
    configData.perc_iva_account      = pIvaEl  ? pIvaEl.value  : '';
    configData.perc_iva_account_name = (pIvaEl  && pIvaEl.selectedIndex  >= 0) ? (pIvaEl.options[pIvaEl.selectedIndex].getAttribute('data-name')   || '') : '';
    configData.perc_iibb_account     = pIibbEl ? pIibbEl.value : '';
    configData.perc_iibb_account_name= (pIibbEl && pIibbEl.selectedIndex >= 0) ? (pIibbEl.options[pIibbEl.selectedIndex].getAttribute('data-name') || '') : '';
    var selEl = document.getElementById('aj-sellos-account');
    var otrEl = document.getElementById('aj-otros-account');
    configData.sellos_account      = selEl ? selEl.value : '';
    configData.sellos_account_name = (selEl && selEl.selectedIndex >= 0) ? (selEl.options[selEl.selectedIndex].getAttribute('data-name') || '') : '';
    configData.otros_imp_account      = otrEl ? otrEl.value : '';
    configData.otros_imp_account_name = (otrEl && otrEl.selectedIndex >= 0) ? (otrEl.options[otrEl.selectedIndex].getAttribute('data-name') || '') : '';
  }
  ajSaveConfig(typeId, configData);
  closeModal();
  var tbody = document.getElementById('aj-tbody');
  if (tbody) tbody.innerHTML = ajBuildRows();
  toast('Configuracion guardada', 'success');
}

// ---- PUBLIC API ----
// Genera un asiento contable automatico para una operacion.
// opts.counterAccount / opts.counterName: cuenta contraparte (si el modulo la conoce, ej. la cuenta bancaria usada).
// Retorna el asiento creado o null si no hay config activa.
function autoJournalEntry(operationTypeId, amount, date, ref, description, opts) {
  try {
    opts = opts || {};
    if (!amount || isNaN(amount) || amount <= 0) return null;
    var cfg = ajGetConfig(operationTypeId);
    if (!cfg || !cfg.active || !cfg.account) {
      if (!opts._noPend) _recordPendingJournal(operationTypeId, amount, date, ref, description, opts, 'Tipo de operación sin cuenta configurada');
      return null;
    }
    var concept = (cfg.concept_template || 'Asiento auto - {ref}')
      .replace(/\{ref\}/g, ref || '')
      .replace(/\{date\}/g, date || '')
      .replace(/\{amount\}/g, amount ? Number(amount).toLocaleString('es-AR') : '');

    var entries = DB.getAll('journalEntries');
    var nextNum = nextJournalNumber();

    var isDebit = (cfg.account_side === 'debit');
    var counterCode = opts.counterAccount || '';
    var counterName = opts.counterName || 'Contraparte';

    // Integridad: nunca postear a una cuenta contraparte inexistente. Una línea
    // con código fuera del plan la descarta calcAccountBalances y descuadra el
    // balance. Si el módulo no aportó una contraparte real, omitimos el asiento.
    var _accts = DB.getAll('accounts');
    var _counterValid = counterCode && _accts.some(function(a) { return a.code === counterCode; });
    if (!_counterValid) {
      console.warn('[asientos] "' + operationTypeId + '": sin cuenta contraparte válida — queda pendiente de ajustar.');
      if (!opts._noPend) _recordPendingJournal(operationTypeId, amount, date, ref, description, opts, 'Cuenta contraparte no configurada');
      return null;
    }

    var mainLine   = { account_code: cfg.account,  account_name: cfg.account_name || cfg.account, debit: isDebit ? amount : 0, credit: isDebit ? 0 : amount, description: concept };
    var counterLine = { account_code: counterCode, account_name: counterName, debit: isDebit ? 0 : amount, credit: isDebit ? amount : 0, description: concept };

    var entry = {
      number: nextNum,
      date: date || (new Date()).toISOString().split('T')[0],
      description: concept || description || ('Asiento auto - ' + operationTypeId),
      reference: ref || '',
      status: 'posted',
      auto_generated: true,
      operation_type: operationTypeId,
      project_id:   opts.project_id || '',    // dimensiones para filtrar Contabilidad
      book:         opts.book || 'A',
      currency:     opts.currency || '',
      counterparty: opts.counterparty || '',
      lines: isDebit ? [mainLine, counterLine] : [counterLine, mainLine],
    };

    return DB.insert('journalEntries', entry);
  } catch(e) {
    console.error('autoJournalEntry:', e);
    return null;
  }
}

// Generates a multi-line journal entry from imputacion rubros + tax lines.
// neto   = sum of rubro imputacion lines (subtotal sin impuestos)
// total  = full invoice total (what goes to AP/AR counter account)
// taxes  = { iva, percIva, percIibb } — optional tax amounts for separate ledger lines
// imputacion = [{account_code, account_name, amount}, ...]
function autoJournalEntryFromImputacion(operationTypeId, imputacion, neto, total, taxes, date, ref, opts) {
  try {
    opts = opts || {};
    var cfg = ajGetConfig(operationTypeId);
    if (!cfg || !cfg.active || !cfg.account) {
      if (!opts._noPend) _recordPendingJournal(operationTypeId, (total || neto || 0), date, ref, '', Object.assign({}, opts, { _imputacion: imputacion, _neto: neto, _total: total, _taxes: taxes }), 'Tipo de operación sin cuenta configurada');
      return null;
    }
    var validLines = (imputacion || []).filter(function(l) { return l.account_code && l.amount > 0; });
    if (!validLines.length) return autoJournalEntry(operationTypeId, total, date, ref, '', opts);
    taxes = taxes || {};

    var concept = (cfg.concept_template || 'Asiento auto - {ref}')
      .replace(/\{ref\}/g, ref || '')
      .replace(/\{date\}/g, date || '')
      .replace(/\{amount\}/g, total ? Number(total).toLocaleString('es-AR') : '');

    var entries = DB.getAll('journalEntries');
    var nextNum = nextJournalNumber();
    var isDebit = (cfg.account_side === 'debit');  // true = AR (fact_emitida), false = AP (fact_proveedor)
    var typeObj = AJ_TYPES.find(function(t) { return t.id === operationTypeId; });

    var lines = [];
    // Rubro imputacion lines (neto allocation) — opposite side to the AP/AR account
    validLines.forEach(function(l) {
      lines.push({
        account_code: l.account_code,
        account_name: l.account_name || l.account_code,
        debit:  isDebit ? 0 : l.amount,
        credit: isDebit ? l.amount : 0,
        description: concept
      });
    });
    // Tax lines (same direction as rubro lines — they are also "expense" or "revenue" components)
    if (typeObj && typeObj.has_iva && taxes.iva && cfg.iva_account) {
      lines.push({
        account_code: cfg.iva_account,
        account_name: cfg.iva_account_name || cfg.iva_account,
        debit:  isDebit ? 0 : taxes.iva,
        credit: isDebit ? taxes.iva : 0,
        description: concept
      });
    }
    if (typeObj && typeObj.has_percepciones) {
      if (taxes.percIva && cfg.perc_iva_account) {
        lines.push({
          account_code: cfg.perc_iva_account,
          account_name: cfg.perc_iva_account_name || cfg.perc_iva_account,
          debit:  isDebit ? 0 : taxes.percIva,
          credit: isDebit ? taxes.percIva : 0,
          description: concept
        });
      }
      if (taxes.percIibb && cfg.perc_iibb_account) {
        lines.push({
          account_code: cfg.perc_iibb_account,
          account_name: cfg.perc_iibb_account_name || cfg.perc_iibb_account,
          debit:  isDebit ? 0 : taxes.percIibb,
          credit: isDebit ? taxes.percIibb : 0,
          description: concept
        });
      }
    }
    // Sellos y otros impuestos que integran el total de la factura. La cuenta es
    // parametrizable (Asientos Automáticos); si no se mapea, se usa una cuenta de
    // impuestos por defecto para que la contrapartida (Proveedores) cuadre con el total.
    var _impDef = { code: '5.1.4.20', name: 'Impuestos' };
    if (taxes.sellos) {
      lines.push({
        account_code: cfg.sellos_account || _impDef.code,
        account_name: cfg.sellos_account ? (cfg.sellos_account_name || cfg.sellos_account) : _impDef.name,
        debit:  isDebit ? 0 : taxes.sellos,
        credit: isDebit ? taxes.sellos : 0,
        description: concept
      });
    }
    if (taxes.otros) {
      lines.push({
        account_code: cfg.otros_imp_account || _impDef.code,
        account_name: cfg.otros_imp_account ? (cfg.otros_imp_account_name || cfg.otros_imp_account) : _impDef.name,
        debit:  isDebit ? 0 : taxes.otros,
        credit: isDebit ? taxes.otros : 0,
        description: concept
      });
    }
    // Counter line = configured AP/AR account. Debe igualar EXACTAMENTE la suma de
    // las líneas realmente contabilizadas (neto + impuestos cuyas cuentas están
    // mapeadas), no el `total` crudo. Si una cuenta de impuesto no está configurada
    // su línea no se emite; usar `total` dejaría el asiento descuadrado por ese monto.
    var _postedSum = lines.reduce(function(s, ln) { return s + (isDebit ? (ln.credit || 0) : (ln.debit || 0)); }, 0);
    if (Math.abs(_postedSum - total) > 0.01) {
      console.warn('[asientos] "' + operationTypeId + '": faltan cuentas de impuesto configuradas — se contabilizó ' +
        _postedSum + ' de ' + total + '. Mapeá las cuentas de IVA/percepciones en Asientos Automáticos.');
      if (typeof toast === 'function') toast('Asiento generado sin la cuenta de IVA/percepción configurada — revisá Asientos Automáticos', 'warning');
    }
    lines.push({
      account_code: cfg.account,
      account_name: cfg.account_name || cfg.account,
      debit:  isDebit ? _postedSum : 0,
      credit: isDebit ? 0 : _postedSum,
      description: concept
    });

    var entry = {
      number: nextNum,
      date: date || (new Date()).toISOString().split('T')[0],
      description: concept,
      reference: ref || '',
      status: 'posted',
      auto_generated: true,
      operation_type: operationTypeId,
      project_id:   opts.project_id || '',    // dimensiones para filtrar Contabilidad
      book:         opts.book || 'A',
      currency:     opts.currency || '',
      counterparty: opts.counterparty || '',
      lines: lines,
    };
    return DB.insert('journalEntries', entry);
  } catch(e) {
    console.error('autoJournalEntryFromImputacion:', e);
    return null;
  }
}

// Wrapper A/B: postea el asiento en el libro que corresponde según la clasificación
// contable del comprobante origen (contab_tipo: 'A' | 'B' | 'AB').
//   'A' (o vacío) → un asiento en libro A (comportamiento por defecto).
//   'B'           → un asiento en libro B.
//   'AB'          → dos asientos proporcionales: pct_a% al libro A, resto al B.
// opts admite: contab_tipo, contab_pct_a (0-100), y el resto que pasa tal cual.
function autoJournalEntryABImp(operationTypeId, imputacion, neto, total, taxes, date, ref, opts) {
  opts = opts || {};
  var tipo = (opts.contab_tipo || 'A').toUpperCase();
  var base = {};
  Object.keys(opts).forEach(function(k){ if (k !== 'contab_tipo' && k !== 'contab_pct_a') base[k] = opts[k]; });

  if (tipo !== 'AB') {
    var o = Object.assign({}, base, { book: tipo === 'B' ? 'B' : 'A' });
    return autoJournalEntryFromImputacion(operationTypeId, imputacion, neto, total, taxes, date, ref, o);
  }

  // Split AB proporcional
  var pctA = Math.max(0, Math.min(100, parseFloat(opts.contab_pct_a) || 0)) / 100;
  function scaleImp(f) {
    return (imputacion || []).map(function(l){ return Object.assign({}, l, { amount: (l.amount || 0) * f }); });
  }
  function scaleTaxes(f) {
    var t = {}; Object.keys(taxes || {}).forEach(function(k){ t[k] = (taxes[k] || 0) * f; }); return t;
  }
  var refA = ref ? ref + ' (Cont. A)' : 'Cont. A';
  var refB = ref ? ref + ' (Cont. B)' : 'Cont. B';
  var eA = null, eB = null;
  if (pctA > 0) {
    eA = autoJournalEntryFromImputacion(operationTypeId, scaleImp(pctA), (neto||0)*pctA, (total||0)*pctA, scaleTaxes(pctA), date, refA, Object.assign({}, base, { book: 'A' }));
  }
  if (pctA < 1) {
    var fB = 1 - pctA;
    eB = autoJournalEntryFromImputacion(operationTypeId, scaleImp(fB), (neto||0)*fB, (total||0)*fB, scaleTaxes(fB), date, refB, Object.assign({}, base, { book: 'B' }));
  }
  return eA || eB;
}
