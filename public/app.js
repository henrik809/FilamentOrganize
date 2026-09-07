const AMS_SLOT_COUNT = 4;

const materialScreen = document.getElementById('materialScreen');
const spoolScreen = document.getElementById('spoolScreen');
const amsScreen = document.getElementById('amsScreen');
const addScreen = document.getElementById('addScreen');
const materialGrid = document.getElementById('materialGrid');
const spoolList = document.getElementById('spoolList');
const amsSlots = document.getElementById('amsSlots');
const pageTitle = document.getElementById('pageTitle');
const backBtn = document.getElementById('backBtn');
const addBtn = document.getElementById('addBtn');
const overlay = document.getElementById('overlay');
const spoolCard = document.getElementById('spoolCard');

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

function openSpoolCard(spoolId) {
  const s = queryOne(
    `
    SELECT s.*, f.brand, f.material, f.color_name, f.color_hex,
           f.diameter_mm, f.purchase_url
    FROM spools s
    JOIN filaments f ON f.id = s.filament_id
    WHERE s.id = ?
  `,
    [spoolId]
  );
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
    ${s.purchase_url ? `<a class="buy-link" href="${s.purchase_url}" target="_blank" rel="noopener">Buy again</a>` : ''}
  `;
  overlay.hidden = false;
  spoolCard.hidden = false;
}

function closeSpoolCard() {
  overlay.hidden = true;
  spoolCard.hidden = true;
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
existingFilamentToggle.addEventListener('click', () => setFilamentMode('existing'));
newFilamentToggle.addEventListener('click', () => setFilamentMode('new'));
tareInput.addEventListener('input', updateCurrentWeightPlaceholder);
netWeightInput.addEventListener('input', updateCurrentWeightPlaceholder);
addForm.addEventListener('submit', handleAddSubmit);

initDB().then(showMaterialScreen);
