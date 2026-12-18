// Port of src/pages/Exercises.jsx. At the phone width .lib-layout is one column (max-width: 1000px), the map card is not
// sticky, and .ex-grid (minmax(260px, 1fr)) is one column.
import { useEffect, useMemo, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Heart, Play, Search } from 'lucide-react-native';
import { EXERCISES, MUSCLES } from '../lib/data';
import { useStore } from '../lib/store';
import { font, mix, useT } from '../lib/theme';
import BodyMap from '../components/BodyMap';
import { Badge, Btn, Card, Check, Chip, Empty, Field, Gradient, Grid, H1, IconButton, Modal, Muted, Page, Row, Select, type Tone } from '../components/ui';

const EQUIP = ['Barbell', 'Dumbbell', 'Machine', 'Cable', 'Bodyweight', 'Kettlebell'];
const LV: Record<string, Tone> = { Beginner: 'good', Intermediate: 'warn', Advanced: 'bad' };
const ICON: Record<string, string> = { Chest: '🏋️', Back: '🧗', Shoulders: '🙆', Biceps: '💪', Triceps: '🦾', Core: '🧘', Quads: '🦵', Hamstrings: '🏃', Glutes: '🤸', Calves: '🦶', Cardio: '❤️' };

export default function Exercises() {
  const t = useT();
  const s = useStore();
  const params = useLocalSearchParams<{ q?: string }>();
  const [q, setQ] = useState(params.q || '');
  const [muscle, setMuscle] = useState('');
  const [equip, setEquip] = useState('');
  const [favOnly, setFavOnly] = useState(false);
  const [open, setOpen] = useState<string | null>(null);
  useEffect(() => setQ(params.q || ''), [params.q]);

  const heat = useMemo(() => {
    const h: Record<string, number> = {};
    const recent = s.sessions.filter((x) => Date.now() - +new Date(x.date) < 7 * 86400000);
    recent.forEach((x) =>
      x.entries.forEach((e) => {
        const m = EXERCISES.find((z) => z.id === e.exId)?.muscle;
        if (m) h[m] = (h[m] || 0) + e.sets.length;
      }),
    );
    const max = Math.max(1, ...Object.values(h));
    Object.keys(h).forEach((k) => (h[k] = h[k] / max));
    return h;
  }, [s.sessions]);

  const list = EXERCISES.filter((e) => (!muscle || e.muscle === muscle) && (!equip || e.equip === equip) && (!favOnly || s.favs.includes(e.id)) && `${e.name} ${e.muscle}`.toLowerCase().includes(q.toLowerCase()));
  const o = EXERCISES.find((e) => e.id === open);
  const pr = o && s.prs[o.id];

  return (
    <Page>
      <View>
        <H1>Exercise library</H1>
        <Muted>{EXERCISES.length} exercises · tap a muscle on the map to filter. Colour intensity = your training load this week.</Muted>
      </View>
      <View style={{ gap: t.gap }}>
        <Card>
          <BodyMap value={muscle} onChange={setMuscle} heat={heat} />
          {/* .chips.wrap: a wrapping row, gap 8, padding 2 2 8, margin-top 12 */}
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingTop: 2, paddingHorizontal: 2, paddingBottom: 8, marginTop: 12 }}>
            {MUSCLES.map((m) => (
              <Chip key={m} label={`${ICON[m]} ${m}`} active={muscle === m} onPress={() => setMuscle(muscle === m ? '' : m)} />
            ))}
          </View>
        </Card>
        <View style={{ gap: t.gap }}>
          {/* .toolbar.card: a wrapping row, gap 10, centred, padding 12 */}
          <Card pad={12} style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10, alignItems: 'center' }}>
            <Field value={q} onChangeText={setQ} placeholder="Search exercises" icon={Search} style={{ flexGrow: 1, flexBasis: 200, minWidth: 200 }} />
            <Select width={170} value={equip} onChange={setEquip} options={[{ value: '', label: 'All equipment' }, ...EQUIP.map((x) => ({ value: x, label: x }))]} />
            <Check label="Favourites" checked={favOnly} onChange={setFavOnly} />
          </Card>
          {list.length ? (
            // .ex-grid: repeat(auto-fill, minmax(260px, 1fr)), gap 10
            <Grid min={260} gap={10}>
              {list.map((e) => {
                const fav = s.favs.includes(e.id);
                return (
                  <Pressable
                    key={e.id}
                    accessible={false}
                    onPress={() => setOpen(e.id)}
                    style={{ flexDirection: 'row', gap: 12, alignItems: 'center', backgroundColor: t.surface, borderWidth: 1, borderColor: t.border, borderRadius: t.radius, padding: 14 }}
                  >
                    <View style={{ width: 50, height: 50, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: t.accentSoft }}>
                      <Text style={[font(26), { color: t.text }]}>{ICON[e.muscle]}</Text>
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={[font(15, 700), { color: t.text }]}>{e.name}</Text>
                      <Text style={[font(13.6), { color: t.muted }]}>
                        {e.muscle} · {e.equip}
                      </Text>
                      <Badge tone={LV[e.level]} style={{ marginTop: 4 }}>
                        {e.level}
                      </Badge>
                    </View>
                    <IconButton onPress={() => s.toggleFav(e.id)}>
                      <Heart size={16} color={fav ? t.bad : t.text} fill={fav ? t.bad : 'none'} />
                    </IconButton>
                  </Pressable>
                );
              })}
            </Grid>
          ) : (
            <Empty icon="🤸" title="No exercises match" />
          )}
        </View>
      </View>
      <Modal open={!!o} onClose={() => setOpen(null)} title={o?.name}>
        {o ? (
          <View style={{ gap: 8 }}>
            <Gradient colors={[t.accent, t.accent2]} style={{ height: 150, borderRadius: t.radius, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
              <Text style={[font(70), { color: t.text }]}>{ICON[o.muscle]}</Text>
            </Gradient>
            <Row>
              <Badge>{o.muscle}</Badge>
              <Badge tone="info">{o.equip}</Badge>
              <Badge tone={LV[o.level]}>{o.level}</Badge>
              <Badge tone="warn">~{o.kcal} kcal/min</Badge>
            </Row>
            <Text accessibilityRole="header" style={[font(15, 700, 1.2, -0.01), { color: t.text, marginBottom: 6 }]}>
              Form cues
            </Text>
            <View style={{ gap: 6, paddingLeft: 20 }}>
              {o.tips.map((tip, i) => (
                <View key={tip} style={{ flexDirection: 'row' }}>
                  <Text style={[font(15), { color: t.text, position: 'absolute', left: -20 }]}>{i + 1}.</Text>
                  <Text style={[font(15), { color: t.text }]}>{tip}</Text>
                </View>
              ))}
            </View>
            {pr ? (
              <View style={{ paddingVertical: 10, paddingHorizontal: 12, borderRadius: 10, backgroundColor: mix(t.info, 12, 'transparent') }}>
                <Text style={[font(14.4), { color: t.info }]}>
                  🏆 Your best: {pr.w} kg × {pr.r} (estimated 1RM {Math.round(pr.e1rm)} kg)
                </Text>
              </View>
            ) : null}
            <Btn
              kind="primary"
              block
              icon={Play}
              label="Train this now"
              onPress={() => {
                s.startSession(o.name, [o.id]);
                router.navigate('/session');
              }}
            />
          </View>
        ) : null}
      </Modal>
    </Page>
  );
}
