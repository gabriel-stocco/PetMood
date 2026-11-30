package com.petmood.alarm;

import android.app.AlarmManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Build;

import com.getcapacitor.JSObject;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.util.ArrayList;
import java.util.List;

public final class PetMoodAlarmStorage {
    private static final String PREFS_NAME = "petmood_native_alarms_prefs";
    private static final String KEY_SCHEDULED = "scheduled_alarms";
    private static final String KEY_ACTIVE = "active_ringing_alarm";

    public static final long DEFAULT_SNOOZE_DELAY_MS = 5L * 60L * 1000L;

    public static final String EXTRA_ID = "petmood_alarm_id";
    public static final String EXTRA_EVENT_ID = "petmood_alarm_event_id";
    public static final String EXTRA_TITLE = "petmood_alarm_title";
    public static final String EXTRA_ANIMALS = "petmood_alarm_animals";
    public static final String EXTRA_TIME_LABEL = "petmood_alarm_time_label";
    public static final String EXTRA_ORIGINAL_TIME_LABEL = "petmood_alarm_original_time_label";
    public static final String EXTRA_FREQUENCY = "petmood_alarm_frequency";
    public static final String EXTRA_TRIGGER_AT = "petmood_alarm_trigger_at";
    public static final String EXTRA_IS_SNOOZE = "petmood_alarm_is_snooze";
    public static final String EXTRA_WAKE_LAUNCH = "petmood_alarm_wake";

    private PetMoodAlarmStorage() {}

    /**
     * Computes the next snooze timestamp by adding delayMs (default +5 min) to the alarm's
     * scheduled base trigger time. If OS delay or late user response means base + delay is
     * already in the past (or < 15s away), advances in delayMs steps until safely in the future.
     */
    public static long computeNextSnoozeAtMs(long baseTriggerMs, long nowMs, long delayMs) {
        long safeDelayMs = Math.max(60_000L, delayMs);
        long base = baseTriggerMs > 0L ? baseTriggerMs : nowMs;
        long candidate = base + safeDelayMs;
        int guard = 0;
        while (candidate <= nowMs + 15_000L && guard < 1440) {
            candidate += safeDelayMs;
            guard++;
        }
        if (candidate <= nowMs + 15_000L) {
            candidate = nowMs + safeDelayMs;
        }
        return candidate;
    }

    public static final class AlarmItem {
        public final int id;
        public final String eventId;
        public final String title;
        public final String animals;
        public final String timeLabel;
        public final String originalTimeLabel;
        public final String frequency;
        public final long triggerAtMs;
        public final boolean isSnooze;

        public AlarmItem(
            int id,
            String eventId,
            String title,
            String animals,
            String timeLabel,
            String originalTimeLabel,
            String frequency,
            long triggerAtMs,
            boolean isSnooze
        ) {
            this.id = id;
            this.eventId = eventId != null ? eventId : "";
            this.title = title != null && !title.isEmpty() ? title : "Alarme PetMood";
            this.animals = animals != null ? animals : "";
            this.timeLabel = timeLabel != null ? timeLabel : "";
            this.originalTimeLabel =
                originalTimeLabel != null && !originalTimeLabel.isEmpty()
                    ? originalTimeLabel
                    : this.timeLabel;
            this.frequency = frequency != null ? frequency : "";
            this.triggerAtMs = triggerAtMs;
            this.isSnooze = isSnooze;
        }

        public JSONObject toJson() throws JSONException {
            JSONObject obj = new JSONObject();
            obj.put("id", id);
            obj.put("eventId", eventId);
            obj.put("title", title);
            obj.put("animals", animals);
            obj.put("timeLabel", timeLabel);
            obj.put("originalTimeLabel", originalTimeLabel);
            obj.put("frequency", frequency);
            obj.put("triggerAtMs", triggerAtMs);
            obj.put("isSnooze", isSnooze);
            return obj;
        }

