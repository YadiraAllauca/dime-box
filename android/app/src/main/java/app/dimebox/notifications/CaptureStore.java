package app.dimebox.notifications;

import android.content.Context;
import android.content.SharedPreferences;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/**
 * What the listener needs without the WebView: the allowlist, the pause switch and
 * the queue of notifications waiting to be read by the app. Kept in SharedPreferences;
 * every access is synchronized because the listener and the plugin share it.
 */
public final class CaptureStore {

    private static final String PREFS = "notification_capture";
    private static final String KEY_ALLOWED = "allowed";
    private static final String KEY_PAUSED = "paused";
    private static final String KEY_QUEUE = "queue";
    private static final String KEY_RECENT = "recent";

    /** Oldest items are dropped past this, so an app that is never opened can't grow the queue forever. */
    static final int MAX_QUEUE = 200;
    private static final int MAX_RECENT = 50;
    /** Banks re-post or update a notification; the same text this soon is the same event. */
    static final long REPEAT_WINDOW_MS = 2 * 60 * 1000;

    private static final Object LOCK = new Object();

    private CaptureStore() {}

    private static SharedPreferences prefs(Context context) {
        return context.getApplicationContext().getSharedPreferences(PREFS, Context.MODE_PRIVATE);
    }

    public static Set<String> allowed(Context context) {
        synchronized (LOCK) {
            // Copy: the set returned by SharedPreferences must not be modified.
            return new HashSet<>(prefs(context).getStringSet(KEY_ALLOWED, new HashSet<>()));
        }
    }

    public static void setAllowed(Context context, Set<String> packages) {
        synchronized (LOCK) {
            prefs(context).edit().putStringSet(KEY_ALLOWED, new HashSet<>(packages)).apply();
        }
    }

    public static boolean paused(Context context) {
        synchronized (LOCK) {
            return prefs(context).getBoolean(KEY_PAUSED, false);
        }
    }

    public static void setPaused(Context context, boolean paused) {
        synchronized (LOCK) {
            prefs(context).edit().putBoolean(KEY_PAUSED, paused).apply();
        }
    }

    /** Queue a notification. Returns false when the same text from the same app was just seen. */
    public static boolean enqueue(Context context, String packageName, String appLabel, String text, long postedAt) {
        synchronized (LOCK) {
            SharedPreferences prefs = prefs(context);
            String key = packageName + "|" + text.hashCode() + "|" + text.length();
            JSONArray recent = read(prefs, KEY_RECENT);
            JSONArray keptRecent = new JSONArray();
            boolean repeat = false;
            for (int i = 0; i < recent.length(); i++) {
                JSONObject seen = recent.optJSONObject(i);
                if (seen == null) continue;
                if (key.equals(seen.optString("key")) && Math.abs(postedAt - seen.optLong("at")) <= REPEAT_WINDOW_MS) repeat = true;
                keptRecent.put(seen);
            }
            if (repeat) return false;

            try {
                JSONObject item = new JSONObject();
                item.put("id", UUID.randomUUID().toString());
                item.put("packageName", packageName);
                if (appLabel != null && !appLabel.isEmpty()) item.put("appLabel", appLabel);
                item.put("text", text);
                item.put("postedAt", postedAt);

                JSONArray queue = read(prefs, KEY_QUEUE);
                queue.put(item);

                JSONObject seen = new JSONObject();
                seen.put("key", key);
                seen.put("at", postedAt);
                keptRecent.put(seen);

                prefs.edit()
                    .putString(KEY_QUEUE, tail(queue, MAX_QUEUE).toString())
                    .putString(KEY_RECENT, tail(keptRecent, MAX_RECENT).toString())
                    .apply();
                return true;
            } catch (JSONException e) {
                return false;
            }
        }
    }

    /** The queue, oldest first. Nothing is removed until {@link #remove}. */
    public static JSONArray queue(Context context) {
        synchronized (LOCK) {
            return read(prefs(context), KEY_QUEUE);
        }
    }

    public static void remove(Context context, List<String> ids) {
        synchronized (LOCK) {
            SharedPreferences prefs = prefs(context);
            JSONArray queue = read(prefs, KEY_QUEUE);
            JSONArray kept = new JSONArray();
            for (int i = 0; i < queue.length(); i++) {
                JSONObject item = queue.optJSONObject(i);
                if (item != null && !ids.contains(item.optString("id"))) kept.put(item);
            }
            prefs.edit().putString(KEY_QUEUE, kept.toString()).apply();
        }
    }

    private static JSONArray read(SharedPreferences prefs, String key) {
        try {
            return new JSONArray(prefs.getString(key, "[]"));
        } catch (JSONException e) {
            return new JSONArray();
        }
    }

    private static JSONArray tail(JSONArray all, int max) {
        if (all.length() <= max) return all;
        List<Object> last = new ArrayList<>();
        for (int i = all.length() - max; i < all.length(); i++) last.add(all.opt(i));
        return new JSONArray(last);
    }
}
