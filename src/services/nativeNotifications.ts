/**
 * Android (Capacitor) system notifications and full-screen wake-up alarms.
 *
 * - Advance reminders (2d, 1d, 1h) and non-alarm events use `@capacitor/local-notifications`.
 * - Active alarms (`tipo_evento === 'Alarme' && alarme_ligado`) and snoozes use the native
 *   `PetMoodAlarm` Capacitor plugin (`AlarmManager.setAlarmClock` + ForegroundService +
 *   `USAGE_ALARM` ringtone & vibration + `FullScreenIntent` + `WakeLock`), so alarms wake
 *   the phone with the screen off and automatically open the app over the lock screen.
 */
import { LocalNotifications, type LocalNotificationSchema } from '@capacitor/local-notifications';
import type { Animal, Evento, Usuario } from '../types';
import { IS_NATIVE } from './platform';
import {
  cancelAllNativeFullScreenAlarms,
  checkNativeAlarmPermissions,
  getNativeSnoozedAlarms,
  isNativeAlarmPluginAvailable,
  requestNativeExactAlarmSetting,
  requestNativeFullScreenIntentSetting,
  scheduleNativeFullScreenAlarms,
  type NativeAlarmScheduleItem,
} from './nativeAlarm';
import {
  REMINDER_OFFSETS,
  formatReminderNotification,
  formatTimeHHMM,
  getAcceptedChannels,
  getEffectiveEventDateTimeMs,
  getEventAnimalNames,
} from './eventNotifications';

export type NativePermissionState = 'granted' | 'denied' | 'default';

export interface NativeNotificationActionEvent {
  eventId: string | null;
  actionId: string;
  isAlarm: boolean;
}

const REMINDER_CHANNEL = 'petmood-lembretes';
// Android 8+ rejects NotificationChannel importance > 4 (IMPORTANCE_HIGH).
// Use a fresh channel id with importance 4 so devices where the legacy importance-5
// channel failed to register receive a valid high-priority alarm channel.
const LEGACY_ALARM_CHANNEL = 'petmood-alarmes';
const ALARM_CHANNEL = 'petmood-alarmes-v2';
const ALARM_ACTION_TYPE = 'petmood-alarm-actions';
const NOTIFICATION_SMALL_ICON = 'ic_stat_petmood_paw';
const NOTIFICATION_LARGE_ICON = 'ic_petmood_paw_large';
const NOTIFICATION_ICON_COLOR = '#D96B08';
const MAX_SCHEDULED = 60; // Android caps pending alarms per app; keep well below it.

/** Fired on window after a permission request, so the schedule can be rebuilt. */
export const PERMISSION_EVENT = 'petmood-native-permission';

let permission: NativePermissionState = 'default';
let exactAlarmPermission: NativePermissionState = 'granted';
let fullScreenIntentPermission: NativePermissionState = 'granted';
let initPromise: Promise<void> | null = null;

function mapPermission(display: string): NativePermissionState {
  if (display === 'granted') return 'granted';
  if (display === 'denied') return 'denied';
  return 'default';
}

/** Last known notification permission (sync, for the existing UI); refreshed by init/request. */
export function getNativePermission(): NativePermissionState {
  return permission;
}

/** Last known Android exact-alarm setting (sync, for the existing UI). */
export function getExactAlarmPermission(): NativePermissionState {
  return exactAlarmPermission;
}

/** Last known Android 14+ full-screen intent permission (sync, for the existing UI). */
export function getFullScreenIntentPermission(): NativePermissionState {
  return fullScreenIntentPermission;
}

export async function refreshNativePermissions(): Promise<{
  display: NativePermissionState;
  exactAlarm: NativePermissionState;
  fullScreenIntent: NativePermissionState;
}> {
  if (!IS_NATIVE) {
    return { display: 'default', exactAlarm: 'granted', fullScreenIntent: 'granted' };
  }
  try {
    permission = mapPermission((await LocalNotifications.checkPermissions()).display);
  } catch {
    // keep last known value
  }
  const nativeAlarmPerms = await checkNativeAlarmPermissions();
  if (nativeAlarmPerms) {
    exactAlarmPermission = mapPermission(nativeAlarmPerms.exactAlarm);
    fullScreenIntentPermission = mapPermission(nativeAlarmPerms.fullScreenIntent);
  } else {
    try {
      const exact = await LocalNotifications.checkExactNotificationSetting();
      exactAlarmPermission = mapPermission(exact.exact_alarm);
    } catch {
      exactAlarmPermission = 'granted';
    }
    fullScreenIntentPermission = 'granted';
  }
  return {
    display: permission,
    exactAlarm: exactAlarmPermission,
    fullScreenIntent: fullScreenIntentPermission,
  };
}

