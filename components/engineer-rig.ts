/**
 * The puppet behind the builder scene. It only does geometry, so the tests can
 * play every frame without a browser; JourneyEngineer.tsx draws the result.
 *
 * Three ideas keep the movement human:
 * - The upper arm has one length and swings from the shoulder. The forearm joins
 *   it to the hand, and only foreshortens as it reaches towards the viewer.
 * - Every part has its own spring. Eyes are quickest, then the head, then the
 *   hands, so a glance leads the turn and the turn leads the reach.
 * - Small habits (breath, blinks, keystrokes) sit on top of the pose, and run on
 *   active time so a paused scene resumes exactly where it stopped.
 *
 * "left" and "right" are the viewer's. The left hand is the engineer's right.
 */
export type Point = readonly [x: number, y: number];
type Finger = readonly [knuckle: Point, joint: Point, tip: Point];
type Hand = readonly [index: Finger, middle: Finger, ring: Finger, little: Finger, thumb: Finger];
type Side = "left" | "right";

export const UPPER_ARM = 37;
/** How far a wrist bends, in degrees, before the forearm has to follow. */
export const WRIST_LIMIT = 40;
const SHOULDERS: Record<Side, Point> = { left: [277, 108], right: [363, 108] };
const NECK: Point = [320, 92];
const TICK = 1 / 120;

// Hand shapes, drawn from the wrist with the fingers pointing down the page.
const HANDS = {
  type: [[[4.4, 8], [7, 12.8], [6.9, 16.8]], [[1.5, 9], [2.8, 14.4], [2.4, 18.8]], [[-1.5, 8.8], [-1.8, 14], [-2.3, 18]], [[-4.4, 7.4], [-6.4, 11.4], [-6.8, 14.8]], [[4.4, 2.6], [9, 6.2], [9.6, 11]]],
  flat: [[[4.4, 8], [7, 13.2], [7.4, 17.9]], [[1.5, 9], [2.7, 14.8], [2.9, 19.9]], [[-1.5, 8.8], [-2, 14.4], [-2.1, 19]], [[-4.4, 7.4], [-6.6, 11.8], [-7, 15.4]], [[4.4, 2.6], [9.4, 6], [10.8, 10.6]]],
  mouse: [[[4.6, 8], [5.2, 13.2], [4.6, 17.6]], [[1.4, 9], [1.4, 14.2], [1, 18.2]], [[-1.8, 8.6], [-3.6, 12.6], [-4, 16]], [[-4.8, 7.4], [-7.2, 10.8], [-7.4, 14.2]], [[5, 3], [8.8, 7], [8.6, 12]]],
  pencil: [[[4.6, 7.6], [9, 12.4], [9.4, 18]], [[1.6, 8.8], [6.4, 13.8], [7.6, 18.6]], [[-1.6, 8.6], [2.2, 14.2], [2.8, 17.6]], [[-4.6, 7.4], [-2.4, 12.8], [-1.2, 16]], [[5, 3], [11.6, 8.4], [10.8, 15.6]]],
  fist: [[[4.8, 7.5], [8.4, 10.8], [5.6, 13.4]], [[1.7, 8.4], [4.2, 13], [1, 14]], [[-1.6, 8.2], [0, 13], [-2.8, 13.4]], [[-4.6, 7.2], [-4, 11.8], [-6.2, 11.6]], [[5, 3], [10, 6], [9, 11.4]]],
  point: [[[4.8, 8], [5.6, 14.5], [5.8, 21]], [[1.7, 8.4], [3.4, 12.8], [.6, 13.6]], [[-1.6, 8.2], [-.4, 12.8], [-3, 13]], [[-4.6, 7.2], [-4, 11.6], [-6.2, 11.2]], [[5, 3], [8, 8], [3.4, 11]]],
  thumb: [[[4.8, 7.5], [7.4, 11], [4.4, 13.2]], [[1.7, 8.4], [4, 12.8], [.8, 13.8]], [[-1.6, 8.2], [0, 12.8], [-2.8, 13.2]], [[-4.6, 7.2], [-4, 11.6], [-6.2, 11.4]], [[4.6, 3.6], [10.4, 4.4], [17, 2.6]]],
  chin: [[[4.8, 8], [7.6, 13], [4.4, 16.8]], [[1.7, 9], [3.8, 14], [.6, 16.2]], [[-1.6, 8.8], [0, 13.6], [-2.8, 14.8]], [[-4.6, 7.4], [-3.8, 11.6], [-6, 12.6]], [[5, 3], [9.6, 7], [10.4, 12]]],
} as const satisfies Record<string, Hand>;
const PENCIL_TIP: Point = [11.6, 25];

