package com.petmood.alarm;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.os.PowerManager;

import androidx.core.content.ContextCompat;

import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.Locale;

public class PetMoodAlarmReceiver extends BroadcastReceiver {
    public static final String ACTION_FIRE = "com.petmood.alarm.ACTION_FIRE";
    public static final String ACTION_DISMISS = "com.petmood.alarm.ACTION_DISMISS";
    public static final String ACTION_SNOOZE = "com.petmood.alarm.ACTION_SNOOZE";

    @Override
    public void onReceive(Context context, Intent intent) {
        if (intent == null) return;
        String action = intent.getAction();
        if (action == null) return;

        if (ACTION_DISMISS.equals(action)) {
            handleDismiss(context, intent);
            return;
        }

        if (ACTION_SNOOZE.equals(action)) {
            handleSnooze(context, intent);
            return;
        }

        if (ACTION_FIRE.equals(action)) {
            handleFire(context, intent);
        }
    }

    @SuppressWarnings("deprecation")
    private void handleFire(Context context, Intent intent) {
        PetMoodAlarmStorage.AlarmItem item = PetMoodAlarmStorage.AlarmItem.fromIntent(intent);
        if (item == null) return;

        // Acquire a brief wake lock to wake CPU & screen while the foreground service starts.
        PowerManager pm = (PowerManager) context.getSystemService(Context.POWER_SERVICE);
        if (pm != null) {
            PowerManager.WakeLock wl = null;
            try {
                wl = pm.newWakeLock(
                    PowerManager.FULL_WAKE_LOCK
                        | PowerManager.ACQUIRE_CAUSES_WAKEUP
                        | PowerManager.ON_AFTER_RELEASE,
                    "PetMood:AlarmFireWakeLock"
                );
                wl.acquire(15_000L);
            } catch (Exception ignored) {
                try {
                    wl = pm.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "PetMood:AlarmFirePartial");
                    wl.acquire(15_000L);
                } catch (Exception ignoredAgain) {
                    // Continue starting service without explicit wake lock
                }
            }
        }

        Intent serviceIntent = new Intent(context.getApplicationContext(), PetMoodAlarmService.class);
        serviceIntent.setAction(PetMoodAlarmService.ACTION_START);
        item.writeToIntent(serviceIntent);

        try {
            ContextCompat.startForegroundService(context.getApplicationContext(), serviceIntent);
        } catch (Exception ignored) {
            try {
                context.getApplicationContext().startService(serviceIntent);
            } catch (Exception ignoredAgain) {
                // Ignore if OS blocks background start
            }
        }
    }

    private void handleDismiss(Context context, Intent intent) {
        String eventId = intent.getStringExtra(PetMoodAlarmStorage.EXTRA_EVENT_ID);
        if (eventId == null || eventId.isEmpty()) {
            PetMoodAlarmStorage.AlarmItem active = PetMoodAlarmStorage.getActiveAlarm(context);
            eventId = active != null ? active.eventId : "";
        }

        PetMoodAlarmService.stopService(context);
        PetMoodAlarmStorage.clearActiveAlarm(context);
        PetMoodAlarmStorage.cancelSnoozeForEvent(context, eventId);
        PetMoodAlarmPlugin.notifyAlarmDismissed(eventId);
    }

    private void handleSnooze(Context context, Intent intent) {
        PetMoodAlarmStorage.AlarmItem current = PetMoodAlarmStorage.AlarmItem.fromIntent(intent);
        if (current == null) {
            current = PetMoodAlarmStorage.getActiveAlarm(context);
        }

        PetMoodAlarmService.stopService(context);
        PetMoodAlarmStorage.clearActiveAlarm(context);

        if (current == null) return;

        long nowMs = System.currentTimeMillis();
        long snoozeAtMs = PetMoodAlarmStorage.computeNextSnoozeAtMs(
            current.triggerAtMs,
            nowMs,
            PetMoodAlarmStorage.DEFAULT_SNOOZE_DELAY_MS
        );
        String timeLabel = new SimpleDateFormat("HH:mm", Locale.getDefault()).format(new Date(snoozeAtMs));
        int snoozeId = ("snooze|" + current.eventId + "|" + snoozeAtMs).hashCode() & 0x7fffffff;
        if (snoozeId == 0) snoozeId = 1;

        PetMoodAlarmStorage.AlarmItem snoozeItem = new PetMoodAlarmStorage.AlarmItem(
            snoozeId,
            current.eventId,
            current.title,
            current.animals,
            timeLabel,
            current.originalTimeLabel,
            current.frequency,
            snoozeAtMs,
            true
        );

        PetMoodAlarmStorage.addAndScheduleAlarm(context, snoozeItem);
        PetMoodAlarmPlugin.notifyAlarmSnoozed(current.eventId, snoozeAtMs);
    }
}
