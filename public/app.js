const AMS_SLOT_COUNT = 4;

const materialScreen = document.getElementById('materialScreen');
const spoolScreen = document.getElementById('spoolScreen');
const archivedScreen = document.getElementById('archivedScreen');
const amsScreen = document.getElementById('amsScreen');
const addScreen = document.getElementById('addScreen');
const materialGrid = document.getElementById('materialGrid');
const spoolList = document.getElementById('spoolList');
const archivedList = document.getElementById('archivedList');
const amsSlots = document.getElementById('amsSlots');
const pageTitle = document.getElementById('pageTitle');
const backBtn = document.getElementById('backBtn');
const addBtn = document.getElementById('addBtn');
const overlay = document.getElementById('overlay');
const spoolCard = document.getElementById('spoolCard');
const exportBtn = document.getElementById('exportBtn');
const importBtn = document.getElementById('importBtn');
const importFileInput = document.getElementById('importFileInput');
const dataMessage = document.getElementById('dataMessage');

const addForm = document.getElementById('addForm');
const existingFilamentToggle = document.getElementById('existingFilamentToggle');
const newFilamentToggle = document.getElementById('newFilamentToggle');
const existingFilamentFields = document.getElementById('existingFilamentFields');
const newFilamentFields = document.getElementById('newFilamentFields');
const filamentSelect = document.getElementById('filamentSelect');
const materialOptions = document.getElementById('materialOptions');
const brandInput = document.getElementById('brandInput');
const materialInput = document.getElementById('materialInput');
const colorNameInput = document.getElementById('colorNameInput');
const colorHexInput = document.getElementById('colorHexInput');
const diameterInput = document.getElementById('diameterInput');
const purchaseUrlInput = document.getElementById('purchaseUrlInput');
const tareInput = document.getElementById('tareInput');
const netWeightInput = document.getElementById('netWeightInput');
const currentWeightInput = document.getElementById('currentWeightInput');
const statusSelect = document.getElementById('statusSelect');
const locationInput = document.getElementById('locationInput');
const vendorInput = document.getElementById('vendorInput');
const priceInput = document.getElementById('priceInput');
const purchaseDateInput = document.getElementById('purchaseDateInput');
const formError = document.getElementById('formError');

let currentMaterial = null;
let addReturnMaterial = null;

function hideAllScreens() {
  materialScreen.hidden = true;
  spoolScreen.hidden = true;
  archivedScreen.hidden = true;
  amsScreen.hidden = true;
  addScreen.hidden = true;
}

function showMaterialScreen() {
  currentMaterial = null;
  hideAllScreens();
  pageTitle.textContent = 'Materials';
  backBtn.hidden = true;
  addBtn.hidden = false;
  materialScreen.hidden = false;
  clearDataMessage();
  loadMaterials();
}

function showSpoolScreen(material) {
  currentMaterial = material;
  hideAllScreens();
  pageTitle.textContent = material;
  backBtn.hidden = false;
  addBtn.hidden = false;
  spoolScreen.hidden = false;
  loadSpools(material);
}

function showAmsScreen() {
  currentMaterial = null;
  hideAllScreens();
  pageTitle.textContent = 'AMS 2';
  backBtn.hidden = false;
  addBtn.hidden = false;
  amsScreen.hidden = false;
  loadAmsSlots();
}

function showArchivedScreen() {
  currentMaterial = null;
  hideAllScreens();
  pageTitle.textContent = 'Archived';
  backBtn.hidden = false;
  addBtn.hidden = true;
  archivedScreen.hidden = false;
  loadArchivedSpools();
}

function showAddScreen() {
  addReturnMaterial = currentMaterial;
  hideAllScreens();
  pageTitle.textContent = 'Add Spool';
  backBtn.hidden = false;
  addBtn.hidden = true;
  addScreen.hidden = false;
  populateAddForm();
}

function handleBack() {
  if (!addScreen.hidden) {
    addReturnMaterial ? showSpoolScreen(addReturnMaterial) : showMaterialScreen();
    return;
  }
  showMaterialScreen();
}

