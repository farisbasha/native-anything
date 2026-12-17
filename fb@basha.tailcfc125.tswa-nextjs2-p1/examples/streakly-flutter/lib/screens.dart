import 'dart:math' as math;

import 'package:flutter/foundation.dart';
import 'package:flutter/widgets.dart';

import 'model.dart';
import 'store.dart';
import 'theme.dart';
import 'ui.dart';

// Screens of the Streakly port. One class per RN screen, same structure and token names. Layout is `RNView` (Yoga's
// flexbox with its pixel rounding): every `View` style of the RN source is a parameter of the matching `RNView`.

/// `<Screen>`: the shell of every pushed page: round back button, centred title, optional right slot.
class PageShell extends StatelessWidget {
  const PageShell({
    super.key,
    required this.title,
    required this.child,
    this.right,
  });
  final String? title;
  final Widget child;
  final Widget? right;
  @override
  Widget build(BuildContext context) {
    final p = pal(context);
    return ColoredBox(
      color: p.background,
      child: RNView(
        children: [
          // header: Common.row + { gap: 16, paddingHorizontal: 16, paddingBottom: 8, paddingTop: insets.top + 8 }
          RNView(
            row: true,
            align: RNAlign.center,
            gap: Spacing.three,
            padding: EdgeInsets.fromLTRB(
              Spacing.three,
              rnTopInset(context) + Spacing.two,
              Spacing.three,
              Spacing.two,
            ),
            children: [
              RoundButton(
                '‹',
                () => Navigator.of(context).maybePop(),
                description: 'Back',
                glyphSize: 28,
              ),
              Txt(
                title ?? '',
                variant: Ty.heading,
                maxLines: 1,
                align: TextAlign.center,
                flex: 1,
              ),
              RNView(minWidth: 40, align: RNAlign.end, children: [?right]),
            ],
          ),
          child,
        ],
      ),
    );
  }
}

// ─── Today ──────────────────────────────────────────────────────────────────

class TodayScreen extends StatelessWidget {
  const TodayScreen({super.key, required this.store});
  final Store store;
  @override
  Widget build(BuildContext context) {
    final p = pal(context);
    final today = store.today;
    final date = parseKey(today);
    var due = 0, done = 0;
    final items = [
      for (final h in store.data.habits)
        (h, dayState(h, store.log(h.id), today, today)),
    ];
    for (final (_, s) in items) {
      if (isDue(s)) due++;
      if (s == DayState.done) done++;
    }
    // stable sort: rest days last
    final sorted = [
      ...items.where((i) => i.$2 != DayState.off),
      ...items.where((i) => i.$2 == DayState.off),
    ];
    final label = store.data.habits.isEmpty
        ? 'Add a habit to start'
        : due == 0
        ? 'Rest day, nothing due 🌙'
        : done == due
        ? 'All done for today 🎉'
        : 'Daily progress';
    // SafeAreaView edges=['top']: the inset is a padding of the page
    return ColoredBox(
      color: p.background,
      child: RNView(
        padding: EdgeInsets.only(top: rnTopInset(context)),
        children: [
          PageScroll(
            children: [
              // { paddingVertical: 8, gap: 8 } + Common.row
              RNView(
                row: true,
                align: RNAlign.center,
                gap: Spacing.two,
                padding: const EdgeInsets.symmetric(vertical: Spacing.two),
                children: [
                  RNView(
                    flex: 1,
                    children: [
                      Txt(
                        '${weekdayShort[jsDay(date)]}, ${date.day} ${months[date.month - 1]}',
                        variant: Ty.label,
                        color: p.textSecondary,
                        upper: true,
                        spacing: 0.5,
                      ),
                      const Txt('Today', variant: Ty.largeTitle),
                    ],
                  ),
                  RoundButton(
                    '⚙︎',
                    () => Navigator.of(context).pushNamed('/settings'),
                    description: 'Settings',
                    size: 48,
                    glyphSize: 24,
                  ),
                  tap(
                    RNCircle(
                      size: 48,
                      color: p.text,
                      child: Txt(
                        '+',
                        color: p.background,
                        size: 28,
                        lineHeight: 32,
                        weight: 500,
                      ),
                    ),
                    onTap: () => Navigator.of(context).pushNamed('/new'),
                    label: 'New habit',
                  ),
                ],
              ),
              ProgressCard(label: label, done: done, due: due),
              if (store.data.habits.isEmpty)
                Card(
                  spacing: Spacing.two,
                  cross: RNAlign.center,
                  padding: const EdgeInsets.symmetric(
                    horizontal: cardPadding,
                    vertical: Spacing.five,
                  ),
                  children: [
                    const Txt('🌱', size: 48, lineHeight: 56, weight: 400),
                    const Txt('No habits yet', variant: Ty.headline),
                    Txt(
                      'Create your first habit and start building your streak.',
                      color: p.textSecondary,
                      align: TextAlign.center,
                      weight: 400,
                      margin: const EdgeInsets.only(bottom: Spacing.two),
                    ),
                    RNView(
                      alignSelf: RNAlign.stretch,
                      children: [
                        PrimaryButton(
                          'Create a habit',
                          () => Navigator.of(context).pushNamed('/new'),
                        ),
                      ],
                    ),
                  ],
                ),
              // HabitList: rows stacked at the running sum of their laid-out heights
              RNView(
                stack: true,
                gap: Spacing.three,
                children: [
                  for (final (h, state) in sorted)
                    HabitCard(
                      habit: h,
                      log: store.log(h.id),
                      today: today,
                      state: state,
                      onOpen: () =>
                          Navigator.of(context).pushNamed('/habit/${h.id}'),
                      onToggle: () => store.setStatus(
                        h.id,
                        today,
                        state == DayState.done ? null : 'done',
                      ),
                    ),
                ],
              ),
            ],
          ),
        ],
      ),
    );
  }
}

