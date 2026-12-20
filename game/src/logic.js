// SKYWEAVE pure logic: ribbon-loop geometry + scoring.
// Loaded as a classic script in the browser (window.SkyLogic) and
// required directly by the Node test suite. No DOM, no randomness.
(function (root) {
  'use strict';

  // Segment intersection: a-b vs c-d -> {x,y,t,u} or null.
  function segInt(a, b, c, d) {
    var rx = b.x - a.x, ry = b.y - a.y;
    var sx = d.x - c.x, sy = d.y - c.y;
    var den = rx * sy - ry * sx;
    if (Math.abs(den) < 1e-9) return null; // parallel / collinear
    var t = ((c.x - a.x) * sy - (c.y - a.y) * sx) / den;
    var u = ((c.x - a.x) * ry - (c.y - a.y) * rx) / den;
    if (t < 0 || t > 1 || u < 0 || u > 1) return null;
    return { x: a.x + rx * t, y: a.y + ry * t, t: t, u: u };
  }

  // Shoelace polygon area (absolute).
  function polyArea(pts) {
    var s = 0;
    for (var i = 0, n = pts.length; i < n; i++) {
      var p = pts[i], q = pts[(i + 1) % n];
      s += p.x * q.y - q.x * p.y;
    }
    return Math.abs(s) / 2;
  }

  // Ray-cast point-in-polygon.
  function pointInPoly(pt, poly) {
    var inside = false;
    for (var i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      var xi = poly[i].x, yi = poly[i].y;
      var xj = poly[j].x, yj = poly[j].y;
      var hit = (yi > pt.y) !== (yj > pt.y) &&
        pt.x < ((xj - xi) * (pt.y - yi)) / (yj - yi) + xi;
      if (hit) inside = !inside;
    }
    return inside;
  }

  // When the newest ribbon segment (pts[n-2] -> pts[n-1]) crosses an
  // older, non-adjacent segment, the path between the crossing points
  // is a closed loop. Returns {ring, area, fromIndex} or null.
  // minArea filters steering jitter; minSpan stops tiny kinks counting.
  function findLoop(pts, minArea, minSpan) {
    minArea = minArea == null ? 2600 : minArea;
    minSpan = minSpan == null ? 14 : minSpan;
    var n = pts.length;
    if (n < minSpan + 2) return null;
    var a = pts[n - 2], b = pts[n - 1];
    var best = null;
    for (var j = 1; j <= n - 2 - minSpan; j++) {
      var hit = segInt(a, b, pts[j - 1], pts[j]);
      if (!hit) continue;
      var ring = [{ x: hit.x, y: hit.y }].concat(pts.slice(j, n - 1));
      var area = polyArea(ring);
      if (area < minArea) continue;
      if (!best || area > best.area) {
        best = { ring: ring, area: area, fromIndex: j };
      }
    }
    return best;
  }

  // Scoring: area pays, contents pay more, combo multiplies.
  // A loop the size of a dinner plate earns little; a loop that
  // swallows a whole star cluster is the play the game is about.
  function loopScore(area, stars, drones, combo) {
    var areaPts = Math.min(200, Math.floor(area / 220));
    var starPts = stars * 25 + Math.max(0, stars - 3) * 10;
    var dronePts = drones * 60;
    var mult = 1 + Math.min(8, combo) * 0.25; // x1 .. x3
    return {
      areaPts: areaPts,
      starPts: starPts,
      dronePts: dronePts,
      mult: mult,
      total: Math.round((areaPts + starPts + dronePts) * mult),
    };
  }

  // Difficulty ramp over a 90-second run.
  function ramp(elapsed) {
    if (elapsed < 30) return { speed: 1.0, storms: 1, starRate: 1.0 };
    if (elapsed < 60) return { speed: 1.22, storms: 2, starRate: 1.15 };
    return { speed: 1.45, storms: 3, starRate: 1.3 };
  }

  var api = {
    segInt: segInt,
    polyArea: polyArea,
    pointInPoly: pointInPoly,
    findLoop: findLoop,
    loopScore: loopScore,
    ramp: ramp,
  };
  root.SkyLogic = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