// The page is turned to face the engineer, so the first line is nearest the viewer.
export const NOTE_LINES = [{ from: 343, to: 304, y: 180 }, { from: 342, to: 306, y: 173.5 }, { from: 341, to: 312, y: 167 }] as const;
const MOUSE_HOME = 264;

const REST = {
  leanX: 0, leanY: 0, turn: 0, nod: 0, tilt: 0, gazeX: 0, gazeY: 0,
  browLeft: 0, browRight: 0, worry: 0, lid: 1, smile: .35, grin: 0,
  leftX: 296, leftY: 163, leftAngle: -30, leftElbow: 27,
  rightX: 348, rightY: 163, rightAngle: 30, rightElbow: 27,
  mouse: 0, paper: 0, pencil: 0, lens: 0, typing: 0, writing: 0,
};
type Channel = keyof typeof REST;
type Pose = Record<Channel, number>;
const CHANNELS = Object.keys(REST) as Channel[];

// [speed, damping]. Below 1 a part settles with a little give, as a body does.
const SPRINGS: Record<Channel, readonly [number, number]> = {
  leanX: [5.5, .9], leanY: [5.5, .9], turn: [8.5, .86], nod: [8, .82], tilt: [6.5, .8],
  gazeX: [24, 1], gazeY: [24, 1], browLeft: [15, .8], browRight: [13, .8], worry: [12, .9], lid: [16, 1], smile: [9, .9], grin: [9, .9],
  leftX: [10.5, .92], leftY: [10.5, .92], leftAngle: [9.5, .84], leftElbow: [7.5, .88],
  rightX: [9.5, .9], rightY: [9.5, .9], rightAngle: [8.8, .84], rightElbow: [7, .88],
  mouse: [10.5, .92], paper: [9, 1], pencil: [13, 1], lens: [13, 1], typing: [12, 1], writing: [14, 1],
};
const FINGER_SPRING = [15, .9] as const;

const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));
const mix = (from: number, to: number, amount: number) => from + (to - from) * amount;
const smooth = (value: number) => { const t = clamp(value, 0, 1); return t * t * (3 - 2 * t); };
/** Repeatable variety: the same moment always produces the same habit. */
const chance = (seed: number) => { const value = Math.sin(seed * 127.1 + 311.7) * 43758.5453; return value - Math.floor(value); };
const place = ([x, y]: Point, origin: Point, degrees: number, flip = 1): Point => {
  const angle = degrees * Math.PI / 180;
  return [origin[0] + x * flip * Math.cos(angle) - y * Math.sin(angle), origin[1] + x * flip * Math.sin(angle) + y * Math.cos(angle)];
};
const n = (value: number) => String(Math.round(value * 100) / 100 || 0);
const at = ([x, y]: Point) => `${n(x)} ${n(y)}`;

