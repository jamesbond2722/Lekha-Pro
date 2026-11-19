Set WshShell = CreateObject("WScript.Shell")
strCurDir = WshShell.CurrentDirectory
WshShell.Run """" & strCurDir & "\node_modules\electron\dist\electron.exe"" """ & strCurDir & "\electron\main.cjs""", 0, False
