$body = @{
    sql = "SELECT (SELECT COUNT(1) FROM products) as products_count, (SELECT COUNT(1) FROM districts) as districts_count, (SELECT COUNT(1) FROM outlets) as outlets_count, (SELECT COUNT(1) FROM area_sales_managers) as asms_count, (SELECT COUNT(1) FROM regional_sales_managers) as rsms_count, (SELECT COUNT(1) FROM users) as users_count FROM dual"
} | ConvertTo-Json

$res = Invoke-RestMethod -Uri "http://localhost:8080/api/db/query" -Method Post -ContentType "application/json" -Body $body
$res | ConvertTo-Json -Depth 5
