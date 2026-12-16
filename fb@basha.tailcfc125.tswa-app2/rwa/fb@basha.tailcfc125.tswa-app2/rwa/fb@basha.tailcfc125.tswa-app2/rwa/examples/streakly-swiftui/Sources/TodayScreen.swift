import SwiftUI

// Port of src/app/index.tsx, progress-card.tsx and habit-card.tsx.

struct TodayScreen: View {
    @Environment(\.theme) private var theme
    @Environment(HabitStore.self) private var store
    @Environment(Router.self) private var router

    var body: some View {
        let today = store.today
        let items = store.habits.map { h in (habit: h, state: dayState(h, store.log(h.id), today, today)) }
            .enumerated()
            .sorted { a, b in
                let ao = a.element.state == .off ? 1 : 0, bo = b.element.state == .off ? 1 : 0
                return ao != bo ? ao < bo : a.offset < b.offset
            }
            .map(\.element)
        let due = items.filter { isDue($0.state) }.count
        let done = items.filter { $0.state == .done }.count
        let label = store.habits.isEmpty ? "Add a habit to start"
            : due == 0 ? "Rest day, nothing due 🌙"
            : done == due ? "All done for today 🎉" : "Daily progress"
        let date = fromKey(today)

        PageScroll {
            HStack(spacing: Spacing.two) {
                VStack(alignment: .leading, spacing: 0) {
                    Txt("\(weekdayShort[weekday(date)]), \(dayOfMonth(date)) \(monthNames[monthIndex(date)])".uppercased(),
                        .label, color: theme.textSecondary, kerning: 0.5)
                    Txt("Today", .largeTitle)
                }
                .frame(maxWidth: .infinity, alignment: .leading)
                RoundButton(glyph: "⚙︎", size: 48, glyphSize: 24, label: "Settings") { router.push(.settings) }
                Button { router.push(.new) } label: {
                    RNText(text: "+", font: .systemFont(ofSize: 28, weight: .medium), color: UIColor(theme.background),
                           lineHeight: 32)
                        .fixedSize()
                        .frame(width: 48, height: 48)
                        .background(theme.text, in: Circle())
                }
                .buttonStyle(.plain)
                .accessibilityLabel("New habit")
            }
            .padding(.vertical, Spacing.two)

            ProgressCard(label: label, done: done, due: due)

            ForEach(items, id: \.habit.id) { item in
                HabitCard(habit: item.habit, log: store.log(item.habit.id), today: today, state: item.state) {
                    store.setStatus(item.habit.id, today, item.state == .done ? nil : "done")
                }
                .onTapGesture { router.push(.habit(item.habit.id)) }

            }
        }
        .background(theme.background)
    }
}

struct ProgressCard: View {
    @Environment(\.theme) private var theme
    let label: String
    let done: Int
    let due: Int

    var body: some View {
        let progress = due > 0 ? Double(done) / Double(due) : 0
        Card(spacing: Spacing.two) {
            HStack(spacing: Spacing.two) {
                Txt(label, .bodyStrong).lineLimit(1)
                Spacer(minLength: 0)
                Txt("\(done)/\(due)", .bodyStrong, color: theme.textSecondary)
            }
            GeometryReader { geo in
                ZStack(alignment: .leading) {
                    Capsule().fill(theme.backgroundSelected)
                    Capsule().fill(theme.tint).frame(width: geo.size.width * progress)
                }
            }
            .frame(height: 10)
        }
    }
}

struct HabitCard: View {
    @Environment(\.theme) private var theme
    let habit: Habit
    let log: HabitLog
    let today: String
    let state: DayState
    var onToggle: () -> Void

    var body: some View {
        let restDay = state == .off
        let streak = restDay ? 0 : currentStreak(habit, log, today)
        let subtitle = restDay ? "Rest day" : streakSubtitle(habit, streak)
        let start = fromKey(today)
        let last7 = (0..<7).map { addDays(start, $0 - 6) }

        Card(spacing: Spacing.three) {
            HStack(spacing: Spacing.three) {
                IconBubble(icon: habit.icon, color: habit.color)
                VStack(alignment: .leading, spacing: 2) {
                    Txt(habit.name, .heading).lineLimit(1)
                    Txt(subtitle, .note, color: theme.textSecondary).lineLimit(1)
                }
                .frame(maxWidth: .infinity, alignment: .leading)
                CheckButton(done: state == .done, color: habit.color, action: onToggle)
            }
            HStack {
                ForEach(last7, id: \.self) { day in
                    let key = toKey(day)
                    let s = dayState(habit, log, key, today)
                    let colors = dayColors(s == .before ? .off : s, habit.color, theme)
                    VStack(spacing: Spacing.one) {
                        Circle().fill(colors.fill)
                            .overlay(Circle().strokeBorder(colors.border, lineWidth: 1.5))
                            .frame(width: 14, height: 14)
                        Txt(weekdayLetter[weekday(day)], .micro, color: key == today ? theme.text : theme.textMuted)
                    }
                    if day != last7.last { Spacer(minLength: 0) }
                }
            }
            .padding(.horizontal, Spacing.one)
        }
        // RN opacity is layer (group) opacity: overlapping fills and borders fade together
        .compositingGroup()
        .opacity(restDay ? 0.6 : 1)
        // RN Pressable = one accessibility element whose label joins its texts in order
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(([habit.icon, habit.name, subtitle] + (state == .done ? ["✓"] : [])
            + last7.map { weekdayLetter[weekday($0)] }).joined(separator: ", "))
        .accessibilityAddTraits(.isButton)
    }
}

struct DayColors { var fill: Color; var text: Color; var border: Color }

/// Port of day-colors.ts.
func dayColors(_ s: DayState, _ accent: String, _ theme: ThemeColors) -> DayColors {
    switch s {
    case .done: DayColors(fill: Color(hexString: accent), text: theme.onAccent, border: Color(hexString: accent))
    case .missed: DayColors(fill: theme.danger.opacity(Alpha.medium), text: theme.danger, border: .clear)
    case .pending: DayColors(fill: withAlpha(accent, Alpha.soft), text: theme.text, border: Color(hexString: accent))
    case .off: DayColors(fill: theme.backgroundSelected, text: theme.textSecondary, border: .clear)
    default: DayColors(fill: .clear, text: theme.textMuted, border: .clear)
    }
}