        public JSObject toJSObject() {
            JSObject obj = new JSObject();
            obj.put("id", id);
            obj.put("eventId", eventId);
            obj.put("title", title);
            obj.put("animals", animals);
            obj.put("timeLabel", timeLabel);
            obj.put("originalTimeLabel", originalTimeLabel);
            obj.put("frequency", frequency);
            obj.put("triggerAtMs", triggerAtMs);
            obj.put("isSnooze", isSnooze);
            return obj;
        }

        public void writeToIntent(Intent intent) {
            intent.putExtra(EXTRA_ID, id);
            intent.putExtra(EXTRA_EVENT_ID, eventId);
            intent.putExtra(EXTRA_TITLE, title);
            intent.putExtra(EXTRA_ANIMALS, animals);
            intent.putExtra(EXTRA_TIME_LABEL, timeLabel);
            intent.putExtra(EXTRA_ORIGINAL_TIME_LABEL, originalTimeLabel);
            intent.putExtra(EXTRA_FREQUENCY, frequency);
            intent.putExtra(EXTRA_TRIGGER_AT, triggerAtMs);
            intent.putExtra(EXTRA_IS_SNOOZE, isSnooze);
        }

        public static AlarmItem fromJson(JSONObject obj) {
            if (obj == null) return null;
            int id = obj.optInt("id", 0);
            if (id <= 0) return null;
            String timeLabel = obj.optString("timeLabel", "");
            String originalTimeLabel = obj.optString("originalTimeLabel", timeLabel);
            return new AlarmItem(
                id,
                obj.optString("eventId", ""),
                obj.optString("title", "Alarme PetMood"),
                obj.optString("animals", ""),
                timeLabel,
                originalTimeLabel,
                obj.optString("frequency", ""),
                obj.optLong("triggerAtMs", 0L),
                obj.optBoolean("isSnooze", false)
            );
        }

        public static AlarmItem fromIntent(Intent intent) {
            if (intent == null) return null;
            int id = intent.getIntExtra(EXTRA_ID, 0);
            String eventId = intent.getStringExtra(EXTRA_EVENT_ID);
            String title = intent.getStringExtra(EXTRA_TITLE);
            if (id <= 0 && (eventId == null || eventId.isEmpty()) && (title == null || title.isEmpty())) {
                return null;
            }
            String timeLabel = intent.getStringExtra(EXTRA_TIME_LABEL);
            String originalTimeLabel = intent.getStringExtra(EXTRA_ORIGINAL_TIME_LABEL);
            return new AlarmItem(
                id > 0 ? id : (int) (System.currentTimeMillis() & 0x7fffffff),
                eventId != null ? eventId : "",
                title != null ? title : "Alarme PetMood",
                intent.getStringExtra(EXTRA_ANIMALS),
                timeLabel,
                originalTimeLabel != null && !originalTimeLabel.isEmpty() ? originalTimeLabel : timeLabel,
                intent.getStringExtra(EXTRA_FREQUENCY),
                intent.getLongExtra(EXTRA_TRIGGER_AT, System.currentTimeMillis()),
                intent.getBooleanExtra(EXTRA_IS_SNOOZE, false)
            );
        }
    }

    private static SharedPreferences prefs(Context context) {
        return context.getApplicationContext().getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
    }

    public static List<AlarmItem> getScheduledAlarms(Context context) {
        List<AlarmItem> items = new ArrayList<>();
        try {
            String raw = prefs(context).getString(KEY_SCHEDULED, "[]");
            JSONArray array = new JSONArray(raw);
            for (int i = 0; i < array.length(); i++) {
                AlarmItem item = AlarmItem.fromJson(array.optJSONObject(i));
                if (item != null) {
                    items.add(item);
                }
            }
        } catch (Exception ignored) {
            // Return empty list if storage cannot be read
        }
        return items;
    }

