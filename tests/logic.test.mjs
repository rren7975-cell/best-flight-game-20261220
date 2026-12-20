// SKYWEAVE logic tests: node tests/logic.test.mjs
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const L = require('../game/src/logic.js');

let pass = 0, fail = 0;
function eq(name, got, want) {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  console.log((ok ? 'ok  ' : 'FAIL') + ' ' + name + (ok ? '' : ` got=${JSON.stringify(got)} want=${JSON.stringify(want)}`));
  ok ? pass++ : fail++;
}
function near(name, got, want, eps = 1e-6) {
  const ok = Math.abs(got - want) <= eps;
  console.log((ok ? 'ok  ' : 'FAIL') + ' ' + name + (ok ? '' : ` got=${got} want=${want}`));
  ok ? pass++ : fail++;
}

// segment intersection
const hit = L.segInt({ x: 0, y: 0 }, { x: 10, y: 10 }, { x: 0, y: 10 }, { x: 10, y: 0 });
near('segInt crossing x', hit.x, 5); near('segInt crossing y', hit.y, 5);
eq('segInt parallel null', L.segInt({ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 0, y: 5 }, { x: 10, y: 5 }), null);
eq('segInt disjoint null', L.segInt({ x: 0, y: 0 }, { x: 1, y: 1 }, { x: 5, y: 0 }, { x: 6, y: 1 }), null);

// shoelace area
near('polyArea square', L.polyArea([{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 10, y: 10 }, { x: 0, y: 10 }]), 100);
near('polyArea triangle', L.polyArea([{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 0, y: 10 }]), 50);
near('polyArea reversed', L.polyArea([{ x: 0, y: 0 }, { x: 0, y: 10 }, { x: 10, y: 10 }, { x: 10, y: 0 }]), 100);

// point in polygon
const sq = [{ x: 0, y: 0 }, { x: 100, y: 0 }, { x: 100, y: 100 }, { x: 0, y: 100 }];
eq('pointInPoly inside', L.pointInPoly({ x: 50, y: 50 }, sq), true);
eq('pointInPoly outside', L.pointInPoly({ x: 150, y: 50 }, sq), false);
eq('pointInPoly corner-out', L.pointInPoly({ x: -5, y: -5 }, sq), false);

// findLoop: a circle path that crosses its own start
const circle = [];
for (let i = 0; i <= 48; i++) {
  const a = (i / 48) * Math.PI * 2.15;
  circle.push({ x: 300 + Math.cos(a) * 160, y: 300 + Math.sin(a) * 160 });
}
const loop = L.findLoop(circle);
eq('findLoop finds circle loop', !!loop, true);
near('findLoop area ~ pi r^2', loop.area, Math.PI * 160 * 160, Math.PI * 160 * 160 * 0.08);
eq('findLoop ring has points', loop.ring.length > 20, true);

// findLoop: straight line never loops
const line = Array.from({ length: 60 }, (_, i) => ({ x: i * 14, y: 100 }));
eq('findLoop straight null', L.findLoop(line), null);
// findLoop: tiny jitter loop below min area
const tiny = [];
for (let i = 0; i <= 40; i++) {
  const a = (i / 40) * Math.PI * 2.2;
  tiny.push({ x: 100 + Math.cos(a) * 18, y: 100 + Math.sin(a) * 18 });
}
eq('findLoop tiny rejected', L.findLoop(tiny), null);
// findLoop: too few points
eq('findLoop short null', L.findLoop(circle.slice(0, 8)), null);

// scoring
const s0 = L.loopScore(44000, 0, 0, 0);
eq('loopScore empty area cap', s0.areaPts, 200);
eq('loopScore empty total', s0.total, 200);
const s1 = L.loopScore(22000, 6, 1, 5);
eq('loopScore star pts', s1.starPts, 6 * 25 + 3 * 10);
eq('loopScore drone pts', s1.dronePts, 60);
near('loopScore combo mult', s1.mult, 2.25);
eq('loopScore total', s1.total, Math.round((100 + 180 + 60) * 2.25));
near('loopScore mult cap', L.loopScore(0, 0, 0, 99).mult, 3);

// ramp
eq('ramp early', L.ramp(5).speed, 1.0);
eq('ramp mid storms', L.ramp(45).storms, 2);
eq('ramp late speed', L.ramp(80).speed, 1.45);

console.log(`\n${pass}/${pass + fail} passed`);
process.exit(fail ? 1 : 0);
