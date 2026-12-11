# ObraClara - disparador local del aviso diario
#
# GitHub no garantiza los flujos programados: el 9 y el 10 de diciembre de 2026
# no corrio ninguna de las horas del cron. Este script lo corre el Programador
# de tareas de Windows cada hora (6:05 a 20:05). Si hoy (hora de Costa Rica)
# todavia no hubo una corrida buena de "Actualizar datos", la dispara con
# "gh workflow run". Si ya la hubo, no hace nada. El flujo, ademas, no repite
# un aviso con la misma huella el mismo dia (p5_avisos.py).
#
# Uso:  powershell -File pipeline\disparar_aviso.ps1          (dispara si falta)
#       powershell -File pipeline\disparar_aviso.ps1 -Prueba  (solo dice que haria)
# Requiere GitHub CLI con sesion iniciada (gh auth login).

param([switch]$Prueba)

$ErrorActionPreference = "Stop"
$repo = "sklinderton/obra-clara"
$flujo = "actualizar-datos.yml"
$bitacora = Join-Path $env:TEMP "obraclara-disparador.log"
$maxFallos = 3

function Anotar([string]$texto) {
  $linea = "{0}  {1}" -f (Get-Date -Format "yyyy-MM-dd HH:mm"), $texto
  Write-Output $linea
  if (-not $Prueba) { Add-Content -Path $bitacora -Value $linea -Encoding UTF8 }
}

$gh = Get-Command gh -ErrorAction SilentlyContinue
if (-not $gh) { Anotar "ERROR: no se encontro gh (GitHub CLI)"; exit 1 }

# Hora de Costa Rica, sin depender de la zona de la computadora
$zona = [TimeZoneInfo]::FindSystemTimeZoneById("Central America Standard Time")
$ahora = [TimeZoneInfo]::ConvertTime([DateTimeOffset]::Now, $zona)
$hoy = $ahora.Date

try {
  $filas = & $gh.Source run list -R $repo --workflow $flujo -L 30 --json createdAt,status,conclusion --jq '.[] | [.createdAt, .status, .conclusion] | @tsv' 2>&1
  if ($LASTEXITCODE -ne 0) { throw ($filas -join " ") }
} catch {
  Anotar "ERROR al consultar GitHub: $_"
  exit 1
}

$buenas = 0; $enCurso = 0; $fallidas = 0
foreach ($fila in $filas) {
  $c = "$fila" -split "`t"
  if ($c.Count -lt 2) { continue }
  $creada = [TimeZoneInfo]::ConvertTime([DateTimeOffset]::Parse($c[0]), $zona)
  if ($creada.Date -ne $hoy) { continue }
  if ($c[1] -ne "completed") { $enCurso++ }
  elseif ($c.Count -ge 3 -and $c[2] -eq "success") { $buenas++ }
  else { $fallidas++ }
}

$resumen = "hoy {0:yyyy-MM-dd} (CR): {1} buenas, {2} en curso, {3} fallidas" -f $hoy, $buenas, $enCurso, $fallidas

if ($buenas -gt 0 -or $enCurso -gt 0) { Anotar "$resumen -> ya hubo corrida, no hago nada"; exit 0 }
if ($fallidas -ge $maxFallos) { Anotar "$resumen -> demasiados fallos hoy, no reintento"; exit 0 }
if ($ahora.Hour -lt 5 -or $ahora.Hour -ge 21) { Anotar "$resumen -> fuera de horario (5:00-21:00), espero"; exit 0 }

if ($Prueba) { Anotar "$resumen -> PRUEBA: dispararia el flujo ahora"; exit 0 }

& $gh.Source workflow run $flujo -R $repo --ref main 2>&1 | Out-Null
if ($LASTEXITCODE -ne 0) { Anotar "$resumen -> ERROR al disparar el flujo"; exit 1 }
Anotar "$resumen -> flujo disparado"
