#!/usr/bin/env bash
# Boots a headless Android emulator on a hosted Linux runner (KVM) and waits until it is ready. No third-party action:
# only the Android SDK that ships on the runner. Env: API_LEVEL (34) EMU_TARGET (google_apis) EMU_ARCH (x86_64) EMU_PROFILE (pixel_6)
set -euo pipefail
API="${API_LEVEL:-34}"; TARGET="${EMU_TARGET:-google_apis}"; ARCH="${EMU_ARCH:-x86_64}"; PROFILE="${EMU_PROFILE:-pixel_6}"
SDK="${ANDROID_HOME:-${ANDROID_SDK_ROOT:-/usr/local/lib/android/sdk}}"
export PATH="$SDK/cmdline-tools/latest/bin:$SDK/platform-tools:$SDK/emulator:$PATH"
IMG="system-images;android-$API;$TARGET;$ARCH"
yes | sdkmanager --licenses >/dev/null 2>&1 || true
timeout 600 sdkmanager "platform-tools" "emulator" "$IMG" >/dev/null || { echo "sdkmanager failed or timed out"; exit 1; }
ls -l /dev/kvm || echo "no /dev/kvm: the runner has no hardware acceleration"
export ANDROID_AVD_HOME="$HOME/.android/avd"; mkdir -p "$ANDROID_AVD_HOME"
echo no | avdmanager create avd -n rwa -k "$IMG" -d "$PROFILE" --force
avdmanager list avd
emulator -list-avds
LOG="${RUNNER_TEMP:-/tmp}/emulator.log"
adb start-server >/dev/null 2>&1 </dev/null || true
nohup emulator -avd rwa -no-window -no-snapshot -no-audio -no-boot-anim -gpu swiftshader_indirect \
  -camera-back none -camera-front none -accel on > "$LOG" 2>&1 < /dev/null &
EMU_PID=$!
fail() { echo "$1"; echo "--- emulator log"; tail -60 "$LOG" || true; echo "--- adb devices"; adb devices || true; exit 1; }
for i in $(seq 1 60); do
  kill -0 "$EMU_PID" 2>/dev/null || fail "the emulator process exited"
  adb devices | grep -q 'emulator-.*device$' && break
  sleep 5
done
adb devices | grep -q 'emulator-.*device$' || fail "no emulator attached to adb after 5 minutes"
for i in $(seq 1 120); do
  [ "$(adb shell getprop sys.boot_completed 2>/dev/null | tr -d '\r')" = 1 ] && break
  sleep 5
done
[ "$(adb shell getprop sys.boot_completed | tr -d '\r')" = 1 ] || { fail "emulator did not boot"; }
adb shell input keyevent 82 || true
# the software-rendered emulator makes the launcher miss its deadlines: never show 'isn't responding' dialogs over the captures
adb shell settings put global hide_error_dialogs 1 || true
adb shell settings put global anr_show_background 0 || true
# Animation scales stay at 1 (Android's default). With them at 0 the Streakly original's Reanimated entering animations (the
# staggered habit cards on Today) never finish: three cold starts settled in three different broken states (probe, run 49814534390),
# so the original itself was not stable. The captures wait for a stable frame instead.
for k in window_animation_scale transition_animation_scale animator_duration_scale; do adb shell settings put global $k 1; done
adb shell settings put secure show_ime_with_hard_keyboard 0 || true
adb shell getprop ro.product.model; adb shell getprop ro.build.version.release; adb shell wm size; adb shell wm density
# let the launcher and Play services finish their first-boot work before anything is captured
sleep 60
adb shell input keyevent KEYCODE_HOME || true
sleep 5