function loadMaterials() {
  const materials = queryAll(`
    SELECT f.material AS material, COUNT(*) AS spool_count
    FROM spools s
    JOIN filaments f ON f.id = s.filament_id
    WHERE s.status != 'archived'
    GROUP BY f.material
    ORDER BY f.material
  `);
  materialGrid.innerHTML = '';
  if (materials.length === 0) {
    materialGrid.innerHTML = '<p class="empty-state">No filament tracked yet.</p>';
  }
  for (const m of materials) {
    const tile = document.createElement('button');
    tile.className = 'material-tile';
    tile.innerHTML = `
      <div class="name">${m.material}</div>
      <div class="count">${m.spool_count} spool${m.spool_count === 1 ? '' : 's'}</div>
    `;
    tile.addEventListener('click', () => showSpoolScreen(m.material));
    materialGrid.appendChild(tile);
  }

  const { filled } = queryOne('SELECT COUNT(*) AS filled FROM spools WHERE ams_slot IS NOT NULL');
  const amsTile = document.createElement('button');
  amsTile.className = 'material-tile';
  amsTile.innerHTML = `
    <div class="name">AMS 2</div>
    <div class="count">${filled}/${AMS_SLOT_COUNT} slots filled</div>
  `;
  amsTile.addEventListener('click', showAmsScreen);
  materialGrid.appendChild(amsTile);

  const { archived } = queryOne("SELECT COUNT(*) AS archived FROM spools WHERE status = 'archived'");
  const archivedTile = document.createElement('button');
  archivedTile.className = 'material-tile';
  archivedTile.innerHTML = `
    <div class="name">Archived</div>
    <div class="count">${archived} spool${archived === 1 ? '' : 's'}</div>
  `;
  archivedTile.addEventListener('click', showArchivedScreen);
  materialGrid.appendChild(archivedTile);
}

function loadArchivedSpools() {
  const spools = queryAll(`
    SELECT s.id, s.current_weight_g, s.net_weight_new_g, s.spool_weight_empty_g,
           f.brand, f.material, f.color_name, f.color_hex
    FROM spools s
    JOIN filaments f ON f.id = s.filament_id
    WHERE s.status = 'archived'
    ORDER BY f.material, f.color_name
  `);
  archivedList.innerHTML = '';
  if (spools.length === 0) {
    archivedList.innerHTML = '<p class="empty-state">No archived spools.</p>';
    return;
  }
  for (const s of spools) {
    const pct = Math.round(((s.current_weight_g - s.spool_weight_empty_g) / s.net_weight_new_g) * 100);
    const row = document.createElement('button');
    row.className = 'spool-row';
    row.innerHTML = `
      <span class="swatch" style="background:${s.color_hex || '#ccc'}"></span>
      <span class="info">
        <span class="color-name">${s.color_name}</span><br />
        <span class="brand">${s.brand} &middot; ${s.material}</span>
      </span>
      <span class="remaining">${pct}%</span>
    `;
    row.addEventListener('click', () => openSpoolCard(s.id));
    archivedList.appendChild(row);
  }
}

function loadSpools(material) {
  const spools = queryAll(
    `
    SELECT s.id, s.current_weight_g, s.net_weight_new_g, s.spool_weight_empty_g, s.status, s.ams_slot,
           f.brand, f.color_name, f.color_hex
    FROM spools s
    JOIN filaments f ON f.id = s.filament_id
    WHERE f.material = ? AND s.status != 'archived'
    ORDER BY f.color_name
  `,
    [material]
  );
  spoolList.innerHTML = '';
  if (spools.length === 0) {
    spoolList.innerHTML = '<p class="empty-state">No spools of this material.</p>';
    return;
  }
  for (const s of spools) {
    const pct = Math.round(((s.current_weight_g - s.spool_weight_empty_g) / s.net_weight_new_g) * 100);
    const row = document.createElement('button');
    row.className = 'spool-row';
    row.innerHTML = `
      <span class="swatch" style="background:${s.color_hex || '#ccc'}"></span>
      <span class="info">
        <span class="color-name">${s.color_name}</span><br />
        <span class="brand">${s.brand}</span>
      </span>
      <span class="remaining">${s.ams_slot ? `<span class="ams-badge">AMS ${s.ams_slot}</span>` : ''}${pct}%</span>
    `;
    row.addEventListener('click', () => openSpoolCard(s.id));
    spoolList.appendChild(row);
  }
}

