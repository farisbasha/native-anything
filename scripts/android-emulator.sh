#!/usr/bin/env bash
# Boots a headless Android emulator on a hosted Linux runner (KVM) and waits until it is ready. No third-party action:
# only the Android SDK that ships on the runner. Env: API_LEVEL (34) EMU_TARGET (google_apis) EMU_ARCH (x86_64) EMU_PROFILE (pixel_6)
set -euo pipefail
API="${API_LEVEL:-34}"; TARGET="${EMU_TARGET:-google_apis}"; ARCH="${EMU_ARCH:-x86_64}"; PROFILE="${EMU_PROFILE:-pixel_6}"
SDK="${ANDROID_HOME:-${ANDROID_SDK_ROOT:-/usr/local/lib/android/sdk}}"
export PATH="$SDK/cmdline-tools/latest/bin:$SDK/platform-tools:$SDK/emulator:$PATH"
IMG="system-images;android-$API;$TARGET;$ARCH"
yes | sdkmanager --licenses >/dev/null 2>&1 || true
sdkmanager "platform-tools" "emulator" "$IMG" >/dev/null
echo no | avdmanager create avd -n rwa -k "$IMG" -d "$PROFILE" --force
nohup emulator -avd rwa -no-window -no-snapshot -no-audio -no-boot-anim -gpu swiftshader_indirect \
  -camera-back none -camera-front none -accel on > "${RUNNER_TEMP:-/tmp}/emulator.log" 2>&1 &
adb wait-for-device
for i in $(seq 1 120); do
  [ "$(adb shell getprop sys.boot_completed 2>/dev/null | tr -d '\r')" = 1 ] && break
  sleep 5
done
[ "$(adb shell getprop sys.boot_completed | tr -d '\r')" = 1 ] || { echo "emulator did not boot"; tail -30 "${RUNNER_TEMP:-/tmp}/emulator.log"; exit 1; }
adb shell input keyevent 82 || true
for k in window_animation_scale transition_animation_scale animator_duration_scale; do adb shell settings put global $k 0; done
adb shell settings put secure show_ime_with_hard_keyboard 0 || true
adb shell getprop ro.product.model; adb shell getprop ro.build.version.release; adb shell wm size; adb shell wm density
