param(
    [Parameter(Mandatory = $true)]
    [string]$InputPath,
    [Parameter(Mandatory = $true)]
    [string]$OutputPath,
    [switch]$RemoveBackground,
    [string]$KeyColor = "auto",
    [int]$Tolerance = 45,
    [switch]$Despill,
    [switch]$Trim,
    [int]$Padding = 0,
    [int]$Width = 0,
    [int]$Height = 0,
    [ValidateSet("pixel", "smooth")]
    [string]$Mode = "smooth",
    [switch]$CircularMask,
    [switch]$GenerateFlash,
    [int]$Cols = 0,
    [int]$Rows = 0,
    [string]$FramePrefix = "frame"
)

Set-StrictMode -Version Latest
$ErrorActionPreference = "Stop"

if (-not (Test-Path -Path $InputPath)) {
    throw "Input image not found: $InputPath"
}

Add-Type -AssemblyName System.Drawing

if (-not ("AssetForgeProcessor" -as [type])) {
    $refAssemblies = @(
        @(
            [System.Drawing.Bitmap].Assembly.Location,
            [System.Drawing.Graphics].Assembly.Location,
            [System.Drawing.Color].Assembly.Location,
            [System.Runtime.InteropServices.Marshal].Assembly.Location
        ) + @(
            [AppDomain]::CurrentDomain.GetAssemblies() |
                Where-Object { $_.GetName().Name -like "System.Drawing*" -or $_.GetName().Name -like "System.Private.Windows*" } |
                ForEach-Object { $_.Location }
        ) | Where-Object { -not [string]::IsNullOrWhiteSpace($_) } | Select-Object -Unique
    )

    $csharp = @"
using System;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Drawing.Imaging;
using System.Runtime.InteropServices;

public static class AssetForgeProcessor
{
    public static Color SampleCornerKey(Bitmap bmp)
    {
        int w = bmp.Width;
        int h = bmp.Height;
        Point[] pts = new Point[]
        {
            new Point(0, 0),
            new Point(w - 1, 0),
            new Point(0, h - 1),
            new Point(w - 1, h - 1)
        };
        int r = 0, g = 0, b = 0;
        for (int i = 0; i < pts.Length; i++)
        {
            Color c = bmp.GetPixel(pts[i].X, pts[i].Y);
            r += c.R; g += c.G; b += c.B;
        }
        return Color.FromArgb(255, r / 4, g / 4, b / 4);
    }

    public static int RemoveBorderBackground(Bitmap bmp, Color key, int tolerance, bool despill)
    {
        int w = bmp.Width;
        int h = bmp.Height;
        Rectangle rect = new Rectangle(0, 0, w, h);
        BitmapData data = bmp.LockBits(rect, ImageLockMode.ReadWrite, PixelFormat.Format32bppArgb);
        int stride = data.Stride;
        byte[] buf = new byte[stride * h];
        Marshal.Copy(data.Scan0, buf, 0, buf.Length);

        bool[] visited = new bool[w * h];
        bool[] removed = new bool[w * h];
        int[] queue = new int[w * h];
        int qHead = 0;
        int qTail = 0;
        int tolSq = tolerance * tolerance;
        int removedCount = 0;

        for (int x = 0; x < w; x++)
        {
            int i0 = x;
            if (!visited[i0]) {
                visited[i0] = true;
                int off = x * 4;
                int db = buf[off] - key.B, dg = buf[off + 1] - key.G, dr = buf[off + 2] - key.R;
                if (dr * dr + dg * dg + db * db <= tolSq) queue[qTail++] = i0;
            }
            int i1 = (h - 1) * w + x;
            if (!visited[i1]) {
                visited[i1] = true;
                int off = (h - 1) * stride + x * 4;
                int db = buf[off] - key.B, dg = buf[off + 1] - key.G, dr = buf[off + 2] - key.R;
                if (dr * dr + dg * dg + db * db <= tolSq) queue[qTail++] = i1;
            }
        }
        for (int y = 0; y < h; y++)
        {
            int i0 = y * w;
            if (!visited[i0]) {
                visited[i0] = true;
                int off = y * stride;
                int db = buf[off] - key.B, dg = buf[off + 1] - key.G, dr = buf[off + 2] - key.R;
                if (dr * dr + dg * dg + db * db <= tolSq) queue[qTail++] = i0;
            }
            int i1 = y * w + (w - 1);
            if (!visited[i1]) {
                visited[i1] = true;
                int off = y * stride + (w - 1) * 4;
                int db = buf[off] - key.B, dg = buf[off + 1] - key.G, dr = buf[off + 2] - key.R;
                if (dr * dr + dg * dg + db * db <= tolSq) queue[qTail++] = i1;
            }
        }

        while (qHead < qTail)
        {
            int idx = queue[qHead++];
            int x = idx % w;
            int y = idx / w;
            int off = y * stride + x * 4;
            buf[off] = 0;
            buf[off + 1] = 0;
            buf[off + 2] = 0;
            buf[off + 3] = 0;
            removed[idx] = true;
            removedCount++;

            if (x + 1 < w) {
                int ni = idx + 1;
                if (!visited[ni]) {
                    visited[ni] = true;
                    int noff = y * stride + (x + 1) * 4;
                    int db = buf[noff] - key.B, dg = buf[noff + 1] - key.G, dr = buf[noff + 2] - key.R;
                    if (dr * dr + dg * dg + db * db <= tolSq) queue[qTail++] = ni;
                }
            }
            if (x - 1 >= 0) {
                int ni = idx - 1;
                if (!visited[ni]) {
                    visited[ni] = true;
                    int noff = y * stride + (x - 1) * 4;
                    int db = buf[noff] - key.B, dg = buf[noff + 1] - key.G, dr = buf[noff + 2] - key.R;
                    if (dr * dr + dg * dg + db * db <= tolSq) queue[qTail++] = ni;
                }
            }
            if (y + 1 < h) {
                int ni = idx + w;
                if (!visited[ni]) {
                    visited[ni] = true;
                    int noff = (y + 1) * stride + x * 4;
                    int db = buf[noff] - key.B, dg = buf[noff + 1] - key.G, dr = buf[noff + 2] - key.R;
                    if (dr * dr + dg * dg + db * db <= tolSq) queue[qTail++] = ni;
                }
            }
            if (y - 1 >= 0) {
                int ni = idx - w;
                if (!visited[ni]) {
                    visited[ni] = true;
                    int noff = (y - 1) * stride + x * 4;
                    int db = buf[noff] - key.B, dg = buf[noff + 1] - key.G, dr = buf[noff + 2] - key.R;
                    if (dr * dr + dg * dg + db * db <= tolSq) queue[qTail++] = ni;
                }
            }
        }

        if (despill)
        {
            int softTolSq = (int)(tolerance * 1.45) * (int)(tolerance * 1.45);
            for (int y = 0; y < h; y++)
            {
                for (int x = 0; x < w; x++)
                {
                    int idx = y * w + x;
                    if (removed[idx]) continue;
                    bool adjRemoved =
                        (x > 0 && removed[idx - 1]) ||
                        (x < w - 1 && removed[idx + 1]) ||
                        (y > 0 && removed[idx - w]) ||
                        (y < h - 1 && removed[idx + w]);
                    if (!adjRemoved) continue;

                    int off = y * stride + x * 4;
                    int b = buf[off], g = buf[off + 1], r = buf[off + 2];
                    int distSq = (r - key.R) * (r - key.R) + (g - key.G) * (g - key.G) + (b - key.B) * (b - key.B);
                    if (distSq <= softTolSq)
                    {
                        buf[off + 3] = (byte)(buf[off + 3] / 3);
                        int luma = (r * 30 + g * 59 + b * 11) / 100;
                        buf[off] = (byte)((b + luma) / 2);
                        buf[off + 1] = (byte)((g + luma) / 2);
                        buf[off + 2] = (byte)((r + luma) / 2);
                    }
                }
            }
        }

        Marshal.Copy(buf, 0, data.Scan0, buf.Length);
        bmp.UnlockBits(data);
        return removedCount;
    }

    public static Rectangle FindAlphaBounds(Bitmap bmp)
    {
        int w = bmp.Width;
        int h = bmp.Height;
        Rectangle rect = new Rectangle(0, 0, w, h);
        BitmapData data = bmp.LockBits(rect, ImageLockMode.ReadOnly, PixelFormat.Format32bppArgb);
        int stride = data.Stride;
        byte[] buf = new byte[stride * h];
        Marshal.Copy(data.Scan0, buf, 0, buf.Length);
        bmp.UnlockBits(data);

        int minX = w, minY = h, maxX = -1, maxY = -1;
        for (int y = 0; y < h; y++)
        {
            for (int x = 0; x < w; x++)
            {
                if (buf[y * stride + x * 4 + 3] > 8)
                {
                    if (x < minX) minX = x;
                    if (y < minY) minY = y;
                    if (x > maxX) maxX = x;
                    if (y > maxY) maxY = y;
                }
            }
        }
        if (maxX < minX || maxY < minY) return new Rectangle(0, 0, w, h);
        return new Rectangle(minX, minY, (maxX - minX) + 1, (maxY - minY) + 1);
    }

    public static Bitmap ResizeCentered(Bitmap src, int targetW, int targetH, int padding, bool pixelMode)
    {
        Bitmap dst = new Bitmap(targetW, targetH, PixelFormat.Format32bppArgb);
        using (Graphics g = Graphics.FromImage(dst))
        {
            g.Clear(Color.Transparent);
            g.CompositingQuality = CompositingQuality.HighQuality;
            if (pixelMode)
            {
                g.InterpolationMode = InterpolationMode.NearestNeighbor;
                g.PixelOffsetMode = PixelOffsetMode.Half;
                g.SmoothingMode = SmoothingMode.None;
            }
            else
            {
                g.InterpolationMode = InterpolationMode.HighQualityBicubic;
                g.PixelOffsetMode = PixelOffsetMode.HighQuality;
                g.SmoothingMode = SmoothingMode.HighQuality;
            }

            int availW = Math.Max(1, targetW - padding * 2);
            int availH = Math.Max(1, targetH - padding * 2);
            double scale = Math.Min((double)availW / src.Width, (double)availH / src.Height);
            int drawW = Math.Max(1, (int)Math.Round(src.Width * scale));
            int drawH = Math.Max(1, (int)Math.Round(src.Height * scale));
            int ox = (targetW - drawW) / 2;
            int oy = (targetH - drawH) / 2;

            g.DrawImage(src, new Rectangle(ox, oy, drawW, drawH));
        }
        return dst;
    }

    public static void ApplyCircularMask(Bitmap bmp)
    {
        int w = bmp.Width;
        int h = bmp.Height;
        double cx = (w - 1) * 0.5;
        double cy = (h - 1) * 0.5;
        double rad = Math.Min(w, h) * 0.5;
        double radSq = rad * rad;

        Rectangle rect = new Rectangle(0, 0, w, h);
        BitmapData data = bmp.LockBits(rect, ImageLockMode.ReadWrite, PixelFormat.Format32bppArgb);
        int stride = data.Stride;
        byte[] buf = new byte[stride * h];
        Marshal.Copy(data.Scan0, buf, 0, buf.Length);

        for (int y = 0; y < h; y++)
        {
            double dy = y - cy;
            for (int x = 0; x < w; x++)
            {
                double dx = x - cx;
                if (dx * dx + dy * dy > radSq)
                {
                    int off = y * stride + x * 4;
                    buf[off] = 0; buf[off + 1] = 0; buf[off + 2] = 0; buf[off + 3] = 0;
                }
            }
        }
        Marshal.Copy(buf, 0, data.Scan0, buf.Length);
        bmp.UnlockBits(data);
    }

    public static Bitmap CreateWhiteFlash(Bitmap src)
    {
        int w = src.Width;
        int h = src.Height;
        Bitmap dst = new Bitmap(w, h, PixelFormat.Format32bppArgb);
        Rectangle rect = new Rectangle(0, 0, w, h);
        BitmapData sData = src.LockBits(rect, ImageLockMode.ReadOnly, PixelFormat.Format32bppArgb);
        BitmapData dData = dst.LockBits(rect, ImageLockMode.WriteOnly, PixelFormat.Format32bppArgb);
        int len = sData.Stride * h;
        byte[] buf = new byte[len];
        Marshal.Copy(sData.Scan0, buf, 0, len);
        for (int i = 0; i < len; i += 4)
        {
            byte a = buf[i + 3];
            if (a > 0)
            {
                buf[i] = 255;
                buf[i + 1] = 255;
                buf[i + 2] = 255;
            }
        }
        Marshal.Copy(buf, 0, dData.Scan0, len);
        src.UnlockBits(sData);
        dst.UnlockBits(dData);
        return dst;
    }
}
"@
    Add-Type -TypeDefinition $csharp -ReferencedAssemblies $refAssemblies -Language CSharp
}

