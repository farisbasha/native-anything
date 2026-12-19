// Diagnostic (lane xamarin-maui, never merged): why opening Xappy's other-login page loses the emulator.
// Runs as the android-proof `structural` step (after the proof, emulator up). Prints logcat and the emulator log.
import { execSync, spawn } from 'node:child_process';
import fs from 'node:fs';
const sh = (c) => { try { return execSync(c, { encoding: 'utf8', timeout: 60000 }); } catch (e) { return `ERR ${e.message}\n${e.stdout ?? ''}`; } };
sh('adb logcat -c');
const log = fs.openSync('/tmp/otherlogin-logcat.txt', 'w');
const lc = spawn('adb', ['logcat', '-v', 'time'], { stdio: ['ignore', log, log] });
console.log(sh('adb shell getprop ro.kernel.qemu.gles; adb shell getprop ro.hardware.egl; adb shell dumpsys meminfo | head -8'));
console.log(sh('adb shell am start -W -a android.intent.action.VIEW -d xappy://scenarios/otherlogin com.microsoft.Xappy'));
for (let i = 0; i < 12; i++) {
  execSync('sleep 5');
  const s = sh('adb devices');
  console.log(`t=${(i + 1) * 5}s`, s.replace(/\n/g, ' | '));
  if (!/emulator-\d+\s+device/.test(s)) break;
}
lc.kill();
const t = fs.readFileSync('/tmp/otherlogin-logcat.txt', 'utf8').split('\n');
console.log('--- logcat (Xappy, crash, lottie, gfx, lowmem), last 150');
console.log(t.filter((l) => /Xappy|monodroid|mono-rt|FATAL|AndroidRuntime|lottie|Lottie|EGL|gralloc|OpenGL|lowmemory|lmkd|SIGSEGV|libc|DEBUG/.test(l)).slice(-150).join('\n'));
console.log('--- logcat tail 60');
console.log(t.slice(-60).join('\n'));
for (const f of ['/tmp/emulator.log', `${process.env.RUNNER_TEMP}/emulator.log`]) if (fs.existsSync(f)) { console.log(`--- ${f} tail`); console.log(fs.readFileSync(f, 'utf8').split('\n').slice(-80).join('\n')); }
console.log(sh('ps aux | grep -i [q]emu | head -3; free -m; dmesg 2>/dev/null | tail -20'));
