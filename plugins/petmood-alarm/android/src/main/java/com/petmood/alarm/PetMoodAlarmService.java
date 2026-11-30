package com.petmood.alarm;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.Color;
import android.media.AudioAttributes;
import android.media.MediaPlayer;
import android.media.RingtoneManager;
import android.net.Uri;
import android.os.Build;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;
import android.os.PowerManager;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.os.VibratorManager;

import androidx.annotation.Nullable;
import androidx.core.app.NotificationCompat;

public class PetMoodAlarmService extends Service {
    public static final String ACTION_START = "com.petmood.alarm.SERVICE_START";
    public static final String ACTION_STOP = "com.petmood.alarm.SERVICE_STOP";

    private static final String CHANNEL_ID = "petmood-alarmes-fullscreen-v1";
    private static final int FOREGROUND_ID = 94021;
    private static final long AUTO_STOP_MS = 3L * 60L * 1000L;

    private static volatile boolean ringing = false;

    private MediaPlayer mediaPlayer;
    private Vibrator vibrator;
    private PowerManager.WakeLock wakeLock;
    private final Handler mainHandler = new Handler(Looper.getMainLooper());
    private final Runnable autoStopRunnable = () -> {
        PetMoodAlarmStorage.clearActiveAlarm(getApplicationContext());
        stopSelf();
    };

    public static boolean isRinging() {
        return ringing;
    }

    public static void stopService(Context context) {
        ringing = false;
        try {
            Intent stopIntent = new Intent(context.getApplicationContext(), PetMoodAlarmService.class);
            stopIntent.setAction(ACTION_STOP);
            context.getApplicationContext().stopService(stopIntent);
        } catch (Exception ignored) {
            // Ignore if service is not running
        }
        try {
            NotificationManager nm =
                (NotificationManager) context.getSystemService(Context.NOTIFICATION_SERVICE);
            if (nm != null) {
                nm.cancel(FOREGROUND_ID);
            }
        } catch (Exception ignored) {
            // Ignore notification cancel errors
        }
    }

    @Nullable
    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        if (intent == null || ACTION_STOP.equals(intent.getAction())) {
            stopSelf();
            return START_NOT_STICKY;
        }

        PetMoodAlarmStorage.AlarmItem item = PetMoodAlarmStorage.AlarmItem.fromIntent(intent);
        if (item == null) {
            stopSelf();
            return START_NOT_STICKY;
        }

        ringing = true;
        if (item.isSnooze) {
            PetMoodAlarmStorage.removeScheduledAlarmById(getApplicationContext(), item.id);
        }
        PetMoodAlarmStorage.setActiveAlarm(getApplicationContext(), item);

