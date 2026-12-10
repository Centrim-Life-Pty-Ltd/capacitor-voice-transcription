import Foundation
import UIKit
import Capacitor
import Speech
import AVFoundation

@objc(SpeechPlusPlugin)
public class SpeechPlusPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "SpeechPlusPlugin"
    public let jsName = "capacitor-voice-transcription"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "available", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "checkPermissions", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "requestPermissions", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "start", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "stop", returnType: CAPPluginReturnPromise)
    ]

    private let audioEngine = AVAudioEngine()
    private var recognizer: SFSpeechRecognizer?
    private var request: SFSpeechAudioBufferRecognitionRequest?
    private var task: SFSpeechRecognitionTask?
    private var currentId: UUID?
    private var listening = false
    private var partialResults = true
    private var onDevice = false
    // Last partial text; flushed as a final result if the task ends with an error, so no spoken words are lost.
    private var lastPartial = ""

    @objc func available(_ call: CAPPluginCall) {
        let ok = SFSpeechRecognizer()?.isAvailable ?? false
        call.resolve(["available": ok])
    }

    // Overrides CAPPlugin's open permission methods; the base class declares them open.
    @objc public override func checkPermissions(_ call: CAPPluginCall) {
        call.resolve(status())
    }

    @objc public override func requestPermissions(_ call: CAPPluginCall) {
        SFSpeechRecognizer.requestAuthorization { _ in
            self.requestMicrophone { _ in
                DispatchQueue.main.async { call.resolve(self.status()) }
            }
        }
    }

    @objc func start(_ call: CAPPluginCall) {
        guard micState() == "granted", speechState() == "granted" else {
            call.reject("Microphone and speech permissions are required. Call requestPermissions first.")
            return
        }
        // Recognizer state is only touched on the main queue (results arrive there too); Capacitor calls on a background queue.
        DispatchQueue.main.async { [self] in
            if let tag = call.getString("language"), tag.count > 35 {
                call.reject("Invalid language tag.")
                return
            }
            let locale = call.getString("language").map { Locale(identifier: $0) } ?? Locale.current
            guard let rec = SFSpeechRecognizer(locale: locale), rec.isAvailable else {
                call.reject("Speech recognizer not available for locale \(locale.identifier)")
                return
            }
            let wantsOnDevice = call.getBool("onDevice") ?? false
            if wantsOnDevice && !rec.supportsOnDeviceRecognition {
                call.reject("On-device recognition is not supported for locale \(locale.identifier).")
                return
            }
            stop()
            recognizer = rec
            onDevice = wantsOnDevice
            partialResults = call.getBool("partialResults") ?? true
            listening = true
            do {
                let session = AVAudioSession.sharedInstance()
                try session.setCategory(.record, mode: .measurement, options: .duckOthers)
                try session.setActive(true, options: .notifyOthersOnDeactivation)
                try startRecognition()
            } catch {
                listening = false
                request?.endAudio()
                task?.cancel()
                currentId = nil
                teardownAudio()
                call.reject("Could not start recognition: \(error.localizedDescription)")
                return
            }
            setScreenAwake(true) // keep the screen on while recording
            call.resolve()
        }
    }

    @objc func stop(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            self.stop()
            call.resolve()
        }
    }

    // MARK: - Recognition

    private func startRecognition() throws {
        guard let rec = recognizer else { return }
        request?.endAudio()
        task?.cancel()

        let req = SFSpeechAudioBufferRecognitionRequest()
        req.shouldReportPartialResults = partialResults
        req.requiresOnDeviceRecognition = onDevice
        let id = UUID()
        currentId = id
        request = req
        lastPartial = ""

        let input = audioEngine.inputNode
        input.removeTap(onBus: 0)
        let format = input.outputFormat(forBus: 0)
        // A zero sample rate means no usable input; installTap would raise an uncatchable exception.
        guard format.sampleRate > 0, format.channelCount > 0 else {
            throw NSError(domain: "SpeechPlus", code: 1, userInfo: [NSLocalizedDescriptionKey: "No audio input available."])
        }
        input.installTap(onBus: 0, bufferSize: 1024, format: format) { buffer, _ in
            req.append(buffer)
        }
        if !audioEngine.isRunning {
            audioEngine.prepare()
            try audioEngine.start()
        }
        task = rec.recognitionTask(with: req) { [weak self] result, error in
            DispatchQueue.main.async { self?.handle(id: id, result: result, error: error) }
        }
    }

    private func handle(id: UUID, result: SFSpeechRecognitionResult?, error: Error?) {
        // Ignore callbacks from sessions we replaced or cancelled.
        guard id == currentId else { return }

        if let result = result {
            let text = result.bestTranscription.formattedString
            lastPartial = result.isFinal ? "" : text
            notifyListeners(result.isFinal ? "finalResult" : "partialResult", data: ["text": text])
            if result.isFinal {
                if listening {
                    restartOrFail()
                } else {
                    currentId = nil
                    task = nil
                    request = nil
                }
            }
            return
        }

        guard let error = error else { return }
        if !lastPartial.isEmpty {
            notifyListeners("finalResult", data: ["text": lastPartial])
            lastPartial = ""
        }
        // Code 1110 = no speech detected. Keep listening during continuous dictation.
        let noSpeech = (error as NSError).code == 1110
        if listening && noSpeech {
            restartOrFail()
        } else if listening {
            listening = false
            teardownAudio()
            currentId = nil
            notifyListeners("error", data: ["message": error.localizedDescription])
        } else {
            currentId = nil
        }
    }

    private func restartOrFail() {
        do {
            try startRecognition()
        } catch {
            listening = false
            teardownAudio()
            currentId = nil
            notifyListeners("error", data: ["message": error.localizedDescription])
        }
    }

    private func stop() {
        guard listening || task != nil else { return }
        listening = false
        // endAudio lets the recognizer return its final result before the task ends.
        request?.endAudio()
        teardownAudio()
    }

    private func teardownAudio() {
        audioEngine.stop()
        audioEngine.inputNode.removeTap(onBus: 0)
        try? AVAudioSession.sharedInstance().setActive(false, options: .notifyOthersOnDeactivation)
        setScreenAwake(false)
    }

    // UIKit must be touched on the main thread; plugin calls arrive on a background queue.
    private func setScreenAwake(_ on: Bool) {
        DispatchQueue.main.async { UIApplication.shared.isIdleTimerDisabled = on }
    }

    // Screen off, home button, or app closed: stop recording so the mic is never left open in the background.
    public override func load() {
        let center = NotificationCenter.default
        center.addObserver(self, selector: #selector(appDidEnterBackground),
                           name: UIApplication.didEnterBackgroundNotification, object: nil)
        center.addObserver(self, selector: #selector(appWillTerminate),
                           name: UIApplication.willTerminateNotification, object: nil)
        center.addObserver(self, selector: #selector(audioInterrupted(_:)),
                           name: AVAudioSession.interruptionNotification, object: nil)
        center.addObserver(self, selector: #selector(audioServicesReset),
                           name: AVAudioSession.mediaServicesWereResetNotification, object: nil)
    }

    deinit {
        NotificationCenter.default.removeObserver(self)
    }

    @objc private func appDidEnterBackground() {
        abortForBackground("Recording stopped because the app went to the background.")
    }

    // Phone call, Siri, alarm: the system takes the mic. Stop cleanly instead of recording silence.
    @objc private func audioInterrupted(_ note: Notification) {
        guard let raw = note.userInfo?[AVAudioSessionInterruptionTypeKey] as? UInt,
              AVAudioSession.InterruptionType(rawValue: raw) == .began else { return }
        DispatchQueue.main.async { self.abortForBackground("Recording stopped because another app or call took the microphone.") }
    }

    @objc private func audioServicesReset() {
        DispatchQueue.main.async { self.abortForBackground("Recording stopped because audio services were reset.") }
    }

    @objc private func appWillTerminate() {
        abortForBackground(nil)
    }

    private func abortForBackground(_ message: String?) {
        let wasListening = listening
        listening = false
        currentId = nil // ignore callbacks from the task we cancel below
        request?.endAudio()
        task?.cancel()
        task = nil
        request = nil
        teardownAudio()
        if wasListening, let message = message {
            notifyListeners("error", data: ["message": message])
        }
    }

    // MARK: - Permissions

    private func requestMicrophone(_ done: @escaping (Bool) -> Void) {
        if #available(iOS 17.0, *) {
            AVAudioApplication.requestRecordPermission { done($0) }
        } else {
            AVAudioSession.sharedInstance().requestRecordPermission { done($0) }
        }
    }

    private func micState() -> String {
        if #available(iOS 17.0, *) {
            switch AVAudioApplication.shared.recordPermission {
            case .granted: return "granted"
            case .denied: return "denied"
            default: return "prompt"
            }
        } else {
            switch AVAudioSession.sharedInstance().recordPermission {
            case .granted: return "granted"
            case .denied: return "denied"
            default: return "prompt"
            }
        }
    }

    private func speechState() -> String {
        switch SFSpeechRecognizer.authorizationStatus() {
        case .authorized: return "granted"
        case .denied, .restricted: return "denied"
        default: return "prompt"
        }
    }

    private func status() -> [String: Any] {
        ["microphone": micState(), "speechRecognition": speechState()]
    }
}
