# Read-only sampling for the installed or unpacked Windows release.
# Do not collect window titles, command lines, screenshots, or League process data.
[CmdletBinding()]
param(
    [ValidateRange(3,3600)] [int] $Seconds = 30,
    [ValidateRange(500,10000)] [int] $IntervalMs = 1000
)

$ErrorActionPreference = 'Stop'

function Read-RimeProcesses {
    $filter = "Name='RimeDraft.exe' OR Name='rimedraft-ocr.exe' OR Name LIKE 'RimeDraft-Portable-%.exe'"
    $fields = 'Name','ProcessId','ParentProcessId','CreationDate','KernelModeTime','UserModeTime','PrivatePageCount','WorkingSetSize'
    $list = @(Get-CimInstance -ClassName Win32_Process -Filter $filter -Property $fields)
    $appIds = @($list | Where-Object { $_.Name -eq 'RimeDraft.exe' } | ForEach-Object { $_.ProcessId })
    foreach ($entry in $list) {
        if ($entry.Name -eq 'rimedraft-ocr.exe' -and $appIds -notcontains $entry.ParentProcessId) { continue }
        $part = if ($entry.Name -eq 'rimedraft-ocr.exe') { 'OCR' }
            elseif ($entry.Name -like 'RimeDraft-Portable-*') { 'Launcher' }
            elseif ($appIds -contains $entry.ParentProcessId) { 'Electron child' }
            else { 'Host' }
        if ($null -eq $entry.KernelModeTime -or $null -eq $entry.UserModeTime -or $null -eq $entry.PrivatePageCount) {
            throw 'Windows did not return process counters. Check access to the running application.'
        }
        [pscustomobject]@{
            Part = $part
            Id = $entry.ProcessId
            Key = "$($entry.ProcessId)/$($entry.CreationDate.Ticks)"
            CpuSeconds = ([double]$entry.KernelModeTime + [double]$entry.UserModeTime) / 1e7
            PrivateMiB = [double]$entry.PrivatePageCount / 1MB
            WorkingSetMiB = [double]$entry.WorkingSetSize / 1MB
        }
    }
}

function Measure-RimeInterval($Before,$After,[double]$Elapsed,[int]$Cores) {
    $previous = @{}
    foreach ($sample in $Before) { $previous[$sample.Key] = $sample.CpuSeconds }
    $sum = 0.0
    $privateTotal = 0.0
    $workingTotal = 0.0
    $partial = $false
    foreach ($sample in $After) {
        $cpu = $null
        if ($previous.ContainsKey($sample.Key)) {
            $cpu = [math]::Max(0.0,$sample.CpuSeconds - $previous[$sample.Key]) * 100 / ($Elapsed * $Cores)
            $sum += $cpu
            $previous.Remove($sample.Key)
        } else { $partial = $true }
        $privateTotal += $sample.PrivateMiB
        $workingTotal += $sample.WorkingSetMiB
        [pscustomobject]@{
            Part=$sample.Part
            Id=$sample.Id
            CpuPercent=if ($null -ne $cpu) { [math]::Round($cpu,3) } else { $null }
            PrivateMiB=[math]::Round($sample.PrivateMiB,1)
            WorkingSetMiB=[math]::Round($sample.WorkingSetMiB,1)
        }
    }
    [pscustomobject]@{
        Part='Total'
        Id=$null
        CpuPercent=if (!$partial -and $previous.Count -eq 0) { [math]::Round($sum,3) } else { $null }
        PrivateMiB=[math]::Round($privateTotal,1)
        WorkingSetMiB=[math]::Round($workingTotal,1)
    }
}

$cores = [Environment]::ProcessorCount
$prev = @(Read-RimeProcesses)
if (!$prev.Count) { throw 'Start RimeDraft before sampling.' }
$clock = [Diagnostics.Stopwatch]::StartNew()
$last = 0.0
while ($last -lt $Seconds) {
    Start-Sleep -Milliseconds $IntervalMs
    $current = @(Read-RimeProcesses)
    if (!$current.Count) { break }
    $now = $clock.Elapsed.TotalSeconds
    foreach ($row in (Measure-RimeInterval $prev $current ($now-$last) $cores)) {
        $row | Select-Object @{Name='Seconds';Expression={[math]::Round($now,2)}},Part,Id,CpuPercent,PrivateMiB,WorkingSetMiB
    }
    $last=$now
    $prev=$current
}