function Parse-HexColor([string]$hex) {
    $clean = $hex.Trim().TrimStart('#')
    if ($clean.Length -ne 6) { throw "Invalid hex color '$hex'. Expected #RRGGBB." }
    $r = [Convert]::ToInt32($clean.Substring(0, 2), 16)
    $g = [Convert]::ToInt32($clean.Substring(2, 2), 16)
    $b = [Convert]::ToInt32($clean.Substring(4, 2), 16)
    return [System.Drawing.Color]::FromArgb(255, $r, $g, $b)
}

$resolvedIn = (Resolve-Path -Path $InputPath).Path
$outFull = [System.IO.Path]::GetFullPath($OutputPath)
$outDir = Split-Path -Path $outFull -Parent
if (-not [string]::IsNullOrWhiteSpace($outDir) -and -not (Test-Path $outDir)) {
    New-Item -ItemType Directory -Path $outDir -Force | Out-Null
}

$bytes = [System.IO.File]::ReadAllBytes($resolvedIn)
$ms = New-Object System.IO.MemoryStream(, $bytes)
$rawImg = [System.Drawing.Image]::FromStream($ms)
$workBmp = New-Object System.Drawing.Bitmap($rawImg.Width, $rawImg.Height, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
$gInit = [System.Drawing.Graphics]::FromImage($workBmp)
try {
    $gInit.DrawImage($rawImg, 0, 0, $rawImg.Width, $rawImg.Height)
} finally {
    $gInit.Dispose()
    $rawImg.Dispose()
    $ms.Dispose()
}

$alphaRemoved = 0
$usedKeyHex = ""

try {
    if ($RemoveBackground) {
        $key = if ($KeyColor -eq "auto") {
            [AssetForgeProcessor]::SampleCornerKey($workBmp)
        } else {
            Parse-HexColor $KeyColor
        }
        $usedKeyHex = ("#{0:X2}{1:X2}{2:X2}" -f $key.R, $key.G, $key.B)
        $alphaRemoved = [AssetForgeProcessor]::RemoveBorderBackground($workBmp, $key, $Tolerance, [bool]$Despill)
    }

    if ($Trim) {
        $bounds = [AssetForgeProcessor]::FindAlphaBounds($workBmp)
        $trimmed = $workBmp.Clone($bounds, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
        $workBmp.Dispose()
        $workBmp = $trimmed
    }

    if ($Width -gt 0 -and $Height -gt 0) {
        $resized = [AssetForgeProcessor]::ResizeCentered($workBmp, $Width, $Height, $Padding, ($Mode -eq "pixel"))
        $workBmp.Dispose()
        $workBmp = $resized
    } elseif ($Padding -gt 0) {
        $padded = [AssetForgeProcessor]::ResizeCentered($workBmp, ($workBmp.Width + $Padding * 2), ($workBmp.Height + $Padding * 2), $Padding, ($Mode -eq "pixel"))
        $workBmp.Dispose()
        $workBmp = $padded
    }

    if ($CircularMask) {
        [AssetForgeProcessor]::ApplyCircularMask($workBmp)
    }

    $workBmp.Save($outFull, [System.Drawing.Imaging.ImageFormat]::Png)

    $baseNoExt = [System.IO.Path]::Combine($outDir, [System.IO.Path]::GetFileNameWithoutExtension($outFull))
    $flashOut = $null
    if ($GenerateFlash) {
        $flashOut = "$baseNoExt-flash.png"
        $flashBmp = [AssetForgeProcessor]::CreateWhiteFlash($workBmp)
        try {
            $flashBmp.Save($flashOut, [System.Drawing.Imaging.ImageFormat]::Png)
        } finally {
            $flashBmp.Dispose()
        }
    }

    $atlasOut = $null
    if ($Cols -gt 0 -and $Rows -gt 0) {
        $atlasOut = "$baseNoExt.atlas.json"
        $frameW = [int][Math]::Floor($workBmp.Width / $Cols)
        $frameH = [int][Math]::Floor($workBmp.Height / $Rows)
        $frames = [ordered]@{}
        $idx = 0
        for ($r = 0; $r -lt $Rows; $r++) {
            for ($c = 0; $c -lt $Cols; $c++) {
                $frames["${FramePrefix}_$idx"] = [ordered]@{
                    frame = [ordered]@{ x = ($c * $frameW); y = ($r * $frameH); w = $frameW; h = $frameH }
                    sourceSize = [ordered]@{ w = $frameW; h = $frameH }
                    spriteSourceSize = [ordered]@{ x = 0; y = 0; w = $frameW; h = $frameH }
                }
                $idx++
            }
        }
        $atlasObj = [ordered]@{
            frames = $frames
            meta = [ordered]@{
                image = [System.IO.Path]::GetFileName($outFull)
                format = "RGBA8888"
                size = [ordered]@{ w = $workBmp.Width; h = $workBmp.Height }
                scale = "1"
            }
        }
        $atlasJson = $atlasObj | ConvertTo-Json -Depth 6
        [System.IO.File]::WriteAllText($atlasOut, $atlasJson, [System.Text.UTF8Encoding]::new($false))
    }

    $summary = [ordered]@{
        ok = $true
        input = $resolvedIn
        output = $outFull
        width = $workBmp.Width
        height = $workBmp.Height
        keyColor = $usedKeyHex
        alphaRemovedPixels = $alphaRemoved
        flashOutput = $flashOut
        atlasOutput = $atlasOut
    }
    Write-Output ($summary | ConvertTo-Json -Compress)
} finally {
    if ($null -ne $workBmp) { $workBmp.Dispose() }
}
