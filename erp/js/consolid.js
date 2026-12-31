/* ===== Helper reutilizable: vista consolidada por razón social =====
   Un filtro de razón social por módulo (clave), lecturas consolidadas y guard de
   empresa para acciones sobre registros de otra razón social. Reutilizado por los
   módulos de listado (facturación ya usa su propia versión; el resto usan esto).  */

window._rsCompany = window._rsCompany || {};   // { moduleKey: companyId ('' = todas) }

function rsGet(key) { return window._rsCompany[key] || ''; }

function rsCompanyOptions(key) {
  return '<option value="">Todas las razones sociales</option>' +
    (DB.getAllCompanies() || []).map(function (c) {
      return '<option value="' + c.id + '"' + (rsGet(key) === c.id ? ' selected' : '') + '>' + escapeHtml(c.legalName || c.name) + '</option>';
    }).join('');
}

// Barra con el selector de razón social. onchange llama a rsSet(key, valor).
function rsSelectorHtml(key, extra) {
  return '<div style="display:flex;align-items:center;gap:12px;flex-wrap:wrap;margin-bottom:10px">' +
    '<div style="display:flex;align-items:center;gap:8px"><i class="fas fa-city" style="color:var(--primary)"></i>' +
      '<span style="font-size:12px;font-weight:600;color:var(--text-muted)">Razón Social</span>' +
      '<select class="form-control" style="width:230px" onchange="rsSet(\'' + key + '\', this.value)">' + rsCompanyOptions(key) + '</select></div>' +
    (extra || '') + '</div>';
}

// Registros de `collection` consolidados (todas las razones sociales), filtrados por
// el proyecto del header y por la razón social elegida (key). Cada registro trae
// _company_id / _company_name / _company_currency.
function rsScoped(collection, key) {
  var arr = filterByActiveProject((typeof DB.getAllConsolidated === 'function') ? DB.getAllConsolidated(collection) : DB.getAll(collection));
  var cid = rsGet(key);
  if (cid) arr = arr.filter(function (x) { return x._company_id === cid; });
  return arr;
}

// Cambia el filtro y re-renderiza la MISMA pantalla (vía navigate, sin saltar).
function rsSet(key, id) {
  window._rsCompany[key] = id || '';
  // Al cambiar de razón social, reseteamos el override de moneda para que vuelva al
  // default del nuevo alcance (local si es una empresa, USD si es consolidado).
  if (window._rsCurOverride) window._rsCurOverride[key] = '';
  if (id) { DB.setCompany(id); if (window.APP_STATE) window.APP_STATE.activeCompany = id; }
  var mod = window.APP_STATE && window.APP_STATE.currentModule;
  if (typeof navigate === 'function' && mod) { navigate(mod); }
}

/* ===== MONEDA DE CONSOLIDACIÓN / VISUALIZACIÓN =====
   Regla del grupo Lebané (multipaís 🇦🇷🇺🇾🇺🇸):
     • Consolidado de VARIAS razones sociales  → USD (moneda común del grupo).
     • Filtrado a UNA sola razón social (balance) → su moneda local (ARS, o UYU para
       las uruguayas), con opción de alternar a USD.
   En ambos casos, un toggle manual del usuario (rsSetCur) tiene prioridad. */
window._rsCurOverride = window._rsCurOverride || {};   // { moduleKey: 'ARS'|'USD'|'UYU'|'' }

function _rsCompanyCur(cid) {
  var c = (DB.getAllCompanies() || []).find(function (x) { return x.id === cid; });
  return (c && c.currency) || '';
}

// Moneda de display de una vista.
//   mode 'active'       → moneda de la empresa activa (balance de una razón social)
//   mode 'consolidated' → USD por defecto (vista de grupo multi-empresa)
function rsDisplayCur(key, mode) {
  if (key && window._rsCurOverride[key]) return window._rsCurOverride[key];
  if (mode === 'active') return _rsCompanyCur(DB._companyId) || 'ARS';
  return 'USD';
}

// Convierte el monto de un registro (en su moneda propia) a `cur`.
function rsConvTo(amount, rec, dateField, cur) {
  if (!amount) return amount || 0;
  var from = rsCur(rec);
  if (from === cur) return amount;
  var d = (rec && dateField && rec[dateField]) || (typeof todayStr === 'function' ? todayStr() : '');
  return (typeof DB.convertCurrency === 'function') ? DB.convertCurrency(amount, from, cur, d) : amount;
}

// Opciones de moneda disponibles según el alcance de la vista.
function rsCurChoices(key, mode) {
  if (mode === 'active') {
    var loc = _rsCompanyCur(DB._companyId) || 'ARS';
    return loc === 'USD' ? ['USD', 'ARS'] : [loc, 'USD'];
  }
  return ['USD', 'ARS', 'UYU'];
}

// Selector de moneda (toggle) para la barra de la vista.
function rsCurSelectorHtml(key, mode) {
  var choices = rsCurChoices(key, mode);
  var cur = rsDisplayCur(key, mode);
  if (choices.indexOf(cur) < 0) choices.unshift(cur);
  return '<div style="display:flex;align-items:center;gap:8px"><i class="fas fa-coins" style="color:var(--primary)"></i>' +
    '<span style="font-size:12px;font-weight:600;color:var(--text-muted)">Moneda</span>' +
    '<select class="form-control" style="width:110px" onchange="rsSetCur(\'' + key + '\', this.value)">' +
    choices.map(function (o) { return '<option value="' + o + '"' + (o === cur ? ' selected' : '') + '>' + o + '</option>'; }).join('') +
    '</select></div>';
}

function rsSetCur(key, cur) {
  window._rsCurOverride[key] = cur || '';
  var mod = window.APP_STATE && window.APP_STATE.currentModule;
  if (typeof navigate === 'function' && mod) { navigate(mod); }
}

// Antes de actuar sobre un registro, activa su razón social (en consolidado puede
// pertenecer a otra empresa). Devuelve true si quedó accesible.
function rsEnsureCompany(collection, id) {
  if (DB.getById(collection, id)) return true;
  var f = (typeof DB.getAllConsolidated === 'function' ? DB.getAllConsolidated(collection) : []).find(function (x) { return x.id === id; });
  if (f && f._company_id && f._company_id !== DB._companyId) {
    DB.setCompany(f._company_id); if (window.APP_STATE) window.APP_STATE.activeCompany = f._company_id; return true;
  }
  return !!f;
}

// Moneda efectiva de un registro (la propia o la de su razón social).
function rsCur(rec) { return (rec && (rec.currency || rec._company_currency)) || (typeof _activeCurrency === 'function' ? _activeCurrency() : 'ARS'); }

// ¿Estoy en modo consolidado (todas) para este módulo?
function rsIsAll(key) { return !rsGet(key); }
