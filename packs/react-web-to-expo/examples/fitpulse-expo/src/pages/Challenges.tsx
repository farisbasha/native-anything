// Port of src/pages/Challenges.jsx: four challenges (.challenge: a card column, gap 10, a 4 px top border in its
// colour) and the friends leaderboard (.lb-row). At the phone width .grid.two is one column.
import { Text, View } from 'react-native';
import { CHALLENGES, FRIENDS } from '../lib/data';
import { dk, useStore } from '../lib/store';
import { useAuth } from '../lib/auth';
import { useToast } from '../lib/toast';
import { font, mix, useT } from '../lib/theme';
import { inNum } from '../lib/format';
import { Badge, Btn, Gradient, H1, H3, Muted, Page, Progress, Row, Card } from '../components/ui';

export default function Challenges() {
  const t = useT();
  const s = useStore();
  const { user } = useAuth();
  const toast = useToast();
  const weekSteps = Array.from({ length: 7 }, (_, i) => {
    const d = new Date();
    d.setUTCDate(d.getUTCDate() - i);
    return s.steps[dk(d)] || 0;
  }).reduce((a, b) => a + b, 0);
  const val: Record<string, number> = {
    steps: weekSteps,
    workouts: s.sessions.filter((x) => x.date.slice(0, 7) === dk().slice(0, 7)).length,
    water: Object.values(s.water).filter((v) => v >= 2500).length,
    plank: Math.max(0, ...s.sessions.flatMap((x) => x.entries.filter((e) => e.exId === 'plank').flatMap((e) => e.sets.map((st) => st.sec || 0)))),
  };
  const board = [...FRIENDS.map(([n, a, v]) => ({ n, a, v, me: false })), { n: user!.name.split(' ')[0] + ' (you)', a: user!.avatar, v: weekSteps, me: true }].sort((a, b) => b.v - a.v);
  return (
    <Page>
      <View>
        <H1>Challenges ⚔️</H1>
        <Muted>Join a challenge, compete with friends, stay accountable.</Muted>
      </View>
      <View style={{ gap: t.gap }}>
        {CHALLENGES.map((c) => {
          const joined = s.joined.includes(c.id);
          const v = val[c.id];
          const pct = Math.min(100, Math.round((v / c.goal) * 100));
          const body = (
            <>
              <Row between>
                <Text style={[font(34), { color: t.text }]}>{c.icon}</Text>
                {joined ? <Badge tone="good">Joined</Badge> : <Badge>{c.days} days</Badge>}
              </Row>
              <H3>{c.name}</H3>
              {joined ? (
                <>
                  <Progress value={v} max={c.goal} color={c.color} />
                  <Row between>
                    <Text style={[font(13.6), { color: t.text }]}>
                      {inNum(v)} / {inNum(c.goal)} {c.unit}
                    </Text>
                    <Text style={[font(13.6, 700), { color: t.text }]}>{pct}%</Text>
                  </Row>
                  {pct >= 100 ? (
                    <View style={{ paddingVertical: 10, paddingHorizontal: 12, borderRadius: 10, backgroundColor: mix(t.info, 12, 'transparent') }}>
                      <Text style={[font(14.4), { color: t.info }]}>🏅 Challenge complete — badge unlocked!</Text>
                    </View>
                  ) : null}
                </>
              ) : (
                <Muted small>{1200 + (c.goal % 900)} people are taking part.</Muted>
              )}
              <Btn
                kind={joined ? 'ghost' : 'primary'}
                sm
                label={joined ? 'Leave' : 'Join challenge'}
                onPress={() => {
                  s.join(c.id);
                  toast(joined ? 'Left challenge' : 'Challenge accepted! 🔥', joined ? 'info' : 'success');
                }}
              />
            </>
          );
          const frame = { borderWidth: 1, borderColor: t.border, borderTopWidth: 4, borderTopColor: c.color, borderRadius: t.radius, overflow: 'hidden' as const };
          // .challenge.joined: linear-gradient(160deg, color-mix(--cc 12%, transparent), transparent 60%) over --surface
          return joined ? (
            <View key={c.id} style={[frame, { backgroundColor: t.surface }]}>
              <Gradient angle={160} colors={[mix(c.color, 12, 'transparent'), 'rgba(0, 0, 0, 0)', 'rgba(0, 0, 0, 0)']} style={{ padding: t.pad, gap: 10 }}>
                {body}
              </Gradient>
            </View>
          ) : (
            <View key={c.id} style={[frame, { backgroundColor: t.surface, padding: t.pad, gap: 10 }]}>
              {body}
            </View>
          );
        })}
      </View>
      <Card>
        <H3>👟 Friends leaderboard — steps this week</H3>
        {board.map((b, i) => (
          <View
            key={b.n}
            // .lb-row:nth-child(even): the h3 is the first child, so the first, third, ... rows are even
            style={{ flexDirection: 'row', gap: 12, alignItems: 'center', paddingVertical: 10, paddingHorizontal: 12, borderRadius: 10, backgroundColor: b.me ? t.accentSoft : i % 2 === 0 ? t.surface2 : 'transparent' }}
          >
            {b.me ? <View pointerEvents="none" style={{ position: 'absolute', top: -2, left: -2, right: -2, bottom: -2, borderRadius: 12, borderWidth: 2, borderColor: t.accent }} /> : null}
            <Text style={[font(15, 800), { width: 34, color: t.text }]}>{['🥇', '🥈', '🥉'][i] || `#${i + 1}`}</Text>
            <Text style={[font(22), { color: t.text }]}>{b.a}</Text>
            <Text style={[font(15, 700), { flex: 1, color: t.text }]}>{b.n}</Text>
            <View style={{ flex: 1, height: 8, borderRadius: 999, backgroundColor: t.surface2, overflow: 'hidden', maxWidth: 260 }}>
              <Gradient angle={90} colors={[t.accent, t.accent2]} style={{ height: '100%', width: `${(b.v / board[0].v) * 100}%`, borderRadius: 999 }} />
            </View>
            <Text style={[font(15, 700), { color: t.text }]}>{inNum(b.v)}</Text>
          </View>
        ))}
      </Card>
    </Page>
  );
}
