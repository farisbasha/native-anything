// Port of src/pages/Session.jsx: the start screen (program days, quick templates, build your own with the "Add exercise"
// picker dialog), the live session (sets, rest timer) and the summary. At the phone width .grid.three is one column,
// .set-row is 44 1fr 1fr 44 and .sh-stats has a gap of 14 (max-width: 600px).
import { useEffect, useState } from 'react';
import { Alert, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { router } from 'expo-router';
import { Check, Flag, Plus, Search, Timer, Trash2, Trophy, X } from 'lucide-react-native';
import { e1rm, sessionVolume, useStore, type Session as Done } from '../lib/store';
import { useToast } from '../lib/toast';
import { EXERCISES, PROGRAMS, ex } from '../lib/data';
import { BUTTON_FONT, SMALLER, font, mix, useT } from '../lib/theme';
import { inNum, weekdayTime } from '../lib/format';
import { Btn, Card, Chip, Field, Gradient, Grid, H1, H2, H3, IconButton, Modal, Muted, Page, Portal, Ring, Row } from '../components/ui';

const fmt = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
const QUICK = [
  { name: 'Quick upper body', icon: '💪', list: ['push-ups', 'lat-pulldown', 'lateral-raise', 'hammer-curl', 'tricep-pushdown'] },
  { name: 'Leg day blast', icon: '🦵', list: ['back-squat', 'walking-lunges', 'leg-curl', 'standing-calf-raise'] },
  { name: '20-min HIIT', icon: '⚡', list: ['burpees', 'mountain-climbers', 'jump-rope', 'kettlebell-swing'] },
];

/**
 * A <button> whose class sets only `font-family: inherit` keeps the UA's 13.3333 px and `line-height: normal`; its
 * <small> is `font-size: smaller` (.start-card, .pick, .hist-row).
 */
const btnText = (weight: 400 | 700 = 400) => font(BUTTON_FONT, weight, 0);
const btnSmall = () => font(BUTTON_FONT * SMALLER, 400, 0);

function ExercisePicker({ onPick, exclude = [] }: { onPick: (id: string) => void; exclude?: string[] }) {
  const t = useT();
  const [q, setQ] = useState('');
  const list = EXERCISES.filter((e) => !exclude.includes(e.id) && `${e.name} ${e.muscle} ${e.equip}`.toLowerCase().includes(q.toLowerCase()));
  return (
    <View style={{ gap: 8 }}>
      {/* autoFocus is not set: on Android it opens the soft keyboard over the dialog (PORT-LOG) */}
      <Field value={q} onChangeText={setQ} placeholder="Search exercise or muscle" icon={Search} />
      {/* .pick-list: max-height 360, scrolls, a column with gap 4 */}
      <ScrollView style={{ maxHeight: 360 }} contentContainerStyle={{ gap: 4 }} nestedScrollEnabled keyboardShouldPersistTaps="handled">
        {list.map((e) => (
          <Pressable
            key={e.id}
            accessibilityRole="button"
            accessibilityLabel={`${e.name} ${e.muscle} · ${e.equip}`}
            onPress={() => onPick(e.id)}
            style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 10, paddingHorizontal: 12, borderRadius: 10, backgroundColor: t.surface2 }}
          >
            <Text style={[btnText(700), { color: t.text }]}>{e.name}</Text>
            <Text style={[btnSmall(), { color: t.muted }]}>
              {e.muscle} · {e.equip}
            </Text>
          </Pressable>
        ))}
      </ScrollView>
    </View>
  );
}