/** Where the engineer aims to be on each beat of each stage. */
function aim(stage: number, beat: number): { pose: Pose; left: Hand; right: Hand } {
  const pose: Pose = { ...REST };
  let left: Hand = HANDS.type;
  let right: Hand = HANDS.flat;
  const working = beat > 0 && beat < 7;
  const done = beat >= 7;
  const card = clamp(Math.floor((beat - 1) / 2), 0, 2) - 1;
  const look = (x: number, y: number) => { pose.gazeX = x; pose.gazeY = y; pose.turn = x * .8; pose.nod = y * .7; };
  const holdMouse = () => {
    left = HANDS.mouse;
    pose.mouse = working ? card * 4.5 : 0;
    Object.assign(pose, { leftX: MOUSE_HOME + pose.mouse, leftY: 158, leftAngle: -7, leftElbow: 29 });
  };
  const greet = () => { look(0, 0); pose.nod = .1; pose.smile = .85; pose.browLeft = pose.browRight = .45; };

  if (stage === 0) {
    left = HANDS.pencil;
    pose.paper = pose.pencil = 1;
    Object.assign(pose, { leftAngle: -42, leftElbow: 12, rightX: 364, rightY: 161, rightAngle: 30, rightElbow: 29, leanY: 2.5, tilt: -3.5 });
    [pose.leftX, pose.leftY] = pencilWrist([NOTE_LINES[0].from, NOTE_LINES[0].y - 3], pose.leftAngle);
    look(.25, 1);
    if (working) pose.writing = 1;
    if (done) { greet(); Object.assign(pose, { leftX: 284, leftY: 154, leftAngle: -40, leftElbow: 27, leanY: 0, tilt: 4, browLeft: .8, browRight: .8 }); }
  } else if (stage === 1) {
    holdMouse();
    look(card * .9, .75);
    if (beat < 5) {
      // Chin on hand while the options are open; the hand drops once one wins.
      right = HANDS.chin;
      Object.assign(pose, { rightX: 341, rightY: 101, rightAngle: 157, rightElbow: -4, leftElbow: 32, leanX: 2, leanY: 5, tilt: 4.5, worry: .7, browLeft: .35, browRight: -.1, smile: .1 });
    } else Object.assign(pose, { browLeft: .5, browRight: .5, smile: .7, tilt: -1 });
    if (done) { greet(); pose.tilt = 2; }
  } else if (stage === 2) {
    holdMouse();
    // Follow the request: form, API, storage, then back with the invalid one.
    look([-1, -1, 0, 0, 1, 1, -1, -1, 0][beat] ?? 0, .75);
    if (beat >= 5 && beat < 8) {
      right = HANDS.point;
      Object.assign(pose, { rightX: 385, rightY: 113, rightAngle: 178, rightElbow: 30, browLeft: .85, browRight: .6, tilt: -4, smile: .2, leanY: -1 });
    }
    if (beat === 8) greet();
  } else if (stage === 3) {
    right = HANDS.type;
    Object.assign(pose, { leanY: 2.5, smile: .22, browLeft: -.25, browRight: -.25 });
    look(beat % 2 ? 0 : card * .8, beat % 2 ? 1 : .6);
    if (working && beat < 5) pose.typing = 1;
    if (beat >= 5 && beat < 8) {
      left = HANDS.fist;
      right = HANDS.flat;
      pose.lens = 1;
      look(beat === 6 ? .35 : -.15, .8);
      Object.assign(pose, { leftX: 301, leftY: 132, leftAngle: -84, leftElbow: 25, leanX: -1, leanY: 5, tilt: beat === 6 ? 3 : -3, lid: .82, browLeft: -.7, browRight: .35, worry: .3 });
    }
    if (beat === 8) greet();
  } else {
    holdMouse();
    look(card * .95, .75);
    if (beat >= 3 && beat < 7) pose.smile = .5;
    if (done) {
      right = HANDS.thumb;
      greet();
      Object.assign(pose, { smile: 1, grin: 1, lid: .8, leanY: -2.5, tilt: -5, rightX: 363, rightY: 124, rightAngle: 112, rightElbow: 38 });
    }
  }
  return { pose, left, right };
}

function pencilWrist(tip: Point, angle: number): Point {
  const [x, y] = place(PENCIL_TIP, [0, 0], angle);
  return [tip[0] - x, tip[1] - y];
}

/** The elbow swings around the shoulder: 0 hangs straight down, more is outward. */
function elbowAt(shoulder: Point, degrees: number, side: Side): Point {
  const angle = degrees * Math.PI / 180;
  return [shoulder[0] + Math.sin(angle) * UPPER_ARM * (side === "left" ? -1 : 1), shoulder[1] + Math.cos(angle) * UPPER_ARM];
}

/** Turn a hand no further than its wrist allows, measured from the forearm. */
function bendWrist(elbow: Point, wrist: Point, angle: number) {
  const [dx, dy] = [wrist[0] - elbow[0], wrist[1] - elbow[1]];
  const straight = Math.atan2(-dx, dy) * 180 / Math.PI;
  const bend = ((angle - straight + 540) % 360) - 180;
  // A forearm pointing at the viewer has no visible direction to bend from.
  const limit = WRIST_LIMIT + 90 * (1 - smooth((Math.hypot(dx, dy) - 8) / 10));
  return straight + clamp(bend, -limit, limit);
}

