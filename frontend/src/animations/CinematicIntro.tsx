import { Canvas, useFrame } from "@react-three/fiber";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Search } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";

interface CinematicIntroProps {
  onComplete: () => void;
}

type IntroScene = 0 | 1 | 2 | 3;

const EASE_OUT = [0.16, 1, 0.3, 1] as const;
const EASE_IN_AND_OUT = [0.65, 0, 0.35, 1] as const;

const SEARCH_QUERY = "Best tool for image detection and news claim verification";

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

/**
 * Evaluates a continuous anatomical human head + face displacement from unit direction (nx, ny, nz).
 * Used identically for surface mesh vertices, wireframe topology, and biometric landmark nodes so
 * every point and vector sits flush against the 3D facial geometry.
 */
function sculptAnatomicalPoint(nx: number, ny: number, nz: number): THREE.Vector3 {
  let x = nx * 0.78;
  let y = ny * 1.12;
  let z = nz * 0.88;

  // Taper jawline cleanly into lower face and blend crown fullness
  if (ny < 0.08) {
    const tJaw = Math.min(1, (0.08 - ny) / 0.78);
    x *= 1 - 0.31 * Math.pow(tJaw, 1.35);
    // Subtle mandible angle definition
    const jawAngle = Math.exp(-Math.pow((ny + 0.38) / 0.14, 2)) * Math.exp(-Math.pow((Math.abs(nx) - 0.48) / 0.16, 2));
    x += Math.sign(nx || 1) * jawAngle * 0.055;
  }

  // Taper lower base smoothly into sculpted neck and collar plinth
  if (ny < -0.62) {
    const neckBlend = smoothstep(-0.62, -0.95, ny);
    const radialScale = 1 - 0.5 * neckBlend;
    x *= radialScale;
    z = z * radialScale - 0.07 * neckBlend;
    y -= 0.24 * neckBlend;
    if (ny < -0.88) {
      const bustFlare = smoothstep(-0.88, -1.0, ny);
      x *= 1 + bustFlare * 0.65;
      z *= 1 + bustFlare * 0.25;
    }
  }

  // Front facial features strictly sculpted on forward hemisphere
  const frontMask = smoothstep(-0.08, 0.32, nz);
  if (frontMask > 0.001) {
    const absX = Math.abs(nx);

    // Supraorbital brow ridge arch
    const browArchY = 0.265 - 0.16 * nx * nx;
    const browBand =
      Math.exp(-Math.pow((ny - browArchY) / 0.065, 2)) *
      Math.exp(-Math.pow(absX / 0.48, 3));
    z += browBand * 0.072 * frontMask;

    // Deep orbital cavities + subtle inner ocular globe convexity
    const eyeCenterDist = Math.hypot((absX - 0.235) / 0.145, (ny - 0.135) / 0.095);
    const socketRecess = Math.exp(-eyeCenterDist * eyeCenterDist * 1.1);
    const eyeballDome = Math.exp(-Math.pow(Math.hypot((absX - 0.23) / 0.075, (ny - 0.135) / 0.052), 2));
    z += (-0.115 * socketRecess + 0.048 * eyeballDome) * frontMask;

    // Nasal bridge, septum ridge, tip, and alar wings
    const noseSpanY = smoothstep(0.24, 0.14, ny) * smoothstep(-0.145, -0.05, ny);
    const noseWidth = 0.055 + 0.032 * smoothstep(0.18, -0.08, ny);
    const nasalBridge =
      noseSpanY *
      Math.exp(-Math.pow(absX / noseWidth, 2)) *
      (0.11 + 0.135 * smoothstep(0.22, -0.06, ny));
    const alarWing =
      Math.exp(-Math.pow((absX - 0.092) / 0.045, 2)) *
      Math.exp(-Math.pow((ny + 0.078) / 0.045, 2));
    z += (nasalBridge + 0.042 * alarWing) * frontMask;

    // Zygomatic cheekbones and sub-malar hollows
    const cheek =
      Math.exp(-Math.pow((absX - 0.36) / 0.16, 2)) *
      Math.exp(-Math.pow((ny - 0.0) / 0.13, 2));
    const hollow =
      Math.exp(-Math.pow((absX - 0.34) / 0.14, 2)) *
      Math.exp(-Math.pow((ny + 0.22) / 0.12, 2));
    z += (0.058 * cheek - 0.032 * hollow) * frontMask;
    x += Math.sign(nx || 1) * cheek * 0.042 * frontMask;

    // Upper lip (Cupid's bow), oral parting crease, and lower lip cushion
    const mouthWidthMask = Math.exp(-Math.pow(absX / 0.21, 2.8));
    const cupidDip = 1 - 0.22 * Math.exp(-Math.pow(absX / 0.038, 2));
    const upperLip =
      mouthWidthMask *
      cupidDip *
      Math.exp(-Math.pow((ny + 0.242) / 0.034, 2));
    const lipCrease =
      Math.exp(-Math.pow(absX / 0.19, 2.4)) *
      Math.exp(-Math.pow((ny + 0.282) / 0.018, 2));
    const lowerLip =
      Math.exp(-Math.pow(absX / 0.175, 2.4)) *
      Math.exp(-Math.pow((ny + 0.328) / 0.038, 2));
    z += (0.068 * upperLip - 0.026 * lipCrease + 0.072 * lowerLip) * frontMask;

    // Mentolabial fold + chin projection
    const mentoCrease =
      Math.exp(-Math.pow(absX / 0.14, 2)) *
      Math.exp(-Math.pow((ny + 0.405) / 0.032, 2));
    const chinProjection =
      Math.exp(-Math.pow(absX / 0.16, 2)) *
      Math.exp(-Math.pow((ny + 0.525) / 0.085, 2));
    z += (-0.025 * mentoCrease + 0.082 * chinProjection) * frontMask;

    // Subtle ear auricles along lateral mid-head
    const earMask =
      smoothstep(0.72, 0.92, absX) *
      Math.exp(-Math.pow((ny - 0.02) / 0.16, 2)) *
      Math.exp(-Math.pow((nz + 0.12) / 0.16, 2));
    x += Math.sign(nx || 1) * earMask * 0.068;
  }

  return new THREE.Vector3(x, y, z);
}

