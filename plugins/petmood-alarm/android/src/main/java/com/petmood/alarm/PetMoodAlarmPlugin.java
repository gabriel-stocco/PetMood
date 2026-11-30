package com.petmood.alarm;

import android.app.Activity;
import android.app.AlarmManager;
import android.app.NotificationManager;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;
import android.view.WindowManager;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import org.json.JSONObject;

import java.lang.ref.WeakReference;
import java.text.SimpleDateFormat;
import java.util.ArrayList;
import java.util.Date;
import java.util.List;
import java.util.Locale;

@CapacitorPlugin(name = "PetMoodAlarm")
public class PetMoodAlarmPlugin extends Plugin {
    private static WeakReference<PetMoodAlarmPlugin> instanceRef = new WeakReference<>(null);

    @Override
    public void load() {
        super.load();
        instanceRef = new WeakReference<>(this);

        Activity activity = getActivity();
        if (activity != null) {
            Intent launchIntent = activity.getIntent();
            boolean isWakeLaunch = launchIntent != null
                && launchIntent.getBooleanExtra(PetMoodAlarmStorage.EXTRA_WAKE_LAUNCH, false);
            PetMoodAlarmStorage.AlarmItem active = PetMoodAlarmStorage.getActiveAlarm(getContext());
            if (isWakeLaunch || active != null || PetMoodAlarmService.isRinging()) {
                applyLockScreenFlags(activity, true);
            }
        }
    }

    @Override
    protected void handleOnNewIntent(Intent intent) {
        super.handleOnNewIntent(intent);
        if (intent == null) return;

        boolean isWakeLaunch = intent.getBooleanExtra(PetMoodAlarmStorage.EXTRA_WAKE_LAUNCH, false);
        PetMoodAlarmStorage.AlarmItem item = PetMoodAlarmStorage.AlarmItem.fromIntent(intent);
        if (item == null && (isWakeLaunch || PetMoodAlarmService.isRinging())) {
            item = PetMoodAlarmStorage.getActiveAlarm(getContext());
        }

        if (isWakeLaunch || item != null) {
            Activity activity = getActivity();
            if (activity != null) {
                applyLockScreenFlags(activity, true);
            }
            if (item != null) {
                notifyListeners("alarmTriggered", item.toJSObject(), true);
            }
        }
    }

    @Override
    protected void handleOnDestroy() {
        if (instanceRef.get() == this) {
            instanceRef.clear();
        }
        super.handleOnDestroy();
    }

    public static void notifyAlarmTriggered(PetMoodAlarmStorage.AlarmItem item) {
        PetMoodAlarmPlugin plugin = instanceRef.get();
        if (plugin == null || item == null) return;
        Activity activity = plugin.getActivity();
        if (activity != null) {
            activity.runOnUiThread(() -> applyLockScreenFlags(activity, true));
        }
        plugin.notifyListeners("alarmTriggered", item.toJSObject(), true);
    }

    public static void notifyAlarmDismissed(String eventId) {
        PetMoodAlarmPlugin plugin = instanceRef.get();
        if (plugin == null) return;
        Activity activity = plugin.getActivity();
        if (activity != null) {
            activity.runOnUiThread(() -> applyLockScreenFlags(activity, false));
        }
        JSObject payload = new JSObject();
        payload.put("eventId", eventId != null ? eventId : "");
        plugin.notifyListeners("alarmDismissed", payload, true);
    }

    public static void notifyAlarmSnoozed(String eventId, long snoozeUntilMs) {
        PetMoodAlarmPlugin plugin = instanceRef.get();
        if (plugin == null) return;
        Activity activity = plugin.getActivity();
        if (activity != null) {
            activity.runOnUiThread(() -> applyLockScreenFlags(activity, false));
        }
        JSObject payload = new JSObject();
        payload.put("eventId", eventId != null ? eventId : "");
        payload.put("snoozeUntilMs", snoozeUntilMs);
        plugin.notifyListeners("alarmSnoozed", payload, true);
    }

