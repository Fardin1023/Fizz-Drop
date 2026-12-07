const queries = {
  RSM: "SELECT id, code, name, email, division FROM regional_sales_managers ORDER BY id ASC",
  ASM: "SELECT id, code, name, email, district_name, division FROM area_sales_managers ORDER BY id ASC",
  SO: "SELECT id, officer_code, name, email, assigned_area, city, password_hash FROM sales_officers ORDER BY id ASC",
  PSR: "SELECT id, psr_code, name, email, assigned_area, sales_officer_id, password_hash FROM pre_sales_officers ORDER BY id ASC",
  Supplier: "SELECT id, supplier_code, business_name, division_name FROM supplier_profiles ORDER BY id ASC",
};

for (const [label, sql] of Object.entries(queries)) {
  const res = await fetch("http://localhost:8080/api/db/query", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ sql }),
  });
  const data = await res.json();
  console.log(`\n=== ${label} (${data.rowCount ?? data.results?.length ?? 0}) ===`);
  for (const r of (data.results || []).slice(0, label === 'ASM' ? 10 : 50)) {
    const clean = {};
    for (const [k, v] of Object.entries(r)) {
      if (k === k.toLowerCase()) clean[k] = v;
    }
    console.log(JSON.stringify(clean));
  }
  if (label === 'ASM' && (data.results?.length || 0) > 10) {
    console.log(`... (${data.results.length} total ASMs: ASM-1001 through ASM-${1000 + data.results.length})`);
  }
}
