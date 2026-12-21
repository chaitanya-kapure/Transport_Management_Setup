param(
    [string]$Repo = "D:\transport_managment_system",
    [int]$IntervalSeconds = 5,
    [string]$LogPath = "$env:TEMP\transport-auto-commit.log"
)

function Log([string]$msg) {
    $line = "[{0}] {1}" -f (Get-Date -Format "yyyy-MM-dd HH:mm:ss"), $msg
    Add-Content -Path $LogPath -Value $line -ErrorAction SilentlyContinue
    Write-Host $line
}

Log "Auto-commit watcher started for $Repo"

while ($true) {
    try {
        $status = git -C $Repo status --porcelain 2>$null

        if ($status) {
            git -C $Repo add -A 2>$null | Out-Null
            $msg = "auto-commit: $(Get-Date -Format 'yyyy-MM-dd HH:mm:ss')"
            $out = git -C $Repo commit -m $msg 2>&1
            Log "Committed: $msg"
        }

        # Push whenever we are ahead of the remote
        $branch = git -C $Repo rev-parse --abbrev-ref HEAD 2>$null
        $upstream = git -C $Repo rev-parse --abbrev-ref --symbolic-full-name "@{u}" 2>$null
        if ($branch -and -not $upstream) {
            git -C $Repo push -u origin $branch 2>&1 | Out-Null
            Log "Set upstream and pushed to origin/$branch"
        } else {
            $ahead = git -C $Repo rev-list --count "@{u}..HEAD" 2>$null
            if ($ahead -and [int]$ahead -gt 0) {
                $push = git -C $Repo push 2>&1
                if ($LASTEXITCODE -eq 0) {
                    Log "Pushed $ahead commit(s) to origin/$branch"
                } else {
                    Log "Push failed (will retry): $($push -join ' ')"
                }
            }
        }
    } catch {
        Log "Error: $_"
    }
    Start-Sleep -Seconds $IntervalSeconds
}