class ProgressCard extends StatelessWidget {
  const ProgressCard({
    super.key,
    required this.label,
    required this.done,
    required this.due,
  });
  final String label;
  final int done, due;
  @override
  Widget build(BuildContext context) {
    final p = pal(context);
    return Card(
      spacing: Spacing.two,
      children: [
        RNView(
          row: true,
          justify: RNJustify.spaceBetween,
          gap: Spacing.two,
          children: [
            Txt(label, variant: Ty.bodyStrong, maxLines: 1, shrink: true),
            Txt('$done/$due', variant: Ty.bodyStrong, color: p.textSecondary),
          ],
        ),
        RNView(
          height: 10,
          decoration: BoxDecoration(
            color: p.backgroundSelected,
            borderRadius: BorderRadius.circular(5),
          ),
          children: [
            TweenAnimationBuilder<double>(
              tween: Tween(end: due > 0 ? done / due : 0),
              duration: const Duration(milliseconds: 400),
              curve: ease,
              builder: (_, v, _) => RNView(
                height: 10,
                widthFraction: v,
                decoration: BoxDecoration(
                  color: p.tint,
                  borderRadius: BorderRadius.circular(5),
                ),
              ),
            ),
          ],
        ),
      ],
    );
  }
}

(Color, Color, Color) dayColors(DayState state, Color accent, Palette p) {
  const clear = Color(0x00000000);
  return switch (state) {
    DayState.done => (accent, p.onAccent, accent),
    DayState.missed => (withAlpha(p.danger, alphaMedium), p.danger, clear),
    DayState.pending => (withAlpha(accent, alphaSoft), p.text, accent),
    DayState.off => (p.backgroundSelected, p.textSecondary, clear),
    _ => (clear, p.textMuted, clear),
  };
}

