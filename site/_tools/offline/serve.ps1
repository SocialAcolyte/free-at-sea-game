# A very small file server for this folder, on this computer only. Windows has everything it needs.
$port = 8377
$root = Split-Path -Parent $MyInvocation.MyCommand.Path
$types = @{ ".html" = "text/html; charset=utf-8"; ".js" = "text/javascript"; ".css" = "text/css"; ".json" = "application/json"; ".webmanifest" = "application/manifest+json"; ".svg" = "image/svg+xml"; ".png" = "image/png"; ".woff" = "font/woff"; ".woff2" = "font/woff2" }
$listener = New-Object System.Net.HttpListener
$listener.Prefixes.Add("http://localhost:$port/")
$listener.Start()
Start-Process "http://localhost:$port/"
Write-Host "Free at Sea is at http://localhost:$port  (close this window to stop)"
while ($listener.IsListening) {
	$context = $listener.GetContext()
	$path = [Uri]::UnescapeDataString($context.Request.Url.AbsolutePath).TrimStart("/")
	if ($path -eq "") { $path = "index.html" }
	$file = [IO.Path]::GetFullPath((Join-Path $root $path))
	if ($file.StartsWith($root) -and (Test-Path $file -PathType Leaf)) {
		$bytes = [IO.File]::ReadAllBytes($file)
		$type = $types[[IO.Path]::GetExtension($file).ToLower()]
		if ($type) { $context.Response.ContentType = $type }
		$context.Response.OutputStream.Write($bytes, 0, $bytes.Length)
	} else { $context.Response.StatusCode = 404 }
	$context.Response.Close()
}
