export const ISO_COS = Math.cos(Math.PI / 6); // ~0.8660254 (30 degrees)
export const ISO_SIN = 0.5;

export type IsoPoint = [number, number];
export type IsoProjector = (x: number, y: number, z?: number) => IsoPoint;
export type FaceMapper = (u: number, v: number) => IsoPoint;

export interface BoxFaces {
  top: FaceMapper;
  left: FaceMapper;
  right: FaceMapper;
}

/**
 * True 30-degree isometric projection around a 2D ground anchor (cx, cy).
 * screenX = cx + (x - y) * cos(30°)
 * screenY = cy + (x + y) * sin(30°) - z
 */
export function isoProject(
  cx: number,
  cy: number,
  x: number,
  y: number,
  z = 0
): IsoPoint {
  return [cx + (x - y) * ISO_COS, cy + (x + y) * ISO_SIN - z];
}

export function createIsoProjector(cx: number, cy: number): IsoProjector {
  return (x: number, y: number, z = 0) => isoProject(cx, cy, x, y, z);
}

/**
 * Local 2D coordinate mappers for the top, left, and right faces of a 3D box.
 */
export function createBoxFaces(
  proj: IsoProjector,
  x: number,
  y: number,
  z: number,
  w: number,
  d: number,
  h: number
): BoxFaces {
  return {
    top: (u: number, v: number) => proj(x + u, y + v, z + h),
    left: (u: number, v: number) => proj(x + u, y + d, z + v),
    right: (u: number, v: number) => proj(x + w, y + d - u, z + v),
  };
}

export function pointsAttr(pts: IsoPoint[]): string {
  return pts.map(([px, py]) => `${px.toFixed(2)},${py.toFixed(2)}`).join(' ');
}

export function isoQuadPoints(
  face: FaceMapper,
  u: number,
  v: number,
  w: number,
  h: number
): string {
  return pointsAttr([
    face(u, v),
    face(u + w, v),
    face(u + w, v + h),
    face(u, v + h),
  ]);
}

export function isoBoxPolygons(
  proj: IsoProjector,
  x: number,
  y: number,
  z: number,
  w: number,
  d: number,
  h: number
): { top: string; left: string; right: string } {
  return {
    top: pointsAttr([
      proj(x, y, z + h),
      proj(x + w, y, z + h),
      proj(x + w, y + d, z + h),
      proj(x, y + d, z + h),
    ]),
    left: pointsAttr([
      proj(x, y + d, z),
      proj(x + w, y + d, z),
      proj(x + w, y + d, z + h),
      proj(x, y + d, z + h),
    ]),
    right: pointsAttr([
      proj(x + w, y + d, z),
      proj(x + w, y, z),
      proj(x + w, y, z + h),
      proj(x + w, y + d, z + h),
    ]),
  };
}

export function isoCirclePoints(
  face: FaceMapper,
  cu: number,
  cv: number,
  r: number,
  segments = 24
): string {
  const pts: IsoPoint[] = [];
  for (let i = 0; i < segments; i++) {
    const angle = (i / segments) * Math.PI * 2;
    pts.push(face(cu + r * Math.cos(angle), cv + r * Math.sin(angle)));
  }
  return pointsAttr(pts);
}

export function isoShadowPoints(
  proj: IsoProjector,
  x: number,
  y: number,
  w: number,
  d: number,
  shadowLen: number
): string {
  return pointsAttr([
    proj(x + w, y, 0),
    proj(x + w + shadowLen, y, 0),
    proj(x + w + shadowLen, y + d, 0),
    proj(x + w, y + d, 0),
  ]);
}

export interface BoundingBox {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
  width: number;
  height: number;
}

/**
 * Presentation-scale factor for NetSynapse's 1000x600 enterprise world.
 * Keeps hardware crisp and recognizable without overlapping adjacent nodes.
 */
export const ISO_HARDWARE_SCALE = 0.56;

export function getIsometricDeviceBounds(
  type: 'router' | 'switch' | 'server' | 'pc'
): BoundingBox {
  // Approximate rendered SVG bounds around (0, 0) anchor at ISO_HARDWARE_SCALE
  switch (type) {
    case 'router':
      return { minX: -36, minY: -44, maxX: 36, maxY: 22, width: 72, height: 66 };
    case 'switch':
      return { minX: -38, minY: -24, maxX: 38, maxY: 18, width: 76, height: 42 };
    case 'server':
      return { minX: -30, minY: -62, maxX: 30, maxY: 18, width: 60, height: 80 };
    case 'pc':
    default:
      return { minX: -42, minY: -50, maxX: 38, maxY: 22, width: 80, height: 72 };
  }
}