/**
 * A forearm that curves into the hand, so no corner shows at the wrist. The
 * outline is left open there; the palm continues it.
 */
function forearmPath(cuff: Point, elbow: Point, wrist: Point, angle: number) {
  const length = Math.hypot(wrist[0] - cuff[0], wrist[1] - cuff[1]) || 1;
  const reach = Math.hypot(cuff[0] - elbow[0], cuff[1] - elbow[1]) || 1;
  const leave: Point = [(cuff[0] - elbow[0]) / reach, (cuff[1] - elbow[1]) / reach];
  const turn = angle * Math.PI / 180;
  const arrive: Point = [-Math.sin(turn), Math.cos(turn)];
  const end: Point = [wrist[0] + arrive[0] * 1.5, wrist[1] + arrive[1] * 1.5];
  const start: Point = [cuff[0] + leave[0] * 2, cuff[1] + leave[1] * 2];
  const line = [start, [cuff[0] + leave[0] * length * .4, cuff[1] + leave[1] * length * .4], [end[0] - arrive[0] * length * .4, end[1] - arrive[1] * length * .4], end] as const;
  const sides: [Point[], Point[]] = [[], []];
  for (const t of [0, .16, .32, .48, .64, .82, 1]) {
    const u = 1 - t;
    const on = (axis: 0 | 1) => u ** 3 * line[0][axis] + 3 * u * u * t * line[1][axis] + 3 * u * t * t * line[2][axis] + t ** 3 * line[3][axis];
    const along = (axis: 0 | 1) => u * u * (line[1][axis] - line[0][axis]) + 2 * u * t * (line[2][axis] - line[1][axis]) + t * t * (line[3][axis] - line[2][axis]);
    const [dx, dy] = [along(0), along(1)];
    const size = Math.hypot(dx, dy) || 1;
    const half = mix(6.9, 4.7, smooth(t));
    sides.forEach((side, index) => side.push([on(0) - dy / size * half * (index ? -1 : 1), on(1) + dx / size * half * (index ? -1 : 1)]));
  }
  const [near, far] = sides;
  return `M${at(near[near.length - 1])}${near.slice(0, -1).reverse().map(point => `L${at(point)}`).join("")}${far.map(point => `L${at(point)}`).join("")}`;
}

/**
 * A tapered sleeve: round outside the elbow, creased inside it. The crease is
 * where the two inner edges meet, or where the cuff covers them on a tight bend.
 */
