import React from "react";
import {
  AbsoluteFill,
  Composition,
  Easing,
  continueRender,
  delayRender,
  interpolate,
  staticFile,
  useCurrentFrame,
} from "remotion";

// Ground Zero "Rise": RITON drawn in section, one floor per Season 01 episode.
// Rendered once, then scrubbed by scroll on the v2 site (frame = scroll position).

const fontHandle = delayRender("Martian Mono");
new FontFace("Note", `url(${staticFile("note.woff2")})`)
  .load()
  .then((f) => {
    document.fonts.add(f);
    continueRender(fontHandle);
  });

const C = {
  night: "#0B1C28",
  ink: "#E8E4D8",
  ink60: "#97A0A2",
  ink15: "#2A3C47",
  teal: "#4FC1BC",
  red: "#E5735C",
  brass: "#B08D57",
};
const out = Easing.bezier(0.22, 1, 0.36, 1);
const plot = Easing.bezier(0.65, 0, 0.35, 1);
const tw = (f: number, a: number, b: number, ease = out) =>
  interpolate(f, [a, b], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: ease });

// Drawing space 1000 x 1000, centred in any frame shape.
const GROUND = 860;
const FLOORS = 11; // 10 episodes + finale
const FH = 58;
const X0 = 330;
const X1 = 650;
const floorStart = (i: number) => 52 + i * 13;

/** A stroke that draws itself. len is an over-estimate of the path length. */
const Draw: React.FC<{ d: string; t: number; len?: number; w?: number; color?: string; dash?: string }> = ({
  d, t, len = 1400, w = 2, color = C.ink, dash,
}) =>
  dash ? (
    // dashed lines reveal through a mask so the dash pattern stays fixed
    <g opacity={t > 0 ? 1 : 0}>
      <clipPath id={`c${d.length}${len}`}>
        <rect x={0} y={0} width={1000 * t + 1} height={1000} />
      </clipPath>
      <path d={d} stroke={color} strokeWidth={w} fill="none" strokeDasharray={dash} clipPath={`url(#c${d.length}${len})`} />
    </g>
  ) : (
    <path d={d} stroke={color} strokeWidth={w} fill="none" strokeDasharray={len} strokeDashoffset={len * (1 - t)} strokeLinecap="square" />
  );

const Label: React.FC<{ x: number; y: number; t: number; children: React.ReactNode; anchor?: "start" | "end"; color?: string; size?: number }> = ({
  x, y, t, children, anchor = "start", color = C.ink60, size = 15,
}) => (
  <text x={x} y={y} fill={color} fontFamily="Note" fontSize={size} letterSpacing={1.5} textAnchor={anchor} opacity={t} transform={`translate(0 ${(1 - t) * 6})`}>
    {children}
  </text>
);

