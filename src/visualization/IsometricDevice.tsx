import React from 'react';
import { DeviceType } from '../engine/types';
import {
  createBoxFaces,
  createIsoProjector,
  ISO_HARDWARE_SCALE,
  isoBoxPolygons,
  isoCirclePoints,
  isoQuadPoints,
  isoShadowPoints,
  pointsAttr,
} from './isoMath';

interface IsometricDeviceProps {
  type: DeviceType;
  isSelected?: boolean;
  isActive?: boolean;
}

function RouterIso() {
  const w = 70;
  const d = 70;
  const h = 33;
  // Center the isometric footprint around (0, 0)
  const proj = createIsoProjector(0, -18);
  const faces = createBoxFaces(proj, -w / 2, -d / 2, 0, w, d, h);
  const box = isoBoxPolygons(proj, -w / 2, -d / 2, 0, w, d, h);
  const shadow = isoShadowPoints(proj, -w / 2, -d / 2, w, d, 32);

  const leds: [number, number][] = [
    [9, 7],
    [19.5, 5],
    [28, 7],
    [39, 5],
  ];

  return (
    <g>
      <polygon points={shadow} fill="url(#iso-shadow-fade)" />
      <polygon points={box.top} fill="url(#iso-face-top)" stroke="var(--iso-stroke)" strokeWidth={2.2} strokeLinejoin="round" />
      <polygon points={box.left} fill="url(#iso-face-left)" stroke="var(--iso-stroke)" strokeWidth={2.2} strokeLinejoin="round" />
      <polygon points={box.right} fill="url(#iso-face-right)" stroke="var(--iso-stroke)" strokeWidth={2.2} strokeLinejoin="round" />

      {/* Top operational LEDs */}
      {leds.map(([u, lu], idx) => (
        <polygon
          key={idx}
          points={isoQuadPoints(faces.top, u, 30.5, lu, 5)}
          fill="var(--iso-accent-fill)"
          stroke="var(--iso-stroke)"
          strokeWidth={1.4}
          strokeLinejoin="round"
        />
      ))}
      <polygon points={isoQuadPoints(faces.top, 30, 32, 3, 2)} fill="var(--iso-stroke)" />

      {/* Left face: power symbol + port recess */}
      <polygon
        points={isoCirclePoints(faces.left, 11, 17, 5)}
        fill="none"
        stroke="var(--iso-stroke)"
        strokeWidth={2.2}
      />
      <polygon points={isoQuadPoints(faces.left, 19, 13, 3.4, 8)} fill="var(--iso-stroke)" />
      <polygon
        points={isoQuadPoints(faces.left, 31, 8, 14, 11)}
        fill="var(--iso-panel-fill)"
        stroke="var(--iso-stroke)"
        strokeWidth={1.8}
        strokeLinejoin="round"
      />

      {/* Right face: recessed 4-port Ethernet bay */}
      <polygon
        points={isoQuadPoints(faces.right, 9, 9, 52, 15)}
        fill="var(--iso-panel-fill)"
        stroke="var(--iso-stroke)"
        strokeWidth={1.9}
        strokeLinejoin="round"
      />
      <polygon
        points={isoQuadPoints(faces.right, 13, 12, 44, 9)}
        fill="var(--iso-recess-fill)"
        stroke="var(--iso-stroke)"
        strokeWidth={1.3}
        strokeLinejoin="round"
      />
      {[0, 1, 2].map((m) => (
        <polyline
          key={m}
          points={pointsAttr([faces.right(16, 14 + m * 2.6), faces.right(54, 14 + m * 2.6)])}
          fill="none"
          stroke="var(--iso-detail)"
          strokeWidth={0.9}
        />
      ))}
    </g>
  );
}

