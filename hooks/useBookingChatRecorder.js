"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.useBookingChatRecorder = useBookingChatRecorder;
const react_1 = require("react");
const react_native_1 = require("react-native");
const loadExpoAv_1 = require("../lib/chat/loadExpoAv");
function useBookingChatRecorder({ disabled, onSendAudio, }) {
    const recordingRef = (0, react_1.useRef)(null);
    const startingRef = (0, react_1.useRef)(false);
    const [isRecording, setIsRecording] = (0, react_1.useState)(false);
    const [micAvailable, setMicAvailable] = (0, react_1.useState)(null);
    (0, react_1.useEffect)(() => {
        let cancelled = false;
        (0, loadExpoAv_1.loadExpoAv)().then((mod) => {
            if (!cancelled)
                setMicAvailable(!!mod);
        });
        return () => {
            cancelled = true;
        };
    }, []);
    const releaseRecording = (0, react_1.useCallback)(async () => {
        const rec = recordingRef.current;
        if (!rec) {
            setIsRecording(false);
            return;
        }
        try {
            await rec.stopAndUnloadAsync();
        }
        catch (_) {
            /* already unloaded */
        }
        recordingRef.current = null;
        setIsRecording(false);
    }, []);
    (0, react_1.useEffect)(() => {
        return () => {
            releaseRecording().catch(() => { });
        };
    }, [releaseRecording]);
    const startRecording = (0, react_1.useCallback)(async () => {
        if (disabled || isRecording || startingRef.current)
            return;
        startingRef.current = true;
        try {
            const av = await (0, loadExpoAv_1.loadExpoAv)();
            if (!av) {
                react_native_1.Alert.alert('التسجيل غير متاح', loadExpoAv_1.EXPO_AV_REBUILD_HINT);
                return;
            }
            const { Audio } = av;
            const perm = await Audio.requestPermissionsAsync();
            if (!perm.granted) {
                react_native_1.Alert.alert('الإذن مطلوب', 'فعّلي الميكروفون من الإعدادات.');
                return;
            }
            await releaseRecording();
            await Audio.setAudioModeAsync({
                allowsRecordingIOS: true,
                playsInSilentModeIOS: true,
            });
            const { recording } = await Audio.Recording.createAsync(Audio.RecordingOptionsPresets.HIGH_QUALITY);
            recordingRef.current = recording;
            setIsRecording(true);
        }
        catch (e) {
            console.error('[chat recorder]', e);
            await releaseRecording();
            react_native_1.Alert.alert('تعذر التسجيل', 'حاولي مرة أخرى بعد لحظة.');
        }
        finally {
            startingRef.current = false;
        }
    }, [disabled, isRecording, releaseRecording]);
    const stopRecordingAndSend = (0, react_1.useCallback)(async () => {
        const rec = recordingRef.current;
        if (!rec || !isRecording)
            return;
        setIsRecording(false);
        try {
            const status = await rec.getStatusAsync();
            const uri = rec.getURI();
            const durationMs = status?.durationMillis || 0;
            await rec.stopAndUnloadAsync();
            recordingRef.current = null;
            if (!uri || durationMs < 400)
                return;
            await onSendAudio({ localUri: uri, durationMs });
        }
        catch (e) {
            console.error('[chat recorder stop]', e);
            react_native_1.Alert.alert('تعذر إرسال التسجيل', e instanceof Error ? e.message : '');
        }
        finally {
            recordingRef.current = null;
            startingRef.current = false;
            try {
                const av = await (0, loadExpoAv_1.loadExpoAv)();
                if (av) {
                    await av.Audio.setAudioModeAsync({
                        allowsRecordingIOS: false,
                        playsInSilentModeIOS: true,
                    });
                }
            }
            catch (_) {
                /* ignore */
            }
        }
    }, [isRecording, onSendAudio]);
    const micPressableProps = {
        onLongPress: startRecording,
        onPressOut: stopRecordingAndSend,
        delayLongPress: 280,
    };
    return { isRecording, micPressableProps, micAvailable, releaseRecording };
}
