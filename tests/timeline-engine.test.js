import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createTimelinePlayer } from '../shared/animation/timeline.js';
import { createTweenRunner } from '../shared/animation/tween.js';
import { createAnimationQueue } from '../shared/animation/queue.js';
import { createTraceBuilder } from '../shared/educational/trace-builder.js';

describe('shared/animation & TraceBuilder', () => {
  it('TraceBuilder snapshots states immutably and auto-computes changedVars', () => {
    const arr = [3, 1];
    const tb = createTraceBuilder({ maxSteps: 10 });
    tb.step({
      phase: 'init',
      operation: 'INIT',
      variables: { i: 0, j: 1 },
      state: { arr },
      explanation: { what: 'Start', why: 'Init' }
    });
    arr[0] = 1;
    arr[1] = 3;
    tb.step({
      phase: 'mutate',
      operation: 'SWAP',
      variables: { i: 0, j: 1, swapped: true },
      state: { arr },
      explanation: { what: 'Swap 0 and 1', why: '3 > 1' }
    });

    const built = tb.build();
    assert.equal(built.steps.length, 2);
    assert.deepEqual(built.steps[0].state.arr, [3, 1]);
    assert.deepEqual(built.steps[0].changedVars, []);
    assert.deepEqual(built.steps[1].state.arr, [1, 3]);
    assert.deepEqual(built.steps[1].changedVars, ['swapped']);
    assert.throws(() => createTraceBuilder().step({
      operation: '', state: {}, explanation: { what: 'Missing op' }
    }), TypeError);
    assert.throws(() => createTraceBuilder().step({
      operation: 'OP', state: {}, explanation: { what: '' }
    }), TypeError);
  });

  it('TraceBuilder enforces maxSteps guardrail', () => {
    const tb = createTraceBuilder({ maxSteps: 2 });
    tb.step({ operation: 'S0', state: {}, explanation: { what: '0' } });
    tb.step({ operation: 'S1', state: {}, explanation: { what: '1' } });
    assert.throws(() => {
      tb.step({ operation: 'S2', state: {}, explanation: { what: '2' } });
    }, RangeError);
  });

  it('TimelinePlayer steps forward/backward, seeks, plays to completion, and stops RAF cleanly', () => {
    let fakeNow = 0;
    let nextId = 1;
    const pendingRafs = new Map();

    const player = createTimelinePlayer({
      baseStepDurationMs: 200,
      now: () => fakeNow,
      raf: (cb) => {
        const id = nextId++;
        pendingRafs.set(id, cb);
        return id;
      },
      cancelRaf: (id) => {
        pendingRafs.delete(id);
      }
    });

    const tb = createTraceBuilder();
    for (let i = 0; i < 4; i += 1) {
      tb.step({
        operation: `OP_${i}`,
        state: { step: i },
        explanation: { what: `Step ${i}` },
        transition: { durationMs: 100 }
      });
    }

    const events = [];
    player.on('step', (e) => events.push(`${e.direction}:${e.index}`));

    player.setSteps(tb.build().steps);
    assert.equal(player.getState().currentIndex, 0);
    assert.equal(player.stepForward(), true);
    assert.equal(player.getState().currentIndex, 1);
    assert.equal(player.stepBackward(), true);
    assert.equal(player.getState().currentIndex, 0);

    player.seek(2);
    assert.equal(player.getState().currentIndex, 2);

    // Start playing and drive virtual RAF clock
    player.play();
    assert.equal(player.getState().status, 'playing');
    assert.equal(pendingRafs.size, 1);

    fakeNow = 1000;
    const firstTick = [...pendingRafs.values()][0];
    pendingRafs.clear();
    firstTick(fakeNow);

    // Reached final step (index 3) and stopped scheduling new RAF frames!
    assert.equal(player.getState().currentIndex, 3);
    assert.equal(player.getState().status, 'completed');
    assert.equal(pendingRafs.size, 0);

    player.restart();
    assert.equal(player.getState().currentIndex, 0);
    assert.deepEqual(events, ['reset:0', 'forward:1', 'backward:0', 'jump:2', 'forward:3', 'reset:0']);
    player.destroy();
  });

  it('TimelinePlayer honors reducedMotion by zeroing visual transitionMs while keeping playback cadence', () => {
    const player = createTimelinePlayer({ reducedMotion: true });
    const tb = createTraceBuilder();
    tb.step({ operation: 'A', state: {}, explanation: { what: 'A' }, transition: { durationMs: 400 } });
    tb.step({ operation: 'B', state: {}, explanation: { what: 'B' }, transition: { durationMs: 400 } });

    let capturedDuration = -1;
    player.on('step', ({ durationMs }) => {
      capturedDuration = durationMs;
    });
    player.setSteps(tb.build().steps);
    player.stepForward();
    assert.equal(capturedDuration, 0);
    player.destroy();
  });

  it('TweenRunner snaps synchronously under reducedMotion and cancels active tweens cleanly', () => {
    let completed = 0;
    const instantRunner = createTweenRunner({ isReducedMotion: () => true });
    let lastT = 0;
    instantRunner.animate({
      duration: 300,
      onUpdate: (t) => { lastT = t; },
      onComplete: () => { completed += 1; }
    });
    assert.equal(lastT, 1);
    assert.equal(completed, 1);

    let cancelled = 0;
    const pending = new Map();
    let idSeq = 1;
    const runner = createTweenRunner({
      isReducedMotion: () => false,
      now: () => 0,
      raf: (cb) => { const id = idSeq++; pending.set(id, cb); return id; },
      cancelRaf: (id) => pending.delete(id)
    });
    runner.animate({
      key: 'swap',
      duration: 300,
      onUpdate: () => {},
      onCancel: () => { cancelled += 1; }
    });
    assert.equal(runner.isActive(), true);
    runner.cancelAll();
    assert.equal(runner.isActive(), false);
    assert.equal(cancelled, 1);
    assert.equal(pending.size, 0);
  });

  it('AnimationQueue cancels cleanly mid-flight', async () => {
    const q = createAnimationQueue();
    const ran = [];
    q.enqueue(async () => {
      ran.push(1);
      q.cancel();
    });
    q.enqueue(async () => {
      ran.push(2);
    });
    await q.run();
    assert.deepEqual(ran, [1]);
    assert.equal(q.isRunning(), false);
  });
});
