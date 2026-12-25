import { usePathname, useRouter, type Href } from "expo-router";
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { AppState } from "react-native";
import { useVoiceAgent, type VoiceBridge } from "../../hooks/useVoiceAgent";
import { useVoiceChat } from "../../hooks/useVoiceChat";
import { alert } from "../../lib/alert";
import { setAppLanguage } from "../../lib/language";
import { guardRoute } from "../../lib/launchGuard";
import { voiceRoutes, type LocalVoiceCommand } from "../../lib/voiceCommands";
import { setVoiceSession } from "../../lib/voiceSession";
import { useAuth } from "../auth-context";
import { useTheme } from "../theme";
import { VoiceModeOverlay } from "../VoiceModeOverlay";
import { VoiceDock } from "./VoiceDock";

/** What to try, shown until the first words: one to log, one to open, one to ask. */
const EXAMPLES = ["I have cramps and light flow", "Open my documents", "When is my next period?"];
const VIEWER_EXAMPLES = ["How can I help with cramps?", "Open our chat", "Talk to a doctor"];

/** Longest a screen that ends the assistant waits for "Opening videos" to be said. */
const SPEAK_FIRST_MS = 3500;
/** The full-screen overlay is a Modal: let it go before a screen or a launch sheet comes up. */
const MODAL_GONE_MS = 250;

/** The tab screens of both roles, by path. */
const TAB_PATHS = new Set(["/home", "/tracker", "/care", "/profile", "/community", "/overview", "/chat", "/forum", "/account"]);

export type VoiceView = "full" | "corner";
type View = VoiceView;

const VoiceAssistantContext = createContext<{ isOpen: boolean; openAssistant: (view?: View) => void }>({ isOpen: false, openAssistant: () => {} });
export const useVoiceAssistant = () => useContext(VoiceAssistantContext);

/**
 * Nura's voice, above every signed-in screen: a helper in the bottom corner that
 * keeps listening while the person (or Nura) changes pages, or full screen. Open it through hooks/useOpenVoice.ts, which asks for the
 * mic first: the session, and with it the recorder, only exists while open.
 */
export function VoiceAssistantProvider({ children }: { children: React.ReactNode }) {
  const { token } = useAuth();
  const [view, setView] = useState<View | null>(null);
  const openAssistant = useCallback((next: View = "full") => setView(next), []);
  const end = useCallback(() => setView(null), []);
  const value = useMemo(() => ({ isOpen: view !== null, openAssistant }), [openAssistant, view]);

  useEffect(() => {
    if (!token) setView(null);
  }, [token]);

  return (
    <VoiceAssistantContext.Provider value={value}>
      {children}
      {view && token ? <VoiceSession view={view} onView={setView} onEnd={end} /> : null}
    </VoiceAssistantContext.Provider>
  );
}

