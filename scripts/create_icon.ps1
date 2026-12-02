Add-Type -AssemblyName System.Drawing

$size = 256
$bmp = New-Object System.Drawing.Bitmap $size, $size, ([System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
$g = [System.Drawing.Graphics]::FromImage($bmp)
$g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
$g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
$g.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
$g.Clear([System.Drawing.Color]::Transparent)

# Rounded dark plum background for crisp pink lotus contrast
$bgPath = New-Object System.Drawing.Drawing2D.GraphicsPath
$r = 56
$rect = New-Object System.Drawing.Rectangle 8, 8, ($size - 16), ($size - 16)
$bgPath.AddArc($rect.X, $rect.Y, $r, $r, 180, 90)
$bgPath.AddArc($rect.Right - $r, $rect.Y, $r, $r, 270, 90)
$bgPath.AddArc($rect.Right - $r, $rect.Bottom - $r, $r, $r, 0, 90)
$bgPath.AddArc($rect.X, $rect.Bottom - $r, $r, $r, 90, 90)
$bgPath.CloseFigure()

$bgBrush = New-Object System.Drawing.Drawing2D.LinearGradientBrush (New-Object System.Drawing.Point 0, 0), (New-Object System.Drawing.Point $size, $size), ([System.Drawing.ColorTranslator]::FromHtml('#2d1430')), ([System.Drawing.ColorTranslator]::FromHtml('#140c1b'))
$g.FillPath($bgBrush, $bgPath)

# Soft radial ambient glow behind lotus
$glowPath = New-Object System.Drawing.Drawing2D.GraphicsPath
$glowPath.AddEllipse(28, 38, 200, 190)
$glowBrush = New-Object System.Drawing.Drawing2D.PathGradientBrush $glowPath
$glowBrush.CenterColor = [System.Drawing.Color]::FromArgb(78, 244, 114, 182)
$glowBrush.SurroundColors = @([System.Drawing.Color]::FromArgb(0, 20, 12, 27))
$g.FillPath($glowBrush, $glowPath)

function New-LotusPetalPath {
    param([float]$ax, [float]$ay, [float]$c1x, [float]$c1y, [float]$c2x, [float]$c2y, [float]$tx, [float]$ty, [float]$c3x, [float]$c3y, [float]$c4x, [float]$c4y)
    $p = New-Object System.Drawing.Drawing2D.GraphicsPath
    $p.AddBezier($ax, $ay, $c1x, $c1y, $c2x, $c2y, $tx, $ty)
    $p.AddBezier($tx, $ty, $c3x, $c3y, $c4x, $c4y, $ax, $ay)
    $p.CloseFigure()
    return $p
}

# Outer petals (#fbcfe8 -> #ec4899)
$outerBrush = New-Object System.Drawing.Drawing2D.LinearGradientBrush (New-Object System.Drawing.Point 128, 105), (New-Object System.Drawing.Point 128, 190), ([System.Drawing.ColorTranslator]::FromHtml('#fbcfe8')), ([System.Drawing.ColorTranslator]::FromHtml('#ec4899'))
$pOutL = New-LotusPetalPath 127 187 77 187 36 158 28 113 62 109 98 133
$pOutR = New-LotusPetalPath 129 187 179 187 220 158 228 113 194 109 158 133
$g.FillPath($outerBrush, $pOutL)
$g.FillPath($outerBrush, $pOutR)

# Mid petals (#f9a8d4 -> #db2777)
$midBrush = New-Object System.Drawing.Drawing2D.LinearGradientBrush (New-Object System.Drawing.Point 128, 74), (New-Object System.Drawing.Point 128, 190), ([System.Drawing.ColorTranslator]::FromHtml('#f9a8d4')), ([System.Drawing.ColorTranslator]::FromHtml('#db2777'))
$pMidL = New-LotusPetalPath 128 188 87 172 60 129 70 76 101 91 119 129
$pMidR = New-LotusPetalPath 128 188 169 172 196 129 186 76 155 91 137 129
$g.FillPath($midBrush, $pMidL)
$g.FillPath($midBrush, $pMidR)

# Center main petal (#fff1f5 -> #db2777)
$centerBrush = New-Object System.Drawing.Drawing2D.LinearGradientBrush (New-Object System.Drawing.Point 128, 48), (New-Object System.Drawing.Point 128, 192), ([System.Drawing.ColorTranslator]::FromHtml('#fff1f5')), ([System.Drawing.ColorTranslator]::FromHtml('#db2777'))
$pCenter = New-LotusPetalPath 128 191 95 155 95 95 128 48 161 95 161 155
$g.FillPath($centerBrush, $pCenter)

# Inner luminous core
$innerBrush = New-Object System.Drawing.SolidBrush ([System.Drawing.Color]::FromArgb(75, 255, 241, 245))
$pInner = New-LotusPetalPath 128 176 112 150 113 107 128 73 143 107 144 150
$g.FillPath($innerBrush, $pInner)

# Serene base arc
$basePen = New-Object System.Drawing.Pen ([System.Drawing.ColorTranslator]::FromHtml('#f9a8d4')), 9
$basePen.StartCap = [System.Drawing.Drawing2D.LineCap]::Round
$basePen.EndCap = [System.Drawing.Drawing2D.LineCap]::Round
$g.DrawBezier($basePen, 74, 204, 105, 194, 151, 194, 182, 204)

$g.Flush()
$bmp.Save('icon.png', [System.Drawing.Imaging.ImageFormat]::Png)

# Convert PNG bytes to standard ICO format
$pngBytes = [System.IO.File]::ReadAllBytes('icon.png')
$icoStream = New-Object System.IO.MemoryStream
$bw = New-Object System.IO.BinaryWriter $icoStream
$bw.Write([uint16]0)
$bw.Write([uint16]1)
$bw.Write([uint16]1)
$bw.Write([byte]0)
$bw.Write([byte]0)
$bw.Write([byte]0)
$bw.Write([byte]0)
$bw.Write([uint16]1)
$bw.Write([uint16]32)
$bw.Write([uint32]$pngBytes.Length)
$bw.Write([uint32]22)
$bw.Write($pngBytes)
$bw.Flush()

[System.IO.File]::WriteAllBytes('icon.ico', $icoStream.ToArray())
Write-Host 'Generated pink Lotus icon.png and icon.ico successfully!'