export const Rise: React.FC = () => {
  const f = useCurrentFrame();
  const built = FLOORS * FH;
  // how many floors are up, as a continuous value (drives the crane)
  const up = Array.from({ length: FLOORS }, (_, i) => tw(f, floorStart(i), floorStart(i) + 16)).reduce((a, b) => a + b, 0);
  const topY = GROUND - up * FH;
  const mastTop = Math.min(GROUND - 120, topY - 90);
  const craneT = tw(f, 24, 48);
  const jibY = interpolate(craneT, [0, 1], [GROUND, mastTop]);
  // the hook rides above the floor being built, then rests at the roof
  const hookX = interpolate(f, [52, 52 + FLOORS * 13, 230], [470, 520, 740], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: plot });
  const hookY = topY - 26 + Math.sin(f / 6) * 3 * (1 - tw(f, 200, 230));

  return (
    <AbsoluteFill style={{ backgroundColor: C.night }}>
      <svg viewBox="0 0 1000 1000" preserveAspectRatio="xMidYMid meet" style={{ width: "100%", height: "100%" }}>
        {/* faint drawing grid */}
        {Array.from({ length: 9 }, (_, i) => (
          <line key={i} x1={120 + i * 95} x2={120 + i * 95} y1={80} y2={GROUND} stroke={C.ink15} strokeWidth={1} opacity={tw(f, 6 + i * 2, 30 + i * 2)} />
        ))}
        {/* ground datum and earth hatch */}
        <Draw d={`M60 ${GROUND} H940`} t={tw(f, 0, 28, plot)} w={3} />
        {Array.from({ length: 22 }, (_, i) => (
          <Draw key={i} d={`M${80 + i * 40} ${GROUND + 6} l-26 26`} t={tw(f, 10 + i, 24 + i)} w={1} color={C.ink60} len={40} />
        ))}
        <Label x={70} y={GROUND - 14} t={tw(f, 18, 34)}>±0.00 GROUND</Label>

        {/* column grid, dashed: nothing is built yet */}
        {[X0, (X0 + X1) / 2, X1].map((x, i) => (
          <Draw key={x} d={`M${x} ${GROUND + 48} V${GROUND - built - 30}`} t={tw(f, 28 + i * 4, 60 + i * 4)} w={1} color={C.ink60} dash="10 8" />
        ))}
        {["A", "B", "C"].map((l, i) => (
          <g key={l} opacity={tw(f, 34 + i * 4, 50 + i * 4)}>
            <circle cx={[X0, (X0 + X1) / 2, X1][i]} cy={GROUND + 64} r={16} stroke={C.ink60} fill="none" strokeWidth={1} />
            <text x={[X0, (X0 + X1) / 2, X1][i]} y={GROUND + 69} fill={C.ink60} fontFamily="Note" fontSize={14} textAnchor="middle">{l}</text>
          </g>
        ))}

        {/* floors: EP01 is released (solid), the rest are upcoming (dashed); the finale is the roof */}
        {Array.from({ length: FLOORS }, (_, i) => {
          const t = tw(f, floorStart(i), floorStart(i) + 16);
          const y = GROUND - (i + 1) * FH;
          const released = i === 0;
          const roof = i === FLOORS - 1;
          return (
            <g key={i} opacity={t > 0 ? 1 : 0} transform={`translate(0 ${(1 - t) * 18})`}>
              <rect x={X0} y={y} width={X1 - X0} height={FH} fill={released ? "rgba(79,193,188,0.10)" : "none"} opacity={t} />
              <Draw d={`M${X0} ${y + FH} V${y} H${X1} V${y + FH}`} t={t} w={released ? 3 : 1.5} color={released ? C.teal : C.ink} dash={released ? undefined : "8 6"} len={2 * FH + X1 - X0} />
              {roof && <Draw d={`M${X0 - 20} ${y} H${X1 + 20}`} t={t} w={2} color={C.brass} dash="14 6" />}
              {/* level marker */}
              <g opacity={t}>
                <path d={`M${X0 - 26} ${y} l10 -10 h-20 z`} fill="none" stroke={released ? C.teal : C.ink60} strokeWidth={1.2} />
                <Label x={X0 - 46} y={y + 5} t={t} color={released ? C.teal : C.ink60} size={14} anchor="end">
                  {roof ? "ROOF 0 → 1" : `+${((i + 1) * 3).toFixed(2)}  EP${String(i + 1).padStart(2, "0")}`}
                </Label>
              </g>
            </g>
          );
        })}

        {/* tower crane: mast climbs with the building, hook hovers over the floor going in */}
        <g opacity={craneT > 0 ? 1 : 0}>
          <path d={`M760 ${GROUND} V${jibY}`} stroke={C.ink} strokeWidth={2} />
          <path d={`M784 ${GROUND} V${jibY}`} stroke={C.ink} strokeWidth={2} />
          {Array.from({ length: 30 }, (_, i) => {
            const y = GROUND - i * 26;
            return y - 26 > jibY ? <path key={i} d={`M760 ${y} L784 ${y - 26}`} stroke={C.ink60} strokeWidth={1} /> : null;
          })}
          <path d={`M${interpolate(craneT, [0, 1], [772, 250])} ${jibY} H${interpolate(craneT, [0, 1], [772, 900])}`} stroke={C.ink} strokeWidth={2} />
          <path d={`M772 ${jibY} l0 -44 M772 ${jibY - 44} L${interpolate(craneT, [0, 1], [772, 290])} ${jibY} M772 ${jibY - 44} L900 ${jibY}`} stroke={C.ink60} strokeWidth={1} opacity={craneT} />
          <rect x={872} y={jibY} width={30} height={22} fill="none" stroke={C.ink60} strokeWidth={1} opacity={craneT} />
          <g opacity={tw(f, 46, 56)}>
            <path d={`M${hookX} ${jibY} V${hookY}`} stroke={C.ink60} strokeWidth={1} />
            <rect x={hookX - 9} y={jibY - 4} width={18} height={8} fill={C.night} stroke={C.ink} strokeWidth={1} />
            {/* the block being lowered: one per guest */}
            <rect x={hookX - 18} y={hookY} width={36} height={22} fill="rgba(176,141,87,0.18)" stroke={C.brass} strokeWidth={1.5} opacity={1 - tw(f, 200, 226)} />
          </g>
        </g>

        {/* the promise at the top, arriving last */}
        <Label x={X0} y={GROUND - built - 22} t={tw(f, 206, 232)} color={C.brass} size={15}>SEASON 01 · FIRST PAYING CUSTOMER</Label>
      </svg>
    </AbsoluteFill>
  );
};

export const MyComposition = () => (
  <>
    <Composition id="Rise" component={Rise} durationInFrames={240} fps={30} width={1080} height={1350} />
    <Composition id="RiseMobile" component={Rise} durationInFrames={240} fps={30} width={1080} height={1080} />
  </>
);
