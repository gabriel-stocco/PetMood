package com.petmood.alarm;

import android.app.Activity;
import android.content.Context;
import android.content.Intent;
import android.os.Build;
import android.os.Bundle;
import android.os.PowerManager;
import android.view.WindowManager;

/**
 * Manifest-declared wake activity with showWhenLocked=true and turnScreenOn=true.
 * Wakes the screen over the lock screen and forwards directly into the app's MainActivity.
 */
public class PetMoodAlarmWakeActivity extends Activity {

    @Override
    @SuppressWarnings("deprecation")
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O_MR1) {
            setShowWhenLocked(true);
            setTurnScreenOn(true);
        }
        getWindow().addFlags(
            WindowManager.LayoutParams.FLAG_SHOW_WHEN_LOCKED
                | WindowManager.LayoutParams.FLAG_TURN_SCREEN_ON
                | WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON
        );

        PowerManager pm = (PowerManager) getSystemService(Context.POWER_SERVICE);
        if (pm != null) {
            try {
                PowerManager.WakeLock wl = pm.newWakeLock(
                    PowerManager.SCREEN_BRIGHT_WAKE_LOCK
                        | PowerManager.ACQUIRE_CAUSES_WAKEUP
                        | PowerManager.ON_AFTER_RELEASE,
                    "PetMood:AlarmScreenWake"
                );
                wl.acquire(5_000L);
            } catch (Exception ignored) {
                // Continue even if legacy screen wake lock is unavailable
            }
        }

        launchMainActivity(getIntent());
        finish();
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        launchMainActivity(intent);
        finish();
    }

    private void launchMainActivity(Intent sourceIntent) {
        Intent launchIntent = getPackageManager().getLaunchIntentForPackage(getPackageName());
        if (launchIntent == null) return;

        launchIntent.addFlags(
            Intent.FLAG_ACTIVITY_NEW_TASK
                | Intent.FLAG_ACTIVITY_SINGLE_TOP
                | Intent.FLAG_ACTIVITY_CLEAR_TOP
                | Intent.FLAG_ACTIVITY_REORDER_TO_FRONT
        );
        launchIntent.putExtra(PetMoodAlarmStorage.EXTRA_WAKE_LAUNCH, true);

        PetMoodAlarmStorage.AlarmItem item = PetMoodAlarmStorage.AlarmItem.fromIntent(sourceIntent);
        if (item == null) {
            item = PetMoodAlarmStorage.getActiveAlarm(getApplicationContext());
        }
        if (item != null) {
            item.writeToIntent(launchIntent);
        }

        try {
            startActivity(launchIntent);
        } catch (Exception ignored) {
            // Ignore launch failures
        }
    }
}
