try {
    $body = @{
        sql = "SELECT * FROM districts WHERE ROWNUM <= 5"
    } | ConvertTo-Json
    $res = Invoke-RestMethod -Uri "http://localhost:8080/api/db/query" -Method Post -ContentType "application/json" -Body $body
    $res | ConvertTo-Json -Depth 5
} catch {
    $stream = $_.Exception.Response.GetResponseStream()
    $reader = New-Object System.IO.StreamReader($stream)
    $reader.ReadToEnd()
}