function sphericalPointOnHead(thetaDeg: number, phiDeg: number, offset = 0.016): THREE.Vector3 {
  const theta = THREE.MathUtils.degToRad(thetaDeg);
  const phi = THREE.MathUtils.degToRad(phiDeg);
  const nx = Math.cos(phi) * Math.sin(theta);
  const ny = Math.sin(phi);
  const nz = Math.cos(phi) * Math.cos(theta);
  const p = sculptAnatomicalPoint(nx, ny, nz);
  return p.add(new THREE.Vector3(nx * offset, ny * offset * 0.3, nz * offset));
}

function BiometricFaceMesh() {
  const groupRef = useRef<THREE.Group>(null);
  const scanRingRef = useRef<THREE.Mesh>(null);
  const scanCurtainRef = useRef<THREE.Mesh>(null);
  const reticleRef = useRef<THREE.Group>(null);

  const { sculptedGeometry, wireGeometry, landmarkNodes, meshLinesGeometry, anomalyPoints } = useMemo(() => {
    // High-density anatomical geometry
    const baseGeo = new THREE.SphereGeometry(1, 96, 80);
    const posAttr = baseGeo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < posAttr.count; i++) {
      const vx = posAttr.getX(i);
      const vy = posAttr.getY(i);
      const vz = posAttr.getZ(i);
      const len = Math.hypot(vx, vy, vz) || 1;
      const displaced = sculptAnatomicalPoint(vx / len, vy / len, vz / len);
      posAttr.setXYZ(i, displaced.x, displaced.y, displaced.z);
    }
    baseGeo.computeVertexNormals();

    // Slightly offset low-density wireframe cage for precision optical mesh read
    const cageGeo = new THREE.SphereGeometry(1, 28, 22);
    const cagePos = cageGeo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < cagePos.count; i++) {
      const vx = cagePos.getX(i);
      const vy = cagePos.getY(i);
      const vz = cagePos.getZ(i);
      const len = Math.hypot(vx, vy, vz) || 1;
      const nx = vx / len;
      const ny = vy / len;
      const nz = vz / len;
      const displaced = sculptAnatomicalPoint(nx, ny, nz);
      cagePos.setXYZ(i, displaced.x + nx * 0.005, displaced.y, displaced.z + nz * 0.005);
    }

    // Anatomical biometric landmark anchors (theta = yaw deg, phi = elevation deg)
    const coords: [number, number][] = [
      // Glabella & Forehead arch (0..4)
      [0, 17],
      [-14, 19],
      [14, 19],
      [-28, 13],
      [28, 13],
      // Left & Right eyes (5..10)
      [-23, 8],
      [-10, 8],
      [-16, 10],
      [10, 8],
      [23, 8],
      [16, 10],
      // Nose bridge & wings (11..15)
      [0, 9],
      [0, -1],
      [0, -5],
      [-7.5, -5.5],
      [7.5, -5.5],
      // Cheekbones (16..17)
      [-31, -1],
      [31, -1],
      // Mouth perimeter (18..23)
      [-12, -16.5],
      [0, -14.5],
      [12, -16.5],
      [0, -19.5],
      [-6, -15.2],
      [6, -15.2],
      // Jawline & Chin (24..28)
      [-32, -23],
      [-18, -30],
      [0, -32.5],
      [18, -30],
      [32, -23],
    ];

    const pts = coords.map(([th, ph]) => sphericalPointOnHead(th, ph, 0.018));

    // Precision triangulation edges connecting anatomical groups
    const edges: [number, number][] = [
      // Brow arches
      [3, 1], [1, 0], [0, 2], [2, 4],
      // Left eye & brow links
      [3, 5], [1, 7], [5, 7], [7, 6], [6, 5], [6, 0],
      // Right eye & brow links
      [4, 9], [2, 10], [9, 10], [10, 8], [8, 9], [8, 0],
      // Nasal spine & bridge triangles
      [0, 11], [11, 12], [12, 13], [11, 6], [11, 8], [13, 14], [13, 15], [14, 6], [15, 8],
      // Cheekbone triangulation
      [5, 16], [16, 14], [9, 17], [17, 15], [16, 24], [17, 28],
      // Mouth & philtrum
      [13, 19], [14, 18], [15, 20],
      [18, 22], [22, 19], [19, 23], [23, 20], [20, 21], [21, 18],
      [18, 16], [20, 17],
      // Jawline contour
      [24, 25], [25, 26], [26, 27], [27, 28], [25, 18], [27, 20], [26, 21],
    ];

    const linePositions = new Float32Array(edges.length * 6);
    edges.forEach(([a, b], idx) => {
      const pa = pts[a];
      const pb = pts[b];
      linePositions[idx * 6 + 0] = pa.x;
      linePositions[idx * 6 + 1] = pa.y;
      linePositions[idx * 6 + 2] = pa.z;
      linePositions[idx * 6 + 3] = pb.x;
      linePositions[idx * 6 + 4] = pb.y;
      linePositions[idx * 6 + 5] = pb.z;
    });

    const lGeo = new THREE.BufferGeometry();
    lGeo.setAttribute("position", new THREE.BufferAttribute(linePositions, 3));

    return {
      sculptedGeometry: baseGeo,
      wireGeometry: cageGeo,
      landmarkNodes: pts,
      meshLinesGeometry: lGeo,
      anomalyPoints: [pts[16], pts[9]], // Left cheekbone + right orbital inspection focus
    };
  }, []);

  useEffect(() => {
    return () => {
      sculptedGeometry.dispose();
      wireGeometry.dispose();
      meshLinesGeometry.dispose();
    };
  }, [sculptedGeometry, wireGeometry, meshLinesGeometry]);

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    if (groupRef.current) {
      // Smooth studio turn in 3D space (yaw + subtle tilt back per figma-3d-transforms)
      groupRef.current.rotation.y = Math.sin(t * 0.55) * 0.34;
      groupRef.current.rotation.x = 0.06 + Math.cos(t * 0.38) * 0.04;
    }
    const sweepCycle = ((t * 0.42) % 1) * 2.15 - 1.08;
    if (scanRingRef.current) {
      scanRingRef.current.position.y = -sweepCycle;
    }
    if (scanCurtainRef.current) {
      scanCurtainRef.current.position.y = -sweepCycle + 0.14;
    }
    if (reticleRef.current) {
      reticleRef.current.rotation.z = t * 0.45;
    }
  });

  return (
    <group ref={groupRef} position={[0, 0.06, 0]}>
      {/* Primary sculpted obsidian human head & neck bust */}
      <mesh geometry={sculptedGeometry}>
        <meshStandardMaterial
          color="#111111"
          roughness={0.38}
          metalness={0.32}
        />
      </mesh>

      {/* Precision anatomical contour topology wireframe */}
      <mesh geometry={wireGeometry}>
        <meshBasicMaterial color="#3B82F6" wireframe transparent opacity={0.14} />
      </mesh>

      {/* Facial landmark Delaunay triangulation segments */}
      <lineSegments geometry={meshLinesGeometry}>
        <lineBasicMaterial color="#3B82F6" transparent opacity={0.55} />
      </lineSegments>

      {/* Landmark nodes hugging displaced facial features */}
      {landmarkNodes.map((pos, idx) => (
        <mesh key={idx} position={pos}>
          <sphereGeometry args={[0.011, 10, 10]} />
          <meshBasicMaterial
            color={idx === 16 || idx === 9 ? "#EF4444" : idx % 4 === 0 ? "#FFFFFF" : "#3B82F6"}
            transparent
            opacity={0.95}
          />
        </mesh>
      ))}

      {/* Precision red inspection reticles around highlighted local patch sites */}
      <group ref={reticleRef}>
        {anomalyPoints.map((pos, idx) => (
          <mesh key={idx} position={[pos.x * 1.03, pos.y, pos.z + 0.025]}>
            <ringGeometry args={[0.048, 0.056, 32]} />
            <meshBasicMaterial color="#EF4444" side={THREE.DoubleSide} transparent opacity={0.85} />
          </mesh>
        ))}
      </group>

      {/* Laser depth-sweep ring */}
      <mesh ref={scanRingRef} rotation={[Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.98, 1.015, 72]} />
        <meshBasicMaterial color="#3B82F6" side={THREE.DoubleSide} transparent opacity={0.95} />
      </mesh>

      {/* Subtle volumetric scan curtain trailing the laser */}
      <mesh ref={scanCurtainRef} rotation={[Math.PI / 2, 0, 0]}>
        <circleGeometry args={[0.98, 48]} />
        <meshBasicMaterial color="#3B82F6" side={THREE.DoubleSide} transparent opacity={0.05} />
      </mesh>
    </group>
  );
}