let currentSpoolId = null;
let deleteConfirming = false;

function getSpoolDetail(spoolId) {
  return queryOne(
    `
    SELECT s.*, f.brand, f.material, f.color_name, f.color_hex,
           f.diameter_mm, f.purchase_url
    FROM spools s
    JOIN filaments f ON f.id = s.filament_id
    WHERE s.id = ?
  `,
    [spoolId]
  );
}

function openSpoolCard(spoolId) {
  currentSpoolId = spoolId;
  deleteConfirming = false;
  renderSpoolCardView();
  overlay.hidden = false;
  spoolCard.hidden = false;
}

function closeSpoolCard() {
  overlay.hidden = true;
  spoolCard.hidden = true;
  currentSpoolId = null;
  deleteConfirming = false;
}

function renderSpoolCardView() {
  const s = getSpoolDetail(currentSpoolId);
  const content = spoolCard.querySelector('.card-content');
  const remainingG = s.current_weight_g - s.spool_weight_empty_g;
  const pct = Math.round((remainingG / s.net_weight_new_g) * 100);
  content.innerHTML = `
    <div class="swatch-lg" style="background:${s.color_hex || '#ccc'}"></div>
    <h2>${s.color_name}</h2>
    <div class="brand-line">${s.brand} &middot; ${s.material}</div>
    <dl>
      <dt>Remaining</dt><dd>${pct}% (${Math.round(remainingG)}g of ${Math.round(s.net_weight_new_g)}g)</dd>
      <dt>Status</dt><dd>${s.status.replace('_', ' ')}</dd>
      ${s.ams_slot ? `<dt>AMS</dt><dd>Slot ${s.ams_slot}</dd>` : ''}
      ${s.location ? `<dt>Location</dt><dd>${s.location}</dd>` : ''}
    </dl>
    <div class="card-actions">
      ${s.purchase_url ? `<a class="buy-link" href="${s.purchase_url}" target="_blank" rel="noopener">Buy again</a>` : ''}
      <button type="button" id="editSpoolBtn" class="edit-link">Edit / Weigh in</button>
    </div>
  `;
  document.getElementById('editSpoolBtn').addEventListener('click', renderSpoolCardEdit);
}

function renderSpoolCardEdit() {
  const s = getSpoolDetail(currentSpoolId);
  const content = spoolCard.querySelector('.card-content');
  content.innerHTML = `
    <div class="swatch-lg" style="background:${s.color_hex || '#ccc'}"></div>
    <h2>${s.color_name}</h2>
    <div class="brand-line">${s.brand} &middot; ${s.material}</div>
    <form id="editSpoolForm" class="edit-form">
      <label for="editCurrentWeight">Current weight (g)</label>
      <input id="editCurrentWeight" type="number" step="1" value="${s.current_weight_g}" required />

      <label for="editStatus">Status</label>
      <select id="editStatus">
        <option value="sealed" ${s.status === 'sealed' ? 'selected' : ''}>Sealed</option>
        <option value="in_use" ${s.status === 'in_use' ? 'selected' : ''}>In use</option>
        <option value="empty" ${s.status === 'empty' ? 'selected' : ''}>Empty</option>
        <option value="archived" ${s.status === 'archived' ? 'selected' : ''}>Archived</option>
      </select>

      <label for="editLocation">Location</label>
      <input id="editLocation" type="text" value="${s.location || ''}" />

      <label for="editVendor">Vendor</label>
      <input id="editVendor" type="text" value="${s.vendor || ''}" />

      <label for="editPrice">Price</label>
      <input id="editPrice" type="number" step="0.01" value="${s.price ?? ''}" />

      <label for="editPurchaseDate">Purchase date</label>
      <input id="editPurchaseDate" type="date" value="${s.purchase_date || ''}" />

      <label for="editTare">Empty spool weight (g)</label>
      <input id="editTare" type="number" step="1" value="${s.spool_weight_empty_g}" required />

      <label for="editNetWeight">Net filament weight when new (g)</label>
      <input id="editNetWeight" type="number" step="1" value="${s.net_weight_new_g}" required />

      <div class="edit-actions">
        <button type="submit" class="submit-btn">Save</button>
        <button type="button" id="cancelEditBtn" class="cancel-btn">Cancel</button>
      </div>
    </form>
    <div class="delete-zone">
      ${
        deleteConfirming
          ? `<span class="delete-warning">Delete this spool permanently?</span>
             <button type="button" id="confirmDeleteBtn" class="delete-btn">Yes, delete</button>
             <button type="button" id="cancelDeleteBtn" class="cancel-btn">Cancel</button>`
          : `<button type="button" id="deleteSpoolBtn" class="delete-btn">Delete spool</button>`
      }
    </div>
  `;
  document.getElementById('editSpoolForm').addEventListener('submit', handleEditSpoolSubmit);
  document.getElementById('cancelEditBtn').addEventListener('click', renderSpoolCardView);
  if (deleteConfirming) {
    document.getElementById('confirmDeleteBtn').addEventListener('click', handleDeleteSpool);
    document.getElementById('cancelDeleteBtn').addEventListener('click', () => {
      deleteConfirming = false;
      renderSpoolCardEdit();
    });
  } else {
    document.getElementById('deleteSpoolBtn').addEventListener('click', () => {
      deleteConfirming = true;
      renderSpoolCardEdit();
    });
  }
}

