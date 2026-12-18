// The part of react-native-push-notification (6.1) that coronika calls, written on expo-notifications, so the call sites
// in Settings/logic.js stay as they were. Local notifications only: the original never registered for remote ones.
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

let channelId = 'default';
let responseSubscription;

Notifications.setNotificationHandler({
  // ignoreInForeground: false in the original: show it while the app is open
  handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false }),
});

const PushNotification = {
  configure({ onNotification }) {
    if (responseSubscription) responseSubscription.remove();
    responseSubscription = Notifications.addNotificationResponseReceivedListener((response) => {
      const { data } = response.notification.request.content;
      onNotification({ data, tag: data?.tag, finish: () => {} });
    });
  },

  createChannel({ channelId: id, channelName, importance, vibrate }) {
    channelId = id;
    if (Platform.OS !== 'android') return;
    // importance 4 = IMPORTANCE_HIGH in both APIs
    Notifications.setNotificationChannelAsync(id, {
      name: channelName,
      importance: importance === 4 ? Notifications.AndroidImportance.HIGH : Notifications.AndroidImportance.DEFAULT,
      enableVibrate: !!vibrate,
      sound: 'default',
    }).catch(() => {});
  },

  removeAllDeliveredNotifications() {
    Notifications.dismissAllNotificationsAsync().catch(() => {});
  },

  cancelAllLocalNotifications() {
    Notifications.cancelAllScheduledNotificationsAsync().catch(() => {});
  },

  localNotificationSchedule({ title, message, date, repeatType, userInfo, channelId: id }) {
    const when = new Date(date);
    const trigger =
      repeatType === 'day'
        ? { type: Notifications.SchedulableTriggerInputTypes.DAILY, hour: when.getHours(), minute: when.getMinutes(), channelId: id || channelId }
        : { type: Notifications.SchedulableTriggerInputTypes.DATE, date: when, channelId: id || channelId };
    Notifications.scheduleNotificationAsync({ content: { title, body: message, data: userInfo || {} }, trigger }).catch(() => {});
  },

  // resolves like react-native-push-notification: { alert, badge, sound }
  async requestPermissions() {
    const { granted } = await Notifications.requestPermissionsAsync();
    return { alert: granted, badge: granted, sound: granted };
  },
};

export default PushNotification;
