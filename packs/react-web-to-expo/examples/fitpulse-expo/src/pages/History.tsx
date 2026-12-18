// Port of src/pages/History.jsx: the month calendar, the strength chart, the PR table, the recent workouts and the
// workout dialog. At the phone width .grid.two is one column. determinism.07: calendar days from the UTC parts.
import { useState } from 'react';
import { Pressable, Share, Text, View } from 'react-native';
import { ChevronLeft, ChevronRight, Download, Trash2, Trophy } from 'lucide-react-native';
import { dk, e1rm, sessionVolume, useStore } from '../lib/store';
import { ex } from '../lib/data';
import { useToast } from '../lib/toast';
import { BUTTON_FONT, SMALLER, font, useT } from '../lib/theme';
import { dateTime, dayShortMonth, inNum, monthYear, numericDate, shortMonth } from '../lib/format';
import { Badge, Btn, Card, Empty, H1, H3, IconButton, Modal, Muted, Page, PageHead, Row, Select } from '../components/ui';
import { LineChart } from '../components/Charts';
import { AutoTable, type Cell } from '../components/AutoTable';

const btnText = (weight: 400 | 600 | 700 = 400, size = BUTTON_FONT) => font(size, weight, 0);

export default function History() {
  const t = useT();
  const s = useStore();
  const toast = useToast();
  const [month, setMonth] = useState(() => {
    const d = new Date();
    d.setUTCDate(1);
    return d;
  });
  const [open, setOpen] = useState<string | null>(null);
  const prIds = Object.keys(s.prs);
  const [lift, setLift] = useState<string | undefined>(prIds.includes('bench-press') ? 'bench-press' : prIds[0]);
  const days = new Map<string, typeof s.sessions>();
  s.sessions.forEach((x) => days.set(dk(x.date), [...(days.get(dk(x.date)) || []), x]));
  const y = month.getUTCFullYear();
  const m = month.getUTCMonth();
  const first = new Date(month);
  const startPad = (first.getUTCDay() + 6) % 7;
  const nDays = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
  const cells: (Date | null)[] = [...Array(startPad).fill(null), ...Array.from({ length: nDays }, (_, i) => new Date(Date.UTC(y, m, i + 1)))];
  const progress = s.sessions
    .filter((x) => x.entries.some((e) => e.exId === lift))
    .map((x) => {
      const e = x.entries.find((z) => z.exId === lift)!;
      return { d: dayShortMonth(x.date), e1rm: Math.round(Math.max(...e.sets.map((st) => e1rm(st.w, st.r)))), top: Math.max(...e.sets.map((st) => st.w)) };
    });
  const sel = s.sessions.find((x) => x.id === open);

  function exportCsv() {
    const rows: (string | number | undefined)[][] = [['date', 'workout', 'exercise', 'set', 'weight_kg', 'reps']];
    s.sessions.forEach((x) => x.entries.forEach((e) => e.sets.forEach((st, i) => rows.push([dk(x.date), x.name, ex(e.exId)?.name, i + 1, st.w, st.r]))));
    // The web downloads fitpulse-history.csv; a phone has no download folder, so the CSV goes to the share sheet.
    Share.share({ title: 'fitpulse-history.csv', message: rows.map((r) => r.join(',')).join('\n') }).catch(() => {});
    toast('Exported CSV');
  }

  // 7 columns of 1fr with gap 6: one row View per week
  const weeks: (Date | null)[][] = [];
  for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7));
  const th: Cell['style'] = { ...font(12.48, 700, 1.5, 0.04), color: t.muted, textTransform: 'uppercase' };
  const td: Cell['style'] = { ...font(14.4), color: t.text };
  const badge: Cell['style'] = { ...font(12, 700), textTransform: 'capitalize' };

  return (
    <Page>
      <PageHead>
        <View>
          <H1>History & PRs</H1>
          <Muted>
            {s.sessions.length} workouts logged · {inNum(Math.round(s.sessions.reduce((a, x) => a + sessionVolume(x), 0) / 1000))} tonnes lifted
          </Muted>
        </View>
        <Btn kind="soft" icon={Download} label="Export CSV" onPress={exportCsv} />
      </PageHead>
      <View style={{ gap: t.gap }}>
        <Card>
          <Row between>
            <IconButton onPress={() => setMonth(new Date(Date.UTC(y, m - 1, 1)))}>
              <ChevronLeft size={18} color={t.text} />
            </IconButton>
            <H3 style={{ marginBottom: 0 }}>{monthYear(month)}</H3>
            <IconButton onPress={() => setMonth(new Date(Date.UTC(y, m + 1, 1)))}>
              <ChevronRight size={18} color={t.text} />
            </IconButton>
          </Row>
          {/* .cal-grid: repeat(7, 1fr), gap 6, margin-top 14, centred text */}
          <View style={{ gap: 6, marginTop: 14 }}>
            <View style={{ flexDirection: 'row', gap: 6 }}>
              {['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'].map((d) => (
                <Text key={d} style={[font(12, 700), { flex: 1, color: t.muted, textAlign: 'center' }]}>
                  {d}
                </Text>
              ))}
            </View>
            {weeks.map((wk, wi) => (
              <View key={wi} style={{ flexDirection: 'row', gap: 6 }}>
                {Array.from({ length: 7 }, (_, k) => {
                  const d = wk[k];
                  if (!d) return <View key={k} style={{ flex: 1 }} />;
                  const ss = days.get(dk(d)) || [];
                  const isToday = dk(d) === dk();
                  const has = ss.length > 0;
                  return (
                    <Pressable
                      key={k}
                      accessibilityRole="button"
                      accessibilityLabel={String(d.getUTCDate())}
                      onPress={() => ss[0] && setOpen(ss[0].id)}
                      style={{ flex: 1, aspectRatio: 1, borderRadius: 10, borderWidth: 1, borderColor: has ? t.accent : t.border, backgroundColor: has ? t.accent : t.surface2, alignItems: 'center', justifyContent: 'center' }}
                    >
                      {/* .cal-cell.today: outline 2px --text (outside the box, takes no space) */}
                      {isToday ? <View pointerEvents="none" style={{ position: 'absolute', top: -3, left: -3, right: -3, bottom: -3, borderRadius: 12, borderWidth: 2, borderColor: t.text }} /> : null}
                      <Text style={[btnText(600), { color: has ? '#ffffff' : t.text }]}>{d.getUTCDate()}</Text>
                      {has ? <View style={{ position: 'absolute', bottom: 4, left: '50%', marginLeft: -2, width: 4, height: 4, borderRadius: 2, backgroundColor: '#ffffff' }} /> : null}
                    </Pressable>
                  );
                })}
              </View>
            ))}
          </View>
        </Card>
        <Card>
          <Row between>
            <H3>Strength progress</H3>
            <Select width={200} value={lift ?? ''} onChange={(v) => setLift(v)} options={prIds.map((id) => ({ value: id, label: ex(id)?.name ?? id }))} />
          </Row>
          {progress.length ? (
            <LineChart
              height={250}
              labels={progress.map((p) => p.d)}
              pad={5}
              axis={{ muted: t.muted, border: t.border, fontSize: 11, unit: ' kg' }}
              series={[
                { values: progress.map((p) => p.e1rm), color: t.accent, width: 3, dots: true },
                { values: progress.map((p) => p.top), color: '#f59e0b', width: 2, dash: '5 4' },
              ]}
            />
          ) : (
            <Empty icon="📈" title="Log a weighted lift to see progress" />
          )}
        </Card>
      </View>
      <Card>
        <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 6 }}>
          <Trophy size={16} color={t.text} />
          <Text accessibilityRole="header" style={[font(16.8, 700, 1.2, -0.01), { color: t.text }]}>
            {' '}Personal records
          </Text>
        </View>
        {prIds.length ? (
          <AutoTable
            padX={8}
            padY={10}
            border={t.border}
            rows={[
              ['Exercise', 'Best set', 'Est. 1RM', 'Achieved'].map((h) => ({ text: h, style: th })),
              ...Object.entries(s.prs)
                .sort((a, b) => b[1].e1rm - a[1].e1rm)
                .map(([id, p]) => [
                  { text: ex(id)?.name ?? '', style: { ...font(14.4, 700), color: t.text } },
                  { text: `${p.w} kg × ${p.r}`, style: td },
                  { text: `${Math.round(p.e1rm)} kg`, style: badge, extra: 18, render: () => <Badge tone="warn">{Math.round(p.e1rm)} kg</Badge> },
                  { text: numericDate(p.date), style: { ...td, color: t.muted } },
                ]),
            ]}
          />
        ) : (
          <Muted>No PRs yet.</Muted>
        )}
      </Card>
      <Card>
        <H3>Recent workouts</H3>
        {[...s.sessions]
          .reverse()
          .slice(0, 10)
          .map((x) => (
            <Pressable
              key={x.id}
              accessibilityRole="button"
              accessibilityLabel={`${new Date(x.date).getUTCDate()} ${shortMonth(x.date)} ${x.name} ${x.entries.length} exercises · ${x.duration} min · ${x.kcal} kcal ${inNum(sessionVolume(x))} kg${x.newPRs?.length ? ` 🏆 ${x.newPRs.length} PR` : ''}`}
              onPress={() => setOpen(x.id)}
              style={{ flexDirection: 'row', gap: 14, alignItems: 'center', padding: 10, borderBottomWidth: 1, borderStyle: 'dashed', borderColor: t.border, borderRadius: 10 }}
            >
              <View style={{ width: 48, alignItems: 'center', padding: 4, borderRadius: 10, backgroundColor: t.accentSoft }}>
                <Text style={[btnText(700, 19.2), { color: t.accent }]}>{new Date(x.date).getUTCDate()}</Text>
                <Text style={[btnText(400, BUTTON_FONT * SMALLER), { color: t.accent }]}>{shortMonth(x.date)}</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[btnText(700), { color: t.text }]}>{x.name}</Text>
                <Text style={[btnText(400, 13.6), { color: t.muted }]}>
                  {x.entries.length} exercises · {x.duration} min · {x.kcal} kcal
                </Text>
              </View>
              <Text style={[btnText(700), { color: t.text }]}>{inNum(sessionVolume(x))} kg</Text>
              {x.newPRs && x.newPRs.length > 0 ? <Badge tone="warn">🏆 {x.newPRs.length} PR</Badge> : null}
            </Pressable>
          ))}
      </Card>
      <Modal open={!!sel} onClose={() => setOpen(null)} title={sel?.name}>
        {sel ? (
          <View style={{ gap: 8 }}>
            <Muted>
              {dateTime(sel.date)} · {sel.duration} min · {sel.kcal} kcal · {inNum(sessionVolume(sel))} kg
            </Muted>
            {sel.entries.map((e) => (
              <View key={e.exId} style={{ padding: 10, borderRadius: 10, backgroundColor: t.surface2, gap: 6 }}>
                <Text style={[font(15, 700), { color: t.text }]}>{ex(e.exId)?.name}</Text>
                <Row>
                  {e.sets.map((st, i) => (
                    <View key={i} style={{ borderWidth: 1, borderColor: t.border, backgroundColor: t.surface, paddingVertical: 7, paddingHorizontal: 14, borderRadius: 999 }}>
                      <Text style={[font(14.08, 600), { color: t.text }]}>{st.w ? `${st.w}kg × ${st.r}` : st.sec ? `${st.sec}s` : `${st.r} reps`}</Text>
                    </View>
                  ))}
                </Row>
              </View>
            ))}
            <Btn
              kind="danger"
              sm
              block
              icon={Trash2}
              label="Delete workout"
              onPress={() => {
                s.deleteSession(sel.id);
                setOpen(null);
                toast('Workout deleted', 'info');
              }}
            />
          </View>
        ) : null}
      </Modal>
    </Page>
  );
}