export async function requestNativePermission(): Promise<NativePermissionState> {
  if (!IS_NATIVE) return 'default';
  try {
    permission = mapPermission((await LocalNotifications.requestPermissions()).display);
  } catch {
    // keep the last known value
  }
  await refreshNativePermissions();
  window.dispatchEvent(new Event(PERMISSION_EVENT));
  return permission;
}

export async function requestExactAlarmPermission(): Promise<NativePermissionState> {
  if (!IS_NATIVE) return 'granted';
  const nativeRes = await requestNativeExactAlarmSetting();
  if (nativeRes) {
    exactAlarmPermission = mapPermission(nativeRes.exactAlarm);
  } else {
    try {
      const res = await LocalNotifications.changeExactNotificationSetting();
      exactAlarmPermission = mapPermission(res.exact_alarm);
    } catch {
      // ignore on platforms without exact alarm setting
    }
  }
  window.dispatchEvent(new Event(PERMISSION_EVENT));
  return exactAlarmPermission;
}

export async function requestFullScreenIntentPermission(): Promise<NativePermissionState> {
  if (!IS_NATIVE) return 'granted';
  const nativeRes = await requestNativeFullScreenIntentSetting();
  if (nativeRes) {
    fullScreenIntentPermission = mapPermission(nativeRes.fullScreenIntent);
  }
  window.dispatchEvent(new Event(PERMISSION_EVENT));
  return fullScreenIntentPermission;
}

/** Creates channels, registers alarm actions, reads permissions and routes notification taps. */
export function initNativeNotifications(
  onAction: (action: NativeNotificationActionEvent) => void
): Promise<void> {
  if (!IS_NATIVE) return Promise.resolve();
  if (!initPromise) {
    initPromise = (async () => {
      await refreshNativePermissions();

      await LocalNotifications.deleteChannel({ id: LEGACY_ALARM_CHANNEL }).catch(() => undefined);

      await LocalNotifications.createChannel({
        id: REMINDER_CHANNEL,
        name: 'Lembretes de eventos',
        description: 'Avisos antes de consultas, vacinas, banhos e passeios',
        importance: 4,
        visibility: 1,
        vibration: true,
      }).catch(() => undefined);

      await LocalNotifications.createChannel({
        id: ALARM_CHANNEL,
        name: 'Alarmes PetMood',
        description: 'Alarmes programados dos seus pets',
        importance: 4,
        visibility: 1,
        vibration: true,
        lights: true,
        lightColor: '#D96B08',
      }).catch(() => undefined);

      await LocalNotifications.registerActionTypes({
        types: [
          {
            id: ALARM_ACTION_TYPE,
            actions: [
              { id: 'snooze', title: 'Soneca (+5 min)', foreground: true },
              { id: 'dismiss', title: 'Desligar', destructive: true, foreground: false },
            ],
          },
        ],
      }).catch(() => undefined);

      await LocalNotifications.addListener('localNotificationActionPerformed', (action) => {
        const extra = action.notification.extra as
          | { id_evento?: unknown; isAlarm?: unknown }
          | undefined;
        const eventId = typeof extra?.id_evento === 'string' ? extra.id_evento : null;
        onAction({
          eventId,
          actionId: action.actionId || 'tap',
          isAlarm: Boolean(extra?.isAlarm),
        });
      });
    })();
  }
  return initPromise;
}

/** Stable positive 31-bit id, so re-syncing replaces the same notification/alarm. */
function notificationId(key: string): number {
  let hash = 0;
  for (let i = 0; i < key.length; i += 1) {
    hash = (Math.imul(31, hash) + key.charCodeAt(i)) | 0;
  }
  return (hash & 0x7fffffff) || 1;
}

function getUpcomingOccurrences(ev: Evento, now: number): number[] {
  const firstMs = getEffectiveEventDateTimeMs(ev, now, 0);
  if (!firstMs) return [];

  const isRecurringAlarm =
    ev.tipo_evento === 'Alarme' &&
    ev.alarme_ligado &&
    Boolean(ev.frequencia) &&
    ev.frequencia !== 'Uma vez';

  if (!isRecurringAlarm) {
    return [firstMs];
  }

  const maxOccurrences =
    ev.frequencia === 'Diária' ? 7 : ev.frequencia === 'Semanal' ? 4 : 3;

  const cursor = new Date(firstMs);
  let guard = 0;
  while (cursor.getTime() <= now + 1_000 && guard < 4000) {
    if (ev.frequencia === 'Diária') {
      cursor.setDate(cursor.getDate() + 1);
    } else if (ev.frequencia === 'Semanal') {
      cursor.setDate(cursor.getDate() + 7);
    } else if (ev.frequencia === 'Mensal') {
      cursor.setMonth(cursor.getMonth() + 1);
    } else {
      break;
    }
    guard += 1;
  }

  const results: number[] = [];
  for (let i = 0; i < maxOccurrences; i += 1) {
    results.push(cursor.getTime());
    if (ev.frequencia === 'Diária') {
      cursor.setDate(cursor.getDate() + 1);
    } else if (ev.frequencia === 'Semanal') {
      cursor.setDate(cursor.getDate() + 7);
    } else if (ev.frequencia === 'Mensal') {
      cursor.setMonth(cursor.getMonth() + 1);
    } else {
      break;
    }
  }
  return results;
}