class HabitCard extends StatelessWidget {
  const HabitCard({
    super.key,
    required this.habit,
    required this.log,
    required this.today,
    required this.state,
    required this.onOpen,
    required this.onToggle,
  });
  final Habit habit;
  final HabitLog log;
  final String today;
  final DayState state;
  final VoidCallback onOpen, onToggle;
  @override
  Widget build(BuildContext context) {
    final p = pal(context);
    final h = habit;
    final rest = state == DayState.off;
    final streak = rest ? 0 : currentStreak(h, log, today);
    final subtitle = rest ? 'Rest day' : streakSubtitle(h, streak);
    final start = parseKey(today);
    final accent = parseColor(h.color);
    final cardLabel = [
      h.icon,
      h.name,
      subtitle,
      // iOS: the accessible card swallows the check button, whose "✓" text is part of the label
      if (defaultTargetPlatform == TargetPlatform.iOS && state == DayState.done) '✓',
      for (var i = 0; i < 7; i++) weekdayLetter[jsDay(addDays(start, i - 6))],
    ].join(', ');
    return Opacity(
      opacity: rest ? 0.6 : 1,
      child: tap(
        Card(
          spacing: Spacing.three,
          children: [
            RNView(
              row: true,
              align: RNAlign.center,
              gap: Spacing.three,
              children: [
                IconBubble(h.icon, accent),
                RNView(
                  flex: 1,
                  gap: 2,
                  children: [
                    Txt(h.name, variant: Ty.heading, maxLines: 1),
                    Txt(
                      subtitle,
                      variant: Ty.note,
                      color: p.textSecondary,
                      maxLines: 1,
                    ),
                  ],
                ),
                CheckButton(
                  done: state == DayState.done,
                  color: accent,
                  onPress: onToggle,
                ),
              ],
            ),
            RNView(
              row: true,
              justify: RNJustify.spaceBetween,
              padding: const EdgeInsets.symmetric(horizontal: Spacing.one),
              children: [
                for (var i = 0; i < 7; i++)
                  Builder(
                    builder: (_) {
                      final day = addDays(start, i - 6);
                      final ds = dayState(h, log, dateKey(day), today);
                      final (fill, _, border) = dayColors(
                        ds == DayState.before ? DayState.off : ds,
                        accent,
                        p,
                      );
                      return RNView(
                        align: RNAlign.center,
                        gap: Spacing.one,
                        children: [
                          RNCircle(
                            size: 14,
                            color: fill,
                            border: border,
                            borderWidth: 1.5,
                          ),
                          Txt(
                            weekdayLetter[jsDay(day)],
                            variant: Ty.micro,
                            color: dateKey(day) == today ? p.text : p.textMuted,
                          ),
                        ],
                      );
                    },
                  ),
              ],
            ),
          ],
        ),
        onTap: onOpen,
        label: cardLabel,
      ),
    );
  }
}

// ─── Settings ───────────────────────────────────────────────────────────────

class SettingsScreen extends StatefulWidget {
  const SettingsScreen({super.key, required this.store});
  final Store store;
  @override
  State<SettingsScreen> createState() => _SettingsScreenState();
}

class _SettingsScreenState extends State<SettingsScreen> {
  bool privacyOpen = false;
  @override
  Widget build(BuildContext context) {
    final p = pal(context);
    final store = widget.store;
    return PageShell(
      title: 'Settings',
      child: PageScroll(
        children: [
          Card(
            children: [
              const SectionLabel('Appearance'),
              Segmented<String>(
                options: const [
                  ('system', 'System'),
                  ('light', 'Light'),
                  ('dark', 'Dark'),
                ],
                value: store.themePref,
                onChange: store.setTheme,
              ),
            ],
          ),
          Card(
            children: [
              RNView(
                row: true,
                align: RNAlign.center,
                gap: Spacing.three,
                children: [
                  RNView(
                    flex: 1,
                    children: [
                      const Txt('Reminders', variant: Ty.button),
                      Txt(
                        store.reminders
                            ? 'Habits with reminders will notify you'
                            : 'All reminders are paused',
                        variant: Ty.note,
                        color: p.textSecondary,
                      ),
                    ],
                  ),
                  RNSwitch(
                    checked: store.reminders,
                    onChange: store.updateReminders,
                    trackColor: p.tint,
                  ),
                ],
              ),
              const Divider(),
              ChevronRow(
                label: 'System notification settings',
                open: false,
                onPress: () {},
              ),
            ],
          ),
          Card(
            children: [
              const SectionLabel('About'),
              RNView(
                row: true,
                justify: RNJustify.spaceBetween,
                padding: const EdgeInsets.symmetric(vertical: Spacing.two),
                children: [
                  const Txt('Version'),
                  Txt('1.0.0', color: p.textSecondary),
                ],
              ),
              const Divider(),
              ChevronRow(
                label: 'Privacy',
                open: privacyOpen,
                onPress: () => setState(() => privacyOpen = !privacyOpen),
              ),
              if (privacyOpen)
                Txt(
                  'Streakly keeps your habits, history and reminders only on this device. Nothing is sent to a server, there are no accounts and no tracking. Uninstalling the app deletes your data.',
                  variant: Ty.note,
                  color: p.textSecondary,
                  weight: 400,
                  margin: const EdgeInsets.only(
                    top: Spacing.one,
                    bottom: Spacing.two,
                  ),
                ),
            ],
          ),
        ],
      ),
    );
  }
}

