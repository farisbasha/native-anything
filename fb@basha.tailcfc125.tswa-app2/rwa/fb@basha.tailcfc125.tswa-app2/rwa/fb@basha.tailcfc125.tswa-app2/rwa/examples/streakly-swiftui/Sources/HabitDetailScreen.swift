import SwiftUI

// Port of src/components/habit-detail.tsx and habit-charts.tsx (stats, weekly bars, calendar).

struct HabitDetailScreen: View {
    @Environment(\.theme) private var theme
    @Environment(HabitStore.self) private var store
    @Environment(Router.self) private var router
    let habitId: String

    var body: some View {
        if let habit = store.habit(habitId) {
            let log = store.log(habit.id)
            let today = store.today
            let frequency = describeFrequency(habit)
            let stats = getStats(habit, log, today)
            let reminders = habit.reminder.enabled
                ? "\(habit.reminder.times.map { formatTime($0.hour, $0.minute) }.joined(separator: ", ")) · \(frequency)"
                : "Off"
            Screen(title: nil) {
                Button { router.push(.edit(habit.id)) } label: {
                    Txt("Edit", .bodyStrong, color: Color(hexString: habit.color))
                        .padding(.horizontal, Spacing.three)
                        .frame(height: 36)
                        .background(withAlpha(habit.color, Alpha.soft), in: Capsule())
                }
                .buttonStyle(.plain)
            } content: {
                PageScroll {
                    VStack(spacing: Spacing.two) {
                        IconBubble(icon: habit.icon, color: habit.color, size: 84)
                        Txt(habit.name, .title).multilineTextAlignment(.center)
                        if !habit.description.isEmpty {
                            Txt(habit.description, color: theme.textSecondary, weight: .regular)
                                .multilineTextAlignment(.center)
                        }
                    }
                    .frame(maxWidth: .infinity)
                    .padding(.vertical, Spacing.two)

                    Card(spacing: Spacing.two) {
                        InfoRow(label: "Frequency", value: frequency)
                        InfoRow(label: "Reminders", value: reminders)
                    }

                    HStack(spacing: Spacing.two) {
                        StatTile(value: "\(stats.currentStreak)", label: "Streak 🔥", color: habit.color)
                        StatTile(value: "\(stats.bestStreak)", label: "Best", color: habit.color)
                        StatTile(value: "\(Int((stats.completionRate * 100).rounded()))%", label: "Success", color: habit.color)
                    }

                    WeeklyBars(buckets: weeklyRates(habit, log, today, 8), color: habit.color)

                    HistoryCalendar(habit: habit, log: log, today: today) { key, state in
                        if state != .done { store.setStatus(habit.id, key, "done") }
                        else { store.setStatus(habit.id, key, key == today ? nil : "missed") }
                    }
                }
            }
        } else {
            Screen(title: nil) {
                PageScroll {
                    Card {
                        Txt("🔍 Habit not found", .heading)
                        Txt("It may have been deleted. Go back to see your habits.", .note, color: theme.textSecondary)
                    }
                }
            }
        }
    }
}

private struct InfoRow: View {
    @Environment(\.theme) private var theme
    let label: String
    let value: String
    var body: some View {
        HStack(alignment: .top, spacing: Spacing.three) {
            Txt(label, color: theme.textSecondary)
            Spacer(minLength: 0)
            Txt(value).lineLimit(2).multilineTextAlignment(.trailing)
        }
    }
}

struct StatTile: View {
    @Environment(\.theme) private var theme
    let value: String
    let label: String
    let color: String
    var body: some View {
        Card(spacing: 0, alignment: .center,
             padding: EdgeInsets(top: Spacing.three, leading: Spacing.two, bottom: Spacing.three, trailing: Spacing.two)) {
            Txt(value, .stat, color: Color(hexString: color))
            Txt(label, .caption, color: theme.textSecondary).padding(.top, 2)
        }
    }
}

struct WeeklyBars: View {
    @Environment(\.theme) private var theme
    let buckets: [WeekBucket]
    let color: String
    private let barHeight: CGFloat = 120

