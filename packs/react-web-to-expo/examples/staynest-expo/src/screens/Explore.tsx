// pages/Explore.jsx of the original: the search hero, city chips, the deal of the day, recently viewed, the list with its filters.
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { Pressable, ScrollView, TextInput, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { SlidersHorizontal, Users, CalendarDays, MapPin, Search, X, Timer } from 'lucide-react-native';
import { CITIES, TYPES, AMENITIES, nightsBetween, today } from '../lib/data';
import type { IconType } from '../lib/config';
import { useStore } from '../state/store';
import { useAuth } from '../state/auth';
import HotelCard from './HotelCard';
import { Page } from './Layout';
import { Badge, Btn, Card, CheckRow, Chip, Empty, Field, Grad, Label, PLACEHOLDER, Range, Select, useWidest } from '../ui/kit';
import { T, font, size } from '../ui/text';
import { useTheme } from '../ui/theme';
import { inr } from '../lib/storage';

function useCountdown() {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  const end = new Date();
  end.setHours(23, 59, 59, 999);
  const s = Math.max(0, Math.floor((end.getTime() - now) / 1000));
  return [Math.floor(s / 3600), Math.floor((s % 3600) / 60), s % 60].map((n) => String(n).padStart(2, '0')).join(':');
}

/** .sp-field: row, gap 8, centred, padding 6 12, radius 10, `flex: 1 1 150px` (grow2: `2 1 200px`), the muted colour. */
function SpField({ icon: Icon, label, grow2, children }: { icon: IconType; label: string; grow2?: boolean; children: ReactNode }) {
  const t = useTheme();
  return (
    <View
      style={{
        flexDirection: 'row',
        gap: 8,
        alignItems: 'center',
        paddingVertical: 6,
        paddingHorizontal: 12,
        borderRadius: 10,
        flexGrow: grow2 ? 2 : 1,
        flexShrink: 1,
        flexBasis: grow2 ? 200 : 150,
      }}
    >
      <Icon size={16} color={t.c.muted} />
      <View style={grow2 ? { flex: 1 } : null}>
        {/* .sp-field small: block, .72rem 700, uppercase, letter-spacing .05em (text.07, text.08) */}
        <T style={[size(11.52), font('700'), { color: t.c.muted, textTransform: 'uppercase', letterSpacing: 0.576 }]}>{label}</T>
        {children}
      </View>
    </View>
  );
}

/** `.sp-field input, .sp-field select`: no border, transparent, padding 2 0, weight 600 */
const spInput = { borderWidth: 0, backgroundColor: 'transparent', paddingVertical: 2, paddingHorizontal: 0, ...font('600') } as const;

export default function Explore() {
  const t = useTheme();
  const { hotels, recent, byId } = useStore();
  const { user } = useAuth();
  const params = useLocalSearchParams<{ q?: string; city?: string }>();
  const [city, setCity] = useState(params.city || '');
  const [q, setQ] = useState(params.q || '');
  const [dates, setDates] = useState({ in: today(7), out: today(9) });
  const [guests, setGuests] = useState(2);
  const [maxPrice, setMaxPrice] = useState(15000);
  const [stars, setStars] = useState(0);
  const [types, setTypes] = useState<string[]>([]);
  const [amen, setAmen] = useState<string[]>([]);
  const [sort, setSort] = useState('recommended');
  const [showFilters, setShowFilters] = useState(false);
  const [freeCancel, setFreeCancel] = useState(false);
  const clock = useCountdown();

  useEffect(() => {
    if (params.q) setQ(params.q);
  }, [params.q]);

  const nights = nightsBetween(dates.in, dates.out) || 1;
  const list = useMemo(() => {
    const term = q.trim().toLowerCase();
    let l = hotels.filter(
      (h) =>
        (!city || h.city === city) &&
        (!term || `${h.name} ${h.city} ${h.area} ${h.type}`.toLowerCase().includes(term)) &&
        h.price * (1 - h.discount / 100) <= maxPrice &&
        h.stars >= stars &&
        (!types.length || types.includes(h.type)) &&
        amen.every((a) => h.amenities.includes(a)) &&
        (!freeCancel || h.freeCancel),
    );
    const eff = (h: (typeof hotels)[number]) => h.price * (1 - h.discount / 100);
    if (sort === 'price-asc') l = [...l].sort((a, b) => eff(a) - eff(b));
    if (sort === 'price-desc') l = [...l].sort((a, b) => eff(b) - eff(a));
    if (sort === 'rating') l = [...l].sort((a, b) => b.rating - a.rating);
    if (sort === 'distance') l = [...l].sort((a, b) => a.distance - b.distance);
    if (sort === 'recommended') l = [...l].sort((a, b) => b.rating * 2 + b.discount / 10 - (a.rating * 2 + a.discount / 10));
    return l;
  }, [hotels, city, q, maxPrice, stars, types, amen, sort, freeCancel]);

  const deal = useMemo(() => [...hotels].sort((a, b) => b.discount - a.discount || b.rating - a.rating)[0], [hotels]);
  const toggle = (arr: string[], set: (v: string[]) => void, v: string) => set(arr.includes(v) ? arr.filter((x) => x !== v) : [...arr, v]);
  const activeFilters = types.length + amen.length + (stars ? 1 : 0) + (maxPrice < 15000 ? 1 : 0) + (freeCancel ? 1 : 0);
  const clear = () => {
    setTypes([]);
    setAmen([]);
    setStars(0);
    setMaxPrice(15000);
    setFreeCancel(false);
  };

  const cityOptions = [{ value: '', label: 'Anywhere' }, ...CITIES.map((c) => ({ value: c.name, label: c.name }))];
  // form.10: the destination select is as wide as its widest option (15px 600), padding 0 and no border here, plus 20
  const [widest, measurer] = useWidest(
    cityOptions.map((o) => o.label),
    [size(15), font('600')],
  );

  return (
    <Page>
      {measurer}
      {/* .hero-search: radius 1.4 x radius, padding 28, white text, linear-gradient(120deg, accent, accent-2) (the radial highlight over it is not drawn) */}
      <Grad deg={120} colors={[t.accent, t.accent2]} style={{ borderRadius: t.radius * 1.4, padding: 28, overflow: 'hidden' }}>
        {/* .hero-search::after: the emoji line at the top right, 30px, opacity .35, letter-spacing 8px */}
        <T style={[size(30), { position: 'absolute', right: 24, top: 18, opacity: 0.35, letterSpacing: 8, color: '#ffffff' }]}>🌴 🏔️ 🏖️ 🏰</T>
        <View>
          <T accessibilityRole="header" style={[size(22.4, 1.2), font('700'), { color: '#ffffff', letterSpacing: -0.224, marginBottom: 6 }]}>
            Hey {user?.name.split(' ')[0]}, where to next? ✈️
          </T>
          <T style={{ color: '#ffffff', opacity: 0.9, marginBottom: 8 }}>
            {hotels.length} handpicked stays across {CITIES.length} destinations
          </T>
        </View>
        {/* .search-panel: margin-top 18 (the paragraph's 8 px margin stays inside .hero-text), padding 10, a wrapping row, gap 6 */}
        <View
          style={{
            marginTop: 18,
            backgroundColor: t.c.surface,
            borderRadius: t.radius,
            padding: 10,
            flexDirection: 'row',
            flexWrap: 'wrap',
            gap: 6,
            alignItems: 'stretch',
            elevation: 8,
          }}
        >
          <SpField icon={MapPin} label="Destination">
            <Select value={city} options={cityOptions} onChange={setCity} style={[spInput, { width: widest ? widest + 20 : undefined }]} />
          </SpField>
          <SpField icon={CalendarDays} label="Check-in">
            {/* <input type="date">: the value as its text (form.13); Chrome's intrinsic date width has no measured row for this font (form.12): the port's field is as wide as its text */}
            <Field
              value={dates.in}
              onChangeText={(v) =>
                setDates({ in: v, out: v >= dates.out ? today(nightsBetween(today(), v) + 1) : dates.out })
              }
              style={spInput}
              name=""
            />
          </SpField>
          <SpField icon={CalendarDays} label="Check-out">
            <Field value={dates.out} onChangeText={(v) => setDates({ ...dates, out: v })} style={spInput} name="" />
          </SpField>
          <SpField icon={Users} label="Guests">
            {/* .stepper: row, gap 10, 700; the buttons 26 x 26 circles with a border; their text is the user-agent button font (13.333px) */}
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <StepBtn label="−" onPress={() => setGuests(Math.max(1, guests - 1))} />
              <T style={font('700')}>{String(guests)}</T>
              <StepBtn label="+" onPress={() => setGuests(Math.min(10, guests + 1))} />
            </View>
          </SpField>
          <SpField icon={Search} label="Keyword" grow2>
            <TextInput
              value={q}
              onChangeText={setQ}
              placeholder="Hotel name, area…"
              placeholderTextColor={PLACEHOLDER}
              accessibilityLabel="Hotel name, area…"
              autoCapitalize="none"
              autoCorrect={false}
              onSubmitEditing={() => router.setParams({ q: q || undefined })}
              style={{ ...spInput, height: 22.5 + 4, fontSize: 15, lineHeight: 22.5, color: t.c.text }}
            />
          </SpField>
          <Btn label="Search" kind="primary" icon={Search} onPress={() => router.setParams({ q: q || undefined })} />
        </View>
      </Grad>

      {/* .chips: a row that scrolls sideways, gap 8, padding 2 2 8 */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingTop: 2, paddingHorizontal: 2, paddingBottom: 8 }}>
        <Chip label="🌏 All" active={!city} onPress={() => setCity('')} />
        {CITIES.map((c) => (
          <Chip key={c.name} label={`${c.emoji} ${c.name}`} active={city === c.name} onPress={() => setCity(c.name)} />
        ))}
      </ScrollView>

      {deal && !city && !q ? (
        // .deal.card: the hotel's gradient at 120deg, white, no border, a wrapping row (space-between, centred, gap 16)
        <Grad
          deg={120}
          colors={[deal.grad[0], deal.grad[1]]}
          style={{ borderRadius: t.radius, padding: t.pad, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 16, overflow: 'hidden' }}
        >
          <View style={{ flexShrink: 1 }}>
            <Badge
              icon={Timer}
              text={`Deal of the day · ends in ${clock}`}
              style={{ alignSelf: 'flex-start', backgroundColor: 'rgba(255, 255, 255, 0.25)' }}
              textStyle={{ color: '#ffffff' }}
            />
            {/* .deal h2: 1.5em of 15px, margin 10 0 4 */}
            <T accessibilityRole="header" style={[size(22.5, 1.2), font('700'), { color: '#ffffff', letterSpacing: -0.225, marginTop: 10, marginBottom: 4 }]}>
              {deal.name}
            </T>
            <T style={{ color: '#ffffff', marginBottom: 8 }}>
              {deal.city} · ★ {deal.rating} · save {deal.discount}% — now {inr(deal.price * (1 - deal.discount / 100))}/night
            </T>
          </View>
          <Btn label="Grab the deal →" kind="white" link onPress={() => router.push(`/hotel/${deal.id}`)} />
          {/* .deal-emoji is display: none below 600px */}
        </Grad>
      ) : null}

      {recent.length > 0 && !q && !city ? (
        <View>
          <T accessibilityRole="header" style={[size(16.8, 1.2), font('700'), { letterSpacing: -0.168, marginBottom: 6 }]}>
            Recently viewed
          </T>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 12, paddingTop: 6, paddingHorizontal: 2, paddingBottom: 10 }}>
            {recent.map((id) => {
              const h = byId(id);
              return h ? (
                <Pressable
                  key={id}
                  accessibilityRole="link"
                  accessibilityLabel={`${h.icon} ${h.name} ${h.city}`}
                  onPress={() => router.push(`/hotel/${id}`)}
                  style={{ flexDirection: 'row', gap: 10, alignItems: 'center', minWidth: 230, padding: 10, backgroundColor: t.c.surface, borderWidth: 1, borderColor: t.c.border, borderRadius: t.radius }}
                >
                  <Grad deg={135} colors={[h.grad[0], h.grad[1]]} style={{ width: 44, height: 44, borderRadius: 12, alignItems: 'center', justifyContent: 'center' }}>
                    <T style={size(22)}>{h.icon}</T>
                  </Grad>
                  <View>
                    <T style={[size(14.08), font('700')]}>{h.name}</T>
                    <T style={[size(12.5), { color: t.c.muted }]}>{h.city}</T>
                  </View>
                </Pressable>
              ) : null;
            })}
          </ScrollView>
        </View>
      ) : null}

      {/* .row.between: the filter button and the count, then the sort select (220 wide) */}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 10, flexShrink: 1 }}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={activeFilters > 0 ? `Filters ${activeFilters}` : 'Filters'}
            onPress={() => setShowFilters((s) => !s)}
            style={{ flexDirection: 'row', alignItems: 'center', gap: 8, borderWidth: 1, borderColor: t.c.border, borderRadius: t.radius * 0.7, paddingVertical: 10, paddingHorizontal: 16 }}
          >
            <SlidersHorizontal size={16} color={t.c.text} />
            <T style={font('600')}>Filters</T>
            {activeFilters > 0 ? <Badge text={String(activeFilters)} /> : null}
          </Pressable>
          {activeFilters > 0 ? <Btn label="Clear" kind="soft" sm icon={X} row onPress={clear} /> : null}
          <T style={{ color: t.c.muted, flexShrink: 1 }}>
            {list.length} stays · {nights} night{nights > 1 ? 's' : ''} · {guests} guest{guests > 1 ? 's' : ''}
          </T>
        </View>
        <Select
          value={sort}
          onChange={setSort}
          style={{ width: 220 }}
          options={[
            { value: 'recommended', label: 'Sort: Recommended' },
            { value: 'price-asc', label: 'Price: Low to high' },
            { value: 'price-desc', label: 'Price: High to low' },
            { value: 'rating', label: 'Guest rating' },
            { value: 'distance', label: 'Distance from centre' },
          ]}
        />
      </View>

      {showFilters ? (
        // .card.filters: a grid with gap 16; each group's row 6 below its label
        <Card style={{ gap: 16 }}>
          <View>
            <Label text={`Max price / night: ${inr(maxPrice)}`} />
            <Range value={maxPrice} min={1500} max={15000} step={250} onChange={setMaxPrice} />
          </View>
          <View>
            <Label text="Hotel class" />
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 10, marginTop: 6 }}>
              {[0, 3, 4, 5].map((s) => (
                <Chip key={s} label={s ? `${s}★ & up` : 'Any'} active={stars === s} onPress={() => setStars(s)} />
              ))}
            </View>
          </View>
          <View>
            <Label text="Property type" />
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 10, marginTop: 6 }}>
              {TYPES.map((ty) => (
                <Chip key={ty} label={ty} active={types.includes(ty)} onPress={() => toggle(types, setTypes, ty)} />
              ))}
            </View>
          </View>
          <View>
            <Label text="Amenities" />
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 10, marginTop: 6 }}>
              {AMENITIES.map((a) => (
                <Chip key={a.k} label={`${a.i} ${a.l}`} active={amen.includes(a.k)} onPress={() => toggle(amen, setAmen, a.k)} />
              ))}
            </View>
          </View>
          <CheckRow checked={freeCancel} onChange={setFreeCancel} text="Free cancellation only" />
        </Card>
      ) : null}

      {list.length ? (
        // .grid.cards: one column at this width (auto-fill, minmax(260px, 1fr)), gap var(--gap)
        <View style={{ gap: t.gap }}>
          {list.map((h) => (
            <HotelCard key={h.id} h={h} nights={nights} />
          ))}
        </View>
      ) : (
        <Empty
          icon="🔍"
          title="No stays match your filters"
          text="Try widening the price range or removing a few amenities."
          action={<Btn label="Clear filters" kind="primary" onPress={clear} style={{ alignSelf: 'center' }} />}
        />
      )}
    </Page>
  );
}

/** .stepper button: 26 x 26, a circle, 1 dp border, the surface colour; the text in Chrome's button font (13.333px, line-height normal). */
function StepBtn({ label, onPress }: { label: string; onPress: () => void }) {
  const t = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={{ width: 26, height: 26, borderRadius: 13, borderWidth: 1, borderColor: t.c.border, backgroundColor: t.c.surface, alignItems: 'center', justifyContent: 'center' }}
    >
      <T style={{ fontSize: 13.333, lineHeight: undefined, includeFontPadding: false, color: t.c.text }}>{label}</T>
    </Pressable>
  );
}