function sleevePaths(shoulder: Point, elbow: Point, cuff: Point, side: Side) {
  const unit = (from: Point, to: Point): Point => {
    const length = Math.hypot(to[0] - from[0], to[1] - from[1]) || 1;
    return [(to[0] - from[0]) / length, (to[1] - from[1]) / length];
  };
  const upper = unit(shoulder, elbow);
  const fore = unit(elbow, cuff);
  const cross = upper[0] * fore[1] - upper[1] * fore[0];
  const bend = cross < 0 ? -1 : 1;
  const beside = (point: Point, along: Point, distance: number): Point => [point[0] - along[1] * distance * bend, point[1] + along[0] * distance * bend];
  const move = (point: Point, along: Point, distance: number): Point => [point[0] + along[0] * distance, point[1] + along[1] * distance];
  const [top, joint, end] = [12, 10.2, 8.8];

  const outerStart = beside(shoulder, upper, -top);
  const outer = `L${at(beside(elbow, upper, -joint))}A${joint} ${joint} 0 0 ${bend > 0 ? 1 : 0} ${at(beside(elbow, fore, -joint))}L${at(beside(cuff, fore, -end))}`;
  const innerStart = beside(shoulder, upper, top);
  const innerEnd = beside(cuff, fore, end);
  const reach = Math.hypot(cuff[0] - elbow[0], cuff[1] - elbow[1]);
  // Both inner edges sit one joint-width in, so they meet this far from the elbow.
  const meet = joint * Math.tan(Math.acos(clamp(upper[0] * fore[0] + upper[1] * fore[1], -1, 1)) / 2);
  const crease = meet < reach
    ? [move(beside(elbow, upper, joint), upper, -meet), innerEnd]
    : [move(innerStart, unit(innerStart, beside(elbow, upper, joint)), clamp((innerEnd[0] - innerStart[0]) * upper[0] + (innerEnd[1] - innerStart[1]) * upper[1], 6, UPPER_ARM))];
  // On the body side the line stops short of the armpit and joins the shirt.
  const bodySide = side === "left" ? innerStart[0] > outerStart[0] : innerStart[0] < outerStart[0];
  // The highest point of the shoulder, where the shirt's own outline arrives.
  const crown: Point = [shoulder[0], shoulder[1] - top];
  const soften = (start: Point, next: Point): Point => [mix(start[0], next[0], .16), mix(start[1], next[1], .16)];
  const cap = (to: Point, sweep: boolean) => `M${at(crown)}A${top} ${top} 0 0 ${sweep ? 1 : 0} ${at(to)}`;
  const innerLine = crease.map(point => `L${at(point)}`).join("");
  return {
    fill: `M${at(outerStart)}${outer}L${at(innerEnd)}${[...crease].reverse().map(point => `L${at(point)}`).join("")}L${at(innerStart)}A${top} ${top} 0 0 ${bend > 0 ? 1 : 0} ${at(outerStart)}Z`,
    seam: bodySide
      ? `${cap(outerStart, bend > 0)}${outer}M${at(soften(innerStart, crease[0]))}${innerLine}`
      : `M${at(soften(outerStart, beside(elbow, upper, -joint)))}${outer}${cap(innerStart, bend < 0)}${innerLine}`,
    cuff: `M${at(beside(cuff, fore, -end - .4))}L${at(beside(cuff, fore, end + .4))}L${at(move(beside(cuff, fore, end - .3), fore, 4.4))}L${at(move(beside(cuff, fore, .3 - end), fore, 4.4))}Z`,
  };
}

export class EngineerRig {
  private time = 0;
  private spare = 0;
  private stage: number;
  private beat: number;
  private beatAge = 0;
  private position: Pose;
  private velocity: Pose;
  private fingers: Record<Side, number[]>;
  private fingerSpeed: Record<Side, number[]>;
  private ink = [0, 0, 0];
  private touching = -1;
  private lineTime = 0;
  private readonly lineSeconds: number;

  /** lineSeconds is how long the scene gives the engineer for each written line. */
  constructor(stage: number, beat: number, lineSeconds: number) {
    this.lineSeconds = lineSeconds;
    this.stage = stage;
    this.beat = beat;
    this.position = { ...REST };
    this.velocity = { ...REST };
    this.fingers = { left: [], right: [] };
    this.fingerSpeed = { left: [], right: [] };
    this.settle(stage, beat);
  }

  /** Adopt a pose at once: the first frame, reduced motion, or a paused change. */
  settle(stage: number, beat: number) {
    const { pose, left, right } = aim(stage, beat);
    this.stage = stage;
    this.beat = beat;
    this.time = 0;
    this.spare = 0;
    this.beatAge = 0;
    this.position = { ...pose, typing: 0, writing: 0 };
    for (const channel of CHANNELS) this.velocity[channel] = 0;
    this.fingers = { left: left.flat(2) as number[], right: right.flat(2) as number[] };
    this.fingerSpeed = { left: this.fingers.left.map(() => 0), right: this.fingers.right.map(() => 0) };
    const lines = stage === 0 ? Math.min(3, Math.floor(beat / 2)) : 3;
    this.ink = this.ink.map((_, index) => index < lines ? 1 : 0);
    this.touching = -1;
    this.lineTime = 0;
  }

  isAt(stage: number, beat: number) { return this.stage === stage && this.beat === beat; }

  /** Move by real elapsed seconds. Long gaps are capped rather than simulated. */
  advance(seconds: number, stage: number, beat: number) {
    if (stage !== this.stage || beat < this.beat) {
      this.touching = -1;
      this.lineTime = 0;
      if (stage === 0) this.ink = this.ink.map((_, index) => index < Math.floor(beat / 2) ? 1 : 0);
    }
    if (stage !== this.stage || beat !== this.beat) this.beatAge = 0;
    this.stage = stage;
    this.beat = beat;
    this.spare += clamp(seconds, 0, .1);
    while (this.spare >= TICK - 1e-9) {
      this.spare -= TICK;
      this.tick();
    }
  }

