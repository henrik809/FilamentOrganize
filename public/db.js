// In-browser SQLite (sql.js) with persistence to IndexedDB. No backend server involved.

const IDB_NAME = 'filament-organize';
const IDB_STORE = 'sqlite';
const IDB_KEY = 'db';

let db;

function openIDB() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(IDB_NAME, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(IDB_STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function loadSavedBytes() {
  const idb = await openIDB();
  return new Promise((resolve, reject) => {
    const tx = idb.transaction(IDB_STORE, 'readonly');
    const req = tx.objectStore(IDB_STORE).get(IDB_KEY);
    req.onsuccess = () => resolve(req.result || null);
    req.onerror = () => reject(req.error);
  });
}

async function persist() {
  const bytes = db.export();
  const idb = await openIDB();
  return new Promise((resolve, reject) => {
    const tx = idb.transaction(IDB_STORE, 'readwrite');
    tx.objectStore(IDB_STORE).put(bytes, IDB_KEY);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

function queryAll(sql, params = []) {
  const stmt = db.prepare(sql);
  stmt.bind(params);
  const rows = [];
  while (stmt.step()) rows.push(stmt.getAsObject());
  stmt.free();
  return rows;
}

function queryOne(sql, params = []) {
  return queryAll(sql, params)[0] || null;
}

function run(sql, params = []) {
  db.run(sql, params);
  return db.exec('SELECT last_insert_rowid() AS id')[0].values[0][0];
}

function seedSampleData() {
  const filaments = [
    { brand: 'Prusament', material: 'PLA', color_name: 'Galaxy Black', color_hex: '#0B0B0F', diameter_mm: 1.75, density_g_cm3: 1.24, purchase_url: 'https://www.prusa3d.com/product/prusament-pla-galaxy-black-1kg/' },
    { brand: 'eSun', material: 'PLA', color_name: 'Solid Red', color_hex: '#C1272D', diameter_mm: 1.75, density_g_cm3: 1.24, purchase_url: 'https://www.esun3d.com/pla-product/' },
    { brand: 'Polymaker', material: 'PETG', color_name: 'Teal', color_hex: '#0F8B8D', diameter_mm: 1.75, density_g_cm3: 1.27, purchase_url: 'https://polymaker.com/product/polylite-petg/' },
    { brand: 'Overture', material: 'ABS', color_name: 'White', color_hex: '#F5F5F5', diameter_mm: 1.75, density_g_cm3: 1.04, purchase_url: 'https://overture3d.com/products/abs-filament' },
  ];

  const filamentIds = filaments.map((f) =>
    run(
      `INSERT INTO filaments (brand, material, color_name, color_hex, diameter_mm, density_g_cm3, purchase_url)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [f.brand, f.material, f.color_name, f.color_hex, f.diameter_mm, f.density_g_cm3, f.purchase_url]
    )
  );

  const spools = [
    { filament_id: filamentIds[0], spool_weight_empty_g: 250, net_weight_new_g: 1000, current_weight_g: 1180, purchase_date: '2026-06-01', price: 24.99, vendor: 'Prusa3D', location: 'Dry box A', status: 'in_use', ams_slot: 1 },
    { filament_id: filamentIds[1], spool_weight_empty_g: 200, net_weight_new_g: 1000, current_weight_g: 1200, purchase_date: '2026-07-15', price: 18.99, vendor: 'Amazon', location: 'Shelf 1', status: 'sealed', ams_slot: null },
    { filament_id: filamentIds[2], spool_weight_empty_g: 250, net_weight_new_g: 1000, current_weight_g: 620, purchase_date: '2026-05-20', price: 27.99, vendor: 'Polymaker', location: 'Dry box A', status: 'in_use', ams_slot: 2 },
    { filament_id: filamentIds[3], spool_weight_empty_g: 220, net_weight_new_g: 1000, current_weight_g: 220, purchase_date: '2026-03-10', price: 21.99, vendor: 'Overture', location: 'Shelf 2', status: 'empty', ams_slot: null },
  ];

  spools.forEach((s) =>
    run(
      `INSERT INTO spools (filament_id, spool_weight_empty_g, net_weight_new_g, current_weight_g, purchase_date, price, vendor, location, status, ams_slot)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [s.filament_id, s.spool_weight_empty_g, s.net_weight_new_g, s.current_weight_g, s.purchase_date, s.price, s.vendor, s.location, s.status, s.ams_slot || null]
    )
  );
}

// Adds columns introduced after a user's database was first created (CREATE TABLE IF NOT EXISTS
// won't add them to an existing table).
function migrate() {
  const columns = queryAll("PRAGMA table_info(spools)").map((c) => c.name);
  if (!columns.includes('ams_slot')) {
    db.run('ALTER TABLE spools ADD COLUMN ams_slot INTEGER');
  }
}

async function initDB() {
  const SQL = await initSqlJs({ locateFile: (f) => `vendor/sql.js/${f}` });
  const saved = await loadSavedBytes();
  const schema = await fetch('schema.sql').then((r) => r.text());

  if (saved) {
    db = new SQL.Database(new Uint8Array(saved));
    db.run(schema); // idempotent (CREATE TABLE/INDEX IF NOT EXISTS) for forward-compat schema additions
    migrate();
  } else {
    db = new SQL.Database();
    db.run(schema);
    seedSampleData();
    await persist();
  }
}