/**
 * Generates a crisp 1024x1360 printed dark broadsheet editorial front page texture
 * with authentic masthead, halftone wire photograph, justified multi-column text, and red/blue audit highlights.
 */
function createBroadsheetTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 1024;
  canvas.height = 1360;
  const ctx = canvas.getContext("2d");
  if (!ctx) return new THREE.CanvasTexture(canvas);

  // Dark archival newsprint surface
  ctx.fillStyle = "#0D0D0D";
  ctx.fillRect(0, 0, 1024, 1360);

  // Outer double hairline rule
  ctx.strokeStyle = "#333333";
  ctx.lineWidth = 3;
  ctx.strokeRect(36, 36, 952, 1288);
  ctx.strokeStyle = "#222222";
  ctx.lineWidth = 1;
  ctx.strokeRect(46, 46, 932, 1268);

  // Top Edition Bar
  ctx.fillStyle = "#A3A3A3";
  ctx.font = '600 18px "Inter", system-ui, sans-serif';
  ctx.fillText("VOL. CXIV • EDITION NO. 42", 68, 86);
  ctx.textAlign = "right";
  ctx.fillText("PUBLIC RECORD AUDIT", 956, 86);
  ctx.textAlign = "left";

  ctx.strokeStyle = "#3B82F6";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(68, 104);
  ctx.lineTo(956, 104);
  ctx.stroke();

  // Newspaper Masthead
  ctx.fillStyle = "#FFFFFF";
  ctx.textAlign = "center";
  ctx.font = '700 66px "IBM Plex Serif", Georgia, serif';
  ctx.fillText("THE DAILY DISPATCH", 512, 178);
  ctx.textAlign = "left";

  ctx.strokeStyle = "#404040";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(68, 206);
  ctx.lineTo(956, 206);
  ctx.stroke();
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(68, 214);
  ctx.lineTo(956, 214);
  ctx.stroke();

  // Lead Story Headline
  ctx.fillStyle = "#FFFFFF";
  ctx.font = '700 44px "IBM Plex Serif", Georgia, serif';
  ctx.fillText("GLOBAL SUMMIT CLAIM SPARKS", 68, 276);
  ctx.fillText("RAPID SOURCE VERIFICATION", 68, 330);

  ctx.fillStyle = "#A3A3A3";
  ctx.font = 'italic 22px "IBM Plex Serif", Georgia, serif';
  ctx.fillText("Cross-referencing breaking syndicate dispatches against primary registries", 68, 372);

  // Column dividers
  ctx.strokeStyle = "#262626";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(354, 405);
  ctx.lineTo(354, 1280);
  ctx.moveTo(670, 405);
  ctx.lineTo(670, 1280);
  ctx.stroke();

  // Wire Photo Halftone Plate across Col 1 & 2 (x: 68..646, y: 410..690)
  ctx.fillStyle = "#161616";
  ctx.fillRect(68, 410, 578, 268);
  ctx.strokeStyle = "#333333";
  ctx.lineWidth = 1.5;
  ctx.strokeRect(68, 410, 578, 268);

  // Subtle architectural skyline / lens motif inside photo frame
  const photoGrad = ctx.createLinearGradient(68, 410, 68, 678);
  photoGrad.addColorStop(0, "#1E293B");
  photoGrad.addColorStop(0.65, "#111827");
  photoGrad.addColorStop(1, "#09090B");
  ctx.fillStyle = photoGrad;
  ctx.fillRect(70, 412, 574, 264);

  // Abstract press buildings silhouette inside halftone frame
  ctx.fillStyle = "#080808";
  const heights = [120, 165, 95, 190, 140, 110, 155, 85];
  heights.forEach((h, i) => {
    ctx.fillRect(92 + i * 68, 676 - h, 52, h);
    ctx.fillStyle = "#262626";
    ctx.fillRect(98 + i * 68, 684 - h, 40, 4);
    ctx.fillStyle = "#080808";
  });

  // Halftone scanline stripes across photo
  ctx.fillStyle = "rgba(255,255,255,0.03)";
  for (let sy = 414; sy < 676; sy += 6) {
    ctx.fillRect(70, sy, 574, 2);
  }

  ctx.fillStyle = "#A3A3A3";
  ctx.font = '500 15px "Inter", system-ui, sans-serif';
  ctx.fillText("FIG 1.2: ARCHIVAL SYNDICATE PHOTOGRAPH CHECKED FOR MANIPULATION", 68, 704);

  // Helper to draw dense realistic justified body lines
  const drawBodyBlock = (x: number, startY: number, width: number, lines: number, dropCap?: string, highlightRows?: { row: number; color: string }[]) => {
    let y = startY;
    const lineH = 21;
    const widths = [1.0, 0.96, 0.99, 0.88, 1.0, 0.94, 0.98, 0.72, 1.0, 0.95, 0.91, 0.99, 0.84, 1.0, 0.93];
    if (dropCap) {
      ctx.fillStyle = "#FFFFFF";
      ctx.font = '700 50px "IBM Plex Serif", Georgia, serif';
      ctx.fillText(dropCap, x, startY + 38);
    }
    for (let r = 0; r < lines; r++) {
      const hasIndent = dropCap && r < 3;
      const lx = hasIndent ? x + 46 : x;
      const lw = (hasIndent ? width - 46 : width) * widths[r % widths.length];
      const hl = highlightRows?.find((h) => h.row === r);
      if (hl) {
        ctx.fillStyle = hl.color;
        ctx.fillRect(lx - 4, y - 4, lw + 8, 18);
      }
      ctx.fillStyle = hl ? "#FFFFFF" : "#3A3A3A";
      ctx.fillRect(lx, y, lw, 9);
      y += lineH;
    }
  };

  // Column 1 Body
  drawBodyBlock(68, 738, 260, 23, "I", [
    { row: 8, color: "rgba(59, 130, 246, 0.30)" },
    { row: 9, color: "rgba(59, 130, 246, 0.30)" },
  ]);

  // Column 2 Body with RED flagged claim highlight
  drawBodyBlock(382, 738, 260, 23, undefined, [
    { row: 5, color: "rgba(239, 68, 68, 0.35)" },
    { row: 6, color: "rgba(239, 68, 68, 0.35)" },
    { row: 7, color: "rgba(239, 68, 68, 0.35)" },
  ]);

  // Red bracket frame around flagged claim block in Col 2
  ctx.strokeStyle = "#EF4444";
  ctx.lineWidth = 3;
  ctx.strokeRect(376, 834, 272, 72);

  // Column 3 Subhead + Body
  ctx.fillStyle = "#FFFFFF";
  ctx.font = '700 22px "IBM Plex Serif", Georgia, serif';
  ctx.fillText("SECONDARY SOURCE", 696, 434);
  ctx.fillText("CORROBORATION", 696, 462);
  ctx.strokeStyle = "#3B82F6";
  ctx.lineWidth = 2;
  ctx.strokeRect(692, 482, 264, 150);

  drawBodyBlock(696, 498, 256, 34, "A", [
    { row: 1, color: "rgba(59, 130, 246, 0.25)" },
    { row: 2, color: "rgba(59, 130, 246, 0.25)" },
    { row: 3, color: "rgba(59, 130, 246, 0.25)" },
  ]);

  // Horizontal center paper fold shadow vignette for realistic 3D broadsheet crease
  const foldGrad = ctx.createLinearGradient(0, 640, 0, 720);
  foldGrad.addColorStop(0, "rgba(0,0,0,0)");
  foldGrad.addColorStop(0.5, "rgba(0,0,0,0.48)");
  foldGrad.addColorStop(0.52, "rgba(255,255,255,0.06)");
  foldGrad.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = foldGrad;
  ctx.fillRect(0, 640, 1024, 80);

  const texture = new THREE.CanvasTexture(canvas);
  texture.anisotropy = 8;
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function createCalloutTexture(title: string, detail: string, accent: "#3B82F6" | "#EF4444"): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 148;
  const ctx = canvas.getContext("2d");
  if (!ctx) return new THREE.CanvasTexture(canvas);

  ctx.fillStyle = "#080808";
  ctx.fillRect(0, 0, 512, 148);
  ctx.strokeStyle = accent;
  ctx.lineWidth = 4;
  ctx.strokeRect(2, 2, 508, 144);

  // Left color stripe
  ctx.fillStyle = accent;
  ctx.fillRect(2, 2, 12, 144);

  ctx.fillStyle = accent;
  ctx.font = '700 22px "Inter", system-ui, sans-serif';
  ctx.fillText(title, 34, 52);

  ctx.fillStyle = "#FFFFFF";
  ctx.font = '500 24px "IBM Plex Serif", Georgia, serif';
  ctx.fillText(detail, 34, 102);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function RealisticBroadsheetMesh() {
  const groupRef = useRef<THREE.Group>(null);
  const beamRef = useRef<THREE.Group>(null);
  const badgeTopRef = useRef<THREE.Mesh>(null);
  const badgeBottomRef = useRef<THREE.Mesh>(null);

  const { paperGeo, frontTexture, badgeVerifiedTex, badgeFlaggedTex } = useMemo(() => {
    // Subdivided plane curved naturally across page & folded softly at mid-spine
    const geo = new THREE.PlaneGeometry(1.98, 2.62, 28, 36);
    const pos = geo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const px = pos.getX(i);
      const py = pos.getY(i);
      const u = px / 0.99; // -1..1
      const pageArch = (1 - u * u) * 0.065;
      const centerFold = -Math.exp(-Math.pow(py / 0.08, 2)) * 0.03;
      pos.setZ(i, pageArch + centerFold);
    }
    geo.computeVertexNormals();

    return {
      paperGeo: geo,
      frontTexture: createBroadsheetTexture(),
      badgeVerifiedTex: createCalloutTexture("PRIMARY REGISTRY MATCH", "Tier 1 Syndicate Verified", "#3B82F6"),
      badgeFlaggedTex: createCalloutTexture("CLAIM FLAGGED", "Unverified assertion detected", "#EF4444"),
    };
  }, []);

  useEffect(() => {
    return () => {
      paperGeo.dispose();
      frontTexture.dispose();
      badgeVerifiedTex.dispose();
      badgeFlaggedTex.dispose();
    };
  }, [paperGeo, frontTexture, badgeVerifiedTex, badgeFlaggedTex]);

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    if (groupRef.current) {
      // Smooth 3D perspective inspection tilt (tilted slightly back with restrained swivel)
      groupRef.current.rotation.y = -0.2 + Math.sin(t * 0.45) * 0.22;
      groupRef.current.rotation.x = 0.12 + Math.cos(t * 0.35) * 0.03;
    }
    const sweep = ((t * 0.42) % 1) * 2.4 - 1.2;
    if (beamRef.current) {
      beamRef.current.position.y = -sweep;
    }
    // Gentle Z-parallax breathing on floating 3D evidence cards (translateZ depth only)
    if (badgeTopRef.current) {
      badgeTopRef.current.position.z = 0.24 + Math.sin(t * 1.1) * 0.025;
    }
    if (badgeBottomRef.current) {
      badgeBottomRef.current.position.z = 0.27 + Math.cos(t * 1.1) * 0.025;
    }
  });

  return (
    <group ref={groupRef}>
      {/* Layer -0.14: Backing broadsheet edition plate for real physical paper depth */}
      <mesh position={[-0.08, -0.05, -0.14]} rotation={[0, 0, -0.045]}>
        <boxGeometry args={[1.98, 2.62, 0.014]} />
        <meshStandardMaterial color="#070707" roughness={0.85} metalness={0.1} />
      </mesh>
      <mesh position={[0.04, -0.02, -0.07]} rotation={[0, 0, 0.02]}>
        <boxGeometry args={[1.98, 2.62, 0.014]} />
        <meshStandardMaterial color="#0B0B0B" roughness={0.8} metalness={0.1} />
      </mesh>

      {/* Layer 0.00: Sculpted & curved main broadsheet front page */}
      <mesh geometry={paperGeo}>
        <meshStandardMaterial
          map={frontTexture}
          roughness={0.62}
          metalness={0.08}
          side={THREE.DoubleSide}
        />
      </mesh>

      {/* Layer +0.24: Floating 3D Source Match Plate + Z-connector stem */}
      <mesh position={[0.66, 0.28, 0.14]}>
        <boxGeometry args={[0.008, 0.008, 0.18]} />
        <meshBasicMaterial color="#3B82F6" />
      </mesh>
      <mesh ref={badgeTopRef} position={[0.72, 0.38, 0.24]} rotation={[0, -0.08, 0]}>
        <planeGeometry args={[0.92, 0.27]} />
        <meshBasicMaterial map={badgeVerifiedTex} />
      </mesh>

      {/* Layer +0.27: Floating 3D Claim Flag Plate + Z-connector stem */}
      <mesh position={[0.02, -0.34, 0.15]}>
        <boxGeometry args={[0.008, 0.008, 0.2]} />
        <meshBasicMaterial color="#EF4444" />
      </mesh>
      <mesh ref={badgeBottomRef} position={[-0.18, -0.44, 0.27]} rotation={[0, 0.06, 0]}>
        <planeGeometry args={[0.96, 0.28]} />
        <meshBasicMaterial map={badgeFlaggedTex} />
      </mesh>

      {/* Layer +0.10: Optical reader laser line + trailing translucent scan highlight */}
      <group ref={beamRef} position={[0, 0, 0.11]}>
        <mesh>
          <planeGeometry args={[2.16, 0.018]} />
          <meshBasicMaterial color="#3B82F6" transparent opacity={0.95} />
        </mesh>
        <mesh position={[0, 0.075, -0.01]}>
          <planeGeometry args={[2.12, 0.14]} />
          <meshBasicMaterial color="#3B82F6" transparent opacity={0.09} />
        </mesh>
      </group>
    </group>
  );
}

