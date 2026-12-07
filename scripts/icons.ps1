# Genera iconos PNG desde formas vectoriales; no requiere descargas ni fuentes externas.
Add-Type -AssemblyName System.Drawing
$iconDirectory = Join-Path $PSScriptRoot '../public/icons'
foreach ($iconSize in @(192, 512)) {
    $bitmap = [System.Drawing.Bitmap]::new($iconSize, $iconSize)
    $graphics = [System.Drawing.Graphics]::FromImage($bitmap)
    $graphics.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
    $graphics.Clear([System.Drawing.ColorTranslator]::FromHtml('#177768'))
    $scale = $iconSize / 512.0
    $pen = [System.Drawing.Pen]::new([System.Drawing.Color]::White, [single](38 * $scale))
    $pen.StartCap = [System.Drawing.Drawing2D.LineCap]::Round
    $pen.EndCap = [System.Drawing.Drawing2D.LineCap]::Round
    $pen.LineJoin = [System.Drawing.Drawing2D.LineJoin]::Round
    $points = [System.Drawing.PointF[]]@(
        [System.Drawing.PointF]::new([single](146*$scale),[single](282*$scale)),
        [System.Drawing.PointF]::new([single](218*$scale),[single](354*$scale)),
        [System.Drawing.PointF]::new([single](368*$scale),[single](162*$scale))
    )
    $graphics.DrawLines($pen,$points)
    $brush = [System.Drawing.SolidBrush]::new([System.Drawing.ColorTranslator]::FromHtml('#c8e68d'))
    $graphics.FillEllipse($brush,[single](134*$scale),[single](129*$scale),[single](48*$scale),[single](48*$scale))
    $bitmap.Save((Join-Path $iconDirectory "icon-$iconSize.png"),[System.Drawing.Imaging.ImageFormat]::Png)
    if ($iconSize -eq 512) { $bitmap.Save((Join-Path $iconDirectory 'maskable-512.png'),[System.Drawing.Imaging.ImageFormat]::Png) }
    $brush.Dispose(); $pen.Dispose(); $graphics.Dispose(); $bitmap.Dispose()
}
