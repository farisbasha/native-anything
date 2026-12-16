import 'dart:convert';
import 'dart:io';

import 'package:flutter/foundation.dart';

import 'model.dart';

/// Habits + settings, persisted as JSON in the app's files dir (habits.json, settings.json), in the same shape the
/// RN app keeps in expo-sqlite's kv-store, so one fixture feeds every port. State: [ChangeNotifier]
/// (the Flutter counterpart of the RN context + hooks; see the pack's navigation-and-state mapping).
class Store extends ChangeNotifier {
  Store._(this._dir, this.data, this.themePref, this.reminders);
  final String _dir;
  Data data;
  String themePref;
  bool reminders;

  static Future<Store> open(String dir) async {
    final hf = File('$dir/habits.json');
    final sf = File('$dir/settings.json');
    var theme = 'system';
    var rem = true;
    try {
      final s = jsonDecode(await sf.readAsString()) as Map<String, dynamic>;
      theme = (s['theme'] as String?) ?? 'system';
      rem = (s['reminders'] as bool?) ?? true;
    } catch (_) {}
    Data data;
    try {
      data = parseData(await hf.exists() ? await hf.readAsString() : null);
    } catch (_) {
      data = Data([], {});
    }
    return Store._(dir, data, theme, rem);
  }

  String get today => dateKey(DateTime.now());
  Habit? habit(String id) => data.habits.where((h) => h.id == id).firstOrNull;
  HabitLog log(String id) => data.logs[id] ?? const {};

  void setStatus(String id, String key, String? status) {
    final l = Map<String, String>.of(log(id));
    if (status == null) {
      l.remove(key);
    } else {
      l[key] = status;
    }
    data = Data(data.habits, {...data.logs, id: l});
    _save();
  }

  void saveHabit(
    Habit? existing,
    String name,
    String description,
    String icon,
    String color,
    List<int>? days,
    bool remindersOn,
    List<(int, int)> times,
  ) {
    final h = Habit(
      id:
          existing?.id ??
          DateTime.now().millisecondsSinceEpoch.toRadixString(36),
      name: name,
      description: description,
      icon: icon,
      color: color,
      days: days,
      remindersOn: remindersOn,
      times: times,
      createdAt: existing?.createdAt ?? today,
    );
    data = Data(
      existing == null
          ? [...data.habits, h]
          : [for (final x in data.habits) x.id == h.id ? h : x],
      data.logs,
    );
    _save();
  }

  void delete(String id) {
    data = Data([
      ...data.habits.where((h) => h.id != id),
    ], {...data.logs}..remove(id));
    _save();
  }

  void setTheme(String pref) {
    themePref = pref;
    _saveSettings();
  }

  void updateReminders(bool on) {
    reminders = on;
    _saveSettings();
  }

  void _save() {
    File('$_dir/habits.json').writeAsStringSync(encodeData(data));
    notifyListeners();
  }

  void _saveSettings() {
    File('$_dir/settings.json').writeAsStringSync(
      jsonEncode({'theme': themePref, 'reminders': reminders}),
    );
    notifyListeners();
  }
}
