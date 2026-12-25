/**
 * The running voice assistant (components/voice/VoiceAssistant.tsx), reachable
 * without React: anything else that needs the mic or speaker (a video call,
 * dictation, a voice note) ends it first, so two recorders never fight and
 * Nura never answers someone who is talking to their doctor.
 */
let end: (() => void) | null = null;

export function setVoiceSession(onEnd: (() => void) | null) {
  end = onEnd;
}

export function endVoiceAssistant() {
  end?.();
}
