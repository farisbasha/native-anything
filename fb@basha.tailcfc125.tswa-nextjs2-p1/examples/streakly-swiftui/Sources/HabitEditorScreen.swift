import SwiftUI

// Port of src/components/habit-editor.tsx + habit-form.tsx ("New habit" and "Edit habit").

struct HabitEditorScreen: View {
    @Environment(HabitStore.self) private var store
    @Environment(Router.self) private var router
    let habitId: String?

    var body: some View {
        if let id = habitId {
            Screen(title: "Edit habit") {
                if let habit = store.habit(id) {
                    HabitForm(initial: habit, submitLabel: "Save changes", isEdit: true) { h in
                        store.update(h)
                        router.back()
                    } onDelete: {
                        router.path = []
                        store.delete(id)
                    }
                }
            }
        } else {
            Screen(title: "New habit") {
                HabitForm(initial: nil, submitLabel: "Create habit", isEdit: false) { h in
                    store.add(h)
                    router.back()
                } onDelete: {}
            }
        }
    }
}

struct HabitForm: View {
    @Environment(\.theme) private var theme
    let initial: Habit?
    let submitLabel: String
    let isEdit: Bool
    let onSubmit: (Habit) -> Void
    let onDelete: () -> Void

    @State private var name = ""
    @State private var description = ""
    @State private var icon = HabitPalette.icons[0]
    @State private var color = HabitPalette.colors[0]
    @State private var frequencyType = "daily"
    @State private var weekDays = [1, 2, 3, 4, 5]
    @State private var reminderOn = false
    @State private var times = [ReminderTime(hour: 9, minute: 0)]
    @State private var confirmDelete = false
    @State private var loaded = false

    private var valid: Bool {
        !name.trimmingCharacters(in: .whitespaces).isEmpty && (frequencyType == "daily" || !weekDays.isEmpty)
    }

    var body: some View {
        let accent = Color(hexString: color)
        PageScroll {
            IconBubble(icon: icon, color: color, size: 88)
                .frame(maxWidth: .infinity)
                .padding(.vertical, Spacing.two)

            Card {
                SectionLabel("Name")
                FormField(placeholder: "e.g. Drink water", text: $name)
                    .padding(.bottom, Spacing.three)
                SectionLabel("Short description")
                FormField(placeholder: "e.g. 8 glasses a day", text: $description)
            }

            Card {
                SectionLabel("Icon")
                FlowGrid(spacing: Spacing.two) {
                    ForEach(HabitPalette.icons, id: \.self) { i in
                        let selected = i == icon
                        Button { icon = i } label: {
                            RNText(text: i, font: .systemFont(ofSize: 22), color: .black)
                                .fixedSize()
                                .rnEmojiOffset()
                                .frame(width: 44, height: 44)
                                .background(selected ? withAlpha(color, Alpha.medium) : theme.backgroundSelected, in: Circle())
                                .overlay(Circle().strokeBorder(selected ? accent : .clear, lineWidth: 2))
                        }
                        .buttonStyle(.plain)
                    }
                }
                .padding(.bottom, Spacing.three)
                SectionLabel("Color")
                FlowGrid(spacing: Spacing.two) {
                    ForEach(HabitPalette.colors, id: \.self) { c in
                        Button { color = c } label: {
                            Circle().fill(Color(hexString: c)).frame(width: 28, height: 28)
                                .frame(width: 40, height: 40)
                                .contentShape(Circle())
                                .overlay(Circle().strokeBorder(c == color ? Color(hexString: c) : .clear, lineWidth: 2))
                        }
                        .buttonStyle(.plain)
                        .accessibilityLabel("Color \(c)")
                    }
                }
            }

            Card {
                SectionLabel("Frequency")
                Segmented(options: [("daily", "Every day"), ("weekly", "Specific days")], value: $frequencyType, color: accent)
                if frequencyType == "weekly" {
                    VStack(alignment: .leading, spacing: Spacing.two) {
                        WeekdayPicker(value: $weekDays, color: accent)
                        Txt(describeDays(weekDays), .note, color: theme.textSecondary)
                    }
                    .padding(.top, Spacing.two)
                }
            }

            Card {
                HStack(spacing: Spacing.three) {
                    VStack(alignment: .leading, spacing: 0) {
                        Txt("Reminders", .button)
                        Txt("Get a notification to keep you on track", .note, color: theme.textSecondary)
                    }
                    .frame(maxWidth: .infinity, alignment: .leading)
                    RNSwitch(isOn: $reminderOn, tint: accent)
                }
                if reminderOn {
                    VStack(alignment: .leading, spacing: Spacing.two) {
                        SectionLabel("Time")
                        ForEach(times.indices, id: \.self) { i in
                            DatePicker("", selection: timeBinding(i), displayedComponents: .hourAndMinute)
                                .labelsHidden()
                        }
                        Txt("Reminds you on your habit days · \(describeDays(frequencyType == "weekly" ? weekDays : allDays))",
                            .note, color: theme.textSecondary)
                    }
                    .padding(.top, Spacing.three)
                }
            }

            PrimaryButton(label: submitLabel, colorHex: color, disabled: !valid) { submit() }
            if isEdit {
                PrimaryButton(label: confirmDelete ? "Tap again to delete forever" : "Delete habit",
                              color: theme.danger, colorHex: "#E5484D", soft: true) {
                    if !confirmDelete { confirmDelete = true } else { onDelete() }
                }
            }
        }
        .onAppear(perform: load)
    }