        ensureAlarmChannel();
        Notification notification = buildAlarmNotification(item);

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            startForeground(
                FOREGROUND_ID,
                notification,
                ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK
            );
        } else {
            startForeground(FOREGROUND_ID, notification);
        }

        acquireWakeLock();
        startAlarmRingtone();
        startAlarmVibration();

        mainHandler.removeCallbacks(autoStopRunnable);
        mainHandler.postDelayed(autoStopRunnable, AUTO_STOP_MS);

        // Notify WebView immediately if already alive, and launch wake activity to bring app up over lock screen.
        PetMoodAlarmPlugin.notifyAlarmTriggered(item);
        launchWakeActivity(item);

        return START_NOT_STICKY;
    }

    @Override
    public void onDestroy() {
        ringing = false;
        mainHandler.removeCallbacks(autoStopRunnable);
        stopAlarmRingtone();
        stopAlarmVibration();
        releaseWakeLock();
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N) {
                stopForeground(STOP_FOREGROUND_REMOVE);
            } else {
                stopForeground(true);
            }
        } catch (Exception ignored) {
            // Ignore foreground cleanup errors
        }
        super.onDestroy();
    }

    private void ensureAlarmChannel() {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return;
        NotificationManager nm = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm == null) return;

        NotificationChannel existing = nm.getNotificationChannel(CHANNEL_ID);
        if (existing != null) return;

        NotificationChannel channel = new NotificationChannel(
            CHANNEL_ID,
            "Alarmes em Tela Cheia PetMood",
            NotificationManager.IMPORTANCE_HIGH
        );
        channel.setDescription("Toca e abre o aplicativo automaticamente na hora do alarme, mesmo com a tela apagada");
        channel.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC);
        channel.setBypassDnd(true);
        channel.enableLights(true);
        channel.setLightColor(Color.parseColor("#D96B08"));
        // Service plays looping USAGE_ALARM ringtone & vibration directly so they stop immediately on dismiss.
        channel.setSound(null, null);
        channel.enableVibration(false);
        nm.createNotificationChannel(channel);
    }

    private Notification buildAlarmNotification(PetMoodAlarmStorage.AlarmItem item) {
        PendingIntent fullScreenIntent =
            PetMoodAlarmStorage.buildWakeActivityPendingIntent(getApplicationContext(), item);

        Intent snoozeIntent = new Intent(getApplicationContext(), PetMoodAlarmReceiver.class);
        snoozeIntent.setAction(PetMoodAlarmReceiver.ACTION_SNOOZE);
        item.writeToIntent(snoozeIntent);
        PendingIntent snoozePi = PendingIntent.getBroadcast(
            getApplicationContext(),
            item.id ^ 0x1357,
            snoozeIntent,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );

        Intent dismissIntent = new Intent(getApplicationContext(), PetMoodAlarmReceiver.class);
        dismissIntent.setAction(PetMoodAlarmReceiver.ACTION_DISMISS);
        item.writeToIntent(dismissIntent);
        PendingIntent dismissPi = PendingIntent.getBroadcast(
            getApplicationContext(),
            item.id ^ 0x2468,
            dismissIntent,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );

        String title = item.isSnooze ? "⏰ Alarme PetMood (Soneca)" : "⏰ Alarme PetMood";
        StringBuilder body = new StringBuilder(item.title);
        if (!item.animals.isEmpty()) {
            body.append(" (").append(item.animals).append(")");
        }
        if (!item.timeLabel.isEmpty()) {
            body.append(" • ").append(item.timeLabel);
        }

        Bitmap largeIcon = null;
        try {
            largeIcon = BitmapFactory.decodeResource(getResources(), R.drawable.ic_petmood_paw_large);
        } catch (Exception ignored) {
            largeIcon = null;
        }

        NotificationCompat.Builder builder = new NotificationCompat.Builder(this, CHANNEL_ID)
            .setSmallIcon(R.drawable.ic_stat_petmood_paw)
            .setContentTitle(title)
            .setContentText(body.toString())
            .setStyle(new NotificationCompat.BigTextStyle().bigText(body.toString()))
            .setPriority(NotificationCompat.PRIORITY_MAX)
            .setCategory(NotificationCompat.CATEGORY_ALARM)
            .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
            .setOngoing(true)
            .setAutoCancel(false)
            .setColor(Color.parseColor("#D96B08"))
            .setContentIntent(fullScreenIntent)
            .setFullScreenIntent(fullScreenIntent, true)
            .addAction(0, "Soneca (+5 min)", snoozePi)
            .addAction(0, "Desligar", dismissPi);

        if (largeIcon != null) {
            builder.setLargeIcon(largeIcon);
        }

        return builder.build();
    }

    private void launchWakeActivity(PetMoodAlarmStorage.AlarmItem item) {
        try {
            Intent wakeIntent = new Intent(getApplicationContext(), PetMoodAlarmWakeActivity.class);
            wakeIntent.addFlags(
                Intent.FLAG_ACTIVITY_NEW_TASK
                    | Intent.FLAG_ACTIVITY_CLEAR_TOP
                    | Intent.FLAG_ACTIVITY_SINGLE_TOP
            );
            wakeIntent.putExtra(PetMoodAlarmStorage.EXTRA_WAKE_LAUNCH, true);
            item.writeToIntent(wakeIntent);
            startActivity(wakeIntent);
        } catch (Exception ignored) {
            // On Android 10+ when unlocked, fullScreenIntent / heads-up notification handles launching cleanly.
        }
    }

    private void acquireWakeLock() {
        releaseWakeLock();
        PowerManager pm = (PowerManager) getSystemService(Context.POWER_SERVICE);
        if (pm == null) return;
        try {
            wakeLock = pm.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "PetMood:AlarmServiceLock");
            wakeLock.acquire(AUTO_STOP_MS);
        } catch (Exception ignored) {
            wakeLock = null;
        }
    }

    private void releaseWakeLock() {
        try {
            if (wakeLock != null && wakeLock.isHeld()) {
                wakeLock.release();
            }
        } catch (Exception ignored) {
            // Ignore release errors
        }
        wakeLock = null;
    }

    private void startAlarmRingtone() {
        stopAlarmRingtone();
        Uri alarmUri = RingtoneManager.getDefaultUri(RingtoneManager.TYPE_ALARM);
        if (alarmUri == null) {
            alarmUri = RingtoneManager.getDefaultUri(RingtoneManager.TYPE_RINGTONE);
        }
        if (alarmUri == null) {
            alarmUri = RingtoneManager.getDefaultUri(RingtoneManager.TYPE_NOTIFICATION);
        }
        if (alarmUri == null) return;

        try {
            MediaPlayer mp = new MediaPlayer();
            AudioAttributes attrs = new AudioAttributes.Builder()
                .setUsage(AudioAttributes.USAGE_ALARM)
                .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
                .build();
            mp.setAudioAttributes(attrs);
            mp.setDataSource(getApplicationContext(), alarmUri);
            mp.setLooping(true);
            mp.prepare();
            mp.start();
            mediaPlayer = mp;
        } catch (Exception ignored) {
            stopAlarmRingtone();
        }
    }

    private void stopAlarmRingtone() {
        if (mediaPlayer != null) {
            try {
                if (mediaPlayer.isPlaying()) {
                    mediaPlayer.stop();
                }
            } catch (Exception ignored) {
                // Ignore stop errors
            }
            try {
                mediaPlayer.release();
            } catch (Exception ignored) {
                // Ignore release errors
            }
            mediaPlayer = null;
        }
    }

    @SuppressWarnings("deprecation")
    private void startAlarmVibration() {
        stopAlarmVibration();
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                VibratorManager vm =
                    (VibratorManager) getSystemService(Context.VIBRATOR_MANAGER_SERVICE);
                vibrator = vm != null ? vm.getDefaultVibrator() : null;
            } else {
                vibrator = (Vibrator) getSystemService(Context.VIBRATOR_SERVICE);
            }
            if (vibrator == null || !vibrator.hasVibrator()) return;

            long[] pattern = new long[] {0L, 700L, 450L, 700L, 900L};
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                VibrationEffect effect = VibrationEffect.createWaveform(pattern, 0);
                AudioAttributes attrs = new AudioAttributes.Builder()
                    .setUsage(AudioAttributes.USAGE_ALARM)
                    .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
                    .build();
                vibrator.vibrate(effect, attrs);
            } else {
                vibrator.vibrate(pattern, 0);
            }
        } catch (Exception ignored) {
            // Ignore vibration errors
        }
    }

    private void stopAlarmVibration() {
        if (vibrator != null) {
            try {
                vibrator.cancel();
            } catch (Exception ignored) {
                // Ignore cancel errors
            }
            vibrator = null;
        }
    }
}
