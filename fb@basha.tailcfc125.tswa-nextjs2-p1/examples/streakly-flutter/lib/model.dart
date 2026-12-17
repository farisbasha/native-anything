import 'dart:convert';

// Port of src/lib/types.ts, dates.ts and habit-utils.ts. Stored JSON keeps the RN shape (`habits-app/v1`),
// so the same fixture feeds every port.

class Habit {
  Habit({
    required this.id,
    required this.name,
    required this.description,
    required this.icon,
    required this.color,
    required this.days,
    required this.remindersOn,
    required this.times,
    required this.createdAt,
  });
  final String id, name, description, icon, color, createdAt;

  /// null = daily, else the weekdays (JS getDay(): 0 = Sunday).
  final List<int>? days;
  final bool remindersOn;
  final List<(int, int)> times;

  List<int> get habitDays => days ?? allDays;
  String get frequency => describeDays(habitDays);
}

enum DayState { done, missed, pending, off, future, before }

const weekOrder = [1, 2, 3, 4, 5, 6, 0];
const allDays = [0, 1, 2, 3, 4, 5, 6];
const weekdayLetter = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
const weekdayShort = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const months = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November', 'December', //
];

DateTime dateOnly(DateTime d) => DateTime(d.year, d.month, d.day);
DateTime addDays(DateTime d, int n) => DateTime(d.year, d.month, d.day + n);

/// JS `getDay()`: 0 = Sunday.
int jsDay(DateTime d) => d.weekday % 7;
String pad2(int n) => n.toString().padLeft(2, '0');
String dateKey(DateTime d) => '${d.year}-${pad2(d.month)}-${pad2(d.day)}';
DateTime parseKey(String k) {
  final p = k.split('-').map(int.parse).toList();
  return DateTime(p[0], p[1], p[2]);
}

DateTime startOfWeek(DateTime d) => addDays(d, -((jsDay(d) + 6) % 7));
String formatTime(int h, int m) => '${pad2(h)}:${pad2(m)}';

String describeDays(List<int> days) {
  if (days.length == 7) return 'Every day';
  if (days.isEmpty) return 'No days';
  final sorted = weekOrder.where(days.contains).toList();
  if (sorted.length == 5 && !days.contains(0) && !days.contains(6))
    return 'Weekdays';
  if (sorted.length == 2 && days.contains(0) && days.contains(6))
    return 'Weekends';
  return sorted.map((d) => weekdayShort[d]).join(', ');
}

typedef HabitLog = Map<String, String>;

DayState dayState(Habit h, HabitLog log, String key, String today) {
  if (key.compareTo(h.createdAt) < 0) return DayState.before;
  if (key.compareTo(today) > 0) return DayState.future;
  switch (log[key]) {
    case 'done':
      return DayState.done;
    case 'missed':
      return DayState.missed;
  }
  if (!h.habitDays.contains(jsDay(parseKey(key)))) return DayState.off;
  return key == today ? DayState.pending : DayState.missed;
}

bool isDue(DayState s) =>
    s == DayState.done || s == DayState.pending || s == DayState.missed;

String streakSubtitle(Habit h, int streak) => streak > 0
    ? '🔥 $streak day streak'
    : (h.description.isEmpty ? 'Start your streak today' : h.description);

int currentStreak(Habit h, HabitLog log, String today) {
  var streak = 0;
  var d = parseKey(today);
  while (true) {
    switch (dayState(h, log, dateKey(d), today)) {
      case DayState.done:
        streak++;
      case DayState.missed || DayState.before:
        return streak;
      default:
    }
    d = addDays(d, -1);
  }
}

class Stats {
  Stats(this.current, this.best, this.rate);
  final int current, best;
  final double rate;
}

Stats getStats(Habit h, HabitLog log, String today) {
  var run = 0, best = 0, done = 0, missed = 0;
  var d = parseKey(h.createdAt);
  final end = parseKey(today);
  while (!d.isAfter(end)) {
    switch (dayState(h, log, dateKey(d), today)) {
      case DayState.done:
        run++;
        done++;
        if (run > best) best = run;
      case DayState.missed:
        run = 0;
        missed++;
      default:
    }
    d = addDays(d, 1);
  }
  return Stats(run, best, done + missed == 0 ? 0 : done / (done + missed));
}

class WeekBucket {
  WeekBucket(this.start, this.rate);
  final DateTime start;
  final double? rate;
}

List<WeekBucket> weeklyRates(Habit h, HabitLog log, String today, int weeks) {
  final thisWeek = startOfWeek(parseKey(today));
  return [
    for (var w = weeks - 1; w >= 0; w--)
      () {
        final start = addDays(thisWeek, -7 * w);
        var done = 0, total = 0;
        for (var i = 0; i < 7; i++) {
          switch (dayState(h, log, dateKey(addDays(start, i)), today)) {
            case DayState.done:
              done++;
              total++;
            case DayState.missed:
              total++;
            default:
          }
        }
        return WeekBucket(start, total == 0 ? null : done / total);
      }(),
  ];
}

// storage: files/habits.json, same shape as the RN store

class Data {
  Data(this.habits, this.logs);
  final List<Habit> habits;
  final Map<String, HabitLog> logs;
}

Data parseData(String? text) {
  if (text == null || text.trim().isEmpty) return Data([], {});
  final root = jsonDecode(text) as Map<String, dynamic>;
  final habits = [
    for (final o in (root['habits'] as List).cast<Map<String, dynamic>>())
      Habit(
        id: o['id'] as String,
        name: o['name'] as String,
        description: (o['description'] as String?) ?? '',
        icon: o['icon'] as String,
        color: o['color'] as String,
        days: (o['frequency'] as Map)['type'] == 'weekly'
            ? ((o['frequency'] as Map)['days'] as List).cast<int>()
            : null,
        remindersOn: (o['reminder'] as Map)['enabled'] as bool,
        times: [
          for (final t
              in ((o['reminder'] as Map)['times'] as List)
                  .cast<Map<String, dynamic>>())
            (t['hour'] as int, t['minute'] as int),
        ],
        createdAt: o['createdAt'] as String,
      ),
  ];
  final logs = <String, HabitLog>{};
  ((root['logs'] as Map?) ?? {}).forEach(
    (id, l) => logs[id as String] = (l as Map).cast<String, String>(),
  );
  return Data(habits, logs);
}

String encodeData(Data d) => jsonEncode({
  'habits': [
    for (final h in d.habits)
      {
        'id': h.id,
        'name': h.name,
        'description': h.description,
        'icon': h.icon,
        'color': h.color,
        'frequency': h.days == null
            ? {'type': 'daily'}
            : {'type': 'weekly', 'days': h.days},
        'reminder': {
          'enabled': h.remindersOn,
          'times': [
            for (final t in h.times) {'hour': t.$1, 'minute': t.$2},
          ],
        },
        'createdAt': h.createdAt,
        'notificationIds': [],
      },
  ],
  'logs': d.logs,
});