    public static List<AlarmItem> getPendingSnoozes(Context context) {
        List<AlarmItem> existing = getScheduledAlarms(context);
        List<AlarmItem> snoozes = new ArrayList<>();
        long now = System.currentTimeMillis();
        for (AlarmItem item : existing) {
            if (item != null && item.isSnooze && item.triggerAtMs > now + 1000L) {
                snoozes.add(item);
            }
        }
        return snoozes;
    }

    private static void saveScheduledAlarms(Context context, List<AlarmItem> items) {
        JSONArray array = new JSONArray();
        for (AlarmItem item : items) {
            try {
                array.put(item.toJson());
            } catch (JSONException ignored) {
                // Skip invalid entry
            }
        }
        prefs(context).edit().putString(KEY_SCHEDULED, array.toString()).apply();
    }

    public static void setActiveAlarm(Context context, AlarmItem item) {
        try {
            if (item == null) {
                prefs(context).edit().remove(KEY_ACTIVE).apply();
            } else {
                prefs(context).edit().putString(KEY_ACTIVE, item.toJson().toString()).apply();
            }
        } catch (Exception ignored) {
            // Ignore storage errors
        }
    }

    public static AlarmItem getActiveAlarm(Context context) {
        try {
            String raw = prefs(context).getString(KEY_ACTIVE, null);
            if (raw == null || raw.isEmpty()) return null;
            return AlarmItem.fromJson(new JSONObject(raw));
        } catch (Exception ignored) {
            return null;
        }
    }

    public static void clearActiveAlarm(Context context) {
        try {
            prefs(context).edit().remove(KEY_ACTIVE).apply();
        } catch (Exception ignored) {
            // Ignore storage errors
        }
    }

    public static void replaceAndScheduleAlarms(Context context, List<AlarmItem> nextItems) {
        cancelAllAlarms(context);
        long now = System.currentTimeMillis();
        List<AlarmItem> validFuture = new ArrayList<>();
        for (AlarmItem item : nextItems) {
            if (item != null && item.id > 0 && item.triggerAtMs > now + 1000L) {
                validFuture.add(item);
                scheduleSingleWithAlarmManager(context, item);
            }
        }
        saveScheduledAlarms(context, validFuture);
    }

    public static void addAndScheduleAlarm(Context context, AlarmItem item) {
        if (item == null || item.id <= 0) return;
        AlarmManager alarmManager = (AlarmManager) context.getSystemService(Context.ALARM_SERVICE);
        List<AlarmItem> current = getScheduledAlarms(context);
        List<AlarmItem> updated = new ArrayList<>();
        long now = System.currentTimeMillis();

        for (AlarmItem existing : current) {
            boolean sameId = existing.id == item.id;
            boolean replacingEventSnooze =
                item.isSnooze
                    && existing.isSnooze
                    && !item.eventId.isEmpty()
                    && item.eventId.equals(existing.eventId);

            if (sameId || replacingEventSnooze) {
                cancelSingleWithAlarmManager(context, alarmManager, existing);
                continue;
            }
            if (existing.triggerAtMs > now + 1000L) {
                updated.add(existing);
            }
        }

        if (item.triggerAtMs > now + 1000L) {
            updated.add(item);
            scheduleSingleWithAlarmManager(context, item);
        }
        saveScheduledAlarms(context, updated);
    }

    public static void cancelSnoozeForEvent(Context context, String eventId) {
        if (eventId == null || eventId.isEmpty()) return;
        AlarmManager alarmManager = (AlarmManager) context.getSystemService(Context.ALARM_SERVICE);
        List<AlarmItem> current = getScheduledAlarms(context);
        List<AlarmItem> remaining = new ArrayList<>();
        boolean changed = false;

        for (AlarmItem existing : current) {
            if (existing.isSnooze && eventId.equals(existing.eventId)) {
                cancelSingleWithAlarmManager(context, alarmManager, existing);
                changed = true;
            } else {
                remaining.add(existing);
            }
        }

        if (changed) {
            saveScheduledAlarms(context, remaining);
        }
    }