    @SuppressWarnings("deprecation")
    private static void applyLockScreenFlags(Activity activity, boolean enable) {
        if (activity == null) return;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O_MR1) {
            activity.setShowWhenLocked(enable);
            activity.setTurnScreenOn(enable);
        }
        if (enable) {
            activity.getWindow().addFlags(
                WindowManager.LayoutParams.FLAG_SHOW_WHEN_LOCKED
                    | WindowManager.LayoutParams.FLAG_TURN_SCREEN_ON
                    | WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON
            );
        } else {
            activity.getWindow().clearFlags(
                WindowManager.LayoutParams.FLAG_SHOW_WHEN_LOCKED
                    | WindowManager.LayoutParams.FLAG_TURN_SCREEN_ON
                    | WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON
            );
        }
    }

    @PluginMethod
    public void scheduleAlarms(PluginCall call) {
        JSArray rawAlarms = call.getArray("alarms");
        List<PetMoodAlarmStorage.AlarmItem> items = new ArrayList<>();
        if (rawAlarms != null) {
            for (int i = 0; i < rawAlarms.length(); i++) {
                JSONObject obj = rawAlarms.optJSONObject(i);
                PetMoodAlarmStorage.AlarmItem item = PetMoodAlarmStorage.AlarmItem.fromJson(obj);
                if (item != null) {
                    items.add(item);
                }
            }
        }
        PetMoodAlarmStorage.replaceAndScheduleAlarms(getContext(), items);
        call.resolve();
    }

    @PluginMethod
    public void snoozeAlarm(PluginCall call) {
        Context context = getContext();
        PetMoodAlarmStorage.AlarmItem active = PetMoodAlarmStorage.getActiveAlarm(context);

        PetMoodAlarmService.stopService(context);
        PetMoodAlarmStorage.clearActiveAlarm(context);
        Activity activity = getActivity();
        if (activity != null) {
            activity.runOnUiThread(() -> applyLockScreenFlags(activity, false));
        }

        String eventId = call.getString("eventId", active != null ? active.eventId : "");
        String title = call.getString("title", active != null ? active.title : "Alarme PetMood");
        String animals = call.getString("animals", active != null ? active.animals : "");
        String frequency = call.getString("frequency", active != null ? active.frequency : "");
        String originalTimeLabel = call.getString(
            "originalTimeLabel",
            active != null ? active.originalTimeLabel : ""
        );

        long nowMs = System.currentTimeMillis();
        Long requestedTriggerAtMs = call.getLong("triggerAtMs");
        long snoozeAtMs;
        if (requestedTriggerAtMs != null && requestedTriggerAtMs > nowMs + 1000L) {
            snoozeAtMs = requestedTriggerAtMs;
        } else {
            Integer minutes = call.getInt("minutes", 5);
            long delayMs = Math.max(1, minutes != null ? minutes : 5) * 60L * 1000L;
            long baseTriggerMs = active != null ? active.triggerAtMs : nowMs;
            snoozeAtMs = PetMoodAlarmStorage.computeNextSnoozeAtMs(baseTriggerMs, nowMs, delayMs);
        }

        String timeLabel = call.getString("timeLabel");
        if (timeLabel == null || timeLabel.isEmpty()) {
            timeLabel = new SimpleDateFormat("HH:mm", Locale.getDefault()).format(new Date(snoozeAtMs));
        }

        Integer providedId = call.getInt("id");
        int snoozeId =
            providedId != null && providedId > 0
                ? providedId
                : (("snooze|" + eventId + "|" + snoozeAtMs).hashCode() & 0x7fffffff);
        if (snoozeId == 0) snoozeId = 1;

        PetMoodAlarmStorage.AlarmItem snoozeItem = new PetMoodAlarmStorage.AlarmItem(
            snoozeId,
            eventId,
            title,
            animals,
            timeLabel,
            originalTimeLabel != null && !originalTimeLabel.isEmpty() ? originalTimeLabel : timeLabel,
            frequency,
            snoozeAtMs,
            true
        );

        PetMoodAlarmStorage.addAndScheduleAlarm(context, snoozeItem);

        JSObject result = new JSObject();
        result.put("alarm", snoozeItem.toJSObject());
        call.resolve(result);
    }

    @PluginMethod
    public void cancelSnooze(PluginCall call) {
        String eventId = call.getString("eventId", "");
        if (eventId != null && !eventId.isEmpty()) {
            PetMoodAlarmStorage.cancelSnoozeForEvent(getContext(), eventId);
        }
        call.resolve();
    }

    @PluginMethod
    public void getSnoozedAlarms(PluginCall call) {
        List<PetMoodAlarmStorage.AlarmItem> snoozes = PetMoodAlarmStorage.getPendingSnoozes(getContext());
        JSArray arr = new JSArray();
        for (PetMoodAlarmStorage.AlarmItem item : snoozes) {
            arr.put(item.toJSObject());
        }
        JSObject result = new JSObject();
        result.put("snoozes", arr);
        call.resolve(result);
    }

    @PluginMethod
    public void cancelAllAlarms(PluginCall call) {
        PetMoodAlarmStorage.cancelAllAlarms(getContext());
        call.resolve();
    }

    @PluginMethod
    public void getActiveAlarm(PluginCall call) {
        JSObject result = new JSObject();
        PetMoodAlarmStorage.AlarmItem active = PetMoodAlarmStorage.getActiveAlarm(getContext());
        if (active != null && PetMoodAlarmService.isRinging()) {
            result.put("alarm", active.toJSObject());
        } else {
            // If service already stopped (e.g. auto-stopped), clean stale state.
            if (active != null && !PetMoodAlarmService.isRinging()) {
                PetMoodAlarmStorage.clearActiveAlarm(getContext());
            }
            result.put("alarm", JSObject.NULL);
        }
        call.resolve(result);
    }

    @PluginMethod
    public void stopRinging(PluginCall call) {
        PetMoodAlarmService.stopService(getContext());
        PetMoodAlarmStorage.clearActiveAlarm(getContext());
        Activity activity = getActivity();
        if (activity != null) {
            activity.runOnUiThread(() -> applyLockScreenFlags(activity, false));
        }
        call.resolve();
    }

    @PluginMethod
    public void checkPermissions(PluginCall call) {
        call.resolve(buildPermissionsObject());
    }

    @PluginMethod
    public void requestExactAlarmPermission(PluginCall call) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            AlarmManager am = (AlarmManager) getContext().getSystemService(Context.ALARM_SERVICE);
            if (am != null && !am.canScheduleExactAlarms()) {
                try {
                    Intent intent = new Intent(Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM);
                    intent.setData(Uri.parse("package:" + getContext().getPackageName()));
                    intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                    getContext().startActivity(intent);
                } catch (Exception ignored) {
                    // Fallback to app details settings
                    openAppSettings();
                }
            }
        }
        call.resolve(buildPermissionsObject());
    }

    @PluginMethod
    public void requestFullScreenIntentPermission(PluginCall call) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
            NotificationManager nm =
                (NotificationManager) getContext().getSystemService(Context.NOTIFICATION_SERVICE);
            if (nm != null && !nm.canUseFullScreenIntent()) {
                try {
                    Intent intent = new Intent(Settings.ACTION_MANAGE_APP_USE_FULL_SCREEN_INTENT);
                    intent.setData(Uri.parse("package:" + getContext().getPackageName()));
                    intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                    getContext().startActivity(intent);
                } catch (Exception ignored) {
                    openAppSettings();
                }
            }
        }
        call.resolve(buildPermissionsObject());
    }

    private void openAppSettings() {
        try {
            Intent intent = new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS);
            intent.setData(Uri.parse("package:" + getContext().getPackageName()));
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(intent);
        } catch (Exception ignored) {
            // Ignore settings launch failures
        }
    }

    private JSObject buildPermissionsObject() {
        boolean exactGranted = true;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            AlarmManager am = (AlarmManager) getContext().getSystemService(Context.ALARM_SERVICE);
            exactGranted = am == null || am.canScheduleExactAlarms();
        }

        boolean fullScreenGranted = true;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
            NotificationManager nm =
                (NotificationManager) getContext().getSystemService(Context.NOTIFICATION_SERVICE);
            fullScreenGranted = nm == null || nm.canUseFullScreenIntent();
        }

        JSObject res = new JSObject();
        res.put("exactAlarm", exactGranted ? "granted" : "denied");
        res.put("fullScreenIntent", fullScreenGranted ? "granted" : "denied");
        return res;
    }
}
