## Decisions

- **Speech:** use the Web Speech API (`SpeechRecognition` / `webkitSpeechRecognition`, supported by Chrome on Android) with `lang = navigator.language`. In Chrome, the audio is processed by Google's speech service; the UI says so. If speech isn't available, a text box is shown; the keyboard's own mic (Gboard) still works there.
- **Images:** downscale to a long edge of at most 1568 px and encode as JPEG 0.85 on the device, which bounds tokens and upload size. The blob is stored on the capture only until extraction succeeds, so Retry works, then cleared.
- **Many transactions per image:** the model returns `transactions[]`, each with the line it read. The first one updates the original capture and the rest create sibling captures. Each goes through the same validation (`toSuggestion`) and `autoDecision`, in order, so the duplicate guard also sees earlier siblings. At most 25 per image.
- **Duplicate guard:** a pure check in `autoDecision` against transactions within ±1 day, with the same type and amount. Repeated identical purchases on the same day go to review instead of being auto-saved, which is acceptable.
- **Date parsing:** `YYYY-MM-DD` without a time is read as local noon. Full date-times are read as given.
- **Data leaving the device:** for screenshots, the image itself goes to Claude. It's the user's own choice per image.
