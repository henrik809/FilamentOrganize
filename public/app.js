const materialScreen = document.getElementById('materialScreen');
const spoolScreen = document.getElementById('spoolScreen');
const materialGrid = document.getElementById('materialGrid');
const spoolList = document.getElementById('spoolList');
const pageTitle = document.getElementById('pageTitle');
const backBtn = document.getElementById('backBtn');
const overlay = document.getElementById('overlay');
const spoolCard = document.getElementById('spoolCard');

let currentMaterial = null;

function showMaterialScreen() {
  currentMaterial = null;
  pageTitle.textContent = 'Materials';
  backBtn.hidden = true;
  materialScreen.hidden = false;
  spoolScreen.hidden = true;
  loadMaterials();
}

function showSpoolScreen(material) {
  currentMaterial = material;
  pageTitle.textContent = material;
  backBtn.hidden = false;
  materialScreen.hidden = true;
  spoolScreen.hidden = false;
  loadSpools(material);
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
    return;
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
}

function loadSpools(material) {
  const spools = queryAll(
    `
    SELECT s.id, s.current_weight_g, s.net_weight_new_g, s.spool_weight_empty_g, s.status,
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
      <span class="remaining">${pct}%</span>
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

backBtn.addEventListener('click', showMaterialScreen);
overlay.addEventListener('click', closeSpoolCard);

initDB().then(showMaterialScreen);
