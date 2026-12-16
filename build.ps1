$ErrorActionPreference="Stop"
Set-Location $PSScriptRoot
function Invoke-Checked([string]$FileName, [string[]]$Parameters) {
    & $FileName @Parameters
    if($LASTEXITCODE -ne 0){throw "$FileName failed ($LASTEXITCODE)"}
}
$tools="$env:ANDROID_HOME\build-tools\35.0.0"
$platform="$env:ANDROID_HOME\platforms\android-35\android.jar"
New-Item -ItemType Directory -Force obj, obj/classes, dist | Out-Null
Invoke-Checked node @('build.mjs')
Invoke-Checked "$tools\aapt2.exe" @('compile','--dir','android/res','-o','obj/resources.zip')
Invoke-Checked "$tools\aapt2.exe" @('link','-o','obj/base.apk','--manifest','android/AndroidManifest.xml','-I',$platform,'-A','dist','obj/resources.zip')
Invoke-Checked javac @('-encoding','UTF-8','-source','8','-target','8','-Xlint:-options','-bootclasspath',$platform,'-d','obj/classes','android/QuarryActivity.java')
Invoke-Checked jar @('cf','obj/compiled.jar','-C','obj/classes','.')
Invoke-Checked "$tools\d8.bat" @('--min-api','24','--lib',$platform,'--output','obj','obj/compiled.jar')
Invoke-Checked jar @('uf','obj/base.apk','-C','obj','classes.dex')
Invoke-Checked "$tools\zipalign.exe" @('-f','4','obj/base.apk','obj/aligned.apk')
if(!(Test-Path obj/quarry.p12)){
  $env:DOZER_SECRET = [guid]::NewGuid().ToString('N')
  Set-Content -Path obj/local-key-pass.txt -Value $env:DOZER_SECRET -Encoding ascii
  Invoke-Checked keytool @('-genkeypair','-keystore','obj/quarry.p12','-storepass:env','DOZER_SECRET','-keypass:env','DOZER_SECRET','-alias','quarry','-keyalg','RSA','-keysize','2048','-validity','10000','-dname','CN=Quarry Dozer')
}
$env:DOZER_SECRET=(Get-Content obj/local-key-pass.txt -Raw).Trim()
Invoke-Checked "$tools\apksigner.bat" @('sign','--ks','obj/quarry.p12','--ks-pass','env:DOZER_SECRET','--v4-signing-enabled','false','--out','obj/Quarry-Dozer.apk','obj/aligned.apk')
Invoke-Checked "$tools\apksigner.bat" @('verify','--verbose','obj/Quarry-Dozer.apk')