class ChevronRow extends StatelessWidget {
  const ChevronRow({
    super.key,
    required this.label,
    required this.open,
    required this.onPress,
  });
  final String label;
  final bool open;
  final VoidCallback onPress;
  @override
  Widget build(BuildContext context) {
    final p = pal(context);
    final dpr = MediaQuery.devicePixelRatioOf(context);
    return tap(
      RNView(
        row: true,
        align: RNAlign.center,
        padding: const EdgeInsets.symmetric(vertical: Spacing.two),
        children: [
          Txt(label, flex: 1),
          TweenAnimationBuilder<double>(
            tween: Tween(end: open ? 0.25 : 0),
            duration: const Duration(milliseconds: 260),
            curve: ease,
            builder: (_, t, child) => RotationTransition(
              turns: AlwaysStoppedAnimation(t),
              child: child,
            ),
            child: RNView(
              // iOS: RN measures the 24 dp line of the chevron one device pixel taller (the row is 121 px, not 120 px at 3x);
              // the text stays at the top of that box, where the centred 24 dp line was
              height: defaultTargetPlatform == TargetPlatform.iOS
                  ? (24 * dpr + 1) / dpr
                  : null,
              children: [
                Txt('›', color: p.textSecondary, size: 22, lineHeight: 24),
              ],
            ),
          ),
        ],
      ),
      onTap: onPress,
      label: '$label, ›',
    );
  }
}

// ─── Habit detail ───────────────────────────────────────────────────────────

class HabitDetailScreen extends StatelessWidget {
  const HabitDetailScreen({super.key, required this.store, required this.id});
  final Store store;
  final String id;
  @override
  Widget build(BuildContext context) {
    final p = pal(context);
    final h = store.habit(id);
    if (h == null) {
      return const PageShell(
        title: null,
        child: PageScroll(
          children: [
            NoticeCard(
              '🔍',
              'Habit not found',
              'It may have been deleted. Go back to see your habits.',
            ),
          ],
        ),
      );
    }
    final log = store.log(id);
    final today = store.today;
    final accent = parseColor(h.color);
    final freq = h.frequency;
    final stats = getStats(h, log, today);
    final reminders = h.remindersOn
        ? '${h.times.map((t) => formatTime(t.$1, t.$2)).join(', ')} · $freq'
        : 'Off';
    return PageShell(
      title: null,
      right: tap(
        RNView(
          height: 36,
          justify: RNJustify.center,
          padding: const EdgeInsets.symmetric(horizontal: Spacing.three),
          decoration: BoxDecoration(
            color: withAlpha(accent, alphaSoft),
            borderRadius: BorderRadius.circular(18),
          ),
          children: [Txt('Edit', variant: Ty.bodyStrong, color: accent)],
        ),
        onTap: () => Navigator.of(context).pushNamed('/edit/${h.id}'),
        label: 'Edit',
      ),
      child: PageScroll(
        children: [
          RNView(
            align: RNAlign.center,
            gap: Spacing.two,
            padding: const EdgeInsets.symmetric(vertical: Spacing.two),
            children: [
              IconBubble(h.icon, accent, size: 84),
              Txt(h.name, variant: Ty.title, align: TextAlign.center),
              if (h.description.isNotEmpty)
                Txt(
                  h.description,
                  color: p.textSecondary,
                  align: TextAlign.center,
                  weight: 400,
                ),
            ],
          ),
          Card(
            spacing: Spacing.two,
            children: [
              InfoRow('Frequency', freq),
              InfoRow('Reminders', reminders),
            ],
          ),
          RNView(
            row: true,
            align: RNAlign.center,
            gap: Spacing.two,
            children: [
              StatTile('${stats.current}', 'Streak 🔥', accent),
              StatTile('${stats.best}', 'Best', accent),
              StatTile('${(stats.rate * 100).round()}%', 'Success', accent),
            ],
          ),
          WeeklyBars(buckets: weeklyRates(h, log, today, 8), color: accent),
          HistoryCalendar(
            habit: h,
            log: log,
            today: today,
            onToggleDay: (key, state) {
              if (state != DayState.done) {
                store.setStatus(h.id, key, 'done');
              } else {
                store.setStatus(h.id, key, key == today ? null : 'missed');
              }
            },
          ),
        ],
      ),
    );
  }
}

