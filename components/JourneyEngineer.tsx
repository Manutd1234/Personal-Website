import { type ReactNode, useEffect, useId, useRef, useState } from "react";
import { BUILD_ACTION_BEATS_MS } from "./build-journey-timeline";
import { EngineerRig, NOTE_LINES } from "./engineer-rig";

const LINE = "#335746";
const SKIN = "#efc39d";
const SKIN_SHADE = "#e0a981";
const SKIN_LINE = "#8a5d43";
const CREASE = "#c98d68";
const HAIR = "#284b3e";
const SHIRT = "#69a585";
const lineSeconds = (BUILD_ACTION_BEATS_MS[2] - BUILD_ACTION_BEATS_MS[0]) / 1000;

/** Which attribute each moving part changes; anything unlisted is a transform. */
const attributeOf = (part: string) =>
  /Finger|Sleeve|Seam|Cuff|Forearm|^brow|^eye|^lid|^mouth/.test(part) ? "d" : part.endsWith("Fade") ? "opacity" : part.startsWith("ink") ? "stroke-dashoffset" : "transform";

/** The person at the desk. The rig decides every pose; this draws and plays it. */
export default function JourneyEngineer({ stage, beat, animate, reducedMotion }: {
  stage: number;
  beat: number;
  animate: boolean;
  reducedMotion: boolean;
}) {
  const id = useId();
  const root = useRef<SVGGElement>(null);
  const rig = useRef<EngineerRig>(null);
  const now = useRef({ stage, beat });
  // React draws the first frame only. After that the loop below owns these
  // attributes, so a render in the middle of a gesture cannot reset it.
  const [first] = useState(() => new EngineerRig(stage, beat, lineSeconds).frame());

  useEffect(() => {
    now.current = { stage, beat };
    if (!rig.current) rig.current = new EngineerRig(stage, beat, lineSeconds);
    else if (!animate && !rig.current.isAt(stage, beat)) rig.current.settle(stage, beat);
    else return;
    paint(root.current, rig.current);
  }, [stage, beat, animate]);

  useEffect(() => {
    const puppet = rig.current;
    if (!animate || !puppet) return;
    let request = 0;
    let previous = performance.now();
    const play = (time: number) => {
      puppet.advance((time - previous) / 1000, now.current.stage, now.current.beat);
      previous = time;
      paint(root.current, puppet);
      request = requestAnimationFrame(play);
    };
    request = requestAnimationFrame(play);
    return () => cancelAnimationFrame(request);
  }, [animate, reducedMotion]);

  // The outline goes down first and the skin over it, so an arm, its palm and
  // its fingers share one silhouette with only soft creases inside.
  const fingerPath = (side: "left" | "right", index: number, stroke: string, extra = 0) =>
    <path key={`${index}${stroke}`} data-part={`${side}Finger${index}`} d={first[`${side}Finger${index}`]} stroke={stroke} strokeWidth={(index === 4 ? 4.6 : index === 3 ? 3.7 : 4.1) + extra} />;
  const finger = (side: "left" | "right", index: number) => [fingerPath(side, index, CREASE, .9), fingerPath(side, index, SKIN)];
  const arm = (side: "left" | "right", held?: ReactNode) => <g strokeLinecap="round" strokeLinejoin="round">
    <path data-part={`${side}Sleeve`} d={first[`${side}Sleeve`]} fill={SHIRT} />
    <path data-part={`${side}Seam`} d={first[`${side}Seam`]} fill="none" stroke={LINE} strokeWidth="2.2" />
    <g fill="none" stroke={SKIN_LINE} strokeWidth="3.2">
      <path data-part={`${side}Forearm`} d={first[`${side}Forearm`]} />
      <g data-part={`${side}Hand`} transform={first[`${side}Hand`]}><path d={PALM} />{[0, 1, 2, 3, 4].map(index => fingerPath(side, index, SKIN_LINE, 3.2))}</g>
    </g>
    <path data-part={`${side}Forearm`} d={first[`${side}Forearm`]} fill={SKIN} />
    <g data-part={`${side}Hand`} transform={first[`${side}Hand`]} fill="none">
      <path d={PALM} fill={SKIN} />
      {[3, 2, 1].map(index => finger(side, index))}
      <path d={PALM} fill={SKIN} />
      {held}
      {finger(side, 0)}
      {finger(side, 4)}
      <path d="M-3.6 1.5Q-4.6 5 -3.4 7.2Q.6 8.4 4.2 6.6Q5 4 3.6 1Z" fill={SKIN} />
    </g>
    <path data-part={`${side}Cuff`} d={first[`${side}Cuff`]} fill="#8cc0a2" stroke={LINE} strokeWidth="1.9" />
  </g>;

  return <g className="journey-engineer" ref={root} aria-hidden="true">
    <defs><clipPath id={`${id}-eye`}><path data-part="eye" d={first.eye} /></clipPath></defs>
    <rect x="266" y="83" width="108" height="84" rx="17" fill="#81a89a" stroke={LINE} strokeWidth="2.2" />

    <g data-part="body" transform={first.body}>
      <path d="M303 91C298 96 288 96 277 96C270 97 268 106 270 114L275 178H365L370 114C372 106 370 97 363 96C352 96 342 96 337 91Z" fill={SHIRT} stroke={LINE} strokeWidth="2.2" strokeLinejoin="round" />
    </g>
    <g data-part="neck" transform={first.neck}>
      <path d="M310 70V90L320 103L330 90V70Z" fill={SKIN} stroke={SKIN_LINE} strokeWidth="1.8" strokeLinejoin="round" />
      <path d="M311 78Q320 90 329 78V84Q320 95 311 84Z" fill={SKIN_SHADE} />
    </g>
    <g data-part="body" transform={first.body}>
      <path d="M309 87L320 103L310 113L298 96Q302 91 309 87ZM331 87L320 103L330 113L342 96Q338 91 331 87Z" fill="#fffaf0" stroke={LINE} strokeWidth="1.8" strokeLinejoin="round" />
      <path d="M320 104V172" stroke="#4a7f64" strokeWidth="1.6" />
      <path d="M323.5 118V118.1M323.5 133V133.1M323.5 148V148.1" stroke="#fffaf0" strokeWidth="2.6" strokeLinecap="round" />
    </g>

    <g data-part="head" transform={first.head}>
      <g transform="translate(0 -44)">
        <g data-part="hairBack" transform={first.hairBack}><path d="M-24 3C-29 -14 -25 -35 -2 -37C22 -38 29 -15 24 3L20 8H-20Z" fill="#355c4c" /></g>
        <g data-part="ears" transform={first.ears} fill={SKIN} stroke={SKIN_LINE} strokeWidth="1.6" strokeLinecap="round">
          <path d="M-22 -4C-29 -8 -30 3 -26.5 8.5C-25 11 -22 10.5 -21 8M22 -4C29 -8 30 3 26.5 8.5C25 11 22 10.5 21 8" />
          <path d="M-26 0Q-24 2 -25 5M26 0Q24 2 25 5" fill="none" stroke={SKIN_SHADE} />
        </g>
        <path d="M-22.5 -14C-24 4 -22 16 -14 25C-8 32.5 8 32.5 14 25C22 16 24 4 22.5 -14C20 -32 -20 -32 -22.5 -14Z" fill={SKIN} stroke={SKIN_LINE} strokeWidth="1.8" />
        <g data-part="face" transform={first.face}>
          <ellipse cx="-13.5" cy="9.5" rx="4.4" ry="2.7" fill="#e58f72" opacity=".32" /><ellipse cx="13.5" cy="9.5" rx="4.4" ry="2.7" fill="#e58f72" opacity=".32" />
          {[-9.4, 9.4].map(x => <g key={x} transform={`translate(${x} 0)`}>
            <path data-part="eye" d={first.eye} fill="#fffdf6" />
            <g clipPath={`url(#${id}-eye)`}><g data-part="iris" transform={first.iris}><circle r="3.2" fill="#3b2a21" /><circle cx="1.1" cy="-1.2" r="1" fill="#fffdf6" /></g></g>
            <path data-part="lid" d={first.lid} fill="none" stroke="#2c4034" strokeWidth="1.7" strokeLinecap="round" />
          </g>)}
          <g fill="none" stroke={HAIR} strokeWidth="2.5" strokeLinecap="round">
            <g transform="translate(-9.4 0)"><path data-part="browLeft" d={first.browLeft} /></g>
            <g transform="translate(9.4 0)"><path data-part="browRight" d={first.browRight} /></g>
          </g>
          <g data-part="nose" transform={first.nose}><path d="M-1.4 3.5Q-3.6 8.6 -3 10.2Q0 12.6 3 10.2" fill="none" stroke="#b57a57" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" /></g>
          <g transform="translate(0 17.5)"><path data-part="mouth" d={first.mouth} fill="#fffaf2" stroke="#8c4f3d" strokeWidth="1.7" strokeLinejoin="round" /></g>
        </g>
        <g data-part="hairFront" transform={first.hairFront}>
          <path d="M-23.5 -7C-29 -20 -23 -33 -12 -36C-9 -40 3 -42 11 -38.5C22 -37 29 -23 23.5 -7C22.5 -11 21 -14 18.5 -17C10 -14 -2 -15 -10.5 -21C-12 -16.5 -17 -13.5 -20.5 -13C-22 -11 -23 -9 -23.5 -7Z" fill={HAIR} stroke={HAIR} strokeWidth="1.2" strokeLinejoin="round" />
          <path d="M-15 -27Q-7 -35 5 -34M-7 -25Q4 -19 17 -21" fill="none" stroke="#5d866c" strokeWidth="1.8" strokeLinecap="round" />
        </g>
      </g>
    </g>

    <path d="M206 160H434L456 194H184Z" fill="#e9d6ad" stroke={LINE} strokeWidth="2.2" strokeLinejoin="round" />
    <path d="M287 163.5H359L365 182H281Z" fill="#f4f6ec" stroke={LINE} strokeWidth="1.8" strokeLinejoin="round" />
    <path d="M289.5 168H357M288 172.7H358.5M286.5 177.6H303M307 177.6H339M343 177.6H360" fill="none" stroke="#a9c1ab" strokeWidth="2.8" strokeDasharray="4.6 1.5" />
    <g data-part="mouse" transform={first.mouse}><ellipse rx="8" ry="10.5" fill="#f4f6ec" stroke={LINE} strokeWidth="1.8" /><path d="M0 9.5V4" stroke={LINE} strokeWidth="1.4" strokeLinecap="round" /></g>
    <g data-part="paperFade" opacity={first.paperFade}><g data-part="paper" transform={first.paper}>
      <path d="M288 160.5H352L363 187H277Z" fill="#fff7d7" stroke="#a48f5c" strokeWidth="1.7" strokeLinejoin="round" />
      {NOTE_LINES.map((note, index) => <path key={note.y} data-part={`ink${index}`} d={scrawl(note)} pathLength="100" strokeDasharray="100 200" strokeDashoffset={first[`ink${index}`]} fill="none" stroke="#4c7a68" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />)}
    </g></g>

    {arm("right")}
    {arm("left", <>
      <g data-part="pencilFade" opacity={first.pencilFade} strokeLinejoin="round">
        <path d="M.7 -13L4.3 -13.8L12 18.6L11.6 25L8.6 19.6Z" fill="#edbd62" stroke="#8d6f3b" strokeWidth="1.2" />
        <path d="M8.6 19.6L12 18.6L11.6 25Z" fill="#f7e3bd" stroke="#8d6f3b" strokeWidth=".9" /><path d="M.7 -13L4.3 -13.8L5 -10.8L1.4 -10Z" fill="#e08d77" />
      </g>
      <g data-part="lensFade" opacity={first.lensFade}>
        <path d="M-6 10H17" stroke="#3f6b57" strokeWidth="5" strokeLinecap="round" />
        <circle cx="30" cy="10" r="13.5" fill="#dceef4" fillOpacity=".72" stroke="#3f6b57" strokeWidth="3.4" /><path d="M33 1.5Q38.5 4.5 38.5 10" fill="none" stroke="#fffef6" strokeWidth="2.8" strokeLinecap="round" />
      </g>
    </>)}
  </g>;
}

const PALM = "M-4.7 0C-5.4 2.4 -6.6 5 -6.2 8.4C-3 10.6 2.8 10.8 6 8.6C6.8 5.6 5.8 2.4 4.7 0Z";

/** A line of joined-up handwriting, drawn from the pencil's starting side. */
function scrawl({ from, to, y }: { from: number; to: number; y: number }) {
  const strokes = Math.round((from - to) / 3);
  const step = (to - from) / strokes;
  return `M${from} ${y}${Array.from({ length: strokes }, (_, index) => `q${step / 2} ${index % 2 ? 2.4 : -2.8 + index % 3 * .7} ${step} 0`).join("")}`;
}

function paint(node: SVGGElement | null, rig: EngineerRig) {
  if (!node) return;
  const frame = rig.frame();
  for (const element of node.querySelectorAll<SVGElement>("[data-part]")) {
    const part = element.dataset.part ?? "";
    const attribute = attributeOf(part);
    if (element.getAttribute(attribute) !== frame[part]) element.setAttribute(attribute, frame[part]);
  }
}
