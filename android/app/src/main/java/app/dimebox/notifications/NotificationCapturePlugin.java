package app.dimebox.notifications;

import android.content.ActivityNotFoundException;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.content.pm.ResolveInfo;
import android.os.PowerManager;
import android.provider.Settings;
import androidx.core.app.NotificationManagerCompat;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.lang.ref.WeakReference;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import org.json.JSONArray;
import org.json.JSONException;

/** Bridge between the notification listener and the web app. See `src/features/capture/native.ts`. */
@CapacitorPlugin(name = "NotificationCapture")
public class NotificationCapturePlugin extends Plugin {

    private static WeakReference<NotificationCapturePlugin> instance = new WeakReference<>(null);

    @Override
    public void load() {
        instance = new WeakReference<>(this);
    }

    /** Called by the listener after it queued something. Tells the web app while it is open. */
    static void notifyCaptured() {
        NotificationCapturePlugin plugin = instance.get();
        if (plugin != null && plugin.hasListeners("notificationCaptured")) {
            plugin.notifyListeners("notificationCaptured", new JSObject());
        }
    }

    @PluginMethod
    public void getStatus(PluginCall call) {
        Context context = getContext();
        String self = context.getPackageName();
        PowerManager power = (PowerManager) context.getSystemService(Context.POWER_SERVICE);

        JSObject ret = new JSObject();
        ret.put("granted", NotificationManagerCompat.getEnabledListenerPackages(context).contains(self));
        ret.put("connected", DimeBoxNotificationListener.isConnected());
        ret.put("paused", CaptureStore.paused(context));
        ret.put("allowedPackages", new JSArray(new ArrayList<>(CaptureStore.allowed(context))));
        ret.put("batteryUnrestricted", power != null && power.isIgnoringBatteryOptimizations(self));
        ret.put("queued", CaptureStore.queue(context).length());
        call.resolve(ret);
    }

    @PluginMethod
    public void openSettings(PluginCall call) {
        open(call, Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS);
    }

    @PluginMethod
    public void openBatterySettings(PluginCall call) {
        open(call, Settings.ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS);
    }

    private void open(PluginCall call, String action) {
        try {
            getContext().startActivity(new Intent(action).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
            call.resolve();
        } catch (ActivityNotFoundException e) {
            call.reject("This phone has no screen for that setting.");
        }
    }

    /** Apps with a launcher icon, which is what the user can recognize and pick. */
    @PluginMethod
    public void listApps(PluginCall call) {
        Context context = getContext();
        PackageManager pm = context.getPackageManager();
        Intent launcher = new Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER);
        List<ResolveInfo> found = pm.queryIntentActivities(launcher, 0);

        Set<String> seen = new HashSet<>();
        JSArray apps = new JSArray();
        for (ResolveInfo info : found) {
            if (info.activityInfo == null) continue;
            String packageName = info.activityInfo.packageName;
            if (packageName == null || packageName.equals(context.getPackageName()) || !seen.add(packageName)) continue;
            JSObject app = new JSObject();
            app.put("packageName", packageName);
            app.put("label", String.valueOf(info.loadLabel(pm)));
            apps.put(app);
        }
        JSObject ret = new JSObject();
        ret.put("apps", apps);
        call.resolve(ret);
    }

    @PluginMethod
    public void setAllowedPackages(PluginCall call) {
        List<String> packages = strings(call.getArray("packages"));
        if (packages == null) {
            call.reject("packages must be a list of package names.");
            return;
        }
        CaptureStore.setAllowed(getContext(), new HashSet<>(packages));
        call.resolve();
    }

    @PluginMethod
    public void setPaused(PluginCall call) {
        Boolean paused = call.getBoolean("paused");
        if (paused == null) {
            call.reject("paused must be true or false.");
            return;
        }
        CaptureStore.setPaused(getContext(), paused);
        call.resolve();
    }

    /** The queue, oldest first. Items stay queued until `ack`, so a crash in between loses nothing. */
    @PluginMethod
    public void drain(PluginCall call) {
        JSONArray queue = CaptureStore.queue(getContext());
        JSArray items = new JSArray();
        for (int i = 0; i < queue.length(); i++) {
            Object item = queue.opt(i);
            if (item != null) items.put(item);
        }
        JSObject ret = new JSObject();
        ret.put("items", items);
        call.resolve(ret);
    }

    @PluginMethod
    public void ack(PluginCall call) {
        List<String> ids = strings(call.getArray("ids"));
        if (ids == null) {
            call.reject("ids must be a list.");
            return;
        }
        CaptureStore.remove(getContext(), ids);
        call.resolve();
    }

    private static List<String> strings(JSArray array) {
        if (array == null) return null;
        try {
            List<String> out = new ArrayList<>();
            for (Object value : array.toList()) {
                if (!(value instanceof String)) return null;
                out.add((String) value);
            }
            return out;
        } catch (JSONException e) {
            return null;
        }
    }
}