function SwitchIso() {
  const w = 84;
  const d = 38;
  const h = 13;
  const proj = createIsoProjector(-10, -14);
  const faces = createBoxFaces(proj, -w / 2, -d / 2, 0, w, d, h);
  const box = isoBoxPolygons(proj, -w / 2, -d / 2, 0, w, d, h);
  const shadow = isoShadowPoints(proj, -w / 2, -d / 2, w, d, 22);

  return (
    <g>
      <polygon points={shadow} fill="url(#iso-shadow-fade)" />
      <polygon points={box.top} fill="url(#iso-face-top)" stroke="var(--iso-stroke)" strokeWidth={2.1} strokeLinejoin="round" />
      <polygon points={box.left} fill="url(#iso-face-left)" stroke="var(--iso-stroke)" strokeWidth={2.1} strokeLinejoin="round" />
      <polygon points={box.right} fill="url(#iso-face-right)" stroke="var(--iso-stroke)" strokeWidth={2.1} strokeLinejoin="round" />

      {/* Power ring */}
      <polygon
        points={isoCirclePoints(faces.left, 6, 6.5, 2.6)}
        fill="none"
        stroke="var(--iso-stroke)"
        strokeWidth={1.5}
      />

      {/* 8 RJ-45 ports + aligned top-edge LEDs */}
      {Array.from({ length: 8 }).map((_, p) => {
        const u = 12.5 + p * 8.7;
        return (
          <g key={p}>
            <polygon
              points={isoQuadPoints(faces.left, u, 2.6, 6.8, 7)}
              fill="var(--iso-panel-fill)"
              stroke="var(--iso-stroke)"
              strokeWidth={1.2}
              strokeLinejoin="round"
            />
            <polygon points={isoQuadPoints(faces.left, u + 1.7, 4, 3.4, 2.9)} fill="var(--iso-recess-fill)" />
            <polygon
              points={isoQuadPoints(faces.top, u + 1.6, d - 5.4, 3.6, 2.4)}
              fill="var(--iso-accent-fill)"
              stroke="var(--iso-stroke)"
              strokeWidth={0.9}
            />
          </g>
        );
      })}

      {/* Top ventilation outline */}
      <polygon
        points={isoQuadPoints(faces.top, 9, 7, w - 18, d - 17)}
        fill="none"
        stroke="var(--iso-detail)"
        strokeWidth={1}
      />

      {/* Right side cooling vents */}
      {[0, 1, 2].map((p) => (
        <polygon
          key={p}
          points={isoQuadPoints(faces.right, 7 + p * 8, 4, 4.2, 5.4)}
          fill="var(--iso-recess-fill)"
          stroke="var(--iso-stroke)"
          strokeWidth={1.2}
        />
      ))}
    </g>
  );
}

