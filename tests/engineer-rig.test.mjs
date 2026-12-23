import assert from "node:assert/strict";
import test from "node:test";
import { EngineerRig, UPPER_ARM, WRIST_LIMIT } from "../components/engineer-rig.ts";
import { BUILD_ACTION_BEATS_MS, BUILD_STAGE_DURATION_MS, sceneBeatAt } from "../components/build-journey-timeline.ts";

const LINE_SECONDS = (BUILD_ACTION_BEATS_MS[2] - BUILD_ACTION_BEATS_MS[0]) / 1000;
const distance = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);

/** Plays the five stages the way the page does, two full loops, frame by frame. */
function play(fps, visit, loops = 2) {
  const rig = new EngineerRig(0, 0, LINE_SECONDS);
  const frames = Math.round(BUILD_STAGE_DURATION_MS / 1000 * fps);
  for (let stage = 0; stage < 5 * loops; stage++) {
    for (let frame = 0; frame < frames; frame++) {
      const beat = sceneBeatAt(frame / fps * 1000);
      rig.advance(1 / fps, stage % 5, beat);
      visit(rig.joints(), { stage: stage % 5, beat, frame, rig });
    }
  }
  return rig;
}

test("the arms keep their length and stay attached at every frame", () => {
  play(60, ({ arms }, { stage, beat }) => {
    for (const [side, arm] of Object.entries(arms)) {
      const where = `${side} arm, stage ${stage}, beat ${beat}`;
      assert.ok(Math.abs(distance(arm.shoulder, arm.elbow) - UPPER_ARM) < .01, `${where}: the upper arm stretched`);
      const forearm = distance(arm.elbow, arm.wrist);
      assert.ok(forearm > 8 && forearm < 60, `${where}: the forearm measures ${forearm}`);
      assert.ok(arm.elbow[1] > arm.shoulder[1], `${where}: the elbow rose above the shoulder`);
    }
    assert.ok(arms.left.elbow[0] < arms.right.elbow[0], "the elbows crossed");
  });
});

test("no wrist bends further than a wrist can", () => {
  play(60, ({ arms }, { stage, beat }) => {
    for (const [side, { elbow, wrist, angle }] of Object.entries(arms)) {
      const length = distance(elbow, wrist);
      if (length < 18) continue; // Pointing at the viewer, so no bend is visible.
      const hand = angle * Math.PI / 180;
      const along = ((wrist[0] - elbow[0]) * -Math.sin(hand) + (wrist[1] - elbow[1]) * Math.cos(hand)) / length;
      const bend = Math.acos(Math.min(1, along)) * 180 / Math.PI;
      assert.ok(bend <= WRIST_LIMIT + .1, `the ${side} wrist bent ${bend.toFixed(0)} degrees at stage ${stage}, beat ${beat}`);
    }
  });
});

test("nothing jumps between frames, including between stages", () => {
  let previous;
  play(60, (now, { stage, beat }) => {
    if (previous) {
      for (const side of ["left", "right"]) {
        for (const [joint, limit] of [["wrist", 9], ["elbow", 9]]) {
          const moved = distance(now.arms[side][joint], previous.arms[side][joint]);
          assert.ok(moved < limit, `${side} ${joint} moved ${moved.toFixed(1)} in one frame at stage ${stage}, beat ${beat}`);
        }
      }
      assert.ok(distance(now.head, previous.head) < 1.2, `the head jumped at stage ${stage}, beat ${beat}`);
    }
    previous = now;
  });
});

test("the hands stay on the desk side of the monitor", () => {
  play(60, ({ fingertips }, { stage, beat }) => {
    for (const tip of fingertips) assert.ok(tip[1] < 188, `a fingertip reached ${tip[1].toFixed(1)} at stage ${stage}, beat ${beat}`);
  });
});