class InfoRow extends StatelessWidget {
  const InfoRow(this.label, this.value, {super.key});
  final String label, value;
  @override
  Widget build(BuildContext context) => RNView(
    row: true,
    justify: RNJustify.spaceBetween,
    gap: Spacing.three,
    children: [
      Txt(label, color: pal(context).textSecondary),
      Txt(value, align: TextAlign.end, maxLines: 2, shrink: true),
    ],
  );
}

class StatTile extends StatelessWidget {
  const StatTile(this.value, this.label, this.color, {super.key});
  final String value, label;
  final Color color;
  @override
  Widget build(BuildContext context) => Card(
    flex: 1,
    padding: const EdgeInsets.symmetric(
      horizontal: Spacing.two,
      vertical: Spacing.three,
    ),
    cross: RNAlign.center,
    justify: RNJustify.center,
    children: [
      Txt(value, variant: Ty.stat, color: color),
      Txt(
        label,
        variant: Ty.caption,
        color: pal(context).textSecondary,
        margin: const EdgeInsets.only(top: 2),
      ),
    ],
  );
}

const _barHeight = 120.0;
const _cell = 38.0;

class WeeklyBars extends StatelessWidget {
  const WeeklyBars({super.key, required this.buckets, required this.color});
  final List<WeekBucket> buckets;
  final Color color;
  @override
  Widget build(BuildContext context) {
    final p = pal(context);
    return Card(
      children: [
        const SectionLabel('Weekly completion'),
        RNView(
          row: true,
          justify: RNJustify.spaceBetween,
          align: RNAlign.end,
          children: [
            for (final b in buckets)
              RNView(
                flex: 1,
                align: RNAlign.center,
                gap: 6,
                children: [
                  Txt(
                    b.rate == null ? '–' : '${(b.rate! * 100).round()}',
                    variant: Ty.micro,
                    color: p.textSecondary,
                  ),
                  RNView(
                    width: 18,
                    height: _barHeight,
                    justify: RNJustify.end,
                    decoration: BoxDecoration(
                      color: withAlpha(color, alphaSoft),
                      borderRadius: BorderRadius.circular(9),
                    ),
                    children: [
                      RNView(
                        widthFraction: 1,
                        height: (b.rate ?? 0) == 0
                            ? 0
                            : math.max(_barHeight * b.rate!, 14),
                        decoration: BoxDecoration(
                          color: color,
                          borderRadius: BorderRadius.circular(9),
                        ),
                      ),
                    ],
                  ),
                  Txt(
                    '${b.start.day}/${b.start.month}',
                    variant: Ty.micro,
                    color: p.textMuted,
                  ),
                ],
              ),
          ],
        ),
      ],
    );
  }
}

class HistoryCalendar extends StatefulWidget {
  const HistoryCalendar({
    super.key,
    required this.habit,
    required this.log,
    required this.today,
    required this.onToggleDay,
  });
  final Habit habit;
  final HabitLog log;
  final String today;
  final void Function(String key, DayState state) onToggleDay;
  @override
  State<HistoryCalendar> createState() => _HistoryCalendarState();
}

