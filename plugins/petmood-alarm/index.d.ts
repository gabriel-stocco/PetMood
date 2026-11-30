import type { PluginListenerHandle } from '@capacitor/core';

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

export interface NativeAlarmPermissionsResult {
  exactAlarm: 'granted' | 'denied';
  fullScreenIntent: 'granted' | 'denied';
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

export interface PetMoodAlarmPlugin {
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

export declare const PetMoodAlarm: PetMoodAlarmPlugin;
