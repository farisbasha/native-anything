// Port of src/pages/Body.jsx: weight trend and log, body numbers (BMI, BMR, TDEE), macros and hydration. At the phone
// width .grid.two is one column; .body-grid (auto-fill, minmax(120px, 1fr)) fits two columns in the card.
import { useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';
import { dk, useStore } from '../lib/store';
import { useToast } from '../lib/toast';
import { font, useT } from '../lib/theme';
import { dayShortMonth } from '../lib/format';
import { Badge, Btn, Card, Grid, H1, H3, Muted, Page, PLACEHOLDER, Ring, Row, Select, type Tone } from '../components/ui';
import { Donut, LineChart } from '../components/Charts';

function NumField({ value, onChange }: { value: string | number; onChange: (v: string) => void }) {
  const t = useT();
  return (
    <TextInput
      value={String(value)}
      onChangeText={onChange}
      keyboardType="decimal-pad"
      placeholderTextColor={PLACEHOLDER}
      accessibilityLabel=""
      style={[font(15), { color: t.text, backgroundColor: t.surface2, borderWidth: 1, borderColor: t.border, borderRadius: t.radius * 0.7, paddingVertical: 10, paddingHorizontal: 12, includeFontPadding: false }]}
    />
  );
}

export default function Body() {
  const t = useT();
  const s = useStore();
  const toast = useToast();
  const last = s.weights[s.weights.length - 1]?.kg || 75;
  const [kg, setKg] = useState<string | number>(last);
  const [goal, setGoal] = useState('maintain');
  const { height, age, sex, activity } = s.body;
  const bmi = last / Math.pow(height / 100, 2);
  const bmiCat: [string, Tone] = bmi < 18.5 ? ['Underweight', 'info'] : bmi < 25 ? ['Healthy', 'good'] : bmi < 30 ? ['Overweight', 'warn'] : ['Obese', 'bad'];
  const bmr = Math.round(10 * last + 6.25 * height - 5 * age + (sex === 'male' ? 5 : -161));
  const tdee = Math.round(bmr * activity);
  const target = goal === 'cut' ? tdee - 450 : goal === 'bulk' ? tdee + 300 : tdee;
  const protein = Math.round(last * (goal === 'cut' ? 2.2 : 1.8));
  const fat = Math.round((target * 0.27) / 9);
  const carbs = Math.max(0, Math.round((target - protein * 4 - fat * 9) / 4));
  const macros = [
    { n: 'Protein', v: protein * 4, g: protein, c: '#e11d48' },
    { n: 'Carbs', v: carbs * 4, g: carbs, c: '#f59e0b' },
    { n: 'Fat', v: fat * 9, g: fat, c: '#06b6d4' },
  ];
  const data = s.weights.map((w) => ({ d: dayShortMonth(w.date), kg: w.kg }));
  const change = s.weights.length > 1 ? (last - s.weights[0].kg).toFixed(1) : 0;
  const water = s.water[dk()] || 0;
  const small = { ...font(12.5, 600), color: t.muted, marginBottom: 3 };

  return (
    <Page>
      <View>
        <H1>Body & nutrition</H1>
        <Muted>Track your weight, understand your numbers and fuel your training.</Muted>
      </View>
      {/* .grid.two is one column at the phone width (max-width: 860px) */}
      <View style={{ gap: t.gap }}>
        <Card>
          <Row between>
            <H3>Weight trend</H3>
            <Badge tone={+change <= 0 ? 'good' : 'warn'}>
              {+change > 0 ? '+' : ''}
              {change} kg overall
            </Badge>
          </Row>
          <LineChart
            height={230}
            labels={data.map((d) => d.d)}
            pad={1}
            area={t.accent}
            reference={{ value: s.goals.target, color: t.good }}
            axis={{ muted: t.muted, border: t.border, fontSize: 11, unit: ' kg' }}
            series={[{ values: data.map((d) => d.kg), color: t.accent, width: 2.5 }]}
          />
          {/* form.row.nowrap.mt: no wrap, align-items flex-start, gap 10, margin-top 18; the input (width 100%) shrinks */}
          <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 10, marginTop: 18 }}>
            <View style={{ flex: 1 }}>
              <NumField value={kg} onChange={setKg} />
            </View>
            <Btn
              kind="primary"
              label="Log today"
              onPress={() => {
                s.logWeight(+kg);
                toast('Weight logged ⚖️');
              }}
            />
          </View>
        </Card>
        <Card>
          <H3>Your numbers</H3>
          <Grid min={120} gap={8} style={{ marginVertical: 10 }}>
            {(
              [
                ['Height (cm)', <NumField key="h" value={height} onChange={(v) => s.setBody({ height: +v })} />],
                ['Age', <NumField key="a" value={age} onChange={(v) => s.setBody({ age: +v })} />],
                ['Sex', <Select key="s" value={sex} onChange={(v) => s.setBody({ sex: v })} options={[{ value: 'male', label: 'Male' }, { value: 'female', label: 'Female' }]} />],
                [
                  'Activity',
                  <Select
                    key="ac"
                    value={activity}
                    onChange={(v) => s.setBody({ activity: v })}
                    options={[
                      { value: 1.2, label: 'Sedentary' },
                      { value: 1.375, label: 'Light' },
                      { value: 1.55, label: 'Moderate' },
                      { value: 1.725, label: 'Very active' },
                    ]}
                  />,
                ],
                ['Goal weight (kg)', <NumField key="g" value={s.goals.target} onChange={(v) => s.setGoals({ target: +v })} />],
              ] as [string, React.ReactNode][]
            ).map(([label, field]) => (
              <View key={label}>
                <Text style={small}>{label}</Text>
                {field}
              </View>
            ))}
          </Grid>
          {/* .nums: three columns, gap 10 */}
          <View style={{ flexDirection: 'row', gap: 10 }}>
            {(
              [
                ['BMI', bmi.toFixed(1), <Badge key="b" tone={bmiCat[1]}>{bmiCat[0]}</Badge>],
                ['BMR', String(bmr), <Text key="r" style={[font(13.6), { color: t.muted }]}>kcal/day</Text>],
                ['TDEE', String(tdee), <Text key="d" style={[font(13.6), { color: t.muted }]}>kcal/day</Text>],
              ] as [string, string, React.ReactNode][]
            ).map(([l, v, extra]) => (
              <View key={l} style={{ flex: 1, padding: 12, borderRadius: 12, backgroundColor: t.surface2, gap: 2 }}>
                <Text style={[font(12.5), { color: t.muted }]}>{l}</Text>
                <Text style={[font(24, 700), { color: t.text }]}>{v}</Text>
                {extra}
              </View>
            ))}
          </View>
          {/* .bmi-scale: 10 high, pill, margin-top 16; the stops 0-17 %, 17-50 %, 50-75 %, 75 % */}
          <View style={{ marginTop: 16, height: 10 }}>
            <View style={{ flexDirection: 'row', height: 10, borderRadius: 999, overflow: 'hidden' }}>
              <View style={{ flex: 17, backgroundColor: '#3b82f6' }} />
              <View style={{ flex: 33, backgroundColor: '#10b981' }} />
              <View style={{ flex: 25, backgroundColor: '#f59e0b' }} />
              <View style={{ flex: 25, backgroundColor: '#ef4444' }} />
            </View>
            <View style={{ position: 'absolute', top: -5, left: `${Math.min(98, Math.max(2, ((bmi - 15) / 20) * 100))}%`, marginLeft: -3, width: 6, height: 20, borderRadius: 3, backgroundColor: t.text }} />
          </View>
        </Card>
      </View>
      <View style={{ gap: t.gap }}>
        <Card>
          <Row between>
            <H3>Daily macros</H3>
            {/* .seg: --surface2, 1 px --border, radius --radius * .7, padding 4, gap 4; width 280 */}
            <View style={{ width: 280, flexDirection: 'row', backgroundColor: t.surface2, borderWidth: 1, borderColor: t.border, borderRadius: t.radius * 0.7, padding: 4, gap: 4 }}>
              {[
                ['cut', 'Lose fat'],
                ['maintain', 'Maintain'],
                ['bulk', 'Build muscle'],
              ].map(([k, l]) => (
                <Pressable
                  key={k}
                  accessibilityRole="button"
                  accessibilityLabel={l}
                  onPress={() => setGoal(k)}
                  style={{ flex: 1, padding: 8, borderRadius: t.radius * 0.5, backgroundColor: goal === k ? t.surface : 'transparent', alignItems: 'center', elevation: goal === k ? 1 : 0 }}
                >
                  <Text numberOfLines={1} style={[font(15, 600), { color: goal === k ? t.accent : t.muted }]}>
                    {l}
                  </Text>
                </Pressable>
              ))}
            </View>
          </Row>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 20 }}>
            <Donut values={macros.map((m) => m.v)} colors={macros.map((m) => m.c)} />
            <View style={{ flexGrow: 1, flexBasis: 180, minWidth: 180, gap: 10 }}>
              <Text style={[font(15), { color: t.text }]}>
                <Text style={[font(28.8, 700), { color: t.text }]}>{target}</Text> kcal / day
              </Text>
              {macros.map((m) => (
                <Row key={m.n} between>
                  <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                    <View style={{ width: 10, height: 10, borderRadius: 3, marginRight: 4, backgroundColor: m.c }} />
                    <Text style={[font(15), { color: t.text }]}> {m.n}</Text>
                  </View>
                  <Text style={[font(15, 700), { color: t.text }]}>{m.g} g</Text>
                </Row>
              ))}
            </View>
          </View>
        </Card>
        <Card style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 22 }}>
          <Ring value={water} max={s.goals.water} label={`${(water / 1000).toFixed(2)} L`} sub={`of ${s.goals.water / 1000} L`} size={150} stroke={14} color="#06b6d4" />
          <View>
            <H3>💧 Hydration</H3>
            <Muted small>Aim for ~35 ml per kg of body weight — about {Math.round((last * 35) / 100) / 10} L for you.</Muted>
            <Row>
              {[150, 250, 500].map((ml) => (
                <Btn
                  key={ml}
                  kind="soft"
                  sm
                  label={`+${ml} ml`}
                  onPress={() => {
                    s.addWater(ml);
                    toast(`+${ml} ml 💧`);
                  }}
                />
              ))}
              <Btn kind="ghost" sm label="Undo" onPress={() => s.addWater(-250)} />
            </Row>
          </View>
        </Card>
      </View>
    </Page>
  );
}
