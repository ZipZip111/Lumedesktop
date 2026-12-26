param([Parameter(Mandatory=$true)][ValidateRange(1,9999)][int]$Release,[ValidatePattern("^[a-z]?$")][string]$BuildRevision="")
$ErrorActionPreference='Stop'
Set-Location $PSScriptRoot
$root=Split-Path $PSScriptRoot -Parent
$buildName="r$Release$BuildRevision"
$manifest=Join-Path $root "$buildName-installed.json"
$exitFile=Join-Path $root "$buildName-build-exit.txt"
if(!(Test-Path $manifest) -or !(Test-Path $exitFile) -or (Get-Content $exitFile -Raw).Trim() -ne '0'){throw 'Only a built and installed release may be tagged'}
$record=Get-Content $manifest -Raw|ConvertFrom-Json
$expected=Join-Path $env:LOCALAPPDATA 'Programs\Lume-RU-1.1.7\LumeShell.exe'
if((Get-FileHash $expected -Algorithm SHA256).Hash.ToLowerInvariant() -ne $record.sha256){throw 'Installed EXE hash mismatch'}
if(@(git status --porcelain|Where-Object {$_ -notmatch 'CHANGELOG-RU\.md$'}).Count -ne 0){throw 'Commit vetted source changes before release'}
$tag="v1.1.7-ru.$Release"
if(!(git tag --list $tag)){git tag -a $tag -m "Verified Lume RU R$Release";if($LASTEXITCODE -ne 0){throw 'Tag failed'}}
$exe=(Get-ChildItem (Join-Path $root 'tools\git-cliff') -Recurse -Filter git-cliff.exe|Select-Object -First 1).FullName
if(!$exe){throw 'Verified git-cliff executable is missing'}
& $exe --offline --config cliff.toml --output CHANGELOG-RU.md
if($LASTEXITCODE -ne 0){throw 'Changelog generation failed'}
git add -- CHANGELOG-RU.md
git diff --cached --quiet
if($LASTEXITCODE -ne 0){git commit -m "docs(changelog): R$Release";if($LASTEXITCODE -ne 0){throw 'Journal commit failed'}}
git log -3 --oneline
