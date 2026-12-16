export interface Point2D {
  x: number;
  y: number;
}

export interface OffsetLane {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

/**
 * Computes a parallel lane offset perpendicularly by `offset` SVG units
 * (Protocol Explorer uses ±5.5 units for 11-unit separation).
 */
export function computeOffsetLane(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  offset = 5.5
): OffsetLane {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.hypot(dx, dy);
  if (len < 1e-3) {
    return { x1, y1, x2, y2 };
  }
  const nx = (-dy / len) * offset;
  const ny = (dx / len) * offset;
  return {
    x1: x1 + nx,
    y1: y1 + ny,
    x2: x2 + nx,
    y2: y2 + ny,
  };
}

export interface PathSegment {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  length: number;
  cumStart: number;
  cumEnd: number;
}

export interface CumulativePath {
  segments: PathSegment[];
  totalLength: number;
}

export function buildCumulativePath(points: Point2D[]): CumulativePath {
  const segments: PathSegment[] = [];
  let totalLength = 0;
  for (let i = 0; i < points.length - 1; i++) {
    const a = points[i];
    const b = points[i + 1];
    const length = Math.hypot(b.x - a.x, b.y - a.y);
    segments.push({
      x1: a.x,
      y1: a.y,
      x2: b.x,
      y2: b.y,
      length,
      cumStart: totalLength,
      cumEnd: totalLength + length,
    });
    totalLength += length;
  }
  return { segments, totalLength };
}

/**
 * Distance-based path interpolation so packet speed (e.g. 0.21 SVG units/ms)
 * is visually uniform across short LAN hops and long WAN hops.
 */
export function interpolatePathByProgress(
  path: CumulativePath,
  progress: number
): { x: number; y: number; segIndex: number; distance: number } | null {
  if (path.segments.length === 0) return null;
  const clamped = Math.max(0, Math.min(1, progress));
  const targetDist = clamped * path.totalLength;

  for (let i = 0; i < path.segments.length; i++) {
    const seg = path.segments[i];
    if (targetDist <= seg.cumEnd || i === path.segments.length - 1) {
      const localT = seg.length > 0 ? Math.max(0, Math.min(1, (targetDist - seg.cumStart) / seg.length)) : 0;
      return {
        x: seg.x1 + (seg.x2 - seg.x1) * localT,
        y: seg.y1 + (seg.y2 - seg.y1) * localT,
        segIndex: i,
        distance: targetDist,
      };
    }
  }
  const last = path.segments[path.segments.length - 1];
  return { x: last.x2, y: last.y2, segIndex: path.segments.length - 1, distance: path.totalLength };
}

export function getBreadcrumbPoints(
  path: CumulativePath,
  currentDistance: number,
  offsets = [10, 20, 30]
): Point2D[] {
  if (path.totalLength <= 0) return [];
  return offsets.map((offset) => {
    const d = Math.max(0, currentDistance - offset);
    const pt = interpolatePathByProgress(path, d / path.totalLength);
    return pt ? { x: pt.x, y: pt.y } : { x: 0, y: 0 };
  });
}
