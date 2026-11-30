$body = @{
    sql = "SELECT sid, serial#, username, status, osuser, machine, program, sql_id, last_call_et FROM v$session WHERE username = 'FIZZDROP'"
} | ConvertTo-Json

$res = Invoke-RestMethod -Uri "http://localhost:8080/api/db/query" -Method Post -ContentType "application/json" -Body $body
$res | ConvertTo-Json -Depth 5
