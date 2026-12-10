package com.capacitorspeechplus;

import android.Manifest;
import android.content.Intent;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.speech.RecognitionListener;
import android.speech.RecognizerIntent;
import android.speech.SpeechRecognizer;
import android.view.WindowManager;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;
import java.util.ArrayList;
import java.util.Locale;
import java.util.regex.Pattern;

@CapacitorPlugin(
    name = "capacitor-voice-transcription",
    permissions = {
        @Permission(strings = { Manifest.permission.RECORD_AUDIO }, alias = "microphone")
    }
)
public class SpeechPlusPlugin extends Plugin {

    // Same rule as src/language.ts: only a plain BCP-47 tag reaches the recognition intent.
    private static final Pattern LANGUAGE_TAG = Pattern.compile("^[A-Za-z]{2,3}([-_][A-Za-z0-9]{2,8}){0,3}$");

    private final Handler mainHandler = new Handler(Looper.getMainLooper());
    // Set when recording was cut short in the background; delivered on resume, when the WebView can receive it.
    private String pendingMessage;
    // Last partial text of the current utterance. If the engine ends it with an error instead of a result, it is flushed so no words are lost.
    private String lastPartial = "";
    private SpeechRecognizer recognizer;
    private volatile boolean listening = false;
    private boolean partialResults = true;
    private boolean onDevice = false;
    private String language = Locale.getDefault().toLanguageTag();

    @PluginMethod
    public void available(PluginCall call) {
        JSObject ret = new JSObject();
        ret.put("available", SpeechRecognizer.isRecognitionAvailable(getContext()));
        call.resolve(ret);
    }

    @PluginMethod
    public void checkPermissions(PluginCall call) {
        call.resolve(status());
    }

    @PluginMethod
    public void requestPermissions(PluginCall call) {
        if (getPermissionState("microphone") == PermissionState.GRANTED) {
            call.resolve(status());
        } else {
            requestPermissionForAlias("microphone", call, "permissionCallback");
        }
    }

    @PermissionCallback
    private void permissionCallback(PluginCall call) {
        call.resolve(status());
    }

    @PluginMethod
    public void start(PluginCall call) {
        if (!"granted".equals(micState())) {
            call.reject("RECORD_AUDIO permission required. Call requestPermissions first.");
            return;
        }
        if (!SpeechRecognizer.isRecognitionAvailable(getContext())) {
            call.reject("No speech recognition service on this device.");
            return;
        }
        String requested = call.getString("language", language);
        if (requested == null || requested.length() > 35 || !LANGUAGE_TAG.matcher(requested).matches()) {
            call.reject("Invalid language tag.");
            return;
        }
        if (getActivity() == null) {
            call.reject("No activity to run speech recognition.");
            return;
        }
        language = requested;
        pendingMessage = null;
        partialResults = call.getBoolean("partialResults", true);
        onDevice = call.getBoolean("onDevice", false);
        listening = true;
        // SpeechRecognizer must be created and driven on the main thread.
        getActivity().runOnUiThread(() -> {
            try {
                if (recognizer == null) {
                    recognizer = SpeechRecognizer.createSpeechRecognizer(getContext());
                    recognizer.setRecognitionListener(listener);
                } else {
                    recognizer.cancel(); // drop any session still running so a restart is not "busy"
                }
                setKeepScreenOn(true);
                startListeningNow();
                call.resolve();
            } catch (RuntimeException e) {
                listening = false;
                finish();
                call.reject("Could not start recognition.");
            }
        });
    }

    @PluginMethod
    public void stop(PluginCall call) {
        listening = false;
        setKeepScreenOn(false);
        if (getActivity() != null) {
            getActivity().runOnUiThread(() -> {
                if (recognizer != null) recognizer.stopListening(); // final results arrive via onResults
            });
        }
        call.resolve();
    }

    // Screen off, home button, or app closed: stop recording so the mic is never left open in the background.
    @Override
    protected void handleOnPause() {
        abortForBackground("Recording stopped because the app went to the background.");
    }

    @Override
    protected void handleOnDestroy() {
        abortForBackground(null);
    }

    private void abortForBackground(String message) {
        boolean wasListening = listening;
        listening = false;
        if (wasListening && recognizer != null) recognizer.cancel();
        finish();
        if (wasListening && message != null) pendingMessage = message;
    }

