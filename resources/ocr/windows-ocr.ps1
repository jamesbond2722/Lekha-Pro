# Reads text from one picture with the OCR engine that is built into Windows 10/11 (no download, no internet).
# Usage: powershell.exe -NoProfile -ExecutionPolicy Bypass -File windows-ocr.ps1 -ImagePath C:\path\bill.png
# Output: UTF-8, one JSON object per line:
#   {"type":"meta","language":"en-US"}
#   {"type":"word","line":0,"text":"Invoice","x":10,"y":20,"w":80,"h":22}   (pixels, origin top-left)
#   {"type":"end","words":123}
# or, when something is wrong:
#   {"type":"error","code":"NO_LANGUAGE","message":"..."}
# Error codes: NO_LANGUAGE, IMAGE_FAILED, IMAGE_TOO_LARGE, API_MISSING, OCR_FAILED
param([Parameter(Mandatory = $true)][string]$ImagePath)

$ErrorActionPreference = 'Stop'
[Console]::OutputEncoding = New-Object System.Text.UTF8Encoding($false)

function Write-Line($obj) { [Console]::Out.WriteLine(($obj | ConvertTo-Json -Compress -Depth 4)) }
function Fail($code, $message) { Write-Line ([ordered]@{ type = 'error'; code = $code; message = $message }); exit 0 }

try {
  Add-Type -AssemblyName System.Runtime.WindowsRuntime
  $null = [Windows.Storage.StorageFile, Windows.Storage, ContentType = WindowsRuntime]
  $null = [Windows.Storage.Streams.IRandomAccessStream, Windows.Storage.Streams, ContentType = WindowsRuntime]
  $null = [Windows.Graphics.Imaging.BitmapDecoder, Windows.Graphics.Imaging, ContentType = WindowsRuntime]
  $null = [Windows.Graphics.Imaging.SoftwareBitmap, Windows.Graphics.Imaging, ContentType = WindowsRuntime]
  $null = [Windows.Media.Ocr.OcrEngine, Windows.Foundation, ContentType = WindowsRuntime]
  $null = [Windows.Media.Ocr.OcrResult, Windows.Foundation, ContentType = WindowsRuntime]
} catch {
  Fail 'API_MISSING' 'This version of Windows does not have the built-in text reader.'
}

# WinRT async calls are awaited through System.Runtime.WindowsRuntime's AsTask.
$asTaskGeneric = ([System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object {
    $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation`1'
  })[0]
function Await($operation, [Type]$resultType) {
  $task = $asTaskGeneric.MakeGenericMethod($resultType).Invoke($null, @($operation))
  $null = $task.Wait(-1)
  return $task.Result
}

try {
  $engine = [Windows.Media.Ocr.OcrEngine]::TryCreateFromUserProfileLanguages()
  if ($null -eq $engine) {
    Fail 'NO_LANGUAGE' 'Windows has no text-reading language installed. Add a language in Windows Settings > Time & language > Language & region.'
  }

  $file = Await ([Windows.Storage.StorageFile]::GetFileFromPathAsync($ImagePath)) ([Windows.Storage.StorageFile])
  $stream = Await ($file.OpenAsync([Windows.Storage.FileAccessMode]::Read)) ([Windows.Storage.Streams.IRandomAccessStream])
  $decoder = Await ([Windows.Graphics.Imaging.BitmapDecoder]::CreateAsync($stream)) ([Windows.Graphics.Imaging.BitmapDecoder])
  if ($decoder.PixelWidth -gt [Windows.Media.Ocr.OcrEngine]::MaxImageDimension -or $decoder.PixelHeight -gt [Windows.Media.Ocr.OcrEngine]::MaxImageDimension) {
    Fail 'IMAGE_TOO_LARGE' 'The picture is too large for the Windows text reader.'
  }
  $bitmap = Await ($decoder.GetSoftwareBitmapAsync([Windows.Graphics.Imaging.BitmapPixelFormat]::Bgra8, [Windows.Graphics.Imaging.BitmapAlphaMode]::Premultiplied)) ([Windows.Graphics.Imaging.SoftwareBitmap])
} catch {
  Fail 'IMAGE_FAILED' ("The picture could not be opened: " + $_.Exception.Message)
}

try {
  $result = Await ($engine.RecognizeAsync($bitmap)) ([Windows.Media.Ocr.OcrResult])
  Write-Line ([ordered]@{ type = 'meta'; language = $engine.RecognizerLanguage.LanguageTag })
  $count = 0
  $lineNo = 0
  foreach ($line in $result.Lines) {
    foreach ($word in $line.Words) {
      $r = $word.BoundingRect
      Write-Line ([ordered]@{
          type = 'word'; line = $lineNo; text = $word.Text
          x = [int][math]::Round($r.X); y = [int][math]::Round($r.Y)
          w = [int][math]::Round($r.Width); h = [int][math]::Round($r.Height)
        })
      $count++
    }
    $lineNo++
  }
  Write-Line ([ordered]@{ type = 'end'; words = $count })
} catch {
  Fail 'OCR_FAILED' ("Windows could not read the text: " + $_.Exception.Message)
}
