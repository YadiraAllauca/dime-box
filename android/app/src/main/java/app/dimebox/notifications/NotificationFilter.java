package app.dimebox.notifications;

import java.util.Locale;
import java.util.regex.Pattern;

/**
 * Cheap checks that decide whether a notification is worth queueing, so one-time
 * codes and promotions never leave the listener. Pure Java: unit-tested on the JVM.
 */
public final class NotificationFilter {

    public static final int MAX_TEXT = 4000;

    private static final Pattern DIGIT = Pattern.compile("\\d");

    /** A currency symbol or code, or a number written with two decimals. */
    private static final Pattern MONEY = Pattern.compile(
        "[$€£¥₡₲₱]"
            + "|\\bs/\\.?\\s?\\d"
            + "|\\bbs\\.?\\s?\\d"
            + "|\\b(usd|eur|pen|cop|mxn|clp|ars|brl|gbp|bob|uyu|pyg|crc|dop|gtq)\\b"
            + "|\\d[.,]\\d{2}(?!\\d)"
    );

    private static final Pattern KEYWORD = Pattern.compile(
        "\\b(paid|payment|purchase|spent|charged?|debit(ed)?|credit(ed)?|received|sent|transfer(red)?|deposit(ed)?|withdr[ae]w(al|n)?|refund(ed)?"
            + "|pago|pagaste|compra|consumo|cargo|abono|recibiste|enviaste|transferencia|transferiste|dep[oó]sito|retiro|d[eé]bito|cr[eé]dito|reembolso|yape|plin)\\b"
    );

    private static final Pattern CODE = Pattern.compile(
        "\\b(otp|code|c[oó]digo|clave|token|pin|passcode|verification|verificaci[oó]n|contrase[nñ]a)\\b"
    );

    private NotificationFilter() {}

    /** True when the text may describe money moving. */
    public static boolean shouldCapture(String text) {
        if (text == null) return false;
        String t = text.toLowerCase(Locale.ROOT);
        if (!DIGIT.matcher(t).find()) return false;
        boolean money = MONEY.matcher(t).find();
        // "Your code is 482913": digits, but nothing that reads as an amount.
        if (CODE.matcher(t).find() && !money) return false;
        return money || KEYWORD.matcher(t).find();
    }

    /** Title and body as one text. The expanded body replaces the short one when it has more. */
    public static String buildText(CharSequence title, CharSequence text, CharSequence bigText) {
        String head = clean(title);
        String body = clean(text);
        String big = clean(bigText);
        if (big.length() > body.length()) body = big;
        String all = head.isEmpty() ? body : body.isEmpty() ? head : head + "\n" + body;
        return all.length() > MAX_TEXT ? all.substring(0, MAX_TEXT) : all;
    }

    private static String clean(CharSequence value) {
        return value == null ? "" : value.toString().trim();
    }
}
