package com.petmood.alarm;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

/**
 * Restores scheduled PetMood AlarmClock entries after device reboot, package update,
 * time/timezone changes, or exact-alarm permission changes.
 */
public class PetMoodBootReceiver extends BroadcastReceiver {
    @Override
    public void onReceive(Context context, Intent intent) {
        if (context == null) return;
        try {
            PetMoodAlarmStorage.rescheduleAll(context.getApplicationContext());
        } catch (Exception ignored) {
            // Direct-boot locked state may block credential-encrypted storage until unlock;
            // BOOT_COMPLETED will trigger again right after unlock.
        }
    }
}