class _HistoryCalendarState extends State<HistoryCalendar> {
  late DateTime month = DateTime(DateTime.now().year, DateTime.now().month, 1);
  @override
  Widget build(BuildContext context) {
    final p = pal(context);
    final h = widget.habit;
    final accent = parseColor(h.color);
    final last = DateTime(month.year, month.month + 1, 0);
    final weeks = <List<DateTime>>[];
    for (var w = startOfWeek(month); !w.isAfter(last); w = addDays(w, 7)) {
      weeks.add([for (var i = 0; i < 7; i++) addDays(w, i)]);
    }
    return Card(
      children: [
        RNView(
          row: true,
          justify: RNJustify.spaceBetween,
          align: RNAlign.center,
          margin: const EdgeInsets.only(bottom: Spacing.three),
          children: [
            RoundButton(
              '‹',
              () => setState(
                () => month = DateTime(month.year, month.month - 1, 1),
              ),
              description: 'Previous month',
              size: 34,
              background: p.backgroundSelected,
              disabled: dateKey(month).compareTo(h.createdAt) <= 0,
            ),
            Txt(
              '${months[month.month - 1]} ${month.year}',
              variant: Ty.heading,
            ),
            RoundButton(
              '›',
              () => setState(
                () => month = DateTime(month.year, month.month + 1, 1),
              ),
              description: 'Next month',
              size: 34,
              background: p.backgroundSelected,
              disabled: dateKey(addDays(last, 1)).compareTo(widget.today) > 0,
            ),
          ],
        ),
        RNView(
          row: true,
          justify: RNJustify.spaceBetween,
          margin: const EdgeInsets.only(bottom: 6),
          children: [
            for (final d in weekOrder)
              Txt(
                weekdayLetter[d],
                variant: Ty.caption,
                color: p.textMuted,
                align: TextAlign.center,
                width: _cell,
              ),
          ],
        ),
        RNView(
          children: [
            for (final week in weeks)
              RNView(
                row: true,
                justify: RNJustify.spaceBetween,
                margin: const EdgeInsets.only(bottom: 6),
                children: [
                  for (final day in week)
                    if (day.month != month.month)
                      const RNView(width: _cell, height: _cell)
                    else
                      Builder(
                        builder: (_) {
                          final key = dateKey(day);
                          final state = dayState(
                            h,
                            widget.log,
                            key,
                            widget.today,
                          );
                          final (fill, text, border) = dayColors(
                            state,
                            accent,
                            p,
                          );
                          return tap(
                            RNCircle(
                              size: _cell,
                              color: fill,
                              border: border,
                              borderWidth: 2,
                              child: Txt(
                                '${day.day}',
                                variant: Ty.label,
                                color: text,
                                weight: key == widget.today ? 900 : null,
                              ),
                            ),
                            onTap: () => widget.onToggleDay(key, state),
                            label: '${day.day}',
                            enabled:
                                state != DayState.future &&
                                state != DayState.before,
                          );
                        },
                      ),
                ],
              ),
          ],
        ),
        RNView(
          row: true,
          wrap: true,
          align: RNAlign.center,
          gap: Spacing.three,
          margin: const EdgeInsets.only(top: Spacing.two),
          children: [
            Legend(accent, 'Done'),
            Legend(withAlpha(p.danger, alphaMedium), 'Not done'),
            Legend(p.backgroundSelected, 'Rest day'),
          ],
        ),
        Txt(
          'Unchecked days are saved as “not done”. Tap a day to change it.',
          variant: Ty.caption,
          color: p.textMuted,
          weight: 400,
          margin: const EdgeInsets.only(top: Spacing.two),
        ),
      ],
    );
  }
}

class Legend extends StatelessWidget {
  const Legend(this.color, this.label, {super.key});
  final Color color;
  final String label;
  @override
  Widget build(BuildContext context) => RNView(
    row: true,
    align: RNAlign.center,
    gap: 6,
    children: [
      RNCircle(size: 10, color: color),
      Txt(label, variant: Ty.caption, color: pal(context).textSecondary),
    ],
  );
}

class NoticeCard extends StatelessWidget {
  const NoticeCard(this.icon, this.title, this.message, {super.key});
  final String icon, title, message;
  @override
  Widget build(BuildContext context) {
    final p = pal(context);
    return Card(
      background: withAlpha(p.danger, alphaSoft),
      spacing: Spacing.one,
      children: [
        Txt('$icon $title', variant: Ty.heading),
        Txt(message, variant: Ty.note, color: p.textSecondary, weight: 400),
      ],
    );
  }
}

// ─── New / edit habit ───────────────────────────────────────────────────────

class HabitEditorScreen extends StatefulWidget {
  const HabitEditorScreen({super.key, required this.store, this.id});
  final Store store;
  final String? id;
  @override
  State<HabitEditorScreen> createState() => _HabitEditorScreenState();
}

class _HabitEditorScreenState extends State<HabitEditorScreen> {
  late final Habit? habit = widget.id == null
      ? null
      : widget.store.habit(widget.id!);
  late final TextEditingController name = TextEditingController(
    text: habit?.name ?? '',
  );
  late final TextEditingController description = TextEditingController(
    text: habit?.description ?? '',
  );
  late String icon = habit?.icon ?? habitIcons[0];
  late String colorHex = habit?.color ?? habitColors[0];
  late bool weekly = habit?.days != null;
  late List<int> weekDays = habit?.days ?? [1, 2, 3, 4, 5];
  late bool remindersOn = habit?.remindersOn ?? false;
  late List<(int, int)> times = habit?.times ?? [(9, 0)];
  bool confirmDelete = false;

