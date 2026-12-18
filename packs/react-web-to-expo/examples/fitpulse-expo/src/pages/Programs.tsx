// Port of src/pages/Programs.jsx (a route, not a registered state: the web page is wider than the phone at this width).
import { Text, View } from 'react-native';
import { router } from 'expo-router';
import { CalendarDays, Check, Play } from 'lucide-react-native';
import { PROGRAMS, ex } from '../lib/data';
import { useStore } from '../lib/store';
import { useToast } from '../lib/toast';
import { font, useT } from '../lib/theme';
import { Badge, Btn, Gradient, H1, H2, Muted, Page, Progress, Row } from '../components/ui';

export default function Programs() {
  const t = useT();
  const s = useStore();
  const toast = useToast();
  const active = PROGRAMS.find((p) => p.id === s.program?.id);
  const doneSince = active ? s.sessions.filter((x) => new Date(x.date) >= new Date(s.program!.startedAt)).length : 0;
  const total = active ? active.weeks * active.perWeek : 1;
  const week = active ? Math.min(active.weeks, Math.floor((Date.now() - +new Date(s.program!.startedAt)) / (7 * 86400000)) + 1) : 0;
  return (
    <Page>
      <View>
        <H1>Programs</H1>
        <Muted>Structured plans that tell you exactly what to do each day.</Muted>
      </View>
      {active ? (
        // .active-prog: linear-gradient(120deg, --g1, --g2), white, a wrapping row with gap 24
        <Gradient angle={120} colors={active.grad} style={{ borderRadius: t.radius, padding: t.pad, flexDirection: 'row', flexWrap: 'wrap', gap: 24, alignItems: 'center' }}>
          <View style={{ flexGrow: 1, flexBasis: 0, minWidth: 260 }}>
            <Text style={[font(12.5), { color: '#ffffff' }]}>Current program</Text>
            <H2 style={{ color: '#ffffff', marginTop: 4, marginBottom: 4 }}>
              {active.icon} {active.name}
            </H2>
            <Text style={[font(15), { color: '#ffffff', marginBottom: 8 }]}>
              Week {week} of {active.weeks} · {doneSince}/{total} sessions
            </Text>
            <Progress value={doneSince} max={total} color="#ffffff" track="rgba(255, 255, 255, 0.25)" border={false} />
          </View>
          <View style={{ flexDirection: 'row', gap: 6 }}>
            {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((d, i) => {
              const train = active.perWeek >= 6 ? i < 6 : active.perWeek === 4 ? [0, 1, 3, 4].includes(i) : [0, 2, 4].includes(i);
              return (
                <View key={i} style={{ alignItems: 'center', gap: 2, paddingVertical: 8, paddingHorizontal: 6, borderRadius: 10, minWidth: 52, backgroundColor: train ? 'rgba(255, 255, 255, 0.3)' : 'rgba(255, 255, 255, 0.12)' }}>
                  <Text style={[font(11.2, 700), { color: '#ffffff' }]}>{d}</Text>
                  <Text style={[font(11.2, train ? 700 : 400), { color: '#ffffff' }]}>{train ? active.days[i % active.days.length].name.split(' ')[0] : 'Rest'}</Text>
                </View>
              );
            })}
          </View>
        </Gradient>
      ) : null}
      <View style={{ gap: t.gap }}>
        {PROGRAMS.map((p) => {
          const on = s.program?.id === p.id;
          return (
            <View key={p.id} style={{ backgroundColor: t.surface, borderWidth: 1, borderColor: on ? t.accent : t.border, borderRadius: t.radius, padding: t.pad, gap: 12 }}>
              <Gradient colors={p.grad} style={{ flexDirection: 'row', gap: 14, alignItems: 'center', padding: 18, borderRadius: t.radius }}>
                <Text style={[font(46), { color: '#ffffff' }]}>{p.icon}</Text>
                <View style={{ flexShrink: 1 }}>
                  <Text accessibilityRole="header" style={[font(20, 700, 1.2, -0.01), { color: '#ffffff' }]}>
                    {p.name}
                  </Text>
                  <Text style={[font(12.5), { color: '#ffffff' }]}>{p.goal}</Text>
                </View>
              </Gradient>
              <Muted>{p.desc}</Muted>
              <Row>
                <Badge>{p.level}</Badge>
                <Badge tone="info">
                  <CalendarDays size={12} color={t.info} /> {p.weeks} weeks
                </Badge>
                <Badge tone="warn">{p.perWeek}×/week</Badge>
              </Row>
              <View style={{ gap: 8 }}>
                {p.days.map((d) => (
                  <View key={d.name} style={{ padding: 10, borderRadius: 10, backgroundColor: t.surface2 }}>
                    <Text style={[font(15, 700), { color: t.text }]}>{d.name}</Text>
                    <Text style={[font(12.5), { color: t.muted }]}>{d.list.map((id) => ex(id)?.name).join(' · ')}</Text>
                  </View>
                ))}
              </View>
              <Row>
                {on ? (
                  <Btn
                    kind="good"
                    icon={Check}
                    label="Enrolled — end program"
                    onPress={() => {
                      s.enroll(null);
                      toast('Program ended', 'info');
                    }}
                  />
                ) : (
                  <Btn
                    kind="primary"
                    label="Start program"
                    onPress={() => {
                      s.enroll(p.id);
                      toast(`Started ${p.name} 💪`);
                    }}
                  />
                )}
                <Btn
                  kind="ghost"
                  icon={Play}
                  label="Try day 1"
                  onPress={() => {
                    s.startSession(`${p.days[0].name} day`, p.days[0].list);
                    router.navigate('/session');
                  }}
                />
              </Row>
            </View>
          );
        })}
      </View>
    </Page>
  );
}
