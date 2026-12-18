// rewrite-anything proof hook, added at build time (the port's copy of the original's build-time hook, original/original.patch). Not part of the
// application: it opens one screen from a coronikaexpo://<screen>[?day=<n>] link, with the same navigate calls and the same
// actions the application's own buttons use, so each screen can be captured on its own.
import moment from 'moment';
import { setTimestamp as setTimestampDay } from './components/screens/Day/actions';

const TABS = { dashboard: 'Dashboard', directory: 'Directory', overview: 'Overview', tips: 'Tips' };
const STACK = {
  about: 'About',
  encounter: 'Encounter',
  export: 'Export',
  legal: 'Legal',
  menu: 'Menu',
  settings: 'Settings',
  'tip-am-i-infected': 'TipAmIInfected',
  'tip-avoid-crowds': 'TipAvoidCrowdsOfPeople',
  'tip-coughing-sneezing': 'TipCoughingSneezing',
  'tip-distance-mouthguard': 'TipDistanceAndMouthguard',
  'tip-mouthguard': 'TipMouthguard',
  'tip-not-feeling-well': 'TipNotFeelingWell',
  'tip-reliable-sources': 'TipReliableSources',
  'tip-washing-hands': 'TipWashingHands',
  ventilation: 'VentilationMode',
  day: 'Day',
};

export const openRwaRoute = (url, navigation, dispatch) => {
  if (!url || !url.startsWith('coronikaexpo://')) return;
  const [path, query = ''] = url.substring('coronikaexpo://'.length).replace(/^\/+/, '').split('?');
  const name = path.replace(/\/+$/, '');
  const daysAgo = parseInt((query.match(/(?:^|&)day=(\d+)/) || [])[1] || '0', 10);
  const day = moment().hours(0).minutes(0).seconds(0).milliseconds(0).subtract(daysAgo, 'days').valueOf();
  if (TABS[name]) {
    navigation.navigate('App', { screen: 'App', params: { screen: TABS[name] } });
  } else if (STACK[name]) {
    // the add-entry tab button and a tap on a day set the day first (App/ui.jsx, Dashboard/ui.jsx)
    if (name === 'encounter' || name === 'day') dispatch(setTimestampDay(day));
    navigation.navigate('App', { screen: STACK[name] });
  }
};