  @override
  void dispose() {
    name.dispose();
    description.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final p = pal(context);
    if (widget.id != null && habit == null) {
      return const PageShell(
        title: 'Edit habit',
        child: PageScroll(
          children: [
            NoticeCard(
              '🔍',
              'Habit not found',
              'It may have been deleted. Go back to see your habits.',
            ),
          ],
        ),
      );
    }
    final color = parseColor(colorHex);
    final valid =
        name.text.trim().isNotEmpty && (!weekly || weekDays.isNotEmpty);
    return PageShell(
      title: habit == null ? 'New habit' : 'Edit habit',
      child: PageScroll(
        children: [
          RNView(
            align: RNAlign.center,
            padding: const EdgeInsets.symmetric(vertical: Spacing.two),
            children: [IconBubble(icon, color, size: 88)],
          ),
          Card(
            children: [
              const SectionLabel('Name'),
              Field(
                controller: name,
                placeholder: 'e.g. Drink water',
                margin: const EdgeInsets.only(bottom: Spacing.three),
                onChanged: () => setState(() {}),
              ),
              const SectionLabel('Short description'),
              Field(
                controller: description,
                placeholder: 'e.g. 8 glasses a day',
                onChanged: () => setState(() {}),
              ),
            ],
          ),
          Card(
            children: [
              const SectionLabel('Icon'),
              RNView(
                row: true,
                wrap: true,
                gap: Spacing.two,
                margin: const EdgeInsets.only(bottom: Spacing.three),
                children: [
                  for (final i in habitIcons)
                    tap(
                      RNCircle(
                        size: 44,
                        color: i == icon
                            ? withAlpha(color, alphaMedium)
                            : p.backgroundSelected,
                        border: i == icon ? color : const Color(0x00000000),
                        borderWidth: 2,
                        // iOS: RN draws these 22 pt emoji one device pixel left of where the centring puts them (calibrated on the
                        // original, iPhone 16 3x iOS 26.5; same finding as `rnEmojiOffset` in the SwiftUI port)
                        child: iosNudge(context, -1, Txt(i, size: 22, weight: 400)),
                      ),
                      onTap: () => setState(() => icon = i),
                      label: i,
                    ),
                ],
              ),
              const SectionLabel('Color'),
              RNView(
                row: true,
                wrap: true,
                gap: Spacing.two,
                children: [
                  for (final c in habitColors)
                    tap(
                      RNCircle(
                        size: 40,
                        border: c == colorHex
                            ? parseColor(c)
                            : const Color(0x00000000),
                        borderWidth: 2,
                        child: RNCircle(size: 28, color: parseColor(c)),
                      ),
                      onTap: () => setState(() => colorHex = c),
                      label: 'Color $c',
                    ),
                ],
              ),
            ],
          ),
          Card(
            children: [
              const SectionLabel('Frequency'),
              Segmented<bool>(
                options: const [(false, 'Every day'), (true, 'Specific days')],
                value: weekly,
                onChange: (v) => setState(() => weekly = v),
                color: color,
              ),
              if (weekly)
                RNView(
                  gap: Spacing.two,
                  padding: const EdgeInsets.only(top: Spacing.two),
                  children: [
                    WeekdayPicker(
                      value: weekDays,
                      onChange: (v) => setState(() => weekDays = v),
                      color: color,
                    ),
                    Txt(
                      describeDays(weekDays),
                      variant: Ty.note,
                      color: p.textSecondary,
                    ),
                  ],
                ),
            ],
          ),
          Card(
            children: [
              RNView(
                row: true,
                align: RNAlign.center,
                gap: Spacing.three,
                children: [
                  RNView(
                    flex: 1,
                    children: [
                      const Txt('Reminders', variant: Ty.button),
                      Txt(
                        'Get a notification to keep you on track',
                        variant: Ty.note,
                        color: p.textSecondary,
                      ),
                    ],
                  ),
                  RNSwitch(
                    checked: remindersOn,
                    onChange: (v) => setState(() => remindersOn = v),
                    trackColor: color,
                  ),
                ],
              ),
              if (remindersOn)
                RNView(
                  gap: Spacing.two,
                  padding: const EdgeInsets.only(top: Spacing.three),
                  children: [
                    const SectionLabel('Time'),
                    for (final t in times)
                      RNView(
                        height: 48,
                        justify: RNJustify.center,
                        padding: const EdgeInsets.symmetric(
                          horizontal: cardPadding,
                        ),
                        decoration: BoxDecoration(
                          color: p.backgroundSelected,
                          borderRadius: BorderRadius.circular(24),
                        ),
                        children: [
                          Txt(formatTime(t.$1, t.$2), variant: Ty.button),
                        ],
                      ),
                    Txt(
                      'Reminds you on your habit days · ${describeDays(weekly ? weekDays : allDays)}',
                      variant: Ty.note,
                      color: p.textSecondary,
                    ),
                  ],
                ),
            ],
          ),
          PrimaryButton(
            habit == null ? 'Create habit' : 'Save changes',
            () {
              widget.store.saveHabit(
                habit,
                name.text.trim(),
                description.text.trim(),
                icon,
                colorHex,
                weekly ? weekDays : null,
                remindersOn,
                times,
              );
              Navigator.of(context).maybePop();
            },
            color: color,
            disabled: !valid,
          ),
          if (habit != null)
            PrimaryButton(
              confirmDelete ? 'Tap again to delete forever' : 'Delete habit',
              () {
                if (!confirmDelete) {
                  setState(() => confirmDelete = true);
                } else {
                  widget.store.delete(habit!.id);
                  Navigator.of(context)
                      .popUntil((r) => r.settings.name == '/' || r.isFirst);
                }
              },
              color: p.danger,
              solid: false,
            ),
        ],
      ),
    );
  }
}

