// Port of src/pages/Today.jsx. At the phone width .today-grid is one column (max-width: 1000px), the rings are 170 dp
// (max-width: 600px), the glasses five to a row, and .grid.stats (minmax(200px, 1fr)) one column.
import { Pressable, Text, View } from 'react-native';
import { router } from 'expo-router';
import { Clock, Droplet, Flame, Footprints, Play, Plus, Trophy } from 'lucide-react-native';
import { useAuth } from '../lib/auth';
import { dk, sessionVolume, useStore } from '../lib/store';
import { PROGRAMS, ex } from '../lib/data';
import { useToast } from '../lib/toast';
import { font, mix, useTheme, useT } from '../lib/theme';
import { inNum, longDay, shortWeekday } from '../lib/format';
import { Btn, Card, Gradient, Grid, H1, H3, Muted, Page, PageHead, Stat } from '../components/ui';
import { BarChart, Rings } from '../components/Charts';

export default function Today() {
  const t = useT();
  const { prefs } = useTheme();
  const { user } = useAuth();
  const s = useStore();
  const toast = useToast();
  const steps = s.steps[dk()] || 0;
  const water = s.water[dk()] || 0;
  const rings = [
    { label: 'Move', v: s.todayKcal, max: s.goals.kcal, color: '#e11d48', unit: 'kcal' },
    { label: 'Exercise', v: s.todayMins, max: s.goals.mins, color: '#84cc16', unit: 'min' },
    { label: 'Steps', v: steps, max: s.goals.steps, color: '#06b6d4', unit: '' },
  ];
  const prog = PROGRAMS.find((p) => p.id === s.program?.id);
  const nextDay = prog ? prog.days[s.sessions.filter((x) => new Date(x.date) >= new Date(s.program!.startedAt)).length % prog.days.length] : null;
  const week = Array.from({ length: 7 }, (_, i) => {
    const d = new Date();
    d.setUTCDate(d.getUTCDate() - 6 + i);
    const ss = s.sessions.filter((x) => dk(x.date) === dk(d));
    return { d: shortWeekday(d), vol: Math.round(ss.reduce((a, x) => a + sessionVolume(x), 0)), today: i === 6 };
  });
  const recentPR = Object.entries(s.prs).sort((a, b) => +new Date(b[1].date) - +new Date(a[1].date))[0];
  const perGlass = s.goals.water / 10;

  return (
    <Page>
      <PageHead>
        <View>
          <H1>Let’s go, {user!.name.split(' ')[0]}! ⚡</H1>
          <Muted>
            {longDay(new Date())} · {s.streak}-day streak 🔥
          </Muted>
        </View>
        {s.active ? (
          <Btn link kind="primary" icon={Play} label="Resume workout" onPress={() => router.navigate('/session')} />
        ) : nextDay ? (
          <Btn
            kind="primary"
            icon={Play}
            label={`Start ${nextDay.name} day`}
            onPress={() => {
              s.startSession(`${nextDay.name} day`, nextDay.list);
              router.navigate('/session');
            }}
          />
        ) : null}
      </PageHead>
      <View style={{ gap: t.gap }}>
        {/* .rings-card: a wrapping row, centred, gap 24 */}
        <Card style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 24 }}>
          <Rings rings={rings} size={170} />
          <View style={{ gap: 12 }}>
            {rings.map((r) => (
              <View key={r.label}>
                {/* text.02: the span is an inline run in its block */}
                <Text style={[font(15), { color: t.text }]}>
                  <Text style={[font(13.6, 700), { color: r.color }]}>● {r.label}</Text>
                </Text>
                <Text style={[font(24, 700), { color: t.text }]}>
                  {inNum(r.v)}
                  <Text style={[font(12.8, 500), { color: t.muted }]}>
                    /{inNum(r.max)} {r.unit}
                  </Text>
                </Text>
              </View>
            ))}
            <Btn
              kind="soft"
              sm
              icon={Plus}
              label="Sync steps"
              onPress={() => {
                s.addSteps(1000);
                toast('+1,000 steps synced 👟');
              }}
            />
          </View>
        </Card>
        <View style={{ gap: t.gap }}>
          {nextDay && prog ? (
            <Gradient colors={prog.grad} style={{ borderRadius: t.radius, padding: t.pad }}>
              <Text style={[font(15), { color: '#ffffff' }]}>
                <Text style={[font(12.5), { color: '#ffffff' }]}>
                  {prog.icon} {prog.name}
                </Text>
              </Text>
              <Text accessibilityRole="header" style={[font(22.5, 700, 1.2, -0.01), { color: '#ffffff', marginTop: 4, marginBottom: 10 }]}>
                Up next: {nextDay.name}
              </Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                {nextDay.list.map((id) => (
                  <View key={id} style={{ backgroundColor: 'rgba(255, 255, 255, 0.2)', paddingVertical: 4, paddingHorizontal: 10, borderRadius: 999 }}>
                    <Text style={[font(12.8, 600), { color: '#ffffff' }]}>{ex(id)?.name}</Text>
                  </View>
                ))}
              </View>
            </Gradient>
          ) : null}
          <Card>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap' }}>
              <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                <Droplet size={16} color={t.text} />
                <Text style={[font(15, 700), { color: t.text }]}> Water</Text>
              </View>
              <Text style={[font(13.6), { color: t.muted }]}>
                {(water / 1000).toFixed(2)} / {s.goals.water / 1000} L
              </Text>
            </View>
            {/* .glasses: grid-template-columns repeat(5, 1fr) (max-width: 600px), gap 6, margin-top 10 */}
            <View style={{ gap: 6, marginTop: 10 }}>
              {[0, 5].map((row) => (
                <View key={row} style={{ flexDirection: 'row', gap: 6 }}>
                  {Array.from({ length: 5 }, (_, k) => {
                    const i = row + k;
                    const full = water >= (i + 1) * perGlass;
                    return (
                      <Pressable
                        key={i}
                        accessibilityRole="button"
                        accessibilityLabel="Glass"
                        onPress={() => s.addWater(full ? -250 : 250)}
                        style={{ flex: 1, height: 44, borderWidth: 2, borderTopWidth: 0, borderColor: '#06b6d4', borderBottomLeftRadius: 8, borderBottomRightRadius: 8, overflow: 'hidden', justifyContent: 'flex-end' }}
                      >
                        {full ? <Gradient angle={180} colors={['#67e8f9', '#06b6d4']} style={{ height: '100%' }} /> : null}
                      </Pressable>
                    );
                  })}
                </View>
              ))}
            </View>
          </Card>
        </View>
      </View>
      {/* .grid.stats: repeat(auto-fit, minmax(200px, 1fr)) */}
      <Grid min={200} gap={t.gap} fit>
        <Stat icon={Flame} label="Calories burned" value={s.todayKcal} sub="today" tone="bad" reduce={prefs.reduceMotion} />
        <Stat icon={Footprints} label="Steps" value={inNum(steps)} tone="info" reduce={prefs.reduceMotion} />
        <Stat icon={Clock} label="Workouts this month" value={s.sessions.filter((x) => x.date.slice(0, 7) === dk().slice(0, 7)).length} tone="good" reduce={prefs.reduceMotion} />
        <Stat icon={Trophy} label="Latest PR" value={recentPR ? `${recentPR[1].w} kg` : '—'} sub={recentPR ? ex(recentPR[0])?.name : 'Log a lift to set one'} tone="warn" reduce={prefs.reduceMotion} />
      </Grid>
      <Card>
        <H3>Training volume — last 7 days (kg lifted)</H3>
        <BarChart
          height={240}
          data={week.map((w) => ({ label: w.d, value: w.vol, strong: w.today }))}
          color={t.accent}
          faded={mix(t.accent, 45, 'transparent')}
          axis={{ muted: t.muted, border: t.border, fontSize: 12 }}
        />
      </Card>
    </Page>
  );
}
