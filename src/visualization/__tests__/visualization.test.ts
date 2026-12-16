import { describe, expect, it } from 'vitest';
import {
  getIsometricDeviceBounds,
  ISO_COS,
  ISO_SIN,
  isoProject,
} from '../isoMath';
import {
  buildCumulativePath,
  computeOffsetLane,
  getBreadcrumbPoints,
  interpolatePathByProgress,
} from '../laneGeometry';
import {
  applyPacketFollowDeadZone,
  BASE_VIEWBOX,
  computeFocusViewBox,
  easeInOutCubic,
  lerpViewBox,
  MIN_VISIBLE_WIDTH,
} from '../cameraController';
import { Device } from '../../engine/types';

describe('Isometric projection & hardware bounds', () => {
  it('projects 3D local coordinates at true 30-degree isometric angles', () => {
    const [x0, y0] = isoProject(100, 200, 0, 0, 0);
    expect(x0).toBe(100);
    expect(y0).toBe(200);

    const [x1, y1] = isoProject(100, 200, 10, 0, 0);
    expect(x1).toBeCloseTo(100 + 10 * ISO_COS, 5);
    expect(y1).toBeCloseTo(200 + 10 * ISO_SIN, 5);

    const [x2, y2] = isoProject(100, 200, 0, 0, 20);
    expect(x2).toBe(100);
    expect(y2).toBe(180);
  });

  it('returns positive bounding boxes for all device types', () => {
    (['router', 'switch', 'server', 'pc'] as const).forEach((t) => {
      const b = getIsometricDeviceBounds(t);
      expect(b.width).toBeGreaterThan(0);
      expect(b.height).toBeGreaterThan(0);
      expect(b.maxX).toBeGreaterThan(b.minX);
      expect(b.maxY).toBeGreaterThan(b.minY);
    });
  });
});

describe('Lane geometry & distance-based packet interpolation', () => {
  it('computes perpendicular ±5.5 unit offset lanes', () => {
    const fwd = computeOffsetLane(0, 0, 100, 0, 5.5);
    const rev = computeOffsetLane(100, 0, 0, 0, 5.5);
    expect(fwd.y1).toBeCloseTo(5.5, 4);
    expect(rev.y1).toBeCloseTo(-5.5, 4);
  });

  it('interpolates uniformly by distance across uneven segments', () => {
    const path = buildCumulativePath([
      { x: 0, y: 0 },
      { x: 100, y: 0 },
      { x: 300, y: 0 },
    ]);
    expect(path.totalLength).toBe(300);

    const mid = interpolatePathByProgress(path, 0.5);
    expect(mid?.x).toBeCloseTo(150, 4);
    expect(mid?.segIndex).toBe(1);

    const crumbs = getBreadcrumbPoints(path, 150, [10, 20, 30]);
    expect(crumbs.map((c) => Math.round(c.x))).toEqual([140, 130, 120]);
  });
});

describe('Camera fitting, interpolation & dead-zone following', () => {
  const sampleDevices: Device[] = [
    {
      id: 'r1',
      name: 'R1',
      type: 'router',
      x: 300,
      y: 250,
      departmentId: 'backbone',
      interfaces: [],
    },
  ];

  it('enforces MIN_VISIBLE_WIDTH when framing a single device', () => {
    const vb = computeFocusViewBox(sampleDevices);
    expect(vb.w).toBeGreaterThanOrEqual(MIN_VISIBLE_WIDTH);
    expect(vb.h).toBeCloseTo((vb.w * 600) / 1000, 2);
  });

  it('interpolates viewBox with cubic ease-in-out', () => {
    expect(easeInOutCubic(0)).toBe(0);
    expect(easeInOutCubic(0.5)).toBe(0.5);
    expect(easeInOutCubic(1)).toBe(1);

    const target = { x: 100, y: 60, w: 500, h: 300 };
    const mid = lerpViewBox(BASE_VIEWBOX, target, 0.5);
    expect(mid.x).toBeCloseTo(50, 4);
    expect(mid.w).toBeCloseTo(750, 4);
  });

  it('holds camera inside dead-zone and pans gently near edges', () => {
    const inside = applyPacketFollowDeadZone(BASE_VIEWBOX, 500, 300, 0.16);
    expect(inside).toEqual(BASE_VIEWBOX);

    const nearRight = applyPacketFollowDeadZone(BASE_VIEWBOX, 950, 300, 0.16);
    expect(nearRight.x).toBeGreaterThan(BASE_VIEWBOX.x);
  });
});