class Field extends StatefulWidget {
  const Field({
    super.key,
    required this.controller,
    required this.placeholder,
    required this.onChanged,
    this.margin,
  });
  final TextEditingController controller;
  final String placeholder;
  final VoidCallback onChanged;
  final EdgeInsets? margin;
  @override
  State<Field> createState() => _FieldState();
}

bool _tkValue(TextEditingController c, FocusNode f) =>
    defaultTargetPlatform == TargetPlatform.iOS && !f.hasFocus && c.text.isNotEmpty;

class _FieldState extends State<Field> {
  final focus = FocusNode();
  @override
  void dispose() {
    focus.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final p = pal(context);
    final dpr = MediaQuery.devicePixelRatioOf(context);
    final c = widget.controller;
    return Semantics(
      container: true,
      textField: true,
      // uiautomator (and so the original's element list) reports an empty EditText's hint as its text
      value: c.text.isEmpty ? widget.placeholder : c.text,
      excludeSemantics: true,
      child: RNView(
        height: 48,
        margin: widget.margin,
        justify: RNJustify.center,
        padding: const EdgeInsets.symmetric(horizontal: cardPadding),
        decoration: BoxDecoration(
          color: p.backgroundSelected,
          borderRadius: BorderRadius.circular(24),
        ),
        children: [
          // the EditText and its hint share one spot: not part of the RN tree, so a plain stack
          Stack(
            alignment: Alignment.centerLeft,
            children: [
              ListenableBuilder(
                listenable: c,
                builder: (_, _) => c.text.isEmpty
                    ? Txt(
                        widget.placeholder,
                        color: p.textMuted,
                        size: 16,
                        weight: 400,
                      )
                    : const SizedBox(),
              ),
              // iOS: while the field is not being edited its value is drawn by RNText (TextKit, as the original's UITextField
              // draws it); EditableText stays underneath for the input and the caret
              ListenableBuilder(
                listenable: Listenable.merge([c, focus]),
                builder: (_, _) => _tkValue(c, focus)
                    ? Txt(c.text, color: p.text, size: 16, weight: 400)
                    : const SizedBox(),
              ),
              ListenableBuilder(
                listenable: focus,
                builder: (_, _) => EditableText(
                  controller: c,
                  focusNode: focus,
                  style: TextStyle(
                    color: _tkValue(c, focus) ? const Color(0x00000000) : p.text,
                    fontSize: (16 * dpr).ceil() / dpr,
                  ),
                  cursorColor: p.tint,
                  backgroundCursorColor: p.textMuted,
                  maxLines: 1,
                  onChanged: (_) => widget.onChanged(),
                ),
              ),
            ],
          ),
        ],
      ),
    );
  }
}