function ServerIso() {
  const w = 56.6;
  const d = 56.6;
  const h = 70;
  const proj = createIsoProjector(0, -14);
  const faces = createBoxFaces(proj, -w / 2, -d / 2, 0, w, d, h);
  const box = isoBoxPolygons(proj, -w / 2, -d / 2, 0, w, d, h);
  const shadow = isoShadowPoints(proj, -w / 2, -d / 2, w, d, 36);

  return (
    <g>
      <polygon points={shadow} fill="url(#iso-shadow-fade)" />
      <polygon points={box.top} fill="url(#iso-face-top)" stroke="var(--iso-stroke)" strokeWidth={2.3} strokeLinejoin="round" />
      <polygon points={box.left} fill="url(#iso-face-left)" stroke="var(--iso-stroke)" strokeWidth={2.3} strokeLinejoin="round" />
      <polygon points={box.right} fill="url(#iso-face-right)" stroke="var(--iso-stroke)" strokeWidth={2.3} strokeLinejoin="round" />

      {/* Top ventilation grille */}
      <polygon
        points={isoQuadPoints(faces.top, 10, 10, 37, 37)}
        fill="var(--iso-recess-fill)"
        stroke="var(--iso-stroke)"
        strokeWidth={1.2}
      />
      {Array.from({ length: 15 }).map((_, idx) => {
        const u = 10 + (idx + 1) * 2.2;
        return (
          <polyline
            key={idx}
            points={pointsAttr([faces.top(u, 10), faces.top(u, 47)])}
            fill="none"
            stroke="var(--iso-detail)"
            strokeWidth={0.7}
          />
        );
      })}

      {/* 3 stacked drive / blade bays on left face */}
      {[0, 1, 2].map((u) => {
        const y = 6 + u * 20.5;
        return (
          <g key={u}>
            <polygon
              points={isoQuadPoints(faces.left, 4.5, y, 47.5, 17)}
              fill="var(--iso-panel-fill)"
              stroke="var(--iso-stroke)"
              strokeWidth={1.9}
              strokeLinejoin="round"
            />
            <polygon
              points={isoQuadPoints(faces.left, 7.5, y + 3, 41.5, 11)}
              fill="var(--iso-recess-fill)"
              stroke="var(--iso-stroke)"
              strokeWidth={1.2}
            />
            {[
              [10, 5],
              [16, 3],
              [21, 3],
              [36, 3.4],
            ].map(([bx, bw], bi) => (
              <polygon
                key={bi}
                points={isoQuadPoints(faces.left, bx, y + 5, bw, 7)}
                fill="var(--iso-stroke)"
              />
            ))}
            <polygon points={isoQuadPoints(faces.left, 26, y + 6, 7, 5)} fill="var(--iso-accent-fill)" />
          </g>
        );
      })}

      {/* Right face PCB circuit traces */}
      <polygon
        points={isoQuadPoints(faces.right, 8, 34, 40, 27)}
        fill="var(--iso-recess-fill)"
        stroke="var(--iso-stroke)"
        strokeWidth={1.8}
        strokeLinejoin="round"
      />
      <polyline
        points={pointsAttr([faces.right(8, 52), faces.right(30, 52), faces.right(30, 46), faces.right(48, 46)])}
        fill="none"
        stroke="var(--iso-stroke)"
        strokeWidth={1.7}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <polygon
        points={isoQuadPoints(faces.right, 8, 9, 16, 15)}
        fill="var(--iso-recess-fill)"
        stroke="var(--iso-stroke)"
        strokeWidth={1.7}
        strokeLinejoin="round"
      />
      <polygon
        points={isoQuadPoints(faces.right, 30, 9, 16, 15)}
        fill="var(--iso-recess-fill)"
        stroke="var(--iso-stroke)"
        strokeWidth={1.7}
        strokeLinejoin="round"
      />
      <circle cx={faces.right(47, 1)[0]} cy={faces.right(47, 1)[1]} r={2.6} fill="var(--iso-stroke)" />
    </g>
  );
}