test("the eyes lead and the head follows", () => {
  const rig = new EngineerRig(4, 1, LINE_SECONDS);
  rig.settle(4, 1);
  const from = rig.look();
  const goal = new EngineerRig(4, 5, LINE_SECONDS).look();
  const arrival = {};
  for (let frame = 1; frame <= 90; frame++) {
    rig.advance(1 / 60, 4, 5);
    const now = rig.look();
    for (const part of ["eyes", "head"]) {
      if (!arrival[part] && (now[part] - from[part]) / (goal[part] - from[part]) > .5) arrival[part] = frame;
    }
  }
  assert.ok(arrival.eyes && arrival.head, "both reach the new card");
  assert.ok(arrival.head - arrival.eyes >= 3, `eyes at frame ${arrival.eyes}, head at ${arrival.head}`);
});

test("blinks are brief and unevenly spaced", () => {
  const starts = [];
  let closed = 0;
  let longest = 0;
  let clock = 0;
  play(60, ({ blink }) => {
    clock += 1 / 60;
    if (blink > .5) { if (!closed) starts.push(clock); closed++; longest = Math.max(longest, closed); }
    else closed = 0;
  });
  const perMinute = starts.length / clock * 60;
  assert.ok(perMinute > 8 && perMinute < 30, `${perMinute.toFixed(1)} blinks a minute`);
  assert.ok(longest / 60 < .25, "a blink lasted too long");
  const gaps = starts.slice(1).map((start, index) => start - starts[index]);
  assert.ok(Math.max(...gaps) - Math.min(...gaps) > 1, "the blinks are evenly spaced");
});

test("ink appears under the pencil tip and is never rubbed out mid-page", () => {
  let previous = [0, 0, 0];
  let wrote = false;
  play(60, ({ ink, pencilTip, inkTip }, { stage, beat }) => {
    if (stage === 0 && beat > 0) {
      ink.forEach((amount, line) => assert.ok(amount >= previous[line] - 1e-9, `line ${line + 1} lost ink at beat ${beat}`));
      const line = ink.findIndex((amount, index) => amount > previous[index]);
      if (line >= 0 && beat < 7) {
        wrote = true;
        assert.ok(distance(pencilTip, inkTip[line]) < 5, `line ${line + 1} drew ${distance(pencilTip, inkTip[line]).toFixed(1)} away from the pencil`);
      }
      if (beat === 8) assert.ok(ink.every(amount => amount > .97), `the page ended with ${ink}`);
    }
    previous = ink;
  });
  assert.ok(wrote);
});

test("typing uses separate fingers, and only while building", () => {
  const pressed = new Set();
  let most = 0;
  play(60, ({ keys }, { stage, beat }) => {
    const down = keys.flatMap((amount, finger) => amount > .5 ? [finger] : []);
    if (stage !== 3 || beat === 0 || beat > 5) { if (stage !== 3 && stage !== 4) assert.equal(down.length, 0, `typing at stage ${stage}`); return; }
    down.forEach(finger => pressed.add(finger));
    most = Math.max(most, down.length);
  });
  assert.ok(pressed.size >= 6, `only ${pressed.size} fingers typed`);
  assert.ok(most <= 3, `${most} fingers struck together`);
});

test("a paused scene shows the finished pose, and the same moment always looks the same", () => {
  for (let stage = 0; stage < 5; stage++) {
    const first = new EngineerRig(stage, 8, LINE_SECONDS).frame();
    const second = new EngineerRig(0, 0, LINE_SECONDS);
    second.settle(stage, 8);
    assert.deepEqual(second.frame(), first);
    for (const [part, value] of Object.entries(first)) assert.doesNotMatch(value, /NaN|Infinity|undefined/, `${part} at stage ${stage}`);
  }
});

test("slow screens and long gaps reach the same place as fast ones", () => {
  const end = fps => play(fps, () => {}, 1).joints();
  const smooth = end(120);
  const slow = end(30);
  for (const side of ["left", "right"]) assert.ok(distance(smooth.arms[side].wrist, slow.arms[side].wrist) < 1.5, `${side} wrist differs by frame rate`);
  const rig = new EngineerRig(3, 3, LINE_SECONDS);
  rig.advance(30, 3, 4);
  assert.ok(Object.values(rig.frame()).every(value => !/NaN/.test(value)));
});