  private tick() {
    this.time += TICK;
    this.beatAge += TICK;
    const { pose, left, right } = aim(this.stage, this.beat);
    if (pose.writing) this.write(pose);
    else if (this.stage === 0 && this.beat >= 7) this.ink = this.ink.map(amount => Math.min(1, amount + TICK * 4));
    // A hand crossing the desk lifts on the way, so it travels in an arc.
    if (!pose.writing) pose.leftY -= Math.min(9, Math.abs(pose.leftX - this.position.leftX) * .3);
    pose.rightY -= Math.min(9, Math.abs(pose.rightX - this.position.rightX) * .3);
    for (const channel of CHANNELS) {
      const [speed, damping] = SPRINGS[channel];
      this.velocity[channel] += ((pose[channel] - this.position[channel]) * speed * speed - 2 * damping * speed * this.velocity[channel]) * TICK;
      this.position[channel] += this.velocity[channel] * TICK;
    }
    for (const [side, hand] of [["left", left], ["right", right]] as const) {
      const goal = hand.flat(2) as number[];
      const [speed, damping] = FINGER_SPRING;
      goal.forEach((target, index) => {
        this.fingerSpeed[side][index] += ((target - this.fingers[side][index]) * speed * speed - 2 * damping * speed * this.fingerSpeed[side][index]) * TICK;
        this.fingers[side][index] += this.fingerSpeed[side][index] * TICK;
      });
    }
  }

  /** Put the pencil down, draw one line, lift, look up, move to the next. */
  private write(pose: Pose) {
    const row = clamp(Math.floor((this.beat - 1) / 2), 0, 2);
    const note = NOTE_LINES[row];
    for (let index = 0; index < row; index++) this.ink[index] = Math.min(1, this.ink[index] + TICK * 6);
    const [x, y] = place(PENCIL_TIP, [this.position.leftX, this.position.leftY], this.position.leftAngle);
    if (this.touching !== row && Math.hypot(x - note.from, y - note.y) < 2) { this.touching = row; this.lineTime = 0; }
    const down = this.touching === row;
    if (down) this.lineTime += TICK;
    const progress = down ? this.lineTime / (this.lineSeconds * .5) : 0;
    const finished = progress > 1.12;
    const target: Point = [mix(note.from, note.to, clamp(progress, 0, 1)), note.y - (finished ? 5 : 0)];
    [pose.leftX, pose.leftY] = pencilWrist(target, pose.leftAngle);
    pose.leftElbow = mix(27, 12, (target[0] - 304) / 39);
    if (down && !finished) this.ink[row] = Math.max(this.ink[row], clamp((note.from - x) / (note.from - note.to), 0, 1));
    if (finished) {
      this.ink[row] = Math.min(1, this.ink[row] + TICK * 6);
      Object.assign(pose, { writing: 0, gazeX: .15, gazeY: -.55, turn: .1, nod: -.15, browLeft: .5, browRight: .35, tilt: 2 });
    } else {
      pose.gazeX = clamp((x - 320) / 26, -1, 1);
      pose.turn = pose.gazeX * .55;
    }
  }

  /** How closed the eyes are. Gaps vary, and one blink in five is a double. */
  private blink() {
    const span = 3.3;
    const turn = Math.floor(this.time / span);
    const start = turn * span + .7 + chance(turn) * 2;
    const pulse = (from: number) => { const age = (this.time - from) / .17; return age > 0 && age < 1 ? Math.sin(age * Math.PI) ** .6 : 0; };
    return Math.max(pulse(start), chance(turn + 40) > .8 ? pulse(start + .24) : 0);
  }

  /** One key at a time, at an uneven pace, with short pauses to think. */
  private keystrokes() {
    const keys = Array<number>(10).fill(0);
    if (this.position.typing < .02) return keys;
    const pace = .105;
    for (const step of [Math.floor(this.time / pace), Math.floor(this.time / pace) - 1]) {
      if (chance(step + 900) < .16 || chance(Math.floor(step / 7) + 70) < .14) continue;
      const hand = chance(step) < .5 ? 0 : 5;
      const pick = chance(step + 300);
      const finger = pick > .9 ? 4 : Math.floor(pick / .9 * 4);
      const age = (this.time - (step + chance(step + 500) * .35) * pace) / .125;
      if (age > 0 && age < 1) keys[hand + finger] = Math.sin(age * Math.PI) * this.position.typing;
    }
    return keys;
  }