let syncChain: Promise<void> = Promise.resolve();

/** Cancels pending app notifications/alarms and schedules upcoming reminders & full-screen alarms. */
export function syncNativeReminders(
  eventos: Evento[],
  animais: Animal[],
  usuario: Usuario | null,
  snoozedAlarms?: Map<string, number>
): Promise<void> {
  if (!IS_NATIVE) return Promise.resolve();
  const snoozeSnapshot = snoozedAlarms ? new Map(snoozedAlarms) : new Map<string, number>();
  // Serialize: overlapping syncs must not interleave cancel/schedule.
  syncChain = syncChain
    .then(() => runSync(eventos, animais, usuario, snoozeSnapshot))
    .catch(() => undefined);
  return syncChain;
}

async function runSync(
  eventos: Evento[],
  animais: Animal[],
  usuario: Usuario | null,
  snoozedAlarms: Map<string, number>
): Promise<void> {
  await refreshNativePermissions();

  const useNativeWakeAlarms = isNativeAlarmPluginAvailable();

  const pending = await LocalNotifications.getPending();
  if (pending.notifications.length > 0) {
    await LocalNotifications.cancel({
      notifications: pending.notifications.map((n) => ({ id: n.id })),
    });
  }

  if (!usuario) {
    await cancelAllNativeFullScreenAlarms();
    return;
  }

  const now = Date.now();
  const plannedNotifications: LocalNotificationSchema[] = [];
  const plannedNativeAlarms: NativeAlarmScheduleItem[] = [];

  for (const ev of eventos) {
    const hasAppChannel = getAcceptedChannels(ev, usuario).includes('app');
    const isAlarm = ev.tipo_evento === 'Alarme' && ev.alarme_ligado;
    // Active alarms must ALWAYS be scheduled with the OS even if app reminders are unchecked.
    if (!hasAppChannel && !isAlarm) continue;

    const occurrences = getUpcomingOccurrences(ev, now);
    if (occurrences.length === 0) continue;

    const animaisNomes = getEventAnimalNames(ev, animais);

    occurrences.forEach((eventMs, occIndex) => {
      for (const offset of REMINDER_OFFSETS) {
        const ringsAlarm = isAlarm && offset.key === '0m';
        // Only schedule advance reminders (2d/1d/1h) for the next occurrence and when app channel is enabled.
        if (!ringsAlarm && (!hasAppChannel || occIndex > 0)) continue;

        const at = eventMs - offset.ms;
        if (at <= now + 1_500) continue;

        if (ringsAlarm && useNativeWakeAlarms) {
          const defaultLabel = ev.horario || formatTimeHHMM(eventMs);
          plannedNativeAlarms.push({
            id: notificationId(`alarm|${ev.id_evento}|${eventMs}`),
            eventId: ev.id_evento,
            title: ev.titulo,
            animals: animaisNomes,
            timeLabel: defaultLabel,
            originalTimeLabel: defaultLabel,
            frequency: ev.frequencia || '',
            triggerAtMs: at,
            isSnooze: false,
          });
          continue;
        }

        if (permission !== 'granted') continue;

        const { title, body } = ringsAlarm
          ? {
              title: '⏰ Alarme PetMood',
              body: `${ev.titulo} (${animaisNomes})${ev.horario ? ` • ${ev.horario}` : ''}`,
            }
          : formatReminderNotification(ev, offset.shortLabel, animaisNomes);

        plannedNotifications.push({
          id: notificationId(`${ev.id_evento}|${offset.key}|${eventMs}`),
          title,
          body,
          channelId: ringsAlarm ? ALARM_CHANNEL : REMINDER_CHANNEL,
          smallIcon: NOTIFICATION_SMALL_ICON,
          largeIcon: NOTIFICATION_LARGE_ICON,
          iconColor: NOTIFICATION_ICON_COLOR,
          actionTypeId: ringsAlarm ? ALARM_ACTION_TYPE : undefined,
          foreground: ringsAlarm,
          isExactNotification: true,
          schedule: { at: new Date(at), allowWhileIdle: true },
          autoCancel: true,
          extra: {
            id_evento: ev.id_evento,
            janela: offset.key,
            isAlarm: ringsAlarm,
            occurrenceMs: eventMs,
          },
        });
      }
    });
  }

  // Merge any active future snoozes already stored natively (e.g. from notification action
  // while the app was closed) so syncing never accidentally cancels an active snooze.
  const effectiveSnoozes = new Map<string, number>(snoozedAlarms);
  if (useNativeWakeAlarms) {
    const nativeSnoozes = await getNativeSnoozedAlarms();
    nativeSnoozes.forEach((item) => {
      if (item.eventId && item.triggerAtMs > now + 1_500) {
        const existing = effectiveSnoozes.get(item.eventId);
        if (!existing || item.triggerAtMs > existing) {
          effectiveSnoozes.set(item.eventId, item.triggerAtMs);
        }
      }
    });
  }

  // Schedule any active snoozed alarms natively so they fire even with screen off / app closed.
  effectiveSnoozes.forEach((snoozeUntilMs, eventId) => {
    if (snoozeUntilMs <= now + 1_500) return;
    const ev = eventos.find(
      (item) => item.id_evento === eventId && item.tipo_evento === 'Alarme' && item.alarme_ligado
    );
    if (!ev) return;
    const animaisNomes = getEventAnimalNames(ev, animais);
    const snoozeHorario = formatTimeHHMM(snoozeUntilMs);

    if (useNativeWakeAlarms) {
      plannedNativeAlarms.push({
        id: notificationId(`snooze|${ev.id_evento}|${snoozeUntilMs}`),
        eventId: ev.id_evento,
        title: ev.titulo,
        animals: animaisNomes,
        timeLabel: snoozeHorario,
        originalTimeLabel: ev.horario || snoozeHorario,
        frequency: ev.frequencia || '',
        triggerAtMs: snoozeUntilMs,
        isSnooze: true,
      });
      return;
    }

    if (permission !== 'granted') return;

    plannedNotifications.push({
      id: notificationId(`snooze|${ev.id_evento}|${snoozeUntilMs}`),
      title: '⏰ Alarme PetMood (Soneca)',
      body: `${ev.titulo} (${animaisNomes}) • ${snoozeHorario}`,
      channelId: ALARM_CHANNEL,
      smallIcon: NOTIFICATION_SMALL_ICON,
      largeIcon: NOTIFICATION_LARGE_ICON,
      iconColor: NOTIFICATION_ICON_COLOR,
      actionTypeId: ALARM_ACTION_TYPE,
      foreground: true,
      isExactNotification: true,
      schedule: { at: new Date(snoozeUntilMs), allowWhileIdle: true },
      autoCancel: true,
      extra: {
        id_evento: ev.id_evento,
        janela: '0m',
        isAlarm: true,
        snooze: true,
      },
    });
  });

  if (useNativeWakeAlarms) {
    plannedNativeAlarms.sort((a, b) => a.triggerAtMs - b.triggerAtMs);
    const alarmBatch = plannedNativeAlarms.slice(0, MAX_SCHEDULED);
    await scheduleNativeFullScreenAlarms(alarmBatch);
  }

  if (permission === 'granted' && plannedNotifications.length > 0) {
    plannedNotifications.sort(
      (a, b) => (a.schedule?.at?.getTime() ?? 0) - (b.schedule?.at?.getTime() ?? 0)
    );
    const batch = plannedNotifications.slice(0, MAX_SCHEDULED);
    await LocalNotifications.schedule({ notifications: batch });
  }
}

/** Shows a notification right now (used for foreground alarm snoozes). */
export async function showNativeNow(title: string, body: string, isAlarm: boolean): Promise<void> {
  if (!IS_NATIVE || permission !== 'granted') return;
  await LocalNotifications.schedule({
    notifications: [
      {
        id: notificationId(`now|${Date.now()}|${title}`),
        title,
        body,
        channelId: isAlarm ? ALARM_CHANNEL : REMINDER_CHANNEL,
        smallIcon: NOTIFICATION_SMALL_ICON,
        largeIcon: NOTIFICATION_LARGE_ICON,
        iconColor: NOTIFICATION_ICON_COLOR,
        actionTypeId: isAlarm ? ALARM_ACTION_TYPE : undefined,
        foreground: isAlarm,
        autoCancel: true,
        extra: { isAlarm },
      },
    ],
  }).catch(() => undefined);
}