/** button.card.start-card: a card row, gap 12, centred; .sc-icon 48 x 48, radius 14, 24 px. */
function StartCard({ icon, grad, title, sub, onPress }: { icon: string; grad?: [string, string]; title: string; sub: string; onPress: () => void }) {
  const t = useT();
  const box = { width: 48, height: 48, borderRadius: 14, alignItems: 'center' as const, justifyContent: 'center' as const };
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${icon} ${title} ${sub}`}
      onPress={onPress}
      style={{ flexDirection: 'row', gap: 12, alignItems: 'center', backgroundColor: t.surface, borderWidth: 1, borderColor: t.border, borderRadius: t.radius, padding: t.pad }}
    >
      {grad ? (
        <Gradient colors={grad} style={box}>
          <Text style={[font(24, 400, 0), { color: t.text }]}>{icon}</Text>
        </Gradient>
      ) : (
        <View style={[box, { backgroundColor: t.accentSoft }]}>
          <Text style={[font(24, 400, 0), { color: t.text }]}>{icon}</Text>
        </View>
      )}
      <View style={{ flexShrink: 1 }}>
        <Text style={[btnText(700), { color: t.text }]}>{title}</Text>
        <Text style={[btnSmall(), { color: t.muted }]}>{sub}</Text>
      </View>
    </Pressable>
  );
}

function Start() {
  const t = useT();
  const s = useStore();
  const [custom, setCustom] = useState<string[]>([]);
  const [picking, setPicking] = useState(false);
  return (
    <Page>
      <View>
        <H1>Start a workout</H1>
        <Muted>Pick a program day, a quick template or build your own.</Muted>
      </View>
      <H3>From your programs</H3>
      {/* .grid.three: repeat(auto-fit, minmax(260px, 1fr)) */}
      <Grid min={260} gap={t.gap} fit>
        {PROGRAMS.flatMap((p) => p.days.map((d) => ({ p, d })))
          .slice(0, 9)
          .map(({ p, d }) => (
            <StartCard key={p.id + d.name} icon={p.icon} grad={p.grad} title={d.name} sub={`${p.name} · ${d.list.length} exercises`} onPress={() => s.startSession(`${d.name} day`, d.list)} />
          ))}
      </Grid>
      <H3>Quick templates</H3>
      <Grid min={260} gap={t.gap} fit>
        {QUICK.map((q) => (
          <StartCard key={q.name} icon={q.icon} title={q.name} sub={q.list.map((id) => ex(id)!.name).join(' · ')} onPress={() => s.startSession(q.name, q.list)} />
        ))}
      </Grid>
      <Card>
        <Row between>
          <H3>Build your own</H3>
          <Btn kind="soft" sm icon={Plus} label="Add exercise" onPress={() => setPicking(true)} />
        </Row>
        <Row>
          {custom.map((id) => (
            <View key={id} style={{ flexDirection: 'row', alignItems: 'center', gap: 4, borderWidth: 1, borderColor: t.border, backgroundColor: t.surface, paddingVertical: 7, paddingHorizontal: 14, borderRadius: 999 }}>
              <Text style={[font(14.08, 600), { color: t.text }]}>{ex(id)!.name} </Text>
              <Pressable accessibilityRole="button" accessibilityLabel="" onPress={() => setCustom(custom.filter((x) => x !== id))}>
                <X size={12} color={t.text} />
              </Pressable>
            </View>
          ))}
        </Row>
        {custom.length > 0 ? (
          <Btn kind="primary" style={{ marginTop: 18 }} label={`Start custom workout (${custom.length})`} onPress={() => s.startSession('Custom workout', custom)} />
        ) : null}
      </Card>
      <Modal open={picking} onClose={() => setPicking(false)} title="Add exercise">
        <ExercisePicker
          exclude={custom}
          onPick={(id) => {
            setCustom([...custom, id]);
            setPicking(false);
          }}
        />
      </Modal>
    </Page>
  );
}

function Summary({ summary, onDone }: { summary: Done; onDone: () => void }) {
  const t = useT();
  const mini = (value: string, label: string) => (
    <Card style={{ alignItems: 'center' }}>
      <Text style={[font(24, 700), { color: t.text, textAlign: 'center' }]}>{value}</Text>
      <Text style={[font(12.5), { color: t.muted, textAlign: 'center' }]}>{label}</Text>
    </Card>
  );
  return (
    <Page>
      <Card style={{ gap: 18 }}>
        <View style={{ alignItems: 'center' }}>
          <Text style={[font(80), { color: t.text, textAlign: 'center' }]}>🏆</Text>
          <H1 style={{ textAlign: 'center' }}>Workout complete!</H1>
          <Muted style={{ textAlign: 'center' }}>
            {summary.name} · {weekdayTime(summary.date)}
          </Muted>
        </View>
        <Grid min={200} gap={t.gap} fit>
          {mini(`${summary.duration} min`, 'Duration')}
          {mini(`${inNum(sessionVolume(summary))} kg`, 'Volume')}
          {mini(String(summary.entries.reduce((n, e) => n + e.sets.length, 0)), 'Sets')}
          {mini(String(summary.kcal), 'kcal')}
        </Grid>
        {summary.newPRs && summary.newPRs.length > 0 ? (
          <Gradient angle={90} colors={['#fbbf24', '#f59e0b']} style={{ flexDirection: 'row', gap: 8, alignItems: 'center', justifyContent: 'center', padding: 12, borderRadius: t.radius }}>
            <Trophy size={18} color="#3b2a00" />
            <Text style={[font(15, 700), { color: '#3b2a00', flexShrink: 1 }]}>New personal records: {summary.newPRs.map((id) => ex(id)?.name).join(', ')}</Text>
          </Gradient>
        ) : null}
        <Row style={{ justifyContent: 'center' }}>
          <Btn link kind="primary" label="View history" onPress={() => router.navigate('/history')} />
          <Btn kind="ghost" label="Done" onPress={onDone} />
        </Row>
      </Card>
    </Page>
  );
}

export default function Session() {
  const t = useT();
  const s = useStore();
  const toast = useToast();
  const [now, setNow] = useState(Date.now());
  const [rest, setRest] = useState<number | null>(null);
  const [restLen, setRestLen] = useState(90);
  const [adding, setAdding] = useState(false);
  const [summary, setSummary] = useState<Done | null>(null);

  useEffect(() => {
    const tm = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(tm);
  }, []);
  useEffect(() => {
    if (rest == null) return;
    if (rest <= 0) {
      setRest(null);
      toast('Rest over — next set! 💥', 'info');
      return;
    }
    const tm = setTimeout(() => setRest(rest - 1), 1000);
    return () => clearTimeout(tm);
  }, [rest, toast]);

  const a = s.active;
  if (summary) return <Summary summary={summary} onDone={() => setSummary(null)} />;
  if (!a) return <Start />;

  const elapsed = Math.floor((now - a.startedAt) / 1000);
  const setsDone = a.entries.reduce((n, e) => n + e.sets.filter((x) => x.done).length, 0);
  const setsTotal = a.entries.reduce((n, e) => n + e.sets.length, 0);
  const vol = sessionVolume(a);
  const upd = (ei: number, si: number, patch: object) =>
    s.updateActive((x) => ({ ...x, entries: x.entries.map((e, i) => (i === ei ? { ...e, sets: e.sets.map((st, j) => (j === si ? { ...st, ...patch } : st)) } : e)) }));
  const shStat = (label: string, value: string) => (
    <View>
      <Text style={[font(12), { color: t.muted }]}>{label}</Text>
      <Text style={[font(20.8, 700), { color: t.text, fontVariant: ['tabular-nums'] }]}>{value}</Text>
    </View>
  );
  const numInput = (value: number | undefined, onChange: (v: number) => void, disabled = false, placeholder?: string) => (
    <TextInput
      value={disabled ? '' : String(value ?? '')}
      onChangeText={(v) => onChange(+v)}
      editable={!disabled}
      keyboardType="decimal-pad"
      placeholder={placeholder}
      placeholderTextColor="#757575"
      style={[font(15), { flex: 1, minWidth: 0, textAlign: 'center', padding: 8, color: t.text, backgroundColor: t.surface2, borderWidth: 1, borderColor: t.border, borderRadius: t.radius * 0.7, opacity: disabled ? 0.6 : 1 }]}
    />
  );

  return (
    <Page>
      <Card style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 16 }}>
        <View>
          <Text style={[font(12.5), { color: t.muted }]}>In progress</Text>
          <H2 style={{ marginBottom: 0 }}>{a.name}</H2>
        </View>
        <View style={{ flexDirection: 'row', gap: 14 }}>
          {shStat('Time', fmt(elapsed))}
          {shStat('Sets', `${setsDone}/${setsTotal}`)}
          {shStat('Volume', `${inNum(vol)} kg`)}
        </View>
        <Row>
          <Btn
            kind="ghost"
            icon={Trash2}
            label="Discard"
            onPress={() => Alert.alert('', 'Discard this workout?', [{ text: 'Cancel', style: 'cancel' }, { text: 'OK', onPress: () => s.discardActive() }])}
          />
          <Btn
            kind="primary"
            icon={Flag}
            label="Finish"
            disabled={!setsDone}
            onPress={() => {
              const d = s.finishActive();
              setSummary(d);
            }}
          />
        </Row>
      </Card>
      <View style={{ height: 6, borderRadius: 999, backgroundColor: t.surface2, overflow: 'hidden' }}>
        <Gradient angle={90} colors={[t.accent, t.accent2]} style={{ height: '100%', width: `${(setsDone / Math.max(1, setsTotal)) * 100}%` }} />
      </View>
      <View style={{ gap: 12 }}>
        {a.entries.map((e, ei) => {
          const x = ex(e.exId)!;
          const pr = s.prs[e.exId];
          return (
            <Card key={e.exId + ei} style={{ gap: 10 }}>
              <Row between style={{ flexWrap: 'nowrap' }}>
                <View style={{ flexShrink: 1 }}>
                  <Text style={[font(15, 700), { color: t.text }]}>{x.name}</Text>
                  <Text style={[font(13.6), { color: t.muted }]}>
                    {x.muscle} · {x.equip}
                    {pr ? ` · PR ${pr.w} kg × ${pr.r} (e1RM ${Math.round(pr.e1rm)} kg)` : ''}
                  </Text>
                </View>
                <IconButton onPress={() => s.updateActive((y) => ({ ...y, entries: y.entries.filter((_, i) => i !== ei) }))}>
                  <X size={16} color={t.text} />
                </IconButton>
              </Row>
              <View style={{ gap: 6 }}>
                <View style={{ flexDirection: 'row', gap: 10, alignItems: 'center', padding: 6 }}>
                  {['Set', x.type === 'time' ? 'Seconds' : 'kg', x.type === 'time' ? '' : 'Reps', ''].map((h, i) => (
                    <Text key={i} style={[font(12, 700), { color: t.muted, textTransform: 'uppercase' }, i === 0 || i === 3 ? { width: 44 } : { flex: 1 }]}>
                      {h}
                    </Text>
                  ))}
                </View>
                {e.sets.map((st, si) => {
                  const isPR = st.done && st.w && e1rm(st.w, st.r) > (pr?.e1rm || 0);
                  return (
                    <View key={si} style={{ flexDirection: 'row', gap: 10, alignItems: 'center', padding: 6, borderRadius: 10, backgroundColor: st.done ? mix(t.good, 12, 'transparent') : 'transparent' }}>
                      <View style={{ width: 44, flexDirection: 'row', gap: 6, alignItems: 'center' }}>
                        <Text style={[font(15, 800), { color: t.text }]}>{si + 1}</Text>
                        {isPR ? (
                          <View style={{ backgroundColor: '#f59e0b', paddingVertical: 1, paddingHorizontal: 5, borderRadius: 5 }}>
                            <Text style={[font(10.4), { color: '#ffffff' }]}>PR</Text>
                          </View>
                        ) : null}
                      </View>
                      {x.type === 'time' ? numInput(st.sec, (v) => upd(ei, si, { sec: v })) : numInput(st.w, (v) => upd(ei, si, { w: v }), x.type === 'reps', 'BW')}
                      {x.type === 'time' ? <View style={{ flex: 1 }} /> : numInput(st.r, (v) => upd(ei, si, { r: v }))}
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel="Complete set"
                        onPress={() => {
                          upd(ei, si, { done: !st.done });
                          if (!st.done) setRest(restLen);
                        }}
                        style={{ width: 40, height: 40, borderRadius: 10, borderWidth: 2, borderColor: st.done ? t.good : t.border, backgroundColor: st.done ? t.good : t.surface2, alignItems: 'center', justifyContent: 'center', marginRight: 4 }}
                      >
                        <Check size={16} color={st.done ? '#ffffff' : t.muted} />
                      </Pressable>
                    </View>
                  );
                })}
              </View>
              <Btn
                kind="ghost"
                sm
                icon={Plus}
                label="Add set"
                onPress={() => s.updateActive((y) => ({ ...y, entries: y.entries.map((en, i) => (i === ei ? { ...en, sets: [...en.sets, { ...en.sets[en.sets.length - 1], done: false }] } : en)) }))}
              />
            </Card>
          );
        })}
      </View>
      <Btn kind="soft" block icon={Plus} label="Add exercise" onPress={() => setAdding(true)} />
      <Row style={{ gap: 6 }}>
        <Timer size={14} color={t.muted} />
        <Text style={[font(13.6), { color: t.muted }]}>Rest timer:</Text>
        {[60, 90, 120, 180].map((r) => (
          <Chip key={r} small label={`${r}s`} active={restLen === r} onPress={() => setRestLen(r)} />
        ))}
      </Row>
      {rest != null ? (
        <Portal>
          <View style={{ position: 'absolute', right: 24, bottom: 24, zIndex: 80, elevation: 24, backgroundColor: t.surface, borderWidth: 1, borderColor: t.border, borderRadius: t.radius * 1.3, padding: 18, alignItems: 'center', gap: 12 }}>
            <Ring value={rest} max={restLen} label={fmt(rest)} sub="rest" size={150} stroke={12} />
            <Row>
              <Btn kind="ghost" sm label="−15s" onPress={() => setRest(Math.max(1, rest - 15))} />
              <Btn kind="ghost" sm label="+15s" onPress={() => setRest(rest + 15)} />
              <Btn kind="primary" sm label="Skip" onPress={() => setRest(null)} />
            </Row>
          </View>
        </Portal>
      ) : null}
      <Modal open={adding} onClose={() => setAdding(false)} title="Add exercise">
        <ExercisePicker
          exclude={a.entries.map((e) => e.exId)}
          onPick={(id) => {
            s.updateActive((y) => ({ ...y, entries: [...y.entries, { exId: id, sets: [0, 1, 2].map(() => ({ w: s.prs[id]?.w || 20, r: 10, sec: 45, done: false })) }] }));
            setAdding(false);
          }}
        />
      </Modal>
    </Page>
  );
}