  private solve() {
    const p = this.position;
    const t = this.time;
    const breath = Math.sin(t * Math.PI * 2 / 4.4);
    const lean: Point = [p.leanX + Math.sin(t * .43) * .5 * smooth(t), p.leanY - breath * .85];
    const keys = this.keystrokes();
    const scribble = p.writing * smooth(this.lineTime * 8);
    const arm = (side: Side) => {
      const typed = keys.slice(side === "left" ? 0 : 5, side === "left" ? 5 : 10).reduce((sum, key) => sum + key, 0);
      const drift = p.typing * (chance(Math.floor(t / .42) + (side === "left" ? 0 : 50)) - .5);
      const wrist: Point = side === "left"
        ? [p.leftX + drift + scribble * Math.sin(t * 27) * .7, p.leftY + typed * .5 + scribble * Math.sin(t * 34) * 1.1]
        : [p.rightX + drift, p.rightY + typed * .5 - breath * .3];
      const shoulder: Point = [SHOULDERS[side][0] + lean[0], SHOULDERS[side][1] + lean[1]];
      const elbow = elbowAt(shoulder, side === "left" ? p.leftElbow : p.rightElbow, side);
      return { shoulder, elbow, wrist, angle: bendWrist(elbow, wrist, side === "left" ? p.leftAngle : p.rightAngle) };
    };
    const head: Point = [NECK[0] + lean[0] * 1.35, NECK[1] + p.leanY * 1.1 - Math.sin((t - .3) * Math.PI * 2 / 4.4) * .8 + p.nod * 2.2];
    const dart = (seed: number) => (chance(Math.floor(t / .85) + seed) - .5) * .22 * smooth(t);
    return {
      keys, lean, head, breath,
      left: arm("left"), right: arm("right"),
      gaze: [clamp(p.gazeX + dart(3), -1.1, 1.1), clamp(p.gazeY + dart(17), -1.1, 1.1)] as Point,
      turn: p.turn + Math.sin(t * .71) * .05, tilt: p.tilt + Math.sin(t * .53) * .7,
    };
  }

  private hand(side: Side, keys: readonly number[]): Point[][] {
    const flat = this.fingers[side];
    // The clicking finger dips once the hand has reached the card.
    const click = side === "left" && this.stage !== 0 && this.stage !== 3 && this.beat % 2 === 1 && this.beat < 7
      ? Math.sin(clamp((this.beatAge - .36) / .16, 0, 1) * Math.PI) : 0;
    return Array.from({ length: 5 }, (_, finger) => Array.from({ length: 3 }, (_, joint): Point => {
      const index = finger * 6 + joint * 2;
      const press = keys[(side === "left" ? 0 : 5) + finger] + (finger === 0 ? click * .8 : 0);
      // Before a key goes down the finger lifts at the joint, then the tip lands.
      return [flat[index], flat[index + 1] + (joint === 2 ? press * 2.4 : joint === 1 ? press * -1.1 : 0)];
    }));
  }

  /** Eye and head direction, for checking that the glance arrives first. */
  look() { return { eyes: this.position.gazeX, head: this.position.turn }; }

  /** The skeleton in scene coordinates, for the movement checks. */
  joints() {
    const solved = this.solve();
    const { left, right, keys } = solved;
    const tips = (side: Side, { wrist, angle }: { wrist: Point; angle: number }) => this.hand(side, keys).map(finger => place(finger[2], wrist, angle, side === "left" ? 1 : -1));
    return {
      arms: { left, right }, head: solved.head, blink: this.blink(), keys, ink: [...this.ink],
      fingertips: [...tips("left", left), ...tips("right", right)],
      pencilTip: place(PENCIL_TIP, left.wrist, left.angle),
      inkTip: NOTE_LINES.map((note, index): Point => [mix(note.from, note.to, this.ink[index]), note.y]),
    };
  }

