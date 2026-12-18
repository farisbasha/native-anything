#!/usr/bin/env bash
# Toolchain probe (lane xamarin-maui, not merged): can the hosted Ubuntu runner build a .NET MAUI Android app at all?
# Builds the stock `dotnet new maui` template (not the port) for x86_64 Release and leaves it as $ORIG_OUT/original.apk.
set -euxo pipefail
: "${ORIG_OUT:?}"
W="${RUNNER_TEMP:-/tmp}/maui"; rm -rf "$W"; mkdir -p "$W"; cd "$W"
curl -fsSL --retry 5 --retry-all-errors -o dotnet-install.sh https://dot.net/v1/dotnet-install.sh
bash dotnet-install.sh --channel 10.0 --install-dir "$W/dotnet" 2>&1 | tail -3
export DOTNET_ROOT="$W/dotnet" PATH="$W/dotnet:$PATH" DOTNET_CLI_TELEMETRY_OPTOUT=1 DOTNET_NOLOGO=1
dotnet --info | head -20
dotnet workload install maui-android 2>&1 | tail -5
dotnet workload list
dotnet new maui -n Hello -o hello 2>&1 | tail -3
cd hello
sed -i 's#<TargetFrameworks>.*</TargetFrameworks>#<TargetFrameworks>net10.0-android</TargetFrameworks>#' Hello.csproj
grep -n "TargetFramework\|SupportedOSPlatformVersion" Hello.csproj | head
export JAVA_HOME="${JAVA_HOME_17_X64:-$JAVA_HOME}"
dotnet build -c Release -f net10.0-android -p:RuntimeIdentifier=android-x64 -p:AndroidSdkDirectory="$ANDROID_HOME" -p:AndroidPackageFormat=apk 2>&1 | tail -30
find . -name '*-Signed.apk' -exec ls -la {} \;
mkdir -p "$ORIG_OUT"; cp "$(find . -name '*-Signed.apk' | head -1)" "$ORIG_OUT/original.apk"