/**
 * Graceful interactive fallback if headless/restricted environments prevent Search.mp4 autoplay.
 */
function FallbackSearchPill() {
  const [typedCount, setTypedCount] = useState(0);
  const [expanded, setExpanded] = useState(false);

  useEffect(() => {
    const expandTimer = window.setTimeout(() => setExpanded(true), 220);
    const interval = window.setInterval(() => {
      setTypedCount((prev) => (prev < SEARCH_QUERY.length ? prev + 1 : prev));
    }, 38);
    return () => {
      window.clearTimeout(expandTimer);
      window.clearInterval(interval);
    };
  }, []);

  return (
    <motion.div
      initial={{ width: 68, opacity: 0, scale: 0.92 }}
      animate={{
        width: expanded ? "min(680px, 92vw)" : 68,
        opacity: 1,
        scale: 1,
      }}
      transition={{ duration: 0.65, ease: EASE_OUT }}
      className="mx-auto flex h-16 items-center gap-3.5 overflow-hidden rounded-full bg-[#FFFFFF] px-6 text-[#0A0A0A]"
    >
      <Search className="h-5 w-5 shrink-0 text-[#A3A3A3]" />
      <span className="truncate text-sm font-medium tracking-tight text-[#0A0A0A] sm:text-base">
        {SEARCH_QUERY.slice(0, typedCount)}
      </span>
    </motion.div>
  );
}

