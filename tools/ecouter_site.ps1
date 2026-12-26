# Installe le programme qui execute les mises a jour demandees depuis /suivi.
#
#   powershell -ExecutionPolicy Bypass -File tools\ecouter_site.ps1
#   powershell -ExecutionPolicy Bypass -File tools\ecouter_site.ps1 -Supprimer
#
# Texte sans accents : PowerShell 5 lit mal l'UTF-8 sans BOM.
param([switch]$Supprimer)
$ErrorActionPreference = "Stop"
$nom = "RadarPepites - ecoute du site"

if ($Supprimer) {
    Stop-ScheduledTask -TaskName $nom
    Unregister-ScheduledTask -TaskName $nom -Confirm:$false
    Write-Host "[OK] Le PC n'ecoute plus le site"
    exit
}

$racine = Split-Path -Parent $PSScriptRoot
# Le vrai chemin de Python, et non le raccourci du Microsoft Store.
$python = & python -c "import sys; print(sys.executable)"
if ($LASTEXITCODE -ne 0 -or -not $python) { throw "Python introuvable" }
& $python -c "import psycopg2, dotenv"
if ($LASTEXITCODE -ne 0) { throw "Il manque des bibliotheques Python (pip install -r requirements.txt)" }
# pythonw : pas de fenetre ouverte en permanence.
$pythonw = Join-Path (Split-Path -Parent $python) "pythonw.exe"
if (-not (Test-Path $pythonw)) { $pythonw = $python }

$action = New-ScheduledTaskAction -Execute $pythonw -Argument "tools\ecouter_site.py" -WorkingDirectory $racine
# Toutes les 5 min, sans effet s'il tourne deja : il repart seul apres un
# redemarrage du PC ou une erreur, sans droits d'administrateur.
$declencheur = New-ScheduledTaskTrigger -Once -At (Get-Date) -RepetitionInterval (New-TimeSpan -Minutes 5)
$reglages = New-ScheduledTaskSettingsSet -StartWhenAvailable `
    -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries `
    -MultipleInstances IgnoreNew -ExecutionTimeLimit ([TimeSpan]::Zero)
Register-ScheduledTask -TaskName $nom -Action $action -Trigger $declencheur -Settings $reglages -Force | Out-Null
Start-ScheduledTask -TaskName $nom

Write-Host "[OK] Le PC ecoute le site : les boutons de la page /suivi fonctionnent"
