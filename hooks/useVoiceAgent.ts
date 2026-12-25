import { useCallback, useEffect, useRef, useState, type MutableRefObject } from "react";
import {
  getFriendlyErrorMessage,
  isFeatureLockedError,
  voiceAgentApi,
  type LanguageCode,
  type VoiceAgentPendingAction,
  type VoiceUndo,
} from "../lib/api";
import { isAiConsentRequired, isSpokenConfirmation } from "../lib/qaFallback";
import { isUrgentQuestion, urgentReplyFor } from "../lib/urgentSafety";
import { matchLocalCommand, voiceRoutes, type LocalVoiceCommand } from "../lib/voiceCommands";
import type { VoiceDone } from "./useVoiceChat";

/** The bits of useVoiceChat the agent needs (a ref: that hook is created after this one). */
export type VoiceBridge = {
  isVoiceModeOn: () => boolean;
  getLanguage: () => LanguageCode;
  captionHeard: (heard: string) => void;
  replyAloud: (id: string, heard: string, text: string, speakIt?: boolean, urgent?: boolean, done?: VoiceDone) => Promise<void>;
};

type Turn = { role: "user" | "assistant"; text: string };
const HISTORY_TURNS = 8;
let replySeq = 0;

/**
 * The voice assistant's turns. Short commands run on the phone
 * (lib/voiceCommands.ts); the rest goes to the backend's voice agent, which
 * answers, saves to the log, ticks a habit, undoes, or names a screen to
 * open, all in one turn.
 */
export function useVoiceAgent({
  voice,
  isViewer,
  onCommand,
  onOpenScreen,
  onLocked,
  onConsentNeeded,
}: {
  voice: MutableRefObject<VoiceBridge | null>;
  /** A connected partner: other screens, and no logging. */
  isViewer: boolean;
  /** Runs a command on the phone; returns the line to say back, or null for none. */
  onCommand: (command: Exclude<LocalVoiceCommand, { type: "undo" }>) => string | null;
  /** `spoken` resolves once the short reply has been said. */
  onOpenScreen: (screen: string, spoken: Promise<void>) => void;
  onLocked: () => void;
  onConsentNeeded: () => void;
}) {
  const [busy, setBusyState] = useState(false);
  const busyRef = useRef(false);
  const setBusy = useCallback((on: boolean) => {
    busyRef.current = on;
    setBusyState(on);
  }, []);
  const turnsRef = useRef<Turn[]>([]);
  const pendingRef = useRef<VoiceAgentPendingAction | undefined>(undefined);
  // The agent asked "save it?" (older backends): only then does a yes save.
  // A yes to an ordinary follow-up question is just an answer.
  const awaitingYesRef = useRef(false);
  const undoRef = useRef<VoiceUndo | undefined>(undefined);
  const callbacks = useRef({ onCommand, onOpenScreen, onLocked, onConsentNeeded });
  callbacks.current = { onCommand, onOpenScreen, onLocked, onConsentNeeded };
  const mountedRef = useRef(true);
  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const say = useCallback(
    async (heard: string, text: string, { urgent = false, done }: { urgent?: boolean; done?: VoiceDone } = {}) => {
      turnsRef.current = [...turnsRef.current, { role: "assistant" as const, text }].slice(-HISTORY_TURNS);
      replySeq += 1;
      await voice.current?.replyAloud(`voice_${replySeq}`, heard, text, true, urgent, done);
    },
    [voice],
  );

  /** Takes back the last voice save: a spoken "undo" or the Undo button. */
  const undo = useCallback(
    async (heard = "") => {
      const last = undoRef.current;
      const hindi = voice.current?.getLanguage() === "hi-IN";
      pendingRef.current = undefined;
      let text = hindi ? "इस बातचीत में हटाने के लिए कुछ नहीं है।" : "There's nothing from this chat to take back.";
      if (last) {
        // Cleared first, so a double tap can't send it twice.
        undoRef.current = undefined;
        try {
          await voiceAgentApi.undo(last);
          text = hindi ? "ठीक है, मैंने उसे हटा दिया।" : "Okay, I've taken that back.";
        } catch (error) {
          undoRef.current = last;
          text = getFriendlyErrorMessage(error);
        }
      }
      if (mountedRef.current) void say(heard, text);
    },
    [say, voice],
  );

  const send = useCallback(
    async (transcript: string) => {
      const heard = transcript.trim();
      if (!heard || busyRef.current) return;
      const command = matchLocalCommand(heard);
      if (command?.type === "close") {
        callbacks.current.onCommand(command);
        return;
      }
      voice.current?.captionHeard(heard);
      const history = turnsRef.current;
      turnsRef.current = [...history, { role: "user" as const, text: heard }].slice(-HISTORY_TURNS);
      if (command && command.type !== "undo") {
        const said = callbacks.current.onCommand(command);
        if (said) void say(heard, said);
        return;
      }

      setBusy(true);
      try {
        if (command) {
          await undo(heard);
          return;
        }
        const confirming = Boolean(pendingRef.current) && awaitingYesRef.current && isSpokenConfirmation(heard);
        const reply = await voiceAgentApi.converse(heard, voice.current?.getLanguage(), pendingRef.current, confirming, history, {
          screens: Object.keys(voiceRoutes(isViewer)),
          role: isViewer ? "viewer" : "owner",
          undo: undoRef.current,
        });
        if (!mountedRef.current) return;

        pendingRef.current = undefined;
        awaitingYesRef.current = false;
        let text: string;
        let done: VoiceDone | undefined;
        if (reply.type === "action_proposal") {
          text = reply.followUpQuestion ?? "Can you tell me a bit more?";
          pendingRef.current = { action: reply.action, payload: reply.payload };
        } else if (reply.type === "action_confirm") {
          text = reply.confirmationText;
          pendingRef.current = { action: reply.action, payload: reply.payload };
          awaitingYesRef.current = true;
        } else {
          text = reply.text;
          if (reply.type === "action_result") {
            undoRef.current = reply.undo;
            if (reply.saved) done = { saved: reply.saved, dateKey: reply.dateKey, canUndo: Boolean(reply.undo) };
          } else if (reply.type === "undo_result") {
            undoRef.current = undefined;
          }
        }
        // Red flag: the backend's flag, or the same patterns on what was said.
        const urgent = (reply.type === "answer" && reply.urgent === true) || isUrgentQuestion(heard);
        const spoken = say(heard, text, { urgent, done });
        if (reply.type === "open" && !urgent) callbacks.current.onOpenScreen(reply.screen, spoken);
      } catch (error) {
        if (!mountedRef.current) return;
        // Before anything else: offline or refused, an emergency is still answered.
        if (isUrgentQuestion(heard)) void say(heard, urgentReplyFor(heard), { urgent: true });
        else if (isFeatureLockedError(error)) callbacks.current.onLocked();
        else if (isAiConsentRequired(error)) callbacks.current.onConsentNeeded();
        else void say(heard, getFriendlyErrorMessage(error) || "Sorry, I couldn't do that just now.");
      } finally {
        if (mountedRef.current) setBusy(false);
      }
    },
    [isViewer, say, setBusy, undo, voice],
  );

  return { busy, send, undo };
}
