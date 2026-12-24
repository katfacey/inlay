# Run in PowerShell 7 from a Windows machine with JDK 17, Android SDK and Rust.
param([Parameter(Mandatory)][string]$KeyStore)
$ErrorActionPreference='Stop'
Set-Location (Split-Path $PSScriptRoot)
$env:PATH="$env:JAVA_HOME/bin;$env:PATH"
$sdk=$env:ANDROID_HOME
$tools="$sdk/build-tools/36.0.0"
$android="$sdk/platforms/android-36/android.jar"
if(!$env:INLAY_PASSWORD){throw 'Set INLAY_PASSWORD for the signing keystore'}
function Invoke-BuildCommand([string]$program,[string[]]$parameters){
    & $program @parameters
    if($LASTEXITCODE -ne 0){throw "$program failed with $LASTEXITCODE"}
}
$out="$PWD/android/out"
New-Item -ItemType Directory -Force "$out/classes","$out/payload" | Out-Null
$env:OUT_DIR=$out
Invoke-BuildCommand rustc @('--edition=2021','build.rs','-o',"$out/bundle.exe")
Invoke-BuildCommand "$out/bundle.exe" @()
$sysroot=rustc --print sysroot
$hostTriple=((rustc -vV | Select-String '^host: ').Line).Substring(6)
$lld="$sysroot/lib/rustlib/$hostTriple/bin/rust-lld.exe"
foreach($entry in @(@('aarch64-linux-android','arm64-v8a'),@('x86_64-linux-android','x86_64'))){
    $dir="$out/payload/lib/$($entry[1])"
    New-Item -ItemType Directory -Force $dir | Out-Null
    Invoke-BuildCommand rustc @('android/editor.rs','--edition=2021','--target',$entry[0],'--crate-type=lib','-C','opt-level=2','-C','panic=abort','-C','relocation-model=pic','--emit=obj','-o',"$out/editor.o")
    Invoke-BuildCommand $lld @('-flavor','gnu','-shared','-z','max-page-size=16384','-z','noexecstack','--no-undefined','-soname','libinlay.so',"$out/editor.o",'-o',"$dir/libinlay.so")
}
Invoke-BuildCommand javac @('-encoding','UTF-8','--release','8','-classpath',$android,'-d',"$out/classes",'android/Main.java')
Invoke-BuildCommand jar @('cf',"$out/app.jar",'-C',"$out/classes",'.')
Invoke-BuildCommand "$tools/d8.bat" @('--release','--min-api','29','--lib',$android,'--output',"$out/payload","$out/app.jar")
Invoke-BuildCommand "$tools/aapt2.exe" @('compile','--dir','android/res','-o',"$out/res.zip")
Invoke-BuildCommand "$tools/aapt2.exe" @('link',"$out/res.zip" ,'-I',$android,'--manifest','android/AndroidManifest.xml','-o',"$out/app.apk")
Invoke-BuildCommand jar @('uf',"$out/app.apk",'-C',"$out/payload",'.')
Invoke-BuildCommand "$tools/zipalign.exe" @('-f','-P','16','4',"$out/app.apk","$out/aligned.apk")
Invoke-BuildCommand "$tools/apksigner.bat" @('sign','--ks',$KeyStore,'--ks-pass','env:INLAY_PASSWORD','--out',"$out/INLAY.apk","$out/aligned.apk")
Invoke-BuildCommand "$tools/apksigner.bat" @('verify','--verbose',"$out/INLAY.apk")