async function handleEditSpoolSubmit(e) {
  e.preventDefault();
  const currentWeight = parseFloat(document.getElementById('editCurrentWeight').value);
  const tare = parseFloat(document.getElementById('editTare').value);
  const netWeight = parseFloat(document.getElementById('editNetWeight').value);
  if (!Number.isFinite(currentWeight) || !Number.isFinite(tare) || !Number.isFinite(netWeight)) return;

  run(
    `UPDATE spools SET current_weight_g = ?, status = ?, location = ?, vendor = ?, price = ?, purchase_date = ?, spool_weight_empty_g = ?, net_weight_new_g = ?
     WHERE id = ?`,
    [
      currentWeight,
      document.getElementById('editStatus').value,
      document.getElementById('editLocation').value.trim() || null,
      document.getElementById('editVendor').value.trim() || null,
      document.getElementById('editPrice').value ? parseFloat(document.getElementById('editPrice').value) : null,
      document.getElementById('editPurchaseDate').value || null,
      tare,
      netWeight,
      currentSpoolId,
    ]
  );
  await persist();
  closeSpoolCard();
  refreshCurrentScreen();
}

async function handleDeleteSpool() {
  run('DELETE FROM spools WHERE id = ?', [currentSpoolId]);
  await persist();
  closeSpoolCard();
  refreshCurrentScreen();
}

function refreshCurrentScreen() {
  if (!materialScreen.hidden) return loadMaterials();
  if (!spoolScreen.hidden) return loadSpools(currentMaterial);
  if (!archivedScreen.hidden) return loadArchivedSpools();
  if (!amsScreen.hidden) return loadAmsSlots();
}

let pendingImport = null;

function showDataMessage(html) {
  dataMessage.innerHTML = html;
  dataMessage.hidden = false;
}

function clearDataMessage() {
  dataMessage.hidden = true;
  dataMessage.innerHTML = '';
  pendingImport = null;
}

