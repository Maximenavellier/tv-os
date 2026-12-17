Set WshShell = CreateObject("WScript.Shell")
strPath = CreateObject("Scripting.FileSystemObject").GetParentFolderName(WScript.ScriptFullName) & "\start-tv-os.bat"
WshShell.Run Chr(34) & strPath & Chr(34), 0, False