function VoiceSession({ view, onView, onEnd }: { view: View; onView: (view: View) => void; onEnd: () => void }) {
  const router = useRouter();
  const pathname = usePathname();
  const { user } = useAuth();
  const { colors, fonts, isDark, toggleTheme } = useTheme();
  const isViewer = user?.partnerRole === "viewer";
  const bridge = useRef<VoiceBridge | null>(null);

  // Anything else that needs the mic or speaker ends this (lib/voiceSession.ts),
  // and so does leaving the app: a closed or locked phone must not be listening.
  useEffect(() => {
    setVoiceSession(onEnd);
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "background") onEnd();
    });
    return () => {
      setVoiceSession(null);
      subscription.remove();
    };
  }, [onEnd]);

  // Reels play sound the mic would hear and answer.
  useEffect(() => {
    if (pathname === "/reels") onEnd();
  }, [onEnd, pathname]);

  const pathRef = useRef(pathname);
  pathRef.current = pathname;
  const viewRef = useRef(view);
  viewRef.current = view;
  /** Shrinks to the corner, then runs `go` (at once if already there). */
  const leaveFull = (go: () => void) => {
    const wasFull = viewRef.current === "full";
    onView("corner");
    setTimeout(go, wasFull ? MODAL_GONE_MS : 0);
  };

  function openScreen(screen: string, spoken: Promise<void>) {
    const target = voiceRoutes(isViewer)[screen];
    if (!target) return;
    const go = () => {
      if (guardRoute(target.route)) return;
      if (target.tab) {
        // openedAt: the same form asked for twice opens twice.
        const tab = (target.ends ? `${target.route}&openedAt=${Date.now()}` : target.route) as Href;
        // Between tabs it's a switch; from a screen above them, go back down to them.
        if (TAB_PATHS.has(pathRef.current)) router.navigate(tab);
        else router.dismissTo(tab);
      } else router.navigate(target.route as Href);
    };
    if (!target.ends) {
      leaveFull(go);
      return;
    }
    const wait = new Promise<void>((resolve) => setTimeout(resolve, SPEAK_FIRST_MS));
    void Promise.race([spoken, wait]).then(() => {
      // Ended while she was speaking: stay put.
      if (!bridge.current) return;
      onEnd();
      setTimeout(go, MODAL_GONE_MS);
    });
  }

  function runCommand(command: Exclude<LocalVoiceCommand, { type: "undo" }>): string | null {
    const hindi = bridge.current?.getLanguage() === "hi-IN";
    if (command.type === "close") {
      onEnd();
      return null;
    }
    if (command.type === "back") {
      leaveFull(() => {
        if (router.canGoBack()) router.back();
      });
      return hindi ? "ठीक है।" : "Okay.";
    }
    if (command.type === "theme") {
      if (command.dark !== isDark) toggleTheme();
      if (hindi) return command.dark ? "डार्क मोड चालू है।" : "लाइट मोड चालू है।";
      return command.dark ? "Dark mode is on." : "Light mode is on.";
    }
    setAppLanguage(command.language);
    return command.language === "hi" ? "ऐप अब हिंदी में है।" : "The app is in English now.";
  }

  const agent = useVoiceAgent({
    voice: bridge,
    isViewer,
    onCommand: runCommand,
    onOpenScreen: openScreen,
    onLocked: () => {
      // The Nura AI home shows the plans.
      onEnd();
      setTimeout(() => router.navigate("/(app)/qa-history"), MODAL_GONE_MS);
    },
    onConsentNeeded: () => {
      onEnd();
      setTimeout(
        () =>
          alert("Nura AI is switched off", "Turn on AI features in Data privacy & security to talk with Nura.", [
            { text: "Not now", style: "cancel" },
            { text: "Open privacy", onPress: () => router.navigate("/(app)/privacy") },
          ]),
        MODAL_GONE_MS,
      );
    },
  });

  const voice = useVoiceChat({ initialVoiceMode: true, assistant: true, busy: agent.busy, onVoiceTurn: agent.send });
  const { isVoiceModeOn, getLanguage, captionHeard, replyAloud } = voice;
  useEffect(() => {
    bridge.current = { isVoiceModeOn, getLanguage, captionHeard, replyAloud };
    return () => {
      bridge.current = null;
    };
  }, [isVoiceModeOn, getLanguage, captionHeard, replyAloud]);

  const shared = {
    done: voice.voiceCaption.done,
    errorMessage: voice.mic.voiceError,
    fonts,
    level: voice.mic.level,
    onClose: onEnd,
    onMicPress: voice.handleVoiceOrbPress,
    onUndo: () => void agent.undo(),
    replyPreview: voice.voiceCaption.reply,
    status: voice.voiceStatus,
    transcriptPreview: voice.voiceCaption.heard,
    urgent: voice.voiceCaption.urgent,
  };

  if (view === "corner") return <VoiceDock {...shared} pathname={pathname} onExpand={() => onView("full")} />;
  return (
    <VoiceModeOverlay
      {...shared}
      colors={colors}
      examples={isViewer ? VIEWER_EXAMPLES : EXAMPLES}
      onShrink={() => onView("corner")}
      onType={() => {
        onEnd();
        setTimeout(() => router.navigate("/(app)/qa-history"), MODAL_GONE_MS);
      }}
    />
  );
}