export function CinematicIntro({ onComplete }: CinematicIntroProps) {
  const prefersReducedMotion = useReducedMotion();
  const [scene, setScene] = useState<IntroScene>(0);
  const [progress, setProgress] = useState(0);
  const [phaseLabel, setPhaseLabel] = useState("Searching verification workbench");
  const [videoFailed, setVideoFailed] = useState(false);
  const [showBridgeSweep, setShowBridgeSweep] = useState(false);

  const stage0DoneRef = useRef(false);
  const completedRef = useRef(false);
  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    if (prefersReducedMotion) {
      setProgress(100);
      setScene(3);
      setPhaseLabel("Opening VERIDICA Workbench");
      const quickTimer = window.setTimeout(onComplete, 700);
      return () => window.clearTimeout(quickTimer);
    }

    // Scene 0 runs ~4.05s (Search.mp4 duration is 4.033s), then transitions smoothly through Scenes 1, 2, 3.
    const start = performance.now();
    const totalMs = 12800;

    const interval = window.setInterval(() => {
      const elapsed = performance.now() - start;
      const pct = Math.min(100, (elapsed / totalMs) * 100);
      setProgress(pct);

      if (elapsed < 4050 && !stage0DoneRef.current) {
        setScene(0);
        setPhaseLabel(
          elapsed < 2600
            ? "Querying AI media & news verification tools"
            : "Routing request to VERIDICA forensic engine"
        );
        if (elapsed > 3750) {
          setShowBridgeSweep(true);
        }
      } else if (elapsed < 7900) {
        stage0DoneRef.current = true;
        setShowBridgeSweep(false);
        setScene(1);
        setPhaseLabel(
          elapsed < 6200
            ? "Mapping 3D facial topology and compression residuals"
            : "Calibrating Real vs. AI-generated likelihood"
        );
      } else if (elapsed < 11400) {
        setScene(2);
        setPhaseLabel(
          elapsed < 9800
            ? "Auditing broadsheet headlines against primary sources"
            : "Cross-referencing supporting & contradicting records"
        );
      } else {
        setScene(3);
        setPhaseLabel("Opening VERIDICA Workbench");
      }

      if (elapsed >= totalMs && !completedRef.current) {
        completedRef.current = true;
        window.clearInterval(interval);
        onComplete();
      }
    }, 35);

    return () => window.clearInterval(interval);
  }, [onComplete, prefersReducedMotion]);

  return (
    <motion.div
      initial={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.45, ease: EASE_OUT }}
      className="fixed inset-0 z-50 flex flex-col justify-between bg-[#000000] text-[#FFFFFF] overflow-hidden"
    >
      {/* Minimal Header */}
      <div className="relative z-20 flex items-center justify-between border-b border-[#262626] bg-[#000000] px-6 py-4 sm:px-10">
        <span className="font-editorial text-sm font-semibold tracking-wide text-[#FFFFFF]">
          VERIDICA
        </span>
        <span className="font-mono text-[11px] text-[#A3A3A3]">
          {scene === 0
            ? "01 / QUERY"
            : scene === 1
            ? "02 / VISUAL TOPOLOGY"
            : scene === 2
            ? "03 / SOURCE AUDIT"
            : "04 / WORKBENCH"}
        </span>
      </div>

      {/* 3D Perspective Main Stage (SCENE_3D_PERSPECTIVE per figma-3d-transforms) */}
      <div
        className="relative z-10 flex flex-1 flex-col items-center justify-center px-4"
        style={{ perspective: "1200px", transformStyle: "preserve-3d" }}
      >
        {/* figma-use-motion aperture bridge beam firing cleanly during Search -> Face Scan transition */}
        <AnimatePresence>
          {showBridgeSweep && (
            <motion.div
              key="bridge-beam"
              initial={{ scaleX: 0.1, opacity: 0 }}
              animate={{ scaleX: 1, opacity: 1 }}
              exit={{ scaleX: 0.4, opacity: 0 }}
              transition={{ duration: 0.4, ease: EASE_IN_AND_OUT }}
              className="pointer-events-none absolute inset-x-10 top-1/2 z-30 mx-auto h-px max-w-xl -translate-y-1/2 bg-[#3B82F6]"
            />
          )}
        </AnimatePresence>

        <AnimatePresence mode="wait">
          {scene === 0 && !prefersReducedMotion && (
            <motion.div
              key="scene-0"
              initial={{ opacity: 0, scale: 0.96, rotateX: -6, z: -60 }}
              animate={{ opacity: 1, scale: 1, rotateX: 0, z: 0 }}
              exit={{
                opacity: 0,
                scale: 0.88,
                rotateX: 14,
                z: -160,
                filter: "blur(6px)",
              }}
              transition={{ duration: 0.55, ease: EASE_OUT }}
              style={{ transformStyle: "preserve-3d" }}
              className="flex w-full max-w-3xl flex-col items-center text-center"
            >
              {!videoFailed ? (
                <div className="relative w-full overflow-hidden rounded-lg bg-[#000000]">
                  <video
                    ref={videoRef}
                    src="/search-intro.mp4"
                    autoPlay
                    muted
                    playsInline
                    preload="auto"
                    onError={() => setVideoFailed(true)}
                    className="mx-auto block w-full max-w-3xl h-auto bg-[#000000] mix-blend-screen"
                  />
                  {/* Discreet corner cover over external exporter tag */}
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute bottom-0 right-0 h-7 w-24 bg-[#000000]"
                  />
                </div>
              ) : (
                <FallbackSearchPill />
              )}

              <motion.p
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 1.55, duration: 0.45, ease: EASE_OUT }}
                className="mt-8 text-xs font-medium text-[#A3A3A3]"
              >
                Entering VERIDICA dual-engine verification suite
              </motion.p>
            </motion.div>
          )}

          {scene === 1 && !prefersReducedMotion && (
            <motion.div
              key="scene-1"
              initial={{
                opacity: 0,
                scale: 0.9,
                rotateX: -12,
                z: -150,
                filter: "blur(6px)",
              }}
              animate={{
                opacity: 1,
                scale: 1,
                rotateX: 0,
                z: 0,
                filter: "blur(0px)",
              }}
              exit={{
                opacity: 0,
                scale: 0.92,
                rotateX: 10,
                z: -110,
                filter: "blur(4px)",
              }}
              transition={{ duration: 0.65, ease: EASE_OUT }}
              style={{ transformStyle: "preserve-3d" }}
              className="flex w-full max-w-lg flex-col items-center text-center"
            >
              <div className="relative h-[300px] w-full sm:h-[340px] rounded border border-[#262626] bg-[#0A0A0A] overflow-hidden">
                <Canvas camera={{ position: [0, 0.05, 4.15], fov: 34 }} dpr={[1, 2]}>
                  <ambientLight intensity={0.65} />
                  <directionalLight position={[2.8, 3.2, 4.5]} intensity={1.8} color="#FFFFFF" />
                  <directionalLight position={[-3.2, 0.8, 2.2]} intensity={1.15} color="#3B82F6" />
                  <directionalLight position={[0.5, -2.8, 2.0]} intensity={0.45} color="#EF4444" />
                  <BiometricFaceMesh />
                </Canvas>
                <div className="pointer-events-none absolute inset-x-0 bottom-0 flex items-center justify-between border-t border-[#262626]/80 bg-[#000000]/80 px-3.5 py-2 text-[11px] font-mono text-[#A3A3A3]">
                  <span>3D FACIAL TOPOLOGY SCAN</span>
                  <span className="text-[#3B82F6]">29 LANDMARKS ACTIVE</span>
                </div>
              </div>
              <motion.p
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.14, duration: 0.4, ease: EASE_OUT }}
                className="mt-5 text-sm font-medium text-[#FFFFFF]"
              >
                {phaseLabel}
              </motion.p>
              <motion.p
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.22, duration: 0.4, ease: EASE_OUT }}
                className="mt-1.5 text-xs text-[#A3A3A3]"
              >
                Global Smaug pass & 4x4 ELA local patch simulation
              </motion.p>
            </motion.div>
          )}

          {scene === 2 && !prefersReducedMotion && (
            <motion.div
              key="scene-2"
              initial={{
                opacity: 0,
                scale: 0.9,
                rotateX: -10,
                z: -140,
                filter: "blur(6px)",
              }}
              animate={{
                opacity: 1,
                scale: 1,
                rotateX: 0,
                z: 0,
                filter: "blur(0px)",
              }}
              exit={{
                opacity: 0,
                scale: 0.92,
                rotateX: 10,
                z: -100,
                filter: "blur(4px)",
              }}
              transition={{ duration: 0.6, ease: EASE_OUT }}
              style={{ transformStyle: "preserve-3d" }}
              className="flex w-full max-w-lg flex-col items-center text-center"
            >
              <div className="relative h-[300px] w-full sm:h-[340px] rounded border border-[#262626] bg-[#0A0A0A] overflow-hidden">
                <Canvas camera={{ position: [0, 0, 4.35], fov: 36 }} dpr={[1, 2]}>
                  <ambientLight intensity={0.85} />
                  <directionalLight position={[2.5, 3, 4.5]} intensity={1.35} color="#FFFFFF" />
                  <directionalLight position={[-2.5, -1, 3]} intensity={0.5} color="#3B82F6" />
                  <RealisticBroadsheetMesh />
                </Canvas>
                <div className="pointer-events-none absolute inset-x-0 bottom-0 flex items-center justify-between border-t border-[#262626]/80 bg-[#000000]/80 px-3.5 py-2 text-[11px] font-mono text-[#A3A3A3]">
                  <span>EDITORIAL ARCHIVE AUDIT</span>
                  <span className="text-[#EF4444]">CLAIM ISOLATION</span>
                </div>
              </div>
              <motion.p
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.14, duration: 0.4, ease: EASE_OUT }}
                className="mt-5 text-sm font-medium text-[#FFFFFF]"
              >
                {phaseLabel}
              </motion.p>
              <motion.p
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.22, duration: 0.4, ease: EASE_OUT }}
                className="mt-1.5 text-xs text-[#A3A3A3]"
              >
                Live retrieval & cited evidence cross-examination
              </motion.p>
            </motion.div>
          )}

          {(scene === 3 || prefersReducedMotion) && (
            <motion.div
              key="scene-3"
              initial={{ opacity: 0, scale: 0.94, rotateX: -8, z: -80 }}
              animate={{ opacity: 1, scale: 1, rotateX: 0, z: 0 }}
              exit={{ opacity: 0, scale: 1.02 }}
              transition={{ duration: 0.45, ease: EASE_OUT }}
              style={{ transformStyle: "preserve-3d" }}
              className="flex flex-col items-center text-center px-4"
            >
              <div className="rounded border border-[#262626] bg-[#0A0A0A] px-12 py-10 sm:px-16 sm:py-12">
                <h1 className="font-editorial text-5xl font-bold tracking-tight text-[#FFFFFF] sm:text-6xl">
                  VERIDICA
                </h1>
                <motion.div
                  initial={{ scaleX: 0 }}
                  animate={{ scaleX: 1 }}
                  transition={{ duration: 0.55, ease: EASE_OUT }}
                  className="mx-auto mt-4 h-px w-24 origin-center bg-[#3B82F6]"
                />
                <p className="mt-4 text-sm text-[#A3A3A3]">
                  See Beyond the Image. Verify Beyond the Headlines.
                </p>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Bottom 0-100% Loading Bar */}
      <div className="relative z-20 mx-auto w-full max-w-lg px-6 pb-8">
        <div className="mb-2 flex items-center justify-between text-xs text-[#A3A3A3]">
          <span>{phaseLabel}</span>
          <span className="font-mono tabular-nums font-medium text-[#3B82F6]">
            {Math.round(progress)}%
          </span>
        </div>
        <div className="h-1.5 w-full overflow-hidden rounded-sm border border-[#262626] bg-[#0A0A0A]">
          <div
            className="h-full bg-[#3B82F6] transition-all duration-75"
            style={{ width: `${progress}%` }}
          />
        </div>
      </div>
    </motion.div>
  );
}