    public static void removeScheduledAlarmById(Context context, int id) {
        if (id <= 0) return;
        List<AlarmItem> current = getScheduledAlarms(context);
        List<AlarmItem> remaining = new ArrayList<>();
        boolean changed = false;
        for (AlarmItem existing : current) {
            if (existing.id == id) {
                changed = true;
            } else {
                remaining.add(existing);
            }
        }
        if (changed) {
            saveScheduledAlarms(context, remaining);
        }
    }

    public static void cancelAllAlarms(Context context) {
        AlarmManager alarmManager = (AlarmManager) context.getSystemService(Context.ALARM_SERVICE);
        List<AlarmItem> existing = getScheduledAlarms(context);
        if (alarmManager != null) {
            for (AlarmItem item : existing) {
                cancelSingleWithAlarmManager(context, alarmManager, item);
            }
        }
        saveScheduledAlarms(context, new ArrayList<>());
    }

    public static void rescheduleAll(Context context) {
        List<AlarmItem> existing = getScheduledAlarms(context);
        if (existing.isEmpty()) return;
        long now = System.currentTimeMillis();
        List<AlarmItem> remaining = new ArrayList<>();
        for (AlarmItem item : existing) {
            if (item.triggerAtMs > now + 1000L) {
                remaining.add(item);
                scheduleSingleWithAlarmManager(context, item);
            }
        }
        saveScheduledAlarms(context, remaining);
    }

    private static void cancelSingleWithAlarmManager(
        Context context,
        AlarmManager alarmManager,
        AlarmItem item
    ) {
        if (alarmManager == null || item == null) return;
        try {
            PendingIntent pi = buildFirePendingIntent(context, item);
            alarmManager.cancel(pi);
            pi.cancel();
        } catch (Exception ignored) {
            // Ignore cancel errors
        }
    }

    public static PendingIntent buildFirePendingIntent(Context context, AlarmItem item) {
        Intent intent = new Intent(context.getApplicationContext(), PetMoodAlarmReceiver.class);
        intent.setAction(PetMoodAlarmReceiver.ACTION_FIRE);
        item.writeToIntent(intent);
        int flags = PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE;
        return PendingIntent.getBroadcast(context.getApplicationContext(), item.id, intent, flags);
    }

    public static PendingIntent buildWakeActivityPendingIntent(Context context, AlarmItem item) {
        Intent intent = new Intent(context.getApplicationContext(), PetMoodAlarmWakeActivity.class);
        intent.addFlags(
            Intent.FLAG_ACTIVITY_NEW_TASK
                | Intent.FLAG_ACTIVITY_CLEAR_TOP
                | Intent.FLAG_ACTIVITY_SINGLE_TOP
        );
        intent.putExtra(EXTRA_WAKE_LAUNCH, true);
        item.writeToIntent(intent);
        int flags = PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE;
        return PendingIntent.getActivity(context.getApplicationContext(), item.id, intent, flags);
    }

    private static void scheduleSingleWithAlarmManager(Context context, AlarmItem item) {
        AlarmManager alarmManager = (AlarmManager) context.getSystemService(Context.ALARM_SERVICE);
        if (alarmManager == null) return;

        PendingIntent fireIntent = buildFirePendingIntent(context, item);
        PendingIntent showIntent = buildWakeActivityPendingIntent(context, item);

        boolean canExact = true;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            canExact = alarmManager.canScheduleExactAlarms();
        }

        if (canExact) {
            try {
                AlarmManager.AlarmClockInfo clockInfo =
                    new AlarmManager.AlarmClockInfo(item.triggerAtMs, showIntent);
                alarmManager.setAlarmClock(clockInfo, fireIntent);
                return;
            } catch (SecurityException ignored) {
                // Fall back to inexact idle-allowed alarm if exact permission was revoked
            }
        }

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            alarmManager.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, item.triggerAtMs, fireIntent);
        } else {
            alarmManager.set(AlarmManager.RTC_WAKEUP, item.triggerAtMs, fireIntent);
        }
    }
}
