try {
    $body = @{
        sql = "SELECT * FROM products WHERE ROWNUM <= 2"
    } | ConvertTo-Json
    $res = Invoke-RestMethod -Uri "http://localhost:8080/api/db/query" -Method Post -ContentType "application/json" -Body $body
    $res | ConvertTo-Json -Depth 5
} catch {
    $stream = $_.Exception.Response.GetResponseStream()
    $reader = New-Object System.IO.StreamReader($stream)
    $reader.ReadToEnd()
}
