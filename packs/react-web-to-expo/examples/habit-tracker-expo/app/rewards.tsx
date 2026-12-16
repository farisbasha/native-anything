import { Text, View } from 'react-native';

import { useRewards } from '../src/hooks/useRewards';
import { Screen } from '../src/Screen';
import { c, ts } from '../src/theme';
import { Badge, Card, CoinText, ProgressBar } from '../src/ui';
import { COINS_PER_CHECKIN, TIERS } from '../src/utils/rewards';

const tierStyle: Record<string, [string, string]> = {
  Bronze: ['#fef3c7', '#92400e'], Silver: ['#e2e8f0', '#1e293b'], Gold: ['#fef9c3', '#854d0e'], Platinum: ['#e0e7ff', '#3730a3'],
};

/** web: pages/Rewards.tsx at `/rewards`. The coupon store (below the first screen) is not ported. */
export default function Rewards() {
  const { earned, spent, balance, streak, tier, upcoming, claims } = useRewards();
  const from = tier.minStreak;
  const to = upcoming ? upcoming.minStreak : from;
  const pct = upcoming ? ((streak - from) / (to - from)) * 100 : 100;
  return (
    <Screen>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
        <View>
          <Text accessibilityRole="header" style={[ts.xxl, { fontWeight: '700', color: c.gray900 }]}>Rewards</Text>
          <Text style={[ts.sm, { color: c.gray500 }]}>Earn Consistency Coins from check-ins. Higher streaks unlock better brand coupons.</Text>
        </View>
        {/* paddingBottom 15: the web's inline-flex icon row sits on a text baseline and leaves 3 dp under it */}
        <Card style={{ paddingTop: 12, paddingBottom: 15, paddingHorizontal: 16, alignItems: 'flex-end' }}>
          <Text style={[ts.xs, { color: c.gray400 }]}>Balance</Text>
          <CoinText size={18} textStyle={[ts.base, { fontWeight: '600', color: c.gray800 }]}>{balance.toLocaleString()}</CoinText>
        </Card>
      </View>
      <Text style={[ts.xs, { color: c.amber800, backgroundColor: c.amber50, borderColor: c.amber200, borderWidth: 1, borderRadius: 8, paddingHorizontal: 16, paddingVertical: 8, overflow: 'hidden' }]}>
        Demo feature — brands and codes are fictional. Real partner coupons need a backend and brand deals.
      </Text>
      <Card>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <Text style={[ts.sm, { color: c.gray500 }]}>Your tier</Text>
            <Badge bgColor={tierStyle[tier.tier][0]} fgColor={tierStyle[tier.tier][1]}>{tier.tier}</Badge>
          </View>
          <Text style={[ts.sm, { color: c.gray500 }]}>
            {'Best streak: '}
            <Text style={{ fontWeight: '700', color: c.gray800 }}>{`${streak} days`}</Text>
          </Text>
        </View>
        {upcoming ? (
          <View style={{ marginTop: 12 }}>
            <ProgressBar value={pct} />
            <Text style={[ts.xs, { color: c.gray500, marginTop: 8 }]}>
              {`${to - streak} more day${to - streak === 1 ? '' : 's'} of streak to reach `}
              <Text style={{ fontWeight: '700', color: c.gray700 }}>{upcoming.tier}</Text>
            </Text>
          </View>
        ) : null}
        <View style={{ marginTop: 16, flexDirection: 'row', flexWrap: 'wrap', columnGap: 16, rowGap: 4 }}>
          {TIERS.map((t) => (
            <Text key={t.tier} style={[ts.xs, { color: c.gray400 }]}>{`${t.tier} · ${t.minStreak}d`}</Text>
          ))}
        </View>
      </Card>
      <View style={{ gap: 16 }}>
        <Card>
          <Text style={[ts.sm, { fontWeight: '500', color: c.gray500 }]}>Coins earned</Text>
          <View style={{ marginTop: 4 }}>
            <CoinText size={20} textStyle={[ts.xxl, { fontWeight: '700', color: c.gray900 }]}>{earned.toLocaleString()}</CoinText>
          </View>
          <Text style={[ts.xs, { color: c.gray400, marginTop: 4 }]}>{`+${COINS_PER_CHECKIN} per check-in, plus streak & milestone bonuses`}</Text>
        </Card>
        <Card>
          <Text style={[ts.sm, { fontWeight: '500', color: c.gray500 }]}>Coins spent</Text>
          <Text style={[ts.xxl, { fontWeight: '700', color: c.gray900, marginTop: 4 }]}>{spent.toLocaleString()}</Text>
          <Text style={[ts.xs, { color: c.gray400, marginTop: 4 }]}>{`${claims.length} coupon${claims.length === 1 ? '' : 's'} claimed`}</Text>
        </Card>
      </View>
    </Screen>
  );
}