    private func load() {
        guard !loaded else { return }
        loaded = true
        guard let h = initial else { return }
        name = h.name
        description = h.description
        icon = h.icon
        color = h.color
        frequencyType = h.frequency.type
        weekDays = h.frequency.days ?? [1, 2, 3, 4, 5]
        reminderOn = h.reminder.enabled
        times = h.reminder.times
    }

    private func timeBinding(_ i: Int) -> Binding<Date> {
        Binding {
            Calendar.current.date(from: DateComponents(hour: times[i].hour, minute: times[i].minute)) ?? Date()
        } set: { d in
            let c = Calendar.current.dateComponents([.hour, .minute], from: d)
            times[i] = ReminderTime(hour: c.hour ?? 9, minute: c.minute ?? 0)
        }
    }

    private func submit() {
        guard valid else { return }
        let id = initial?.id ?? String(Int(Date().timeIntervalSince1970 * 1000), radix: 36)
        onSubmit(Habit(id: id, name: name.trimmingCharacters(in: .whitespaces),
                       description: description.trimmingCharacters(in: .whitespaces), icon: icon, color: color,
                       frequency: frequencyType == "weekly" ? Frequency(type: "weekly", days: weekDays) : Frequency(type: "daily"),
                       reminder: ReminderSettings(enabled: reminderOn, times: times),
                       createdAt: initial?.createdAt ?? toKey(Date()), notificationIds: []))
    }
}

/// RN `<TextInput>` in a pill: font 16, height 48, horizontal padding 18.
struct FormField: View {
    @Environment(\.theme) private var theme
    let placeholder: String
    @Binding var text: String
    var body: some View {
        RNTextInput(text: $text, placeholder: placeholder, font: .systemFont(ofSize: 16),
                    color: UIColor(theme.text), placeholderColor: UIColor(theme.textMuted),
                    horizontalPadding: cardPadding)
            .frame(height: 48)
            .background(theme.backgroundSelected, in: Capsule())
    }
}

/// RN `flexDirection: 'row', flexWrap: 'wrap', gap`.
struct FlowGrid: Layout {
    var spacing: CGFloat

    func sizeThatFits(proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) -> CGSize {
        let width = proposal.width ?? 320
        var x: CGFloat = 0, y: CGFloat = 0, rowH: CGFloat = 0
        for v in subviews {
            let s = v.sizeThatFits(.unspecified)
            if x > 0 && x + s.width > width { x = 0; y += rowH + spacing; rowH = 0 }
            x += s.width + spacing
            rowH = max(rowH, s.height)
        }
        return CGSize(width: width, height: y + rowH)
    }

    func placeSubviews(in bounds: CGRect, proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) {
        var x: CGFloat = 0, y: CGFloat = 0, rowH: CGFloat = 0
        for v in subviews {
            let s = v.sizeThatFits(.unspecified)
            if x > 0 && x + s.width > bounds.width { x = 0; y += rowH + spacing; rowH = 0 }
            v.place(at: CGPoint(x: bounds.minX + x, y: bounds.minY + y), proposal: ProposedViewSize(s))
            x += s.width + spacing
            rowH = max(rowH, s.height)
        }
    }
}
