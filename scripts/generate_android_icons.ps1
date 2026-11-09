Add-Type -AssemblyName System.Drawing

$srcPath = "icon.png"
if (-not (Test-Path $srcPath)) {
    Write-Error "icon.png não encontrado!"
    exit 1
}

$srcBmp = [System.Drawing.Bitmap]::FromFile($srcPath)

$densities = @{
    "mipmap-mdpi"    = 48
    "mipmap-hdpi"    = 72
    "mipmap-xhdpi"   = 96
    "mipmap-xxhdpi"  = 144
    "mipmap-xxxhdpi" = 192
}

$resDir = "android\app\src\main\res"

foreach ($entry in $densities.GetEnumerator()) {
    $folder = Join-Path $resDir $entry.Key
    $px = $entry.Value

    if (Test-Path $folder) {
        # 1. ic_launcher.png (quadrado arredondado normal)
        $destBmp = New-Object System.Drawing.Bitmap $px, $px, ([System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
        $g = [System.Drawing.Graphics]::FromImage($destBmp)
        $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
        $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::HighQuality
        $g.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
        $g.Clear([System.Drawing.Color]::Transparent)
        $g.DrawImage($srcBmp, 0, 0, $px, $px)
        $g.Dispose()

        $destPath = Join-Path $folder "ic_launcher.png"
        $destBmp.Save($destPath, [System.Drawing.Imaging.ImageFormat]::Png)

        # 2. ic_launcher_round.png (círculo)
        $roundBmp = New-Object System.Drawing.Bitmap $px, $px, ([System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
        $gRound = [System.Drawing.Graphics]::FromImage($roundBmp)
        $gRound.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
        $gRound.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
        $gRound.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
        $gRound.Clear([System.Drawing.Color]::Transparent)

        $clipPath = New-Object System.Drawing.Drawing2D.GraphicsPath
        $clipPath.AddEllipse(0, 0, $px, $px)
        $gRound.SetClip($clipPath)
        $gRound.DrawImage($srcBmp, 0, 0, $px, $px)
        $gRound.Dispose()

        $roundPath = Join-Path $folder "ic_launcher_round.png"
        $roundBmp.Save($roundPath, [System.Drawing.Imaging.ImageFormat]::Png)

        # 3. ic_launcher_foreground.png (para Adaptive Icons)
        $destBmp.Save((Join-Path $folder "ic_launcher_foreground.png"), [System.Drawing.Imaging.ImageFormat]::Png)

        $destBmp.Dispose()
        $roundBmp.Dispose()
        Write-Host "Ícones gerados para $folder ($px x $px)"
    }
}

$srcBmp.Dispose()
Write-Host "Todos os ícones Android foram gerados com sucesso!"

