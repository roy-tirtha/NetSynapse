import { Device } from '../engine/types';
import { getIsometricDeviceBounds } from './isoMath';

export interface CameraRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export const WORLD_WIDTH = 1000;
export const WORLD_HEIGHT = 600;
export const BASE_VIEWBOX: CameraRect = { x: 0, y: 0, w: WORLD_WIDTH, h: WORLD_HEIGHT };
export const MIN_VISIBLE_WIDTH = 470;

export function easeInOutCubic(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return c < 0.5 ? 4 * c * c * c : 1 - (-2 * c + 2) ** 3 / 2;
}

export function easeBackOut(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return 1 + 2.2 * (c - 1) ** 3 + 1.2 * (c - 1) ** 2;
}

export function easeCubicOut(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return 1 - (1 - c) ** 3;
}

export function easeCubicIn(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return c * c * c;
}

export function lerpViewBox(from: CameraRect, to: CameraRect, t: number): CameraRect {
  const e = easeInOutCubic(t);
  return {
    x: from.x + (to.x - from.x) * e,
    y: from.y + (to.y - from.y) * e,
    w: from.w + (to.w - from.w) * e,
    h: from.h + (to.h - from.h) * e,
  };
}

/**
 * Computes a camera viewBox that frames `devices` with padding,
 * respecting MIN_VISIBLE_WIDTH and top toolbar inset.
 */
export function computeFocusViewBox(
  devices: Device[],
  padding = 42,
  topInsetRatio = 0.08
): CameraRect {
  if (devices.length === 0) return BASE_VIEWBOX;

  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  for (const d of devices) {
    const b = getIsometricDeviceBounds(d.type);
    minX = Math.min(minX, d.x + b.minX);
    minY = Math.min(minY, d.y + b.minY);
    maxX = Math.max(maxX, d.x + b.maxX);
    maxY = Math.max(maxY, d.y + b.maxY + 28); // include name + IP label
  }

  minX -= padding;
  minY -= padding;
  maxX += padding;
  maxY += padding;

  const boxW = Math.max(MIN_VISIBLE_WIDTH, maxX - minX);
  const boxH = Math.max((MIN_VISIBLE_WIDTH * WORLD_HEIGHT) / WORLD_WIDTH, maxY - minY);

  const aspect = WORLD_WIDTH / WORLD_HEIGHT;
  let w = boxW;
  let h = boxW / aspect;
  if (h < boxH) {
    h = boxH;
    w = boxH * aspect;
  }

  const cx = (minX + maxX) / 2;
  const cy = (minY + maxY) / 2;
  const topShift = h * topInsetRatio * 0.5;

  return {
    x: cx - w / 2,
    y: cy - h / 2 - topShift,
    w,
    h,
  };
}

/**
 * Restrained continuous packet following: only pans if the packet approaches
 * the outer `marginRatio` dead-zone of the current viewport.
 */
export function applyPacketFollowDeadZone(
  cam: CameraRect,
  packetX: number,
  packetY: number,
  marginRatio = 0.16
): CameraRect {
  const mx = cam.w * marginRatio;
  const my = cam.h * marginRatio;
  let dx = 0;
  let dy = 0;

  if (packetX < cam.x + mx) dx = packetX - (cam.x + mx);
  else if (packetX > cam.x + cam.w - mx) dx = packetX - (cam.x + cam.w - mx);

  if (packetY < cam.y + my) dy = packetY - (cam.y + my);
  else if (packetY > cam.y + cam.h - my) dy = packetY - (cam.y + cam.h - my);

  if (dx === 0 && dy === 0) return cam;
  return {
    ...cam,
    x: cam.x + dx * 0.15,
    y: cam.y + dy * 0.15,
  };
}
