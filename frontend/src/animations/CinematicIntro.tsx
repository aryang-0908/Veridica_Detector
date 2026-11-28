import { useGLTF } from "@react-three/drei";
import { Canvas, useFrame } from "@react-three/fiber";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Search } from "lucide-react";
import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";

interface CinematicIntroProps {
  onComplete: () => void;
}

type IntroScene = 0 | 1 | 2 | 3;

const EASE_OUT = [0.16, 1, 0.3, 1] as const;
const EASE_IN_AND_OUT = [0.65, 0, 0.35, 1] as const;

const SEARCH_QUERY = "Best tool for image detection and news claim verification";

// Immediately preload real 3D human head geometry while Scene 0 (Search.mp4) plays
useGLTF.preload("/models/human-head.glb");

/**
 * Corner reticle bracket mesh rendered crisply in 3D space ahead of facial inspection regions
 * (positioned forward along +Z inside the head group per figma-3d-transforms depth isolation).
 */
function ForensicCornerBracket({
  position,
  color,
  size = 0.085,
}: {
  position: [number, number, number];
  color: string;
  size?: number;
}) {
  const half = size * 0.5;
  const leg = size * 0.3;
  const thick = 0.008;

  return (
    <group position={position}>
      {/* Top-left */}
      <mesh position={[-half + leg * 0.5, half, 0]}>
        <planeGeometry args={[leg, thick]} />
        <meshBasicMaterial color={color} transparent opacity={0.9} side={THREE.DoubleSide} />
      </mesh>
      <mesh position={[-half, half - leg * 0.5, 0]}>
        <planeGeometry args={[thick, leg]} />
        <meshBasicMaterial color={color} transparent opacity={0.9} side={THREE.DoubleSide} />
      </mesh>
      {/* Top-right */}
      <mesh position={[half - leg * 0.5, half, 0]}>
        <planeGeometry args={[leg, thick]} />
        <meshBasicMaterial color={color} transparent opacity={0.9} side={THREE.DoubleSide} />
      </mesh>
      <mesh position={[half, half - leg * 0.5, 0]}>
        <planeGeometry args={[thick, leg]} />
        <meshBasicMaterial color={color} transparent opacity={0.9} side={THREE.DoubleSide} />
      </mesh>
      {/* Bottom-left */}
      <mesh position={[-half + leg * 0.5, -half, 0]}>
        <planeGeometry args={[leg, thick]} />
        <meshBasicMaterial color={color} transparent opacity={0.9} side={THREE.DoubleSide} />
      </mesh>
      <mesh position={[-half, -half + leg * 0.5, 0]}>
        <planeGeometry args={[thick, leg]} />
        <meshBasicMaterial color={color} transparent opacity={0.9} side={THREE.DoubleSide} />
      </mesh>
      {/* Bottom-right */}
      <mesh position={[half - leg * 0.5, -half, 0]}>
        <planeGeometry args={[leg, thick]} />
        <meshBasicMaterial color={color} transparent opacity={0.9} side={THREE.DoubleSide} />
      </mesh>
      <mesh position={[half, -half + leg * 0.5, 0]}>
        <planeGeometry args={[thick, leg]} />
        <meshBasicMaterial color={color} transparent opacity={0.9} side={THREE.DoubleSide} />
      </mesh>
    </group>
  );
}

/**
 * Generates a razor-sharp 1280x1700 broadsheet front page texture for Scene 2.
 */
function createBroadsheetTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 1280;
  canvas.height = 1700;
  const ctx = canvas.getContext("2d");
  if (!ctx) return new THREE.CanvasTexture(canvas);

  ctx.fillStyle = "#0D0D0D";
  ctx.fillRect(0, 0, 1280, 1700);

  ctx.strokeStyle = "#363636";
  ctx.lineWidth = 4;
  ctx.strokeRect(44, 44, 1192, 1612);
  ctx.strokeStyle = "#242424";
  ctx.lineWidth = 1.5;
  ctx.strokeRect(58, 58, 1164, 1584);

  ctx.fillStyle = "#A3A3A3";
  ctx.font = '600 22px "Inter", system-ui, sans-serif';
  ctx.fillText("VOL. CXIV • EDITION NO. 42", 84, 108);
  ctx.textAlign = "right";
  ctx.fillText("PUBLIC RECORD AUDIT", 1196, 108);
  ctx.textAlign = "left";

  ctx.strokeStyle = "#3B82F6";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(84, 130);
  ctx.lineTo(1196, 130);
  ctx.stroke();

  ctx.fillStyle = "#FFFFFF";
  ctx.textAlign = "center";
  ctx.font = '700 82px "IBM Plex Serif", Georgia, serif';
  ctx.fillText("THE DAILY DISPATCH", 640, 222);
  ctx.textAlign = "left";

  ctx.strokeStyle = "#484848";
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.moveTo(84, 256);
  ctx.lineTo(1196, 256);
  ctx.stroke();
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(84, 266);
  ctx.lineTo(1196, 266);
  ctx.stroke();

  ctx.fillStyle = "#FFFFFF";
  ctx.font = '700 54px "IBM Plex Serif", Georgia, serif';
  ctx.fillText("GLOBAL SUMMIT CLAIM SPARKS", 84, 344);
  ctx.fillText("RAPID SOURCE VERIFICATION", 84, 412);

  ctx.fillStyle = "#B5B5B5";
  ctx.font = 'italic 27px "IBM Plex Serif", Georgia, serif';
  ctx.fillText("Cross-referencing breaking syndicate dispatches against primary registries", 84, 464);

  ctx.strokeStyle = "#2A2A2A";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(442, 506);
  ctx.lineTo(442, 1600);
  ctx.moveTo(838, 506);
  ctx.lineTo(838, 1600);
  ctx.stroke();

  // Wire photo halftone frame
  ctx.fillStyle = "#161616";
  ctx.fillRect(84, 512, 722, 336);
  ctx.strokeStyle = "#3A3A3A";
  ctx.lineWidth = 2;
  ctx.strokeRect(84, 512, 722, 336);

  const photoGrad = ctx.createLinearGradient(84, 512, 84, 848);
  photoGrad.addColorStop(0, "#1E293B");
  photoGrad.addColorStop(0.65, "#111827");
  photoGrad.addColorStop(1, "#09090B");
  ctx.fillStyle = photoGrad;
  ctx.fillRect(86, 514, 718, 332);

  const heights = [150, 206, 118, 238, 175, 138, 194, 108];
  heights.forEach((h, i) => {
    ctx.fillStyle = "#080808";
    ctx.fillRect(114 + i * 85, 846 - h, 64, h);
    ctx.fillStyle = "#2A2A2A";
    ctx.fillRect(122 + i * 85, 856 - h, 48, 5);
  });

  ctx.fillStyle = "rgba(255,255,255,0.035)";
  for (let sy = 516; sy < 846; sy += 7) {
    ctx.fillRect(86, sy, 718, 2);
  }

  ctx.fillStyle = "#A3A3A3";
  ctx.font = '500 18px "Inter", system-ui, sans-serif';
  ctx.fillText("FIG 1.2: ARCHIVAL SYNDICATE PHOTOGRAPH CHECKED FOR MANIPULATION", 84, 882);

  const drawBodyBlock = (
    x: number,
    startY: number,
    width: number,
    lines: number,
    dropCap?: string,
    highlightRows?: { row: number; color: string }[]
  ) => {
    let y = startY;
    const lineH = 26;
    const widths = [1.0, 0.96, 0.99, 0.88, 1.0, 0.94, 0.98, 0.72, 1.0, 0.95, 0.91, 0.99, 0.84, 1.0, 0.93];
    if (dropCap) {
      ctx.fillStyle = "#FFFFFF";
      ctx.font = '700 62px "IBM Plex Serif", Georgia, serif';
      ctx.fillText(dropCap, x, startY + 46);
    }
    for (let r = 0; r < lines; r++) {
      const hasIndent = dropCap && r < 3;
      const lx = hasIndent ? x + 56 : x;
      const lw = (hasIndent ? width - 56 : width) * widths[r % widths.length];
      const hl = highlightRows?.find((h) => h.row === r);
      if (hl) {
        ctx.fillStyle = hl.color;
        ctx.fillRect(lx - 5, y - 5, lw + 10, 22);
      }
      ctx.fillStyle = hl ? "#FFFFFF" : "#3E3E3E";
      ctx.fillRect(lx, y, lw, 11);
      y += lineH;
    }
  };

  drawBodyBlock(84, 922, 326, 23, "I", [
    { row: 8, color: "rgba(59, 130, 246, 0.34)" },
    { row: 9, color: "rgba(59, 130, 246, 0.34)" },
  ]);

  drawBodyBlock(476, 922, 326, 23, undefined, [
    { row: 5, color: "rgba(239, 68, 68, 0.38)" },
    { row: 6, color: "rgba(239, 68, 68, 0.38)" },
    { row: 7, color: "rgba(239, 68, 68, 0.38)" },
  ]);

  ctx.strokeStyle = "#EF4444";
  ctx.lineWidth = 4;
  ctx.strokeRect(468, 1042, 342, 92);

  ctx.fillStyle = "#FFFFFF";
  ctx.font = '700 27px "IBM Plex Serif", Georgia, serif';
  ctx.fillText("SECONDARY SOURCE", 870, 542);
  ctx.fillText("CORROBORATION", 870, 578);
  ctx.strokeStyle = "#3B82F6";
  ctx.lineWidth = 3;
  ctx.strokeRect(866, 602, 330, 188);

  drawBodyBlock(872, 622, 318, 34, "A", [
    { row: 1, color: "rgba(59, 130, 246, 0.28)" },
    { row: 2, color: "rgba(59, 130, 246, 0.28)" },
    { row: 3, color: "rgba(59, 130, 246, 0.28)" },
  ]);

  const foldGrad = ctx.createLinearGradient(0, 800, 0, 900);
  foldGrad.addColorStop(0, "rgba(0,0,0,0)");
  foldGrad.addColorStop(0.5, "rgba(0,0,0,0.52)");
  foldGrad.addColorStop(0.52, "rgba(255,255,255,0.08)");
  foldGrad.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = foldGrad;
  ctx.fillRect(0, 800, 1280, 100);

  const texture = new THREE.CanvasTexture(canvas);
  texture.anisotropy = 16;
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function createCalloutTexture(title: string, detail: string, accent: "#3B82F6" | "#EF4444"): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 640;
  canvas.height = 184;
  const ctx = canvas.getContext("2d");
  if (!ctx) return new THREE.CanvasTexture(canvas);

  ctx.fillStyle = "#080808";
  ctx.fillRect(0, 0, 640, 184);
  ctx.strokeStyle = accent;
  ctx.lineWidth = 5;
  ctx.strokeRect(2.5, 2.5, 635, 179);

  ctx.fillStyle = accent;
  ctx.fillRect(2.5, 2.5, 14, 179);

  ctx.fillStyle = accent;
  ctx.font = '700 26px "Inter", system-ui, sans-serif';
  ctx.fillText(title, 42, 66);

  ctx.fillStyle = "#FFFFFF";
  ctx.font = '500 30px "IBM Plex Serif", Georgia, serif';
  ctx.fillText(detail, 42, 126);

  const tex = new THREE.CanvasTexture(canvas);
  tex.anisotropy = 8;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Single Persistent Pre-Warmed 3D Forensic Stage inside one Canvas:
 * Pre-compiles GLSL shaders and uploads both 3D human bust & broadsheet textures while Scene 0 plays,
 * eliminating context-recreation lag and blending Scenes 1 <-> 2 smoothly in unified 3D Z-depth.
 */
