const res = await fetch("http://localhost:8080/api/admin/stock-tracking");
const d = await res.json();
console.log(JSON.stringify({
  suppliers: d.suppliers,
  supplier_to_so: d.supplier_to_so,
  so_to_outlet: d.so_to_outlet,
}, null, 2));
