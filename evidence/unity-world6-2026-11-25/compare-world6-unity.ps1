param(
    [string] $EvidenceDirectory = $PSScriptRoot,
    [string] $ReferenceRoot = (Join-Path $PSScriptRoot '..\..\refs\hires')
)
$ErrorActionPreference = 'Stop'

Add-Type -AssemblyName System.Drawing
$evidence = (Resolve-Path -LiteralPath $EvidenceDirectory).Path
$references = (Resolve-Path -LiteralPath $ReferenceRoot).Path
$width = 1280
$height = 720
$header = 40

$stages = foreach ($number in 1..6) {
    $id = "story-6-$number"
    $layout = if ($number -eq 2) { 'layout-full' } else { 'layout-start' }
    $original = @(Get-ChildItem -File -LiteralPath (Join-Path $references $id) -Filter "*_${layout}_*.png")
    if ($original.Count -ne 1) { throw "Expected one $layout image for $id." }

    $shot = Get-Item -LiteralPath (Join-Path $evidence "$id-start.png")
    [pscustomobject] @{
        Id = $id
        Reference = $original[0].FullName
        Layout = $layout
        Capture = $shot.FullName
    }
}

foreach ($stage in $stages) {
    $reference = [Drawing.Image]::FromFile($stage.Reference)
    $capture = [Drawing.Image]::FromFile($stage.Capture)
    $pair = [Drawing.Bitmap]::new(2 * $width, $height + $header)
    $graphics = [Drawing.Graphics]::FromImage($pair)
    $font = [Drawing.Font]::new('Segoe UI', 18)
    try {
        if ($capture.Width -ne $width -or $capture.Height -ne $height -or
            $reference.Width -ne $width -or $reference.Height -ne $height) {
            throw "Expected a 1280x720 capture for $($stage.Id)."
        }
        $graphics.Clear([Drawing.Color]::FromArgb(23, 31, 47))
        $graphics.InterpolationMode = [Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
        $graphics.DrawString("$($stage.Id)  /  Reference $($stage.Layout)", $font, [Drawing.Brushes]::White, 12, 5)
        $graphics.DrawString("$($stage.Id)  /  Unity 1280 x 720", $font, [Drawing.Brushes]::White, $width + 12, 5)
        $graphics.DrawImage($reference, 0, $header, $width, $height)
        $graphics.DrawImageUnscaled($capture, $width, $header)
        $destination = Join-Path $evidence "$($stage.Id)-comparison.png"
        $pair.Save($destination, [Drawing.Imaging.ImageFormat]::Png)
        $destination
    } finally {
        $font.Dispose()
        $graphics.Dispose()
        $pair.Dispose()
        $capture.Dispose()
        $reference.Dispose()
    }
}
