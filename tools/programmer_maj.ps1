# Programme la mise a jour quotidienne dans le Planificateur de taches Windows.
#
#   powershell -ExecutionPolicy Bypass -File tools\programmer_maj.ps1
#   powershell -ExecutionPolicy Bypass -File tools\programmer_maj.ps1 -Heure 06:30
#   powershell -ExecutionPolicy Bypass -File tools\programmer_maj.ps1 -Supprimer
#
# Texte sans accents : PowerShell 5 lit mal l'UTF-8 sans BOM.
param([string]$Heure = "07:00", [switch]$Supprimer)
$ErrorActionPreference = "Stop"
$nom = "RadarPepites - mise a jour"

if ($Supprimer) {
    Unregister-ScheduledTask -TaskName $nom -Confirm:$false
    Write-Host "[OK] Mise a jour automatique supprimee"
    exit
}

$racine = Split-Path -Parent $PSScriptRoot
# Le vrai chemin de Python, et non le raccourci du Microsoft Store.
$python = & python -c "import sys; print(sys.executable)"
if ($LASTEXITCODE -ne 0 -or -not $python) { throw "Python introuvable" }
& $python -c "import soccerdata, datafc, seleniumbase, sqlalchemy, psycopg2, dotenv"
if ($LASTEXITCODE -ne 0) { throw "Il manque des bibliotheques Python (pip install -r requirements.txt)" }

$action = New-ScheduledTaskAction -Execute $python -Argument "tools\maj_quotidienne.py" -WorkingDirectory $racine
$declencheur = New-ScheduledTaskTrigger -Daily -At $Heure
# StartWhenAvailable : PC eteint a l'heure prevue, la tache part des que possible.
$reglages = New-ScheduledTaskSettingsSet -StartWhenAvailable -WakeToRun `
    -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries `
    -MultipleInstances IgnoreNew -ExecutionTimeLimit (New-TimeSpan -Hours 3)
Register-ScheduledTask -TaskName $nom -Action $action -Trigger $declencheur -Settings $reglages -Force | Out-Null

Write-Host "[OK] Mise a jour programmee chaque jour a $Heure, avec $python"
