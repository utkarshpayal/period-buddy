import { getRecordingPermissionsAsync, requestRecordingPermissionsAsync } from "expo-audio";

/**
 * Whether the microphone may be used, asking only if it isn't allowed yet.
 *
 * Always use this instead of `requestRecordingPermissionsAsync`: on Android
 * that opens the system permission activity even when the answer is already
 * yes. It closes by itself, but the app is paused for a moment, AppState
 * reports "background", and the voice assistant ends (and recordings pause).
 */
export async function ensureMicPermission(): Promise<boolean> {
  try {
    if ((await getRecordingPermissionsAsync()).granted) return true;
    return (await requestRecordingPermissionsAsync()).granted;
  } catch {
    return false;
  }
}