function LaptopIso() {
  const w = 56;
  const d = 86;
  const h = 5;
  const proj = createIsoProjector(6, -18);
  const faces = createBoxFaces(proj, -w / 2, -d / 2, 0, w, d, h);
  const baseBox = isoBoxPolygons(proj, -w / 2, -d / 2, 0, w, d, h);
  const shadow = isoShadowPoints(proj, -w / 2 - 4, -d / 2, w + 4, d, 28);

  const lidH = 64;
  const lean = 3;
  const lidW = 82;
  const lidFace = (offset: number) => (u: number, v: number) =>
    proj(-w / 2 + offset - (lean * v) / lidH, -d / 2 + 3 + lidW - u, h + v);
  const backLid = lidFace(-6);
  const frontLid = lidFace(0);
  const lidQuad = (f: (u: number, v: number) => [number, number], u: number, v: number, qw: number, qh: number) =>
    pointsAttr([f(u, v), f(u + qw, v), f(u + qw, v + qh), f(u, v + qh)]);

  return (
    <g>
      <polygon points={shadow} fill="url(#iso-shadow-fade)" />
      {/* Leaning screen lid */}
      <polygon
        points={lidQuad(backLid, 0, 0, lidW, lidH)}
        fill="url(#iso-face-right)"
        stroke="var(--iso-stroke)"
        strokeWidth={2}
        strokeLinejoin="round"
      />
      <polygon
        points={lidQuad(frontLid, 0, 0, lidW, lidH)}
        fill="url(#iso-face-top)"
        stroke="var(--iso-stroke)"
        strokeWidth={2}
        strokeLinejoin="round"
      />
      <polygon
        points={lidQuad(frontLid, 4.5, 5, lidW - 9, lidH - 9.5)}
        fill="var(--iso-recess-fill)"
        stroke="var(--iso-stroke)"
        strokeWidth={1.4}
        strokeLinejoin="round"
      />
      {/* Screen browser bar & content wireframe */}
      <polygon
        points={lidQuad(frontLid, 4.5, lidH - 14, lidW - 9, 9.5)}
        fill="var(--iso-panel-fill)"
        stroke="var(--iso-stroke)"
        strokeWidth={1.1}
      />
      <polygon points={lidQuad(frontLid, 10, 13, 22, 24)} fill="var(--iso-accent-fill)" />
      {[0, 1, 2, 3].map((row) => (
        <polyline
          key={row}
          points={pointsAttr([frontLid(38, 33 - row * 6), frontLid(68, 33 - row * 6)])}
          fill="none"
          stroke="var(--iso-detail)"
          strokeWidth={3}
          strokeLinecap="round"
        />
      ))}

      {/* Laptop base */}
      <polygon points={baseBox.top} fill="url(#iso-face-top)" stroke="var(--iso-stroke)" strokeWidth={2.1} strokeLinejoin="round" />
      <polygon points={baseBox.left} fill="url(#iso-face-left)" stroke="var(--iso-stroke)" strokeWidth={2.1} strokeLinejoin="round" />
      <polygon points={baseBox.right} fill="url(#iso-face-right)" stroke="var(--iso-stroke)" strokeWidth={2.1} strokeLinejoin="round" />

      {/* Keyboard grid */}
      <polygon
        points={isoQuadPoints(faces.top, 6, 9, 27, 68)}
        fill="var(--iso-recess-fill)"
        stroke="var(--iso-stroke)"
        strokeWidth={1.5}
      />
      {[1, 2, 3, 4].map((i) => (
        <polyline
          key={`kx-${i}`}
          points={pointsAttr([faces.top(6 + i * 5.4, 9), faces.top(6 + i * 5.4, 77)])}
          fill="none"
          stroke="var(--iso-stroke)"
          strokeWidth={0.85}
        />
      ))}
      {Array.from({ length: 13 }).map((_, i) => (
        <polyline
          key={`ky-${i}`}
          points={pointsAttr([faces.top(6, 9 + (i + 1) * 4.85), faces.top(33, 9 + (i + 1) * 4.85)])}
          fill="none"
          stroke="var(--iso-stroke)"
          strokeWidth={0.85}
        />
      ))}
      {/* Trackpad */}
      <polygon
        points={isoQuadPoints(faces.top, 38, 28, 13, 30)}
        fill="var(--iso-accent-fill)"
        stroke="var(--iso-stroke)"
        strokeWidth={1.2}
      />
    </g>
  );
}

export const IsometricDevice = React.memo(function IsometricDevice({
  type,
  isSelected,
  isActive,
}: IsometricDeviceProps) {
  return (
    <g
      transform={`scale(${ISO_HARDWARE_SCALE})`}
      style={{
        filter: isSelected
          ? 'drop-shadow(0 0 6px var(--blue))'
          : isActive
            ? 'drop-shadow(0 0 5px var(--amber))'
            : undefined,
      }}
    >
      {type === 'router' && <RouterIso />}
      {type === 'switch' && <SwitchIso />}
      {type === 'server' && <ServerIso />}
      {type === 'pc' && <LaptopIso />}
    </g>
  );
});