  /** Every moving attribute, by the name of the part that carries it. */
  frame(): Record<string, string> {
    const p = this.position;
    const { left, right, head, lean, keys, gaze, turn, tilt } = this.solve();
    const out: Record<string, string> = {};
    const shift = (x: number, y: number) => `translate(${n(x)} ${n(y)})`;

    // Turning slides each layer of the face by its depth: the nose furthest,
    // the ears the other way. It reads as a turned head from flat shapes.
    const faceX = turn * 4.6;
    const faceY = p.nod * 2.6;
    out.body = shift(lean[0], lean[1]);
    out.neck = shift(mix(lean[0], head[0] - NECK[0], .5), mix(lean[1], head[1] - NECK[1], .4));
    out.head = `${shift(head[0], head[1])} rotate(${n(tilt)})`;
    out.hairBack = shift(-faceX * .35, -faceY * .25);
    out.ears = shift(-faceX * .4, -faceY * .5);
    out.face = shift(faceX, faceY);
    out.nose = shift(faceX * .45, faceY * .35);
    out.hairFront = shift(faceX * .4, faceY * .45);

    const open = clamp(p.lid * (1 - Math.max(0, gaze[1]) * .2) * (1 - this.blink()), 0, 1);
    // Only the upper lid travels; a grin pushes the lower one up to meet it.
    const lower = 3.4 - p.grin * 2;
    const upper = mix(lower, -7.2, open);
    out.eye = `M-5.2 0C-3.6 ${n(upper)} 3.6 ${n(upper)} 5.2 0C3.4 ${n(lower)} -3.4 ${n(lower)} -5.2 0Z`;
    out.lid = `M-5.6 .3C-3.8 ${n(upper)} 3.8 ${n(upper)} 5.6 .3`;
    out.iris = shift(gaze[0] * 1.8, gaze[1] * 1.2 - 1.2);
    const brow = (raise: number, inner: number) => {
      const outer = -9.2 - raise * 2.2;
      const near = -9.8 - raise * 2.2 - p.worry * 1.9;
      return `M${n(-5.8 * inner)} ${n(outer)}Q${n(-.6 * inner)} ${n(Math.min(outer, near) - 1.9)} ${n(5.2 * inner)} ${n(near)}`;
    };
    out.browLeft = brow(p.browLeft, 1);
    out.browRight = brow(p.browRight, -1);
    const wide = 5.4 + p.smile * 2.4;
    const corner = -p.smile * 1.3;
    const bow = p.smile * 5.4;
    out.mouth = `M${n(-wide)} ${n(corner)}Q0 ${n(mix(bow, .6, p.grin))} ${n(wide)} ${n(corner)}Q0 ${n(bow + p.grin * 5.4)} ${n(-wide)} ${n(corner)}Z`;

    for (const [side, arm] of [["left", left], ["right", right]] as const) {
      const forearm = Math.hypot(arm.wrist[0] - arm.elbow[0], arm.wrist[1] - arm.elbow[1]) || 1;
      const rolled = Math.min(.36, 13 / forearm);
      const cuff: Point = [mix(arm.elbow[0], arm.wrist[0], rolled), mix(arm.elbow[1], arm.wrist[1], rolled)];
      const sleeve = sleevePaths(arm.shoulder, arm.elbow, cuff, side);
      out[`${side}Sleeve`] = sleeve.fill;
      out[`${side}Seam`] = sleeve.seam;
      out[`${side}Cuff`] = sleeve.cuff;
      out[`${side}Forearm`] = forearmPath(cuff, arm.elbow, arm.wrist, arm.angle);
      out[`${side}Hand`] = `${shift(arm.wrist[0], arm.wrist[1])} rotate(${n(arm.angle)})${side === "right" ? " scale(-1 1)" : ""}`;
      this.hand(side, keys).forEach((finger, index) => { out[`${side}Finger${index}`] = `M${at(finger[0])}Q${at(finger[1])} ${at(finger[2])}`; });
    }

    out.mouse = shift(MOUSE_HOME + p.mouse, 169);
    out.paper = shift((1 - p.paper) * 26, (1 - p.paper) * 4);
    out.paperFade = n(clamp(p.paper * 1.2, 0, 1));
    out.pencilFade = n(clamp(p.pencil, 0, 1));
    out.lensFade = n(clamp(p.lens, 0, 1));
    this.ink.forEach((amount, index) => { out[`ink${index}`] = n(101 - amount * 101); });
    return out;
  }
}
