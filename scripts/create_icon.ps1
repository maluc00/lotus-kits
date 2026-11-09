Add-Type -AssemblyName System.Drawing

$size = 256
$bmp = New-Object System.Drawing.Bitmap $size, $size, ([System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
$g = [System.Drawing.Graphics]::FromImage($bmp)
$g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
$g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
$g.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
$g.Clear([System.Drawing.Color]::Transparent)

# Background rounded rectangle
$path = New-Object System.Drawing.Drawing2D.GraphicsPath
$r = 54
$rect = New-Object System.Drawing.Rectangle 8, 8, ($size - 16), ($size - 16)
$path.AddArc($rect.X, $rect.Y, $r, $r, 180, 90)
$path.AddArc($rect.Right - $r, $rect.Y, $r, $r, 270, 90)
$path.AddArc($rect.Right - $r, $rect.Bottom - $r, $r, $r, 0, 90)
$path.AddArc($rect.X, $rect.Bottom - $r, $r, $r, 90, 90)
$path.CloseFigure()

$brush = New-Object System.Drawing.Drawing2D.LinearGradientBrush (New-Object System.Drawing.Point 0, 0), (New-Object System.Drawing.Point $size, $size), ([System.Drawing.ColorTranslator]::FromHtml('#4f46e5')), ([System.Drawing.ColorTranslator]::FromHtml('#4338ca'))
$g.FillPath($brush, $path)

# Draw Layers
$pen = New-Object System.Drawing.Pen ([System.Drawing.Color]::White), 14
$pen.StartCap = [System.Drawing.Drawing2D.LineCap]::Round
$pen.EndCap = [System.Drawing.Drawing2D.LineCap]::Round
$pen.LineJoin = [System.Drawing.Drawing2D.LineJoin]::Round

# Top layer rhombus
$topPoints = @(
    (New-Object System.Drawing.Point 128, 60),
    (New-Object System.Drawing.Point 192, 96),
    (New-Object System.Drawing.Point 128, 132),
    (New-Object System.Drawing.Point 64, 96)
)
$fillBrush = New-Object System.Drawing.SolidBrush ([System.Drawing.Color]::FromArgb(40, 255, 255, 255))
$g.FillPolygon($fillBrush, $topPoints)
$g.DrawPolygon($pen, $topPoints)

# Middle chevron
$midPoints = @(
    (New-Object System.Drawing.Point 64, 132),
    (New-Object System.Drawing.Point 128, 168),
    (New-Object System.Drawing.Point 192, 132)
)
$g.DrawLines($pen, $midPoints)

# Bottom chevron
$botPoints = @(
    (New-Object System.Drawing.Point 64, 168),
    (New-Object System.Drawing.Point 128, 204),
    (New-Object System.Drawing.Point 192, 168)
)
$g.DrawLines($pen, $botPoints)

$g.Flush()
$bmp.Save('icon.png', [System.Drawing.Imaging.ImageFormat]::Png)

# Convert PNG bytes to standard ICO format
$pngBytes = [System.IO.File]::ReadAllBytes('icon.png')
$icoStream = New-Object System.IO.MemoryStream
$bw = New-Object System.IO.BinaryWriter $icoStream

# Header: reserved(2)=0, type(2)=1 (icon), count(2)=1
$bw.Write([uint16]0)
$bw.Write([uint16]1)
$bw.Write([uint16]1)

# Directory Entry:
# width=0 (256), height=0 (256), colors=0, reserved=0, planes=1, bpp=32, bytesize=4, offset=4
$bw.Write([byte]0)
$bw.Write([byte]0)
$bw.Write([byte]0)
$bw.Write([byte]0)
$bw.Write([uint16]1)
$bw.Write([uint16]32)
$bw.Write([uint32]$pngBytes.Length)
$bw.Write([uint32]22) # 6 + 16 = 22

# Image data
$bw.Write($pngBytes)
$bw.Flush()

[System.IO.File]::WriteAllBytes('icon.ico', $icoStream.ToArray())
Write-Host 'Generated icon.png and icon.ico successfully!'

