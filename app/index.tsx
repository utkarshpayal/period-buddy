import { useIsFocused } from "@react-navigation/native";
import { useRouter } from "expo-router";
import React, { useEffect, useRef, useState } from "react";
import {
  FlatList,
  StatusBar,
  Text,
  useWindowDimensions,
  View,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from "react-native";
import Pressable from "../components/PressableFeedback";
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from "react-native-reanimated";
import { SafeAreaView } from "react-native-safe-area-context";
import { useAuth } from "../components/auth-context";
import { Loader } from "../components/Loader";
import { peekGoogleRedirectResult } from "../lib/googleWebAuth";
import { useTheme } from "../components/theme";
import { useContentWidth } from "../lib/layout";
import { Button } from "../components/Button";
import { Icon } from "../components/Icon";
import { LanguageToggle } from "../components/LanguageToggle";
import { NuraMark } from "../components/NuraMark";
import { WelcomeArt } from "../components/WelcomeArt";

type Slide = {
  key: string;
  title: string;
  body: string;
};

const SLIDES: Slide[] = [
  {
    key: "brand",
    title: "Your cycle,\nfinally clear",
    body: "Private period tracking, built around how your body works.",
  },
  {
    key: "predict",
    title: "Know what's coming next",
    body: "Period and fertile day predictions that learn as you log.",
  },
  {
    key: "care",
    title: "Real answers, day or night",
    body: "Ask Nura AI anytime, or see a gynaecologist from home.",
  },
];

/** The welcome screen is berry in both themes, like the website's hero cards. */
const BERRY = "#2B0A1C";

/** How long each slide stays before the pager moves on by itself. */
const AUTO_ADVANCE_MS = 5000;

export default function Index() {
  const router = useRouter();
  const { isAuthenticated, user } = useAuth();
  const { fonts } = useTheme();
  const { height } = useWindowDimensions();
  // Short phones: tighter spacing and a smaller title rather than clipped text.
  const compact = height < 720;
  const hasNavigated = useRef(false);
  const [index, setIndex] = useState(0);
  // The pager's real height, so every slide fills it and centres its content
  // (a horizontal list doesn't stretch its items to its height on web).
  const [pagerHeight, setPagerHeight] = useState(0);
  // The tallest slide's text; the picture gets everything above it.
  const [textHeight, setTextHeight] = useState(0);
  // The pager's position in slides (0–2), which drives the picture.
  const progress = useSharedValue(0);
  const contentWidth = useContentWidth();
  const listRef = useRef<FlatList<Slide>>(null);
  // Auto-advance pauses while the person drags, while another screen
  // (signup/login) sits on top, and never runs with reduced motion on.
  const [dragging, setDragging] = useState(false);
  const reduceMotion = useReducedMotion();
  const isFocused = useIsFocused();

  // A fresh timer per slide: a manual swipe restarts the count, and the
  // bars stay in sync because they follow the scroll position, not the timer.
  useEffect(() => {
    if (reduceMotion || dragging || !isFocused || isAuthenticated) return;
    const timer = setTimeout(() => {
      const next = (index + 1) % SLIDES.length;
      listRef.current?.scrollToOffset({ offset: next * contentWidth, animated: true });
    }, AUTO_ADVANCE_MS);
    return () => clearTimeout(timer);
  }, [index, dragging, reduceMotion, isFocused, isAuthenticated, contentWidth]);

  // Only while focused: after signing in on login/signup (pushed on top of
  // this screen), that screen routes by the resolved partner role itself, and
  // a redirect from here would race it to the wrong place.
  useEffect(() => {
    if (!isFocused) return;
    if (isAuthenticated && !hasNavigated.current) {
      hasNavigated.current = true;
      const timer = setTimeout(() => {
        router.replace(
          user?.partnerRole === "viewer" ? "/(app)/(partner-view)/overview" : "/(app)/(dashboard)/tracker",
        );
      }, 100);
      return () => clearTimeout(timer);
    } else if (!isAuthenticated) {
      hasNavigated.current = false;
    }
  }, [isAuthenticated, isFocused, router, user?.partnerRole]);

  // Web: back from Google's sign-in page (lib/googleWebAuth.ts). Reopen the
  // login/signup screen it started from; its Google button finishes it.
  const [googleReturn, setGoogleReturn] = useState(() => peekGoogleRedirectResult());
  useEffect(() => {
    if (!googleReturn || isAuthenticated) return;
    const timer = setTimeout(() => {
      router.push(googleReturn.returnPath as Parameters<typeof router.push>[0]);
      setGoogleReturn(null);
    }, 0);
    return () => clearTimeout(timer);
  }, [googleReturn, isAuthenticated, router]);

  // onScroll (not onMomentumScrollEnd) so the picture and bars follow the swipe live.
  function onScroll(event: NativeSyntheticEvent<NativeScrollEvent>) {
    progress.value = event.nativeEvent.contentOffset.x / contentWidth;
    const raw = Math.round(progress.value);
    const next = Math.max(0, Math.min(SLIDES.length - 1, raw));
    setIndex((current) => (current === next ? current : next));
  }

  // AuthProvider withholds this whole tree until session hydration from
  // AsyncStorage finishes, so `isAuthenticated` is already accurate on first
  // render here — a logged-in user should never see the logged-out landing
  // page flash by. Show the branded loader instead while the redirect effect
  // above sends them into the app.
  if (isAuthenticated || googleReturn) {
    return <Loader fullscreen label="Getting things ready…" />;
  }

  const playing = !reduceMotion && !dragging && isFocused;

  return (
    <View style={{ flex: 1, backgroundColor: BERRY }}>
      <StatusBar barStyle="light-content" backgroundColor="transparent" translucent />
      <SafeAreaView className="flex-1" style={{ alignItems: "center" }}>
        <View style={{ width: contentWidth, flex: 1 }}>
          <View className="flex-row items-center" style={{ paddingHorizontal: 28, paddingVertical: 10, gap: 9 }}>
            <NuraMark size={28} onBerry />
            <Text style={{ color: "#FFFFFF", fontSize: 20, fontWeight: "700", letterSpacing: -0.6, fontFamily: fonts.heading }}>Nura</Text>
            <View style={{ marginLeft: "auto" }}>
              <LanguageToggle onBerry />
            </View>
            <Button label="Log in" variant="lightGhost" size="sm" onPress={() => router.push("/(tabs)/login")} style={{ marginLeft: 4, marginRight: -12 }} />
          </View>

          <View style={{ flex: 1 }} onLayout={(e) => setPagerHeight(e.nativeEvent.layout.height)}>
          {pagerHeight && textHeight ? (
            <View style={{ position: "absolute", top: 0, left: 0 }}>
              <WelcomeArt progress={progress} index={index} width={contentWidth} height={pagerHeight - textHeight} />
            </View>
          ) : null}
          <FlatList
            ref={listRef}
            data={SLIDES}
            keyExtractor={(slide) => slide.key}
            horizontal
            pagingEnabled
            bounces={false}
            showsHorizontalScrollIndicator={false}
            onScroll={onScroll}
            onScrollBeginDrag={() => setDragging(true)}
            onScrollEndDrag={() => setDragging(false)}
            scrollEventThrottle={16}
            getItemLayout={(_, i) => ({ index: i, length: contentWidth, offset: contentWidth * i })}
            style={{ height: pagerHeight || undefined }}
            renderItem={({ item }) => (
              <View style={{ width: contentWidth, height: pagerHeight || undefined, paddingHorizontal: 28, justifyContent: "flex-end" }}>
                <View onLayout={(e) => { const h = e.nativeEvent.layout.height; setTextHeight((tallest) => Math.max(tallest, h)); }}>
                <Text
                  accessibilityRole="header"
                  maxFontSizeMultiplier={1.2}
                  style={{
                    color: "#FFFFFF",
                    fontSize: compact ? 32 : 40,
                    lineHeight: compact ? 37 : 45,
                    fontWeight: "700",
                    letterSpacing: compact ? -1.3 : -1.8,
                    maxWidth: 340,
                    fontFamily: fonts.heading,
                  }}
                >
                  {item.title}
                </Text>
                <Text
                  maxFontSizeMultiplier={1.3}
                  style={{ color: "#FFFFFF", opacity: 0.74, fontSize: 16, lineHeight: 24, marginTop: 12, marginBottom: compact ? 18 : 26, maxWidth: 330, fontFamily: fonts.body }}
                >
                  {item.body}
                </Text>
                </View>
              </View>
            )}
          />
          </View>

          <View style={{ paddingHorizontal: 28, paddingBottom: 12 }}>
            <View
              accessible
              accessibilityLabel={`Slide ${index + 1} of ${SLIDES.length}`}
              className="flex-row"
              style={{ gap: 6, marginBottom: compact ? 20 : 28 }}
            >
              {SLIDES.map((slide, i) => (
                <Bar key={slide.key} state={i < index ? "done" : i === index ? "now" : "next"} playing={playing} />
              ))}
            </View>

            <Button label="Get started" variant="light" iconRight="arrow-forward" onPress={() => router.push("/(tabs)/signup")} fullWidth />
            <Pressable
              accessibilityRole="button"
              onPress={() => router.push("/(tabs)/partner-connect")}
              hitSlop={8}
              className="flex-row justify-center items-center"
              style={({ pressed }) => ({ marginTop: 10, paddingVertical: 10, opacity: pressed ? 0.6 : 1 })}
            >
              <Icon set="ion" name="heart-outline" size={14} color="rgba(255,255,255,0.7)" style={{ marginRight: 5 }} />
              <Text style={{ color: "rgba(255,255,255,0.7)", fontSize: 13, fontWeight: "600", fontFamily: fonts.body }}>
                Joining a partner? Use your invite code
              </Text>
            </Pressable>
          </View>
        </View>
      </SafeAreaView>
    </View>
  );
}

/** One slide's share of the row: fills while its slide is up, like a story. */
function Bar({ state, playing }: { state: "done" | "now" | "next"; playing: boolean }) {
  const fill = useSharedValue(state === "next" ? 0 : 1);
  useEffect(() => {
    if (state !== "now") fill.value = state === "done" ? 1 : 0;
    else if (!playing) fill.value = withTiming(1, { duration: 200 });
    else {
      fill.value = 0;
      fill.value = withTiming(1, { duration: AUTO_ADVANCE_MS, easing: Easing.linear });
    }
  }, [fill, playing, state]);
  const style = useAnimatedStyle(() => ({ width: `${fill.value * 100}%` }));
  return (
    <View style={{ flex: 1, height: 4, borderRadius: 2, overflow: "hidden", backgroundColor: "rgba(255,255,255,0.18)" }}>
      <Animated.View style={[{ height: 4, borderRadius: 2, backgroundColor: "#FF8A73" }, style]} />
    </View>
  );
}