function handleExport() {
  const payload = {
    format: 'filament-organize-export',
    version: 1,
    exported_at: new Date().toISOString(),
    filaments: queryAll('SELECT * FROM filaments ORDER BY id'),
    spools: queryAll('SELECT * FROM spools ORDER BY id'),
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `filament-organize-${new Date().toISOString().slice(0, 10)}.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

async function handleImportFileChange(e) {
  const file = e.target.files[0];
  if (!file) return;

  let payload;
  try {
    payload = JSON.parse(await file.text());
  } catch {
    return showDataMessage('<span class="delete-warning">That file isn\'t valid JSON.</span>');
  }
  if (!Array.isArray(payload.filaments) || !Array.isArray(payload.spools)) {
    return showDataMessage('<span class="delete-warning">That doesn\'t look like a Filament.organize export.</span>');
  }

  pendingImport = payload;
  showDataMessage(`
    <span class="delete-warning">Import ${payload.filaments.length} filaments and ${payload.spools.length} spools? This replaces all current data.</span>
    <button type="button" id="confirmImportBtn" class="delete-btn">Yes, import</button>
    <button type="button" id="cancelImportBtn" class="cancel-btn">Cancel</button>
  `);
  document.getElementById('confirmImportBtn').addEventListener('click', applyImport);
  document.getElementById('cancelImportBtn').addEventListener('click', clearDataMessage);
}

async function applyImport() {
  const { filaments, spools } = pendingImport;

  run('DELETE FROM spools');
  run('DELETE FROM filaments');

  for (const f of filaments) {
    run(
      `INSERT INTO filaments (id, brand, material, color_name, color_hex, diameter_mm, density_g_cm3, nozzle_temp_min, nozzle_temp_max, bed_temp_min, bed_temp_max, purchase_url, notes)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [f.id, f.brand, f.material, f.color_name, f.color_hex ?? null, f.diameter_mm, f.density_g_cm3 ?? null, f.nozzle_temp_min ?? null, f.nozzle_temp_max ?? null, f.bed_temp_min ?? null, f.bed_temp_max ?? null, f.purchase_url ?? null, f.notes ?? null]
    );
  }
  for (const s of spools) {
    run(
      `INSERT INTO spools (id, filament_id, spool_weight_empty_g, net_weight_new_g, current_weight_g, purchase_date, price, vendor, opened_date, location, status, ams_slot)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [s.id, s.filament_id, s.spool_weight_empty_g, s.net_weight_new_g, s.current_weight_g, s.purchase_date ?? null, s.price ?? null, s.vendor ?? null, s.opened_date ?? null, s.location ?? null, s.status, s.ams_slot ?? null]
    );
  }

  await persist();
  clearDataMessage();
  showMaterialScreen();
}

function loadAmsSlots() {
  const available = queryAll(`
    SELECT s.id, s.ams_slot, f.brand, f.material, f.color_name, f.color_hex
    FROM spools s
    JOIN filaments f ON f.id = s.filament_id
    WHERE s.status != 'archived'
    ORDER BY f.material, f.brand, f.color_name
  `);

  amsSlots.innerHTML = '';
  for (let slot = 1; slot <= AMS_SLOT_COUNT; slot++) {
    const spool = available.find((a) => a.ams_slot === slot) || null;

    const optionsHtml = ['<option value="">— Empty —</option>']
      .concat(
        available.map((a) => {
          const elsewhere = a.ams_slot && a.ams_slot !== slot ? ` (in Slot ${a.ams_slot})` : '';
          return `<option value="${a.id}" ${spool && spool.id === a.id ? 'selected' : ''}>${a.material} — ${a.brand} — ${a.color_name}${elsewhere}</option>`;
        })
      )
      .join('');

    const row = document.createElement('div');
    row.className = 'ams-slot-row';
    row.innerHTML = `
      <div class="ams-slot-label">Slot ${slot}</div>
      ${
        spool
          ? `<button class="spool-row" data-spool-id="${spool.id}">
               <span class="swatch" style="background:${spool.color_hex || '#ccc'}"></span>
               <span class="info">
                 <span class="color-name">${spool.color_name}</span><br />
                 <span class="brand">${spool.brand}</span>
               </span>
             </button>`
          : '<div class="empty-slot">Empty</div>'
      }
      <select class="ams-select" data-slot="${slot}">${optionsHtml}</select>
    `;
    row.querySelector('.spool-row')?.addEventListener('click', () => openSpoolCard(spool.id));
    row.querySelector('.ams-select').addEventListener('change', handleAmsAssign);
    amsSlots.appendChild(row);
  }
}

async function handleAmsAssign(e) {
  const slot = parseInt(e.target.dataset.slot, 10);
  const spoolId = e.target.value ? parseInt(e.target.value, 10) : null;
  run('UPDATE spools SET ams_slot = NULL WHERE ams_slot = ?', [slot]);
  if (spoolId) run('UPDATE spools SET ams_slot = ? WHERE id = ?', [slot, spoolId]);
  await persist();
  loadAmsSlots();
}

function setFilamentMode(mode) {
  const isExisting = mode === 'existing';
  existingFilamentToggle.classList.toggle('active', isExisting);
  newFilamentToggle.classList.toggle('active', !isExisting);
  existingFilamentFields.hidden = !isExisting;
  newFilamentFields.hidden = isExisting;
}

function updateCurrentWeightPlaceholder() {
  const tare = parseFloat(tareInput.value) || 0;
  const net = parseFloat(netWeightInput.value) || 0;
  currentWeightInput.placeholder = tare && net ? `${tare + net} (full spool)` : '';
}

function showFormError(message) {
  formError.textContent = message;
  formError.hidden = false;
}

function populateAddForm() {
  addForm.reset();
  formError.hidden = true;
  colorHexInput.value = '#cccccc';
  diameterInput.value = '1.75';
  netWeightInput.value = '1000';
  statusSelect.value = 'sealed';
  updateCurrentWeightPlaceholder();

  const materials = queryAll('SELECT DISTINCT material FROM filaments ORDER BY material');
  materialOptions.innerHTML = materials.map((m) => `<option value="${m.material}"></option>`).join('');

  const filaments = queryAll('SELECT id, brand, material, color_name FROM filaments ORDER BY material, brand, color_name');
  filamentSelect.innerHTML = filaments
    .map((f) => `<option value="${f.id}">${f.material} — ${f.brand} — ${f.color_name}</option>`)
    .join('');

  if (addReturnMaterial) {
    materialInput.value = addReturnMaterial;
    const preselect = filaments.find((f) => f.material === addReturnMaterial);
    if (preselect) filamentSelect.value = String(preselect.id);
  }

  existingFilamentToggle.disabled = filaments.length === 0;
  setFilamentMode(filaments.length > 0 ? 'existing' : 'new');
}

async function handleAddSubmit(e) {
  e.preventDefault();
  formError.hidden = true;

  const tare = parseFloat(tareInput.value);
  const netWeight = parseFloat(netWeightInput.value);
  if (!Number.isFinite(tare) || !Number.isFinite(netWeight)) {
    return showFormError('Empty spool weight and net weight are required.');
  }
  const currentWeight = currentWeightInput.value ? parseFloat(currentWeightInput.value) : tare + netWeight;

  const usingExisting = existingFilamentToggle.classList.contains('active');
  let filamentId;
  let material;

  if (usingExisting) {
    filamentId = parseInt(filamentSelect.value, 10);
    if (!filamentId) return showFormError('Choose a filament.');
    material = queryOne('SELECT material FROM filaments WHERE id = ?', [filamentId]).material;
  } else {
    const brand = brandInput.value.trim();
    material = materialInput.value.trim();
    const colorName = colorNameInput.value.trim();
    if (!brand || !material || !colorName) {
      return showFormError('Brand, material, and color name are required.');
    }
    filamentId = run(
      `INSERT INTO filaments (brand, material, color_name, color_hex, diameter_mm, purchase_url)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [brand, material, colorName, colorHexInput.value, parseFloat(diameterInput.value) || 1.75, purchaseUrlInput.value.trim() || null]
    );
  }

  run(
    `INSERT INTO spools (filament_id, spool_weight_empty_g, net_weight_new_g, current_weight_g, purchase_date, price, vendor, location, status)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      filamentId,
      tare,
      netWeight,
      currentWeight,
      purchaseDateInput.value || null,
      priceInput.value ? parseFloat(priceInput.value) : null,
      vendorInput.value.trim() || null,
      locationInput.value.trim() || null,
      statusSelect.value,
    ]
  );

  await persist();
  showSpoolScreen(material);
}

backBtn.addEventListener('click', handleBack);
addBtn.addEventListener('click', showAddScreen);
overlay.addEventListener('click', closeSpoolCard);
exportBtn.addEventListener('click', handleExport);
importBtn.addEventListener('click', () => {
  importFileInput.value = '';
  importFileInput.click();
});
importFileInput.addEventListener('change', handleImportFileChange);
existingFilamentToggle.addEventListener('click', () => setFilamentMode('existing'));
newFilamentToggle.addEventListener('click', () => setFilamentMode('new'));
tareInput.addEventListener('input', updateCurrentWeightPlaceholder);
netWeightInput.addEventListener('input', updateCurrentWeightPlaceholder);
addForm.addEventListener('submit', handleAddSubmit);

initDB().then(showMaterialScreen);

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => navigator.serviceWorker.register('sw.js'));
}
