import { Capacitor, registerPlugin, type PluginListenerHandle } from '@capacitor/core';
import { IS_NATIVE } from './platform';

export interface NativeAlarmScheduleItem {
  id: number;
  eventId: string;
  title: string;
  animals: string;
  timeLabel: string;
  originalTimeLabel?: string;
  frequency: string;
  triggerAtMs: number;
  isSnooze?: boolean;
}

export interface NativeAlarmPayload {
  id: number;
  eventId: string;
  title: string;
  animals: string;
  timeLabel: string;
  originalTimeLabel?: string;
  frequency: string;
  triggerAtMs: number;
  isSnooze: boolean;
}

export interface NativeSnoozeOptions {
  id?: number;
  eventId: string;
  title: string;
  animals: string;
  timeLabel?: string;
  originalTimeLabel?: string;
  frequency?: string;
  triggerAtMs?: number;
  minutes?: number;
}

export interface NativeAlarmPermissionsResult {
  exactAlarm: 'granted' | 'denied';
  fullScreenIntent: 'granted' | 'denied';
}

interface PetMoodAlarmPluginInterface {
  scheduleAlarms(options: { alarms: NativeAlarmScheduleItem[] }): Promise<void>;
  snoozeAlarm(options: NativeSnoozeOptions): Promise<{ alarm: NativeAlarmPayload }>;
  cancelSnooze(options: { eventId: string }): Promise<void>;
  getSnoozedAlarms(): Promise<{ snoozes: NativeAlarmPayload[] }>;
  cancelAllAlarms(): Promise<void>;
  getActiveAlarm(): Promise<{ alarm: NativeAlarmPayload | null }>;
  stopRinging(): Promise<void>;
  checkPermissions(): Promise<NativeAlarmPermissionsResult>;
  requestExactAlarmPermission(): Promise<NativeAlarmPermissionsResult>;
  requestFullScreenIntentPermission(): Promise<NativeAlarmPermissionsResult>;
  addListener(
    eventName: 'alarmTriggered',
    listenerFunc: (alarm: NativeAlarmPayload) => void
  ): Promise<PluginListenerHandle>;
  addListener(
    eventName: 'alarmDismissed',
    listenerFunc: (data: { eventId: string }) => void
  ): Promise<PluginListenerHandle>;
  addListener(
    eventName: 'alarmSnoozed',
    listenerFunc: (data: { eventId: string; snoozeUntilMs: number }) => void
  ): Promise<PluginListenerHandle>;
}

const PetMoodAlarm = registerPlugin<PetMoodAlarmPluginInterface>('PetMoodAlarm');

export function isNativeAlarmPluginAvailable(): boolean {
  return IS_NATIVE && Capacitor.isPluginAvailable('PetMoodAlarm');
}

export async function scheduleNativeFullScreenAlarms(
  alarms: NativeAlarmScheduleItem[]
): Promise<boolean> {
  if (!isNativeAlarmPluginAvailable()) return false;
  try {
    await PetMoodAlarm.scheduleAlarms({ alarms });
    return true;
  } catch {
    return false;
  }
}

export async function snoozeNativeAlarm(
  options: NativeSnoozeOptions
): Promise<NativeAlarmPayload | null> {
  if (!isNativeAlarmPluginAvailable()) return null;
  try {
    const res = await PetMoodAlarm.snoozeAlarm(options);
    return res?.alarm ?? null;
  } catch {
    return null;
  }
}

export async function cancelNativeAlarmSnooze(eventId: string): Promise<void> {
  if (!eventId || !isNativeAlarmPluginAvailable()) return;
  try {
    await PetMoodAlarm.cancelSnooze({ eventId });
  } catch {
    // Ignore cleanup errors
  }
}

export async function getNativeSnoozedAlarms(): Promise<NativeAlarmPayload[]> {
  if (!isNativeAlarmPluginAvailable()) return [];
  try {
    const res = await PetMoodAlarm.getSnoozedAlarms();
    return Array.isArray(res?.snoozes) ? res.snoozes : [];
  } catch {
    return [];
  }
}

export async function cancelAllNativeFullScreenAlarms(): Promise<void> {
  if (!isNativeAlarmPluginAvailable()) return;
  try {
    await PetMoodAlarm.cancelAllAlarms();
  } catch {
    // Ignore cleanup errors
  }
}

export async function getActiveNativeAlarm(): Promise<NativeAlarmPayload | null> {
  if (!isNativeAlarmPluginAvailable()) return null;
  try {
    const res = await PetMoodAlarm.getActiveAlarm();
    return res?.alarm ?? null;
  } catch {
    return null;
  }
}

export async function stopNativeAlarmRinging(): Promise<void> {
  if (!isNativeAlarmPluginAvailable()) return;
  try {
    await PetMoodAlarm.stopRinging();
  } catch {
    // Ignore stop errors
  }
}

export async function checkNativeAlarmPermissions(): Promise<NativeAlarmPermissionsResult | null> {
  if (!isNativeAlarmPluginAvailable()) return null;
  try {
    return await PetMoodAlarm.checkPermissions();
  } catch {
    return null;
  }
}

export async function requestNativeExactAlarmSetting(): Promise<NativeAlarmPermissionsResult | null> {
  if (!isNativeAlarmPluginAvailable()) return null;
  try {
    return await PetMoodAlarm.requestExactAlarmPermission();
  } catch {
    return null;
  }
}

export async function requestNativeFullScreenIntentSetting(): Promise<NativeAlarmPermissionsResult | null> {
  if (!isNativeAlarmPluginAvailable()) return null;
  try {
    return await PetMoodAlarm.requestFullScreenIntentPermission();
  } catch {
    return null;
  }
}

export async function subscribeNativeAlarmEvents(handlers: {
  onTriggered: (alarm: NativeAlarmPayload) => void;
  onDismissed: (eventId: string) => void;
  onSnoozed: (eventId: string, snoozeUntilMs: number) => void;
}): Promise<() => void> {
  if (!isNativeAlarmPluginAvailable()) {
    return () => undefined;
  }
  const handles: PluginListenerHandle[] = [];
  try {
    handles.push(await PetMoodAlarm.addListener('alarmTriggered', handlers.onTriggered));
    handles.push(
      await PetMoodAlarm.addListener('alarmDismissed', (data) =>
        handlers.onDismissed(data?.eventId || '')
      )
    );
    handles.push(
      await PetMoodAlarm.addListener('alarmSnoozed', (data) =>
        handlers.onSnoozed(data?.eventId || '', Number(data?.snoozeUntilMs || 0))
      )
    );
  } catch {
    // Ignore listener registration errors
  }
  return () => {
    handles.forEach((h) => {
      void h.remove().catch(() => undefined);
    });
  };
}
