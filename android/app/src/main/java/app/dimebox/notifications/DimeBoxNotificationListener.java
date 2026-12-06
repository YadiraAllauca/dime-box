package app.dimebox.notifications;

import android.app.Notification;
import android.content.pm.ApplicationInfo;
import android.content.pm.PackageManager;
import android.os.Bundle;
import android.service.notification.NotificationListenerService;
import android.service.notification.StatusBarNotification;

/**
 * Reads notifications from the apps the user chose and queues the ones that look
 * like money moving. The system binds this service on its own, so it works while
 * the app is closed. Everything else is dropped here and never reaches the WebView.
 */
public class DimeBoxNotificationListener extends NotificationListenerService {

    private static volatile boolean connected = false;

    public static boolean isConnected() {
        return connected;
    }

    @Override
    public void onListenerConnected() {
        connected = true;
    }

    @Override
    public void onListenerDisconnected() {
        connected = false;
    }

    @Override
    public void onNotificationPosted(StatusBarNotification sbn) {
        try {
            capture(sbn);
        } catch (RuntimeException e) {
            // A malformed notification from another app must never crash the listener.
        }
    }

    private void capture(StatusBarNotification sbn) {
        if (sbn == null) return;
        String packageName = sbn.getPackageName();
        if (packageName == null || packageName.equals(getPackageName())) return;
        if (CaptureStore.paused(this) || !CaptureStore.allowed(this).contains(packageName)) return;

        Notification notification = sbn.getNotification();
        if (notification == null) return;
        // Progress bars, media controls and the header of a bundle carry no payment of their own.
        if (sbn.isOngoing() || (notification.flags & Notification.FLAG_GROUP_SUMMARY) != 0) return;

        Bundle extras = notification.extras;
        if (extras == null) return;
        String text = NotificationFilter.buildText(
            extras.getCharSequence(Notification.EXTRA_TITLE),
            extras.getCharSequence(Notification.EXTRA_TEXT),
            extras.getCharSequence(Notification.EXTRA_BIG_TEXT)
        );
        if (!NotificationFilter.shouldCapture(text)) return;

        if (CaptureStore.enqueue(this, packageName, label(packageName), text, sbn.getPostTime())) {
            NotificationCapturePlugin.notifyCaptured();
        }
    }

    private String label(String packageName) {
        try {
            PackageManager pm = getPackageManager();
            ApplicationInfo info = pm.getApplicationInfo(packageName, 0);
            return pm.getApplicationLabel(info).toString();
        } catch (PackageManager.NameNotFoundException | RuntimeException e) {
            return null;
        }
    }
}
