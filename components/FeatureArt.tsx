import React from "react";
import { View } from "react-native";
import Svg, { Circle, Ellipse, G, Line, Path, Rect } from "react-native-svg";
import { Icon } from "./Icon";
import { NuraAvatar } from "./NuraAvatar";

/** `ink` is the feature's colour, `mid` and `soft` lighter steps of it, `paper` the white (or raised dark) surface. */
type Ink = { ink: string; mid: string; soft: string; paper: string };

export const ART_WIDTH = 104;
export const ART_HEIGHT = 78;

const Person = ({ x, y, r = 9, head, body }: { x: number; y: number; r?: number; head: string; body: string }) => (
  <G>
    <Circle cx={x} cy={y} r={r} fill={head} />
    <Path d={`M${x - r * 1.75} ${y + r * 3.1}a${r * 1.75} ${r * 1.75} 0 0 1 ${r * 3.5} 0z`} fill={body} />
  </G>
);

/** Flat drawings on a 104×78 board, sitting on its bottom edge. Keys are FEATURE_REGISTRY's. */
const ART: Record<string, (c: Ink) => React.ReactNode> = {
  predictions: (c) => (
    <>
      <Rect x={22} y={14} width={70} height={64} rx={12} fill={c.paper} />
      <Path d="M22 26a12 12 0 0 1 12-12h46a12 12 0 0 1 12 12v5H22z" fill={c.ink} />
      <Rect x={37} y={8} width={5} height={12} rx={2.5} fill={c.mid} />
      <Rect x={72} y={8} width={5} height={12} rx={2.5} fill={c.mid} />
      {[42, 56, 70].map((y, row) =>
        [33, 45, 57, 69, 81].map((x, col) => {
          const n = row * 5 + col;
          return <Circle key={n} cx={x} cy={y} r={4.2} fill={n >= 6 && n <= 9 ? c.ink : c.soft} />;
        }),
      )}
    </>
  ),
  insights: (c) => (
    <>
      {[-72, -36, 0, 36, 72].map((a) => (
        <Line key={a} x1={56} y1={13} x2={56} y2={4} stroke={c.mid} strokeWidth={5} strokeLinecap="round" transform={`rotate(${a} 56 48)`} />
      ))}
      <Circle cx={56} cy={48} r={25} fill={c.ink} />
      <Path d="M10 78c8-18 24-22 38-13 12-13 36-12 46 13z" fill={c.paper} />
    </>
  ),
  symptomTrends: (c) => (
    <>
      <Rect x={12} y={14} width={82} height={64} rx={12} fill={c.paper} />
      <Path d="M20 62c12 0 12-28 24-28s12 20 23 20 10-26 20-26" stroke={c.ink} strokeWidth={4.5} fill="none" strokeLinecap="round" />
      <Path d="M20 46c12 0 14 18 26 18s14-22 41-14" stroke={c.mid} strokeWidth={4.5} fill="none" strokeLinecap="round" />
      <Circle cx={44} cy={34} r={5.5} fill={c.ink} stroke={c.paper} strokeWidth={2.5} />
    </>
  ),
  symptomChecker: (c) => (
    <>
      <Rect x={28} y={12} width={58} height={70} rx={11} fill={c.paper} />
      <Rect x={43} y={6} width={28} height={13} rx={6.5} fill={c.ink} />
      {[33, 49, 65].map((y, i) => (
        <G key={y}>
          <Circle cx={41} cy={y} r={5.5} fill={i < 2 ? c.ink : c.soft} />
          {i < 2 ? <Path d={`M38.4 ${y}l1.9 1.9 3.3-3.6`} stroke={c.paper} strokeWidth={1.8} fill="none" strokeLinecap="round" strokeLinejoin="round" /> : null}
          <Rect x={52} y={y - 2.5} width={i === 1 ? 18 : 25} height={5} rx={2.5} fill={c.soft} />
        </G>
      ))}
    </>
  ),
  graphsReports: (c) => (
    <>
      {[[16, 30, c.mid], [35, 46, c.ink], [54, 36, c.mid], [73, 62, c.ink]].map(([x, h, fill]) => (
        <Rect key={x as number} x={x as number} y={78 - (h as number)} width={15} height={(h as number) + 8} rx={5} fill={fill as string} />
      ))}
    </>
  ),
  documents: (c) => (
    <>
      <Rect x={40} y={10} width={48} height={66} rx={9} fill={c.mid} transform="rotate(9 64 44)" />
      <Path d="M25 14h30l18 18v46H25a8 8 0 0 1-8-8V22a8 8 0 0 1 8-8z" fill={c.paper} />
      <Path d="M55 14l18 18H61a6 6 0 0 1-6-6z" fill={c.soft} />
      <Rect x={27} y={40} width={34} height={5} rx={2.5} fill={c.ink} />
      <Rect x={27} y={51} width={34} height={5} rx={2.5} fill={c.soft} />
      <Rect x={27} y={62} width={22} height={5} rx={2.5} fill={c.soft} />
    </>
  ),
  consultation: (c) => (
    <>
      <Rect x={10} y={10} width={84} height={72} rx={14} fill={c.paper} />
      <Circle cx={52} cy={33} r={12} fill={c.mid} />
      <Path d="M28 78a24 25 0 0 1 48 0z" fill={c.ink} />
      <Path d="M44 55v7a8 8 0 0 0 16 0v-7" stroke={c.paper} strokeWidth={3} fill="none" strokeLinecap="round" />
      <Circle cx={80} cy={24} r={5} fill={c.ink} />
    </>
  ),
  healthConcerns: (c) => (
    <>
      <Path d="M56 6l32 11v22c0 20-14 31-32 39-18-8-32-19-32-39V17z" fill={c.paper} />
      <Path d="M56 15l23 8v16c0 14-9 22-23 29-14-7-23-15-23-29V23z" fill={c.ink} />
      <Path d="M56 30v20M46 40h20" stroke={c.paper} strokeWidth={6.5} strokeLinecap="round" />
    </>
  ),
  hygiene: (c) => (
    <>
      <Path d="M60 6c12 16 24 28 24 43a24 24 0 0 1-48 0C36 34 48 22 60 6z" fill={c.ink} />
      <Path d="M47 50a13 13 0 0 0 10 12" stroke={c.paper} strokeWidth={4.5} fill="none" strokeLinecap="round" />
      <Circle cx={25} cy={58} r={11} fill={c.paper} />
      <Circle cx={20} cy={34} r={6} fill={c.mid} />
      <Circle cx={92} cy={22} r={5} fill={c.paper} />
    </>
  ),
  sexualWellbeing: (c) => (
    <>
      <Path d="M36 64C12 48 12 24 28 22c6-1 9 4 10 7 2-4 6-8 12-6 15 4 10 27-14 41z" fill={c.mid} transform="rotate(-10 36 44)" />
      <Path d="M66 74C36 56 36 26 55 23c7-1 11 4 12 9 3-5 8-10 15-7 18 5 12 33-16 49z" fill={c.ink} />
      <Path d="M49 41c0-5 2-8 6-9" stroke={c.paper} strokeWidth={4} fill="none" strokeLinecap="round" />
    </>
  ),
  schemes: (c) => (
    <>
      <Rect x={14} y={14} width={62} height={68} rx={10} fill={c.paper} />
      <Rect x={25} y={27} width={38} height={5} rx={2.5} fill={c.mid} />
      <Rect x={25} y={39} width={28} height={5} rx={2.5} fill={c.soft} />
      <Path d="M65 58l-5 22 13-6 13 6-5-22z" fill={c.mid} />
      <Circle cx={73} cy={50} r={17} fill={c.ink} />
      <Path d="M66 50l5 5 9-10" stroke={c.paper} strokeWidth={4} fill="none" strokeLinecap="round" strokeLinejoin="round" />
    </>
  ),
  checkinCall: (c) => (
    <>
      <Rect x={36} y={6} width={42} height={80} rx={11} fill={c.paper} />
      <Circle cx={57} cy={38} r={14} fill={c.ink} />
      <Path d="M52 33c0 7 4 11 10 11l2-3-4-2-2 1c-2-1-3-2-3-4l2-2-2-3z" fill={c.paper} />
      <Path d="M26 28a16 16 0 0 0 0 21M88 28a16 16 0 0 1 0 21" stroke={c.ink} strokeWidth={4} fill="none" strokeLinecap="round" />
      <Path d="M16 21a28 28 0 0 0 0 35M98 21a28 28 0 0 1 0 35" stroke={c.mid} strokeWidth={4} fill="none" strokeLinecap="round" />
    </>
  ),
  forest: (c) => (
    <>
      <Ellipse cx={54} cy={80} rx={50} ry={11} fill={c.mid} />
      <Path d="M54 76V40M54 58l11-10M54 64l-10-9" stroke={c.ink} strokeWidth={5} strokeLinecap="round" />
      <Circle cx={54} cy={24} r={20} fill={c.ink} />
      <Circle cx={36} cy={38} r={14} fill={c.ink} />
      <Circle cx={73} cy={37} r={15} fill={c.ink} />
      <Circle cx={47} cy={19} r={4} fill={c.paper} />
      <Circle cx={69} cy={33} r={3.5} fill={c.paper} />
      <Circle cx={34} cy={36} r={3} fill={c.paper} />
      <Path d="M15 72V56" stroke={c.ink} strokeWidth={3} strokeLinecap="round" />
      <Circle cx={15} cy={52} r={8} fill={c.ink} />
    </>
  ),
  blogs: (c) => (
    <>
      <Path d="M54 24c-12-9-28-10-42-6v52c14-4 30-3 42 6 12-9 28-10 42-6V18c-14-4-30-3-42 6z" fill={c.ink} />
      <Path d="M54 22c-10-9-24-11-37-8v49c13-3 27-1 37 8z" fill={c.paper} />
      <Path d="M54 22c10-9 24-11 37-8v49c-13-3-27-1-37 8z" fill={c.paper} />
      <Path d="M54 22v49" stroke={c.soft} strokeWidth={3} />
      <Path d="M25 27c7-1 13 0 19 4M25 39c7-1 13 0 19 4" stroke={c.mid} strokeWidth={4} fill="none" strokeLinecap="round" />
      <Path d="M83 27c-7-1-13 0-19 4M83 39c-7-1-13 0-19 4M83 51c-7-1-13 0-19 4" stroke={c.soft} strokeWidth={4} fill="none" strokeLinecap="round" />
    </>
  ),
  videos: (c) => (
    <>
      <Rect x={14} y={24} width={30} height={46} rx={8} fill={c.mid} transform="rotate(-9 29 47)" />
      <Rect x={68} y={24} width={30} height={46} rx={8} fill={c.mid} transform="rotate(9 83 47)" />
      <Rect x={32} y={6} width={48} height={76} rx={11} fill={c.ink} />
      <Circle cx={56} cy={42} r={14} fill={c.paper} />
      <Path d="M52 35.500v13l11-6.500z" fill={c.ink} />
    </>
  ),
  partnerSync: (c) => (
    <>
      <Circle cx={38} cy={44} r={26} fill={c.mid} />
      <Circle cx={70} cy={44} r={26} fill={c.ink} />
      <Path d="M54 57c-12-8-12-18-6-20 3-1 5 1 6 3 1-2 3-4 6-3 6 2 6 12-6 20z" fill={c.paper} />
    </>
  ),
  habits: (c) => (
    <>
      <Circle cx={60} cy={42} r={27} stroke={c.paper} strokeWidth={9} fill="none" />
      <Path d="M60 15a27 27 0 1 1-25.7 18.7" stroke={c.ink} strokeWidth={9} fill="none" strokeLinecap="round" />
      <Path d="M49 42l8 8 14-16" stroke={c.ink} strokeWidth={6} fill="none" strokeLinecap="round" strokeLinejoin="round" />
    </>
  ),
  buddyNomination: (c) => (
    <>
      <Person x={36} y={38} r={11} head={c.mid} body={c.mid} />
      <Person x={64} y={30} r={14} head={c.ink} body={c.ink} />
      <Circle cx={88} cy={22} r={11} fill={c.paper} />
      <Path d="M88 17v10M83 22h10" stroke={c.ink} strokeWidth={3.5} strokeLinecap="round" />
    </>
  ),
  wrapped: (c) => (
    <>
      <Rect x={18} y={18} width={40} height={58} rx={9} fill={c.mid} transform="rotate(-12 38 47)" />
      <Rect x={40} y={10} width={46} height={72} rx={10} fill={c.ink} />
      <Rect x={47} y={17} width={14} height={3.5} rx={1.75} fill={c.paper} />
      <Rect x={65} y={17} width={14} height={3.5} rx={1.75} fill={c.mid} />
      <Circle cx={63} cy={46} r={13} stroke={c.paper} strokeWidth={5} strokeDasharray="4 5" fill="none" />
    </>
  ),
  cycleEra: (c) => (
    <>
      <Circle cx={56} cy={42} r={24} fill={c.ink} />
      <Path d="M34 51c-14 9-20 16-17 19 5 5 28-7 48-23s31-32 27-36c-3-3-12 0-22 7" stroke={c.paper} strokeWidth={5} fill="none" strokeLinecap="round" />
      <Circle cx={22} cy={20} r={5} fill={c.mid} />
      <Circle cx={90} cy={62} r={4} fill={c.mid} />
    </>
  ),
  badges: (c) => (
    <>
      <Path d="M38 6h15l8 26H49zM74 6H59l-8 26h12z" fill={c.mid} />
      <Circle cx={56} cy={50} r={25} fill={c.ink} />
      <Path d="M56 35l4.6 9.4 10.4 1.5-7.5 7.3 1.8 10.300L56 58.600l-9.3 4.9 1.8-10.3-7.5-7.3 10.4-1.500z" fill={c.paper} />
    </>
  ),
  circles: (c) => (
    <>
      <Person x={26} y={42} r={9} head={c.mid} body={c.mid} />
      <Person x={82} y={42} r={9} head={c.mid} body={c.mid} />
      <Person x={54} y={32} r={13} head={c.ink} body={c.ink} />
      <Path d="M54 17c-8-5-8-12-4-13 2-1 3 1 4 2 1-1 2-3 4-2 4 1 4 8-4 13z" fill={c.paper} />
    </>
  ),
};

/** The small picture on a feature card (components/FeatureCard.tsx). Anything without its own drawing, like a CMS link tile, gets its icon big. */
export function FeatureArt({ feature, icon, scale = 1, ...c }: Ink & { feature: string; icon: string; scale?: number }) {
  const width = ART_WIDTH * scale;
  const height = ART_HEIGHT * scale;
  if (feature === "nuraAi") {
    return (
      <View style={{ width, height, alignItems: "center", justifyContent: "center" }}>
        <NuraAvatar size={72 * scale} />
      </View>
    );
  }
  const draw = ART[feature];
  if (!draw) {
    return (
      <View style={{ width, height, alignItems: "center", justifyContent: "center" }}>
        <View style={{ width: 60 * scale, height: 60 * scale, borderRadius: 30 * scale, backgroundColor: c.paper, alignItems: "center", justifyContent: "center" }}>
          <Icon set="ion" name={icon as any} size={30 * scale} color={c.ink} />
        </View>
      </View>
    );
  }
  return (
    <Svg width={width} height={height} viewBox="0 0 104 78" accessible={false}>
      {draw(c)}
    </Svg>
  );
}
