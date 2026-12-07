package com.capacitorspeechplus;

import android.Manifest;
import android.content.Intent;
import android.os.Bundle;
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

@CapacitorPlugin(
    name = "SpeechPlus",
    permissions = {
        @Permission(strings = { Manifest.permission.RECORD_AUDIO }, alias = "microphone")
    }
)
public class SpeechPlusPlugin extends Plugin {

    private SpeechRecognizer recognizer;
    private boolean listening = false;
    private boolean partialResults = true;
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
        language = call.getString("language", language);
        partialResults = call.getBoolean("partialResults", true);
        listening = true;
        if (getActivity() == null) {
            call.reject("No activity to run speech recognition.");
            return;
        }
        // SpeechRecognizer must be created and driven on the main thread.
        getActivity().runOnUiThread(() -> {
            if (recognizer == null) {
                recognizer = SpeechRecognizer.createSpeechRecognizer(getContext());
                recognizer.setRecognitionListener(listener);
            }
            setKeepScreenOn(true);
            startListeningNow();
            call.resolve();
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
        if (wasListening && message != null) {
            JSObject err = new JSObject();
            err.put("message", message);
            notifyListeners("error", err);
        }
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
        Intent intent = new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH);
        intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM);
        intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE, language);
        intent.putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, partialResults);
        intent.putExtra(RecognizerIntent.EXTRA_CALLING_PACKAGE, getContext().getPackageName());
        recognizer.startListening(intent);
    }

    private void finish() {
        setKeepScreenOn(false);
        if (recognizer != null) {
            recognizer.destroy();
            recognizer = null;
        }
    }

    private void emitText(String event, Bundle bundle) {
        ArrayList<String> matches = bundle == null
            ? null
            : bundle.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION);
        if (matches == null || matches.isEmpty()) return;
        JSObject data = new JSObject();
        data.put("text", matches.get(0));
        notifyListeners(event, data);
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
            emitText("finalResult", results);
            // Continuous dictation: start the next utterance while still listening.
            if (listening) {
                startListeningNow();
            } else {
                finish();
            }
        }

        @Override
        public void onError(int error) {
            boolean quiet = error == SpeechRecognizer.ERROR_NO_MATCH
                || error == SpeechRecognizer.ERROR_SPEECH_TIMEOUT;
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
