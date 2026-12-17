import Foundation
import Observation

// Port of src/lib/types.ts, dates.ts and habit-utils.ts. Stored JSON keeps the RN shape
// (`habits-app/v1`), so the same fixture feeds both apps.

struct Frequency: Codable, Equatable {
    var type: String  // "daily" | "weekly"
    var days: [Int]?
}

struct ReminderTime: Codable, Equatable {
    var hour: Int
    var minute: Int
}

struct ReminderSettings: Codable, Equatable {
    var enabled: Bool
    var times: [ReminderTime]
}

struct Habit: Codable, Identifiable, Equatable {
    var id: String
    var name: String
    var description: String
    var icon: String
    var color: String
    var frequency: Frequency
    var reminder: ReminderSettings
    var createdAt: String
    var notificationIds: [String]
}

typealias HabitLog = [String: String]  // date key -> "done" | "missed"

struct HabitsData: Codable {
    var habits: [Habit]
    var logs: [String: HabitLog]
}

enum DayState: String { case done, missed, pending, off, future, before }

// MARK: dates

let weekdayLetter = ["S", "M", "T", "W", "T", "F", "S"]
let weekdayShort = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"]
let weekOrder = [1, 2, 3, 4, 5, 6, 0]
let monthNames = ["January", "February", "March", "April", "May", "June", "July", "August", "September",
                  "October", "November", "December"]
let allDays = [0, 1, 2, 3, 4, 5, 6]

private let cal = Calendar(identifier: .gregorian)

func pad2(_ n: Int) -> String { n < 10 ? "0\(n)" : "\(n)" }

func toKey(_ d: Date) -> String {
    let c = cal.dateComponents([.year, .month, .day], from: d)
    return "\(c.year!)-\(pad2(c.month!))-\(pad2(c.day!))"
}

func fromKey(_ key: String) -> Date {
    let p = key.split(separator: "-").compactMap { Int($0) }
    return cal.date(from: DateComponents(year: p[0], month: p[1], day: p[2]))!
}

func addDays(_ d: Date, _ n: Int) -> Date { cal.date(byAdding: .day, value: n, to: cal.startOfDay(for: d))! }
/// JS `getDay()`: 0 = Sunday.
func weekday(_ d: Date) -> Int { cal.component(.weekday, from: d) - 1 }
func dayOfMonth(_ d: Date) -> Int { cal.component(.day, from: d) }
func monthIndex(_ d: Date) -> Int { cal.component(.month, from: d) - 1 }
func year(_ d: Date) -> Int { cal.component(.year, from: d) }
/// Monday of the week containing `d`.
func startOfWeek(_ d: Date) -> Date { addDays(d, -((weekday(d) + 6) % 7)) }
func formatTime(_ h: Int, _ m: Int) -> String { "\(pad2(h)):\(pad2(m))" }

func describeDays(_ days: [Int]) -> String {
    if days.count == 7 { return "Every day" }
    if days.isEmpty { return "No days" }
    let sorted = weekOrder.filter { days.contains($0) }
    if sorted.count == 5 && !days.contains(0) && !days.contains(6) { return "Weekdays" }
    if sorted.count == 2 && days.contains(0) && days.contains(6) { return "Weekends" }
    return sorted.map { weekdayShort[$0] }.joined(separator: ", ")
}

// MARK: habit rules (same as habit-utils.ts and rules-cases.json)

func habitDays(_ h: Habit) -> [Int] { h.frequency.type == "daily" ? allDays : (h.frequency.days ?? []) }
func describeFrequency(_ h: Habit) -> String { describeDays(habitDays(h)) }

func dayState(_ h: Habit, _ log: HabitLog, _ key: String, _ today: String) -> DayState {
    if key < h.createdAt { return .before }
    if key > today { return .future }
    if let r = log[key], let s = DayState(rawValue: r) { return s }
    if !habitDays(h).contains(weekday(fromKey(key))) { return .off }
    return key == today ? .pending : .missed
}

func isDue(_ s: DayState) -> Bool { s == .done || s == .pending || s == .missed }

func currentStreak(_ h: Habit, _ log: HabitLog, _ today: String) -> Int {
    var streak = 0
    var d = fromKey(today)
    while true {
        let s = dayState(h, log, toKey(d), today)
        if s == .done { streak += 1 } else if s == .missed || s == .before { return streak }
        d = addDays(d, -1)
    }
}

func streakSubtitle(_ h: Habit, _ streak: Int) -> String {
    streak > 0 ? "🔥 \(streak) day streak" : (h.description.isEmpty ? "Start your streak today" : h.description)
}

struct HabitStats { var currentStreak: Int; var bestStreak: Int; var completionRate: Double }

func getStats(_ h: Habit, _ log: HabitLog, _ today: String) -> HabitStats {
    var run = 0, best = 0, done = 0, missed = 0
    var d = fromKey(h.createdAt)
    let end = fromKey(today)
    while d <= end {
        let s = dayState(h, log, toKey(d), today)
        if s == .done { run += 1; done += 1; best = max(best, run) } else if s == .missed { run = 0; missed += 1 }
        d = addDays(d, 1)
    }
    return HabitStats(currentStreak: run, bestStreak: best,
                      completionRate: done + missed == 0 ? 0 : Double(done) / Double(done + missed))
}

struct WeekBucket { var start: Date; var rate: Double?; var done: Int; var total: Int }

func weeklyRates(_ h: Habit, _ log: HabitLog, _ today: String, _ weeks: Int) -> [WeekBucket] {
    let thisWeek = startOfWeek(fromKey(today))
    return (0..<weeks).reversed().map { w in
        let start = addDays(thisWeek, -7 * w)
        var done = 0, total = 0
        for i in 0..<7 {
            let s = dayState(h, log, toKey(addDays(start, i)), today)
            if s == .done { done += 1; total += 1 } else if s == .missed { total += 1 }
        }
        return WeekBucket(start: start, rate: total == 0 ? nil : Double(done) / Double(total), done: done, total: total)
    }
}

// MARK: store (port of habits-store.tsx, without reminders scheduling)

@Observable
final class HabitStore {
    var habits: [Habit] = []
    var logs: [String: HabitLog] = [:]
    var today = toKey(Date())
    var remindersEnabled = true

    private var file: URL {
        FileManager.default.urls(for: .documentDirectory, in: .userDomainMask)[0].appendingPathComponent("habits.json")
    }

    init() { load() }

    func load() {
        guard let data = try? Data(contentsOf: file),
              let parsed = try? JSONDecoder().decode(HabitsData.self, from: data) else { return }
        habits = parsed.habits
        logs = parsed.logs
    }

    func save() {
        if let data = try? JSONEncoder().encode(HabitsData(habits: habits, logs: logs)) { try? data.write(to: file) }
    }

    func habit(_ id: String) -> Habit? { habits.first { $0.id == id } }
    func log(_ id: String) -> HabitLog { logs[id] ?? [:] }

    func setStatus(_ id: String, _ key: String, _ status: String?) {
        var l = logs[id] ?? [:]
        l[key] = status
        logs[id] = l
        save()
    }

    func add(_ h: Habit) { habits.append(h); logs[h.id] = [:]; save() }
    func update(_ h: Habit) { if let i = habits.firstIndex(where: { $0.id == h.id }) { habits[i] = h; save() } }
    func delete(_ id: String) { habits.removeAll { $0.id == id }; logs[id] = nil; save() }
}