    @Override
    protected void handleOnResume() {
        String message = pendingMessage;
        pendingMessage = null;
        if (message == null) return;
        JSObject err = new JSObject();
        err.put("message", message);
        notifyListeners("error", err);
    }

    private void setKeepScreenOn(boolean on) {
        if (getActivity() == null) return;
        getActivity().runOnUiThread(() -> {
            if (on) {
                getActivity().getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
            } else {
                getActivity().getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
            }
        });
    }

    private void startListeningNow() {
        if (recognizer == null) return; // torn down (background/destroy) while a callback was in flight
        Intent intent = new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH);
        intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM);
        intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE, language);
        intent.putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, partialResults);
        // Short words and single digits ("one", "two") are often cut off by a short silence window; kept short so results still arrive quickly.
        intent.putExtra(RecognizerIntent.EXTRA_SPEECH_INPUT_COMPLETE_SILENCE_LENGTH_MILLIS, 1500L);
        intent.putExtra(RecognizerIntent.EXTRA_SPEECH_INPUT_POSSIBLY_COMPLETE_SILENCE_LENGTH_MILLIS, 1200L);
        // Prefers offline recognition; Android cannot guarantee it if no offline model is installed.
        if (onDevice) intent.putExtra(RecognizerIntent.EXTRA_PREFER_OFFLINE, true);
        intent.putExtra(RecognizerIntent.EXTRA_CALLING_PACKAGE, getContext().getPackageName());
        recognizer.startListening(intent);
    }

    private void finish() {
        mainHandler.removeCallbacksAndMessages(null);
        setKeepScreenOn(false);
        if (recognizer != null) {
            recognizer.destroy();
            recognizer = null;
        }
    }

    private boolean emitText(String event, Bundle bundle) {
        ArrayList<String> matches = bundle == null
            ? null
            : bundle.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION);
        if (matches == null || matches.isEmpty() || matches.get(0) == null || matches.get(0).isEmpty()) return false;
        JSObject data = new JSObject();
        data.put("text", matches.get(0));
        notifyListeners(event, data);
        if ("partialResult".equals(event)) lastPartial = matches.get(0);
        return true;
    }

    // Turns the unfinished partial into a final result, so words heard before an engine error are kept.
    private void flushPartial() {
        if (lastPartial.isEmpty()) return;
        JSObject data = new JSObject();
        data.put("text", lastPartial);
        lastPartial = "";
        notifyListeners("finalResult", data);
    }

    private final RecognitionListener listener = new RecognitionListener() {
        @Override public void onReadyForSpeech(Bundle params) {}
        @Override public void onBeginningOfSpeech() {}
        @Override public void onRmsChanged(float rmsdB) {}
        @Override public void onBufferReceived(byte[] buffer) {}
        @Override public void onEndOfSpeech() {}
        @Override public void onEvent(int eventType, Bundle params) {}

        @Override
        public void onPartialResults(Bundle partial) {
            emitText("partialResult", partial);
        }

        @Override
        public void onResults(Bundle results) {
            if (emitText("finalResult", results)) lastPartial = "";
            else flushPartial();
            // Continuous dictation: start the next utterance while still listening.
            if (listening) {
                startListeningNow();
            } else {
                finish();
            }
        }

        @Override
        public void onError(int error) {
            flushPartial();
            boolean quiet = error == SpeechRecognizer.ERROR_NO_MATCH
                || error == SpeechRecognizer.ERROR_SPEECH_TIMEOUT;
            if (listening && error == SpeechRecognizer.ERROR_RECOGNIZER_BUSY && recognizer != null) {
                // Restarting right after a result can hit a still-busy engine: reset it and retry once it is free.
                recognizer.cancel();
                mainHandler.postDelayed(() -> { if (listening) startListeningNow(); }, 250);
                return;
            }
            if (listening && quiet) {
                startListeningNow();
                return;
            }
            if (listening) {
                listening = false;
                JSObject err = new JSObject();
                err.put("message", "Speech recognition error " + error);
                notifyListeners("error", err);
            }
            finish();
        }
    };

    private JSObject status() {
        JSObject ret = new JSObject();
        ret.put("microphone", micState());
        ret.put("speechRecognition", "granted"); // Android has no separate speech permission
        return ret;
    }

    private String micState() {
        PermissionState state = getPermissionState("microphone");
        if (state == PermissionState.GRANTED) return "granted";
        if (state == PermissionState.DENIED) return "denied";
        return "prompt";
    }
}