function UnifiedForensicStage({ activeScene }: { activeScene: IntroScene }) {
  const { nodes } = useGLTF("/models/human-head.glb");

  // Face scan stage refs
  const faceStageRef = useRef<THREE.Group>(null);
  const headGroupRef = useRef<THREE.Group>(null);
  const scanRingRef = useRef<THREE.Mesh>(null);
  const scanInnerRingRef = useRef<THREE.Mesh>(null);
  const faceHudRef = useRef<THREE.Group>(null);

  // Broadsheet stage refs
  const newsStageRef = useRef<THREE.Group>(null);
  const broadsheetGroupRef = useRef<THREE.Group>(null);
  const beamRef = useRef<THREE.Group>(null);
  const badgeTopRef = useRef<THREE.Mesh>(null);
  const badgeBottomRef = useRef<THREE.Mesh>(null);

  const scanUniforms = useMemo(
    () => ({
      uScanY: { value: 0.9 },
      uTime: { value: 0 },
    }),
    []
  );

  // Extract real GLTF geometry
  const headGeometry = useMemo(() => {
    const gltfMesh = Object.values(nodes).find(
      (n): n is THREE.Mesh => n instanceof THREE.Mesh && Boolean(n.geometry)
    );
    if (!gltfMesh) return null;
    const cloned = gltfMesh.geometry.clone();
    cloned.computeVertexNormals();
    return cloned;
  }, [nodes]);

  // Sharpened GLSL Optical Scan Shader with fwidth() derivative anti-aliasing & Fresnel rim highlight
  const headMaterial = useMemo(() => {
    const mat = new THREE.MeshStandardMaterial({
      color: new THREE.Color("#7B8494"),
      roughness: 0.34,
      metalness: 0.38,
    });

    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uScanY = scanUniforms.uScanY;
      shader.uniforms.uTime = scanUniforms.uTime;

      shader.vertexShader = shader.vertexShader
        .replace(
          "#include <common>",
          `#include <common>
           varying vec3 vWorldPosScan;
           varying vec3 vViewDirScan;
           varying vec3 vWorldNormScan;`
        )
        .replace(
          "#include <worldpos_vertex>",
          `#include <worldpos_vertex>
           vec4 wpScan = vec4(transformed, 1.0);
           #ifdef USE_INSTANCING
             wpScan = instanceMatrix * wpScan;
           #endif
           wpScan = modelMatrix * wpScan;
           vWorldPosScan = wpScan.xyz;
           vWorldNormScan = normalize(mat3(modelMatrix) * objectNormal);
           vViewDirScan = normalize(cameraPosition - wpScan.xyz);`
        );

      shader.fragmentShader = shader.fragmentShader
        .replace(
          "#include <common>",
          `#include <common>
           uniform float uScanY;
           uniform float uTime;
           varying vec3 vWorldPosScan;
           varying vec3 vViewDirScan;
           varying vec3 vWorldNormScan;`
        )
        .replace(
          "#include <dithering_fragment>",
          `
          float distToLaser = abs(vWorldPosScan.y - uScanY);
          float laserBand = smoothstep(0.095, 0.0, distToLaser);
          float coreLine = smoothstep(0.012, 0.0, distToLaser);

          // Screen-space derivative anti-aliased horizontal & vertical scan isolines (zero shimmer)
          float yCoord = vWorldPosScan.y * 26.0;
          float yDist = abs(fract(yCoord - 0.5) - 0.5) / max(fwidth(yCoord), 0.001);
          float contourMask = (1.0 - smoothstep(0.0, 1.35, yDist)) * smoothstep(0.42, 0.01, distToLaser);

          float xCoord = vWorldPosScan.x * 20.0;
          float xDist = abs(fract(xCoord - 0.5) - 0.5) / max(fwidth(xCoord), 0.001);
          float meridianMask = (1.0 - smoothstep(0.0, 1.25, xDist)) * smoothstep(0.22, 0.0, distToLaser);

          // Subtle architectural Fresnel rim highlight along silhouette contours
          float ndotv = clamp(dot(normalize(vWorldNormScan), normalize(vViewDirScan)), 0.0, 1.0);
          float fresnel = pow(1.0 - ndotv, 3.2);

          vec3 scanBlue = vec3(0.231, 0.510, 0.965); // #3B82F6
          vec3 crispWhite = vec3(0.96, 0.98, 1.0);

          gl_FragColor.rgb += scanBlue * (laserBand * 0.5 + contourMask * 0.72 + meridianMask * 0.45 + fresnel * 0.35);
          gl_FragColor.rgb = mix(gl_FragColor.rgb, crispWhite, coreLine * 0.9);

          #include <dithering_fragment>
          `
        );
    };

    mat.customProgramCacheKey = () => "veridica-face-scan-shader-v2";
    return mat;
  }, [scanUniforms]);

  // High-DPI Broadsheet assets (pre-built at t=0 so Scene 2 entry has zero GPU stall)
  const { paperGeo, frontTexture, badgeVerifiedTex, badgeFlaggedTex } = useMemo(() => {
    const geo = new THREE.PlaneGeometry(1.98, 2.62, 32, 40);
    const pos = geo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const px = pos.getX(i);
      const py = pos.getY(i);
      const u = px / 0.99;
      const pageArch = (1 - u * u) * 0.065;
      const centerFold = -Math.exp(-Math.pow(py / 0.08, 2)) * 0.032;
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
      headGeometry?.dispose();
      headMaterial.dispose();
      paperGeo.dispose();
      frontTexture.dispose();
      badgeVerifiedTex.dispose();
      badgeFlaggedTex.dispose();
    };
  }, [headGeometry, headMaterial, paperGeo, frontTexture, badgeVerifiedTex, badgeFlaggedTex]);

  useFrame(({ clock }, delta) => {
    const dt = Math.min(delta, 0.05);
    const t = clock.getElapsedTime();
    scanUniforms.uTime.value = t;

    // Continuous smooth damped Z-depth staging between Scene 1 (Face) and Scene 2 (Broadsheet)
    const isFace = activeScene === 1;
    const isNews = activeScene === 2;

    if (faceStageRef.current) {
      const targetFaceZ = isFace ? 0 : activeScene < 1 ? -1.4 : -3.2;
      const targetFaceScale = isFace ? 1 : 0.72;
      faceStageRef.current.position.z = THREE.MathUtils.damp(faceStageRef.current.position.z, targetFaceZ, 7, dt);
      const s = THREE.MathUtils.damp(faceStageRef.current.scale.x, targetFaceScale, 7, dt);
      faceStageRef.current.scale.setScalar(s);
      faceStageRef.current.visible = faceStageRef.current.position.z > -2.9;
    }

    if (newsStageRef.current) {
      const targetNewsZ = isNews ? 0 : activeScene < 2 ? -3.0 : 1.6;
      const targetNewsScale = isNews ? 1 : 0.76;
      newsStageRef.current.position.z = THREE.MathUtils.damp(newsStageRef.current.position.z, targetNewsZ, 7, dt);
      const ns = THREE.MathUtils.damp(newsStageRef.current.scale.x, targetNewsScale, 7, dt);
      newsStageRef.current.scale.setScalar(ns);
      newsStageRef.current.visible = newsStageRef.current.position.z > -2.75 && newsStageRef.current.position.z < 1.35;
    }

    // Face scan animation
    const sweepY = Math.sin(t * 1.4) * 0.74 + 0.14;
    scanUniforms.uScanY.value = sweepY;

    if (headGroupRef.current) {
      headGroupRef.current.rotation.y = -0.18 + Math.sin(t * 0.62) * 0.42;
      headGroupRef.current.rotation.x = 0.04 + Math.cos(t * 0.4) * 0.03;
    }
    if (scanRingRef.current) {
      scanRingRef.current.position.y = sweepY;
    }
    if (scanInnerRingRef.current) {
      scanInnerRingRef.current.position.y = sweepY;
      scanInnerRingRef.current.rotation.z = t * 0.55;
    }
    if (faceHudRef.current) {
      faceHudRef.current.rotation.y = Math.sin(t * 0.62) * 0.16 - 0.08;
    }

    // Broadsheet animation
    if (broadsheetGroupRef.current) {
      broadsheetGroupRef.current.rotation.y = -0.18 + Math.sin(t * 0.48) * 0.22;
      broadsheetGroupRef.current.rotation.x = 0.11 + Math.cos(t * 0.35) * 0.03;
    }
    const sweep = ((t * 0.42) % 1) * 2.4 - 1.2;
    if (beamRef.current) {
      beamRef.current.position.y = -sweep;
    }
    if (badgeTopRef.current) {
      badgeTopRef.current.position.z = 0.25 + Math.sin(t * 1.15) * 0.025;
    }
    if (badgeBottomRef.current) {
      badgeBottomRef.current.position.z = 0.28 + Math.cos(t * 1.15) * 0.025;
    }
  });

  return (
    <>
      {/* Scene 1: Real 3D Human Face & Neck Bust */}
      <group ref={faceStageRef} position={[0, -0.02, -1.4]}>
        <group ref={faceHudRef} position={[0, 0.04, -0.78]}>
          <mesh>
            <ringGeometry args={[1.18, 1.195, 72]} />
            <meshBasicMaterial color="#262626" transparent opacity={0.85} side={THREE.DoubleSide} />
          </mesh>
          <mesh rotation={[0, 0, Math.PI / 4]}>
            <ringGeometry args={[1.34, 1.352, 4]} />
            <meshBasicMaterial color="#3B82F6" transparent opacity={0.3} side={THREE.DoubleSide} />
          </mesh>
        </group>

        {headGeometry && (
          <group ref={headGroupRef} position={[0, -0.08, 0]}>
            <mesh
              geometry={headGeometry}
              material={headMaterial}
              scale={[0.3, 0.3, 0.3]}
            />
            {/* Crisp segmented biometric corner brackets hovering cleanly ahead in +Z */}
            <ForensicCornerBracket position={[-0.17, 0.28, 0.8]} color="#3B82F6" size={0.11} />
            <ForensicCornerBracket position={[0.19, 0.1, 0.84]} color="#EF4444" size={0.125} />
          </group>
        )}

        {/* Base Plinth Ring grounding the 3D bust */}
        <mesh position={[0, -1.16, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.72, 0.74, 64]} />
          <meshBasicMaterial color="#262626" side={THREE.DoubleSide} transparent opacity={0.8} />
        </mesh>

        {/* Sweeping laser ring strictly matching shader uScanY */}
        <mesh ref={scanRingRef} rotation={[Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.92, 0.942, 80]} />
          <meshBasicMaterial color="#3B82F6" side={THREE.DoubleSide} transparent opacity={0.95} />
        </mesh>
        <mesh ref={scanInnerRingRef} rotation={[Math.PI / 2, 0, 0]}>
          <ringGeometry args={[1.04, 1.048, 6]} />
          <meshBasicMaterial color="#FFFFFF" side={THREE.DoubleSide} transparent opacity={0.32} />
        </mesh>
      </group>

      {/* Scene 2: Real 3D Folded Broadsheet Newspaper + Z-Parallax Callouts */}
      <group ref={newsStageRef} position={[0, 0, -3.0]}>
        <group ref={broadsheetGroupRef}>
          <mesh position={[-0.08, -0.05, -0.14]} rotation={[0, 0, -0.045]}>
            <boxGeometry args={[1.98, 2.62, 0.014]} />
            <meshStandardMaterial color="#070707" roughness={0.85} metalness={0.1} />
          </mesh>
          <mesh position={[0.04, -0.02, -0.07]} rotation={[0, 0, 0.02]}>
            <boxGeometry args={[1.98, 2.62, 0.014]} />
            <meshStandardMaterial color="#0B0B0B" roughness={0.8} metalness={0.1} />
          </mesh>

          <mesh geometry={paperGeo}>
            <meshStandardMaterial
              map={frontTexture}
              roughness={0.58}
              metalness={0.08}
              side={THREE.DoubleSide}
            />
          </mesh>

          <mesh position={[0.66, 0.28, 0.14]}>
            <boxGeometry args={[0.008, 0.008, 0.18]} />
            <meshBasicMaterial color="#3B82F6" />
          </mesh>
          <mesh ref={badgeTopRef} position={[0.72, 0.38, 0.25]} rotation={[0, -0.08, 0]}>
            <planeGeometry args={[0.92, 0.27]} />
            <meshBasicMaterial map={badgeVerifiedTex} />
          </mesh>

          <mesh position={[0.02, -0.34, 0.15]}>
            <boxGeometry args={[0.008, 0.008, 0.2]} />
            <meshBasicMaterial color="#EF4444" />
          </mesh>
          <mesh ref={badgeBottomRef} position={[-0.18, -0.44, 0.28]} rotation={[0, 0.06, 0]}>
            <planeGeometry args={[0.96, 0.28]} />
            <meshBasicMaterial map={badgeFlaggedTex} />
          </mesh>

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
      </group>
    </>
  );
}