    var body: some View {
        Card {
            SectionLabel("Weekly completion")
            HStack(alignment: .bottom, spacing: 0) {
                ForEach(buckets.indices, id: \.self) { i in
                    let b = buckets[i]
                    let pct = b.rate ?? 0
                    VStack(spacing: 6) {
                        Txt(b.rate == nil ? "–" : "\(Int((pct * 100).rounded()))", .micro, color: theme.textSecondary)
                        ZStack(alignment: .bottom) {
                            Capsule().fill(withAlpha(color, Alpha.soft))
                            if pct > 0 {
                                Capsule().fill(Color(hexString: color)).frame(height: rnRound(max(barHeight * pct, 14)))
                            }
                        }
                        .frame(width: 18, height: barHeight)
                        Txt("\(dayOfMonth(b.start))/\(monthIndex(b.start) + 1)", .micro, color: theme.textMuted)
                    }
                    .frame(maxWidth: .infinity)
                }
            }
        }
    }
}

struct HistoryCalendar: View {
    @Environment(\.theme) private var theme
    let habit: Habit
    let log: HabitLog
    let today: String
    let onToggleDay: (String, DayState) -> Void
    @State private var month: Date = {
        let now = Date()
        return Calendar(identifier: .gregorian).date(from: DateComponents(year: year(now), month: monthIndex(now) + 1, day: 1))!
    }()

    var body: some View {
        let cal = Calendar(identifier: .gregorian)
        let last = cal.date(byAdding: DateComponents(month: 1, day: -1), to: month)!
        let weeks: [[Date]] = stride(from: 0, to: 6, by: 1).compactMap { w in
            let start = addDays(startOfWeek(month), w * 7)
            return start <= last ? (0..<7).map { addDays(start, $0) } : nil
        }
        Card {
            HStack {
                RoundButton(glyph: "‹", size: 34, background: theme.backgroundSelected,
                            disabled: toKey(month) <= habit.createdAt, label: "Previous month") { shift(-1) }
                Spacer()
                Txt("\(monthNames[monthIndex(month)]) \(year(month))", .heading)
                Spacer()
                RoundButton(glyph: "›", size: 34, background: theme.backgroundSelected,
                            disabled: toKey(addDays(last, 1)) > today, label: "Next month") { shift(1) }
            }
            .padding(.bottom, Spacing.three)

            HStack {
                ForEach(weekOrder, id: \.self) { d in
                    Txt(weekdayLetter[d], .caption, color: theme.textMuted).frame(width: 38)
                    if d != 0 { Spacer(minLength: 0) }
                }
            }
            .padding(.bottom, 6)

            ForEach(weeks, id: \.first) { week in
                HStack {
                    ForEach(week, id: \.self) { day in
                        let key = toKey(day)
                        if monthIndex(day) != monthIndex(month) {
                            Color.clear.frame(width: 38, height: 38)
                        } else {
                            let s = dayState(habit, log, key, today)
                            let colors = dayColors(s, habit.color, theme)
                            Button { onToggleDay(key, s) } label: {
                                Txt("\(dayOfMonth(day))", .label, color: colors.text, weight: key == today ? .black : nil)
                                    .frame(width: 38, height: 38)
                                    .background(colors.fill, in: Circle())
                                    .overlay(Circle().strokeBorder(colors.border, lineWidth: 2))
                            }
                            .buttonStyle(.plain)
                            .disabled(s == .future || s == .before)
                        }
                        if day != week.last { Spacer(minLength: 0) }
                    }
                }
                .padding(.bottom, 6)
            }

            HStack(spacing: Spacing.three) {
                Legend(color: Color(hexString: habit.color), label: "Done")
                Legend(color: theme.danger.opacity(Alpha.medium), label: "Not done")
                Legend(color: theme.backgroundSelected, label: "Rest day")
            }
            .padding(.top, Spacing.two)
            Txt("Unchecked days are saved as “not done”. Tap a day to change it.", .caption, color: theme.textMuted, weight: .regular)
                .padding(.top, Spacing.two)
        }
    }

    private func shift(_ n: Int) {
        month = Calendar(identifier: .gregorian).date(byAdding: .month, value: n, to: month)!
    }
}

private struct Legend: View {
    @Environment(\.theme) private var theme
    let color: Color
    let label: String
    var body: some View {
        HStack(spacing: 6) {
            Circle().fill(color).frame(width: 10, height: 10)
            Txt(label, .caption, color: theme.textSecondary)
        }
    }
}