function FallbackSearchPill() {
  const [typedCount, setTypedCount] = useState(0);
  const [expanded, setExpanded] = useState(false);

  useEffect(() => {
    const expandTimer = window.setTimeout(() => setExpanded(true), 200);
    const interval = window.setInterval(() => {
      setTypedCount((prev) => (prev < SEARCH_QUERY.length ? prev + 1 : prev));
    }, 34);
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
      transition={{ duration: 0.6, ease: EASE_OUT }}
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
  const [phaseLabel, setPhaseLabel] = useState("Querying AI media & news verification tools");
  const [videoFailed, setVideoFailed] = useState(false);
  const [showBridgeSweep, setShowBridgeSweep] = useState(false);

  // Direct DOM refs updated inside rAF so progress bar hits silky 60-120fps with zero React re-renders
  const progressFillRef = useRef<HTMLDivElement>(null);
  const progressPctRef = useRef<HTMLSpanElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    if (prefersReducedMotion) {
      if (progressFillRef.current) progressFillRef.current.style.transform = "scaleX(1)";
      if (progressPctRef.current) progressPctRef.current.textContent = "100%";
      setScene(3);
      setPhaseLabel("Opening VERIDICA Workbench");
      const quickTimer = window.setTimeout(onComplete, 650);
      return () => window.clearTimeout(quickTimer);
    }

    const start = performance.now();
    const totalMs = 12600;
    let lastScene: IntroScene = 0;
    let lastLabel = "";
    let bridgeShown = false;
    let completed = false;
    let rafId = 0;

    const tick = (now: number) => {
      const elapsed = now - start;
      const ratio = Math.min(1, elapsed / totalMs);

      if (progressFillRef.current) {
        progressFillRef.current.style.transform = `scaleX(${ratio})`;
      }
      if (progressPctRef.current) {
        progressPctRef.current.textContent = `${Math.round(ratio * 100)}%`;
      }

      let nextScene: IntroScene = 0;
      let nextLabel = "";

      if (elapsed < 3600) {
        nextScene = 0;
        nextLabel =
          elapsed < 2400
            ? "Querying AI media & news verification tools"
            : "Routing inquiry to VERIDICA forensic engine";
        if (elapsed >= 3250 && !bridgeShown) {
          bridgeShown = true;
          setShowBridgeSweep(true);
        }
      } else if (elapsed < 7600) {
        nextScene = 1;
        if (bridgeShown) {
          bridgeShown = false;
          setShowBridgeSweep(false);
        }
        nextLabel =
          elapsed < 5900
            ? "Scanning 3D facial depth geometry & surface residuals"
            : "Calibrating Real vs. AI-generated likelihood";
      } else if (elapsed < 11200) {
        nextScene = 2;
        nextLabel =
          elapsed < 9500
            ? "Auditing broadsheet headlines against primary sources"
            : "Cross-referencing supporting & contradicting records";
      } else {
        nextScene = 3;
        nextLabel = "Opening VERIDICA Workbench";
      }

      if (nextScene !== lastScene) {
        lastScene = nextScene;
        setScene(nextScene);
      }
      if (nextLabel !== lastLabel) {
        lastLabel = nextLabel;
        setPhaseLabel(nextLabel);
      }

      if (elapsed < totalMs) {
        rafId = window.requestAnimationFrame(tick);
      } else if (!completed) {
        completed = true;
        onComplete();
      }
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [onComplete, prefersReducedMotion]);

  const showCanvasStage = !prefersReducedMotion && (scene === 1 || scene === 2);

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
            ? "02 / 3D FACE SCAN"
            : scene === 2
            ? "03 / SOURCE AUDIT"
            : "04 / WORKBENCH"}
        </span>
      </div>

      {/* Shared 3D Perspective Stage (perspective on parent container per figma-3d-transforms) */}
      <div
        className="relative z-10 flex flex-1 flex-col items-center justify-center px-4"
        style={{ perspective: "1200px" }}
      >
        {/* figma-use-motion aperture bridge beam firing cleanly during Search -> Face Scan handoff */}
        <AnimatePresence>
          {showBridgeSweep && (
            <motion.div
              key="bridge-beam"
              initial={{ scaleX: 0.08, opacity: 0 }}
              animate={{ scaleX: 1, opacity: 1 }}
              exit={{ scaleX: 0.35, opacity: 0 }}
              transition={{ duration: 0.35, ease: EASE_IN_AND_OUT }}
              className="pointer-events-none absolute inset-x-10 top-1/2 z-30 mx-auto h-px max-w-xl -translate-y-1/2 bg-[#3B82F6]"
            />
          )}
        </AnimatePresence>

        {/* SCENE 0: Search.mp4 crisp entrance & zero-blur 3D depth recession exit */}
        <AnimatePresence>
          {scene === 0 && !prefersReducedMotion && (
            <motion.div
              key="scene-0"
              initial={{ opacity: 0, scale: 0.96, rotateX: -5, z: -40 }}
              animate={{ opacity: 1, scale: 1, rotateX: 0, z: 0 }}
              exit={{
                opacity: 0,
                scale: 0.9,
                rotateX: 14,
                z: -180,
              }}
              transition={{ duration: 0.48, ease: EASE_OUT }}
              style={{ transformStyle: "preserve-3d" }}
              className="absolute inset-x-4 z-20 mx-auto flex max-w-3xl flex-col items-center text-center"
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
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute bottom-0 right-0 h-7 w-24 bg-[#000000]"
                  />
                </div>
              ) : (
                <FallbackSearchPill />
              )}

              <motion.p
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 1.45, duration: 0.4, ease: EASE_OUT }}
                className="mt-8 text-xs font-medium text-[#A3A3A3]"
              >
                Entering VERIDICA dual-engine verification suite
              </motion.p>
            </motion.div>
          )}
        </AnimatePresence>

        {/* SCENES 1 & 2: Persistent Pre-Warmed 3D Canvas Container (Zero context recreation lag!) */}
        {!prefersReducedMotion && (
          <motion.div
            initial={false}
            animate={
              showCanvasStage
                ? { opacity: 1, scale: 1, rotateX: 0, z: 0 }
                : scene === 0
                ? { opacity: 0, scale: 0.92, rotateX: -10, z: -140 }
                : { opacity: 0, scale: 0.94, rotateX: 8, z: -100 }
            }
            transition={{ duration: 0.58, ease: EASE_OUT }}
            style={{
              transformStyle: "preserve-3d",
              pointerEvents: showCanvasStage ? "auto" : "none",
            }}
            className="flex w-full max-w-xl flex-col items-center text-center"
          >
            <div className="relative h-[320px] w-full sm:h-[360px] rounded border border-[#262626] bg-[#0A0A0A] overflow-hidden">
              <Canvas camera={{ position: [0, 0.08, 3.85], fov: 32 }} dpr={[1, 2]}>
                <ambientLight intensity={0.48} />
                <directionalLight position={[2.6, 2.8, 3.8]} intensity={2.75} color="#FFFFFF" />
                <directionalLight position={[-3.4, 1.2, 1.4]} intensity={2.15} color="#3B82F6" />
                <directionalLight position={[0.4, 3.4, -2.5]} intensity={1.75} color="#FFFFFF" />
                <directionalLight position={[-0.8, -2.5, 2.0]} intensity={0.6} color="#EF4444" />
                <Suspense fallback={null}>
                  <UnifiedForensicStage activeScene={scene} />
                </Suspense>
              </Canvas>

              {/* Floating forward Z-depth corner tags & bottom readout crossfading per scene */}
              <AnimatePresence mode="wait">
                {scene === 1 && (
                  <motion.div
                    key="hud-1"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.3, ease: EASE_OUT }}
                    className="pointer-events-none absolute inset-0"
                  >
                    <div className="absolute left-3 top-3 rounded border border-[#262626] bg-[#000000]/85 px-2.5 py-1 font-mono text-[10px] text-[#FFFFFF]">
                      SURFACE MESH: 9,279 VERTICES
                    </div>
                    <div className="absolute right-3 top-3 rounded border border-[#EF4444]/60 bg-[#EF4444]/10 px-2.5 py-1 font-mono text-[10px] text-[#EF4444]">
                      ELA PATCH LOCK
                    </div>
                    <div className="absolute inset-x-0 bottom-0 flex items-center justify-between border-t border-[#262626]/80 bg-[#000000]/85 px-3.5 py-2 text-[11px] font-mono text-[#A3A3A3]">
                      <span>VOLUMETRIC FACE GEOMETRY</span>
                      <span className="text-[#3B82F6]">OPTICAL SWEEP ACTIVE</span>
                    </div>
                  </motion.div>
                )}
                {scene === 2 && (
                  <motion.div
                    key="hud-2"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.3, ease: EASE_OUT }}
                    className="pointer-events-none absolute inset-0"
                  >
                    <div className="absolute left-3 top-3 rounded border border-[#262626] bg-[#000000]/85 px-2.5 py-1 font-mono text-[10px] text-[#FFFFFF]">
                      3D PARALLAX DOSSIER
                    </div>
                    <div className="absolute right-3 top-3 rounded border border-[#3B82F6]/60 bg-[#3B82F6]/10 px-2.5 py-1 font-mono text-[10px] text-[#3B82F6]">
                      SOURCE CORROBORATION
                    </div>
                    <div className="absolute inset-x-0 bottom-0 flex items-center justify-between border-t border-[#262626]/80 bg-[#000000]/85 px-3.5 py-2 text-[11px] font-mono text-[#A3A3A3]">
                      <span>EDITORIAL ARCHIVE AUDIT</span>
                      <span className="text-[#EF4444]">CLAIM ISOLATION</span>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            <AnimatePresence mode="wait">
              <motion.div
                key={`caption-${scene}`}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.3, ease: EASE_OUT }}
                className="mt-5"
              >
                <p className="text-sm font-medium text-[#FFFFFF]">
                  {phaseLabel}
                </p>
                <p className="mt-1.5 text-xs text-[#A3A3A3]">
                  {scene === 1
                    ? "Global Smaug pass & 4x4 ELA local patch simulation"
                    : "Live retrieval & cited evidence cross-examination"}
                </p>
              </motion.div>
            </AnimatePresence>
          </motion.div>
        )}

        {/* SCENE 3: Staggered VERIDICA Lockup */}
        <AnimatePresence>
          {(scene === 3 || prefersReducedMotion) && (
            <motion.div
              key="scene-3"
              initial={{ opacity: 0, scale: 0.94, rotateX: -8, z: -80 }}
              animate={{ opacity: 1, scale: 1, rotateX: 0, z: 0 }}
              exit={{ opacity: 0, scale: 1.02 }}
              transition={{ duration: 0.45, ease: EASE_OUT }}
              style={{ transformStyle: "preserve-3d" }}
              className="absolute inset-x-4 z-20 mx-auto flex max-w-lg flex-col items-center text-center"
            >
              <div className="rounded border border-[#262626] bg-[#0A0A0A] px-12 py-10 sm:px-16 sm:py-12">
                <h1 className="font-editorial text-5xl font-bold tracking-tight text-[#FFFFFF] sm:text-6xl">
                  VERIDICA
                </h1>
                <motion.div
                  initial={{ scaleX: 0 }}
                  animate={{ scaleX: 1 }}
                  transition={{ duration: 0.5, ease: EASE_OUT }}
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

      {/* Bottom 0-100% GPU-Composited Loading Bar (Zero React re-renders during sweep) */}
      <div className="relative z-20 mx-auto w-full max-w-lg px-6 pb-8">
        <div className="mb-2 flex items-center justify-between text-xs text-[#A3A3A3]">
          <span>{phaseLabel}</span>
          <span
            ref={progressPctRef}
            className="font-mono tabular-nums font-medium text-[#3B82F6]"
          >
            0%
          </span>
        </div>
        <div className="h-1.5 w-full overflow-hidden rounded-sm border border-[#262626] bg-[#0A0A0A]">
          <div
            ref={progressFillRef}
            className="h-full w-full origin-left bg-[#3B82F6]"
            style={{ transform: "scaleX(0)" }}
          />
        </div>
      </div>
    </motion.div>
  );
}
