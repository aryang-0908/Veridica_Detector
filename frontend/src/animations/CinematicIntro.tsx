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

// Preload the real 3D human face scan immediately during Scene 0 (Search.mp4)
useGLTF.preload("/models/human-head.glb");

/**
 * Real 3D Laser-Scanned Human Head & Neck Bust (LeePerrySmith GLTF, 9,279 vertices)
 * Enhanced with custom GLSL horizontal optical sweep shader, crisp 3-point studio lighting,
 * floating Z-offset telemetry rings, and anatomical inspection brackets per /figma-3d-transforms.
 */
function RealHumanFaceMesh() {
  const { nodes } = useGLTF("/models/human-head.glb");
  const headGroupRef = useRef<THREE.Group>(null);
  const scanRingRef = useRef<THREE.Mesh>(null);
  const scanInnerRingRef = useRef<THREE.Mesh>(null);
  const hudFrameRef = useRef<THREE.Group>(null);

  const scanUniforms = useMemo(
    () => ({
      uScanY: { value: 0.9 },
      uTime: { value: 0 },
    }),
    []
  );

  // Extract geometry cleanly from GLTF mesh
  const headGeometry = useMemo(() => {
    const gltfMesh = Object.values(nodes).find(
      (n): n is THREE.Mesh => n instanceof THREE.Mesh && Boolean(n.geometry)
    );
    if (!gltfMesh) return null;
    const cloned = gltfMesh.geometry.clone();
    cloned.computeVertexNormals();
    return cloned;
  }, [nodes]);

  // Real sculptural satin-slate material with GLSL horizontal optical scan band & topographic lines
  const headMaterial = useMemo(() => {
    const mat = new THREE.MeshStandardMaterial({
      color: new THREE.Color("#6B7280"),
      roughness: 0.36,
      metalness: 0.32,
    });

    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uScanY = scanUniforms.uScanY;
      shader.uniforms.uTime = scanUniforms.uTime;

      shader.vertexShader = shader.vertexShader
        .replace(
          "#include <common>",
          `#include <common>
           varying vec3 vWorldPositionScan;`
        )
        .replace(
          "#include <worldpos_vertex>",
          `#include <worldpos_vertex>
           vec4 wpScan = vec4(transformed, 1.0);
           #ifdef USE_INSTANCING
             wpScan = instanceMatrix * wpScan;
           #endif
           wpScan = modelMatrix * wpScan;
           vWorldPositionScan = wpScan.xyz;`
        );

      shader.fragmentShader = shader.fragmentShader
        .replace(
          "#include <common>",
          `#include <common>
           uniform float uScanY;
           uniform float uTime;
           varying vec3 vWorldPositionScan;`
        )
        .replace(
          "#include <dithering_fragment>",
          `
          float distToLaser = abs(vWorldPositionScan.y - uScanY);
          float laserBand = smoothstep(0.11, 0.0, distToLaser);
          float coreLine = smoothstep(0.016, 0.0, distToLaser);

          // Fine horizontal elevation contour isolines illuminated near the laser sweep
          float contourWave = abs(fract(vWorldPositionScan.y * 28.0) - 0.5);
          float contourMask = smoothstep(0.08, 0.01, contourWave) * smoothstep(0.45, 0.02, distToLaser);

          // Vertical biometric meridian lines strictly within active scan band
          float meridianWave = abs(fract(vWorldPositionScan.x * 22.0) - 0.5);
          float meridianMask = smoothstep(0.06, 0.01, meridianWave) * smoothstep(0.24, 0.0, distToLaser);

          vec3 scanBlue = vec3(0.231, 0.510, 0.965); // #3B82F6
          vec3 scanWhite = vec3(0.95, 0.98, 1.0);

          gl_FragColor.rgb += scanBlue * (laserBand * 0.55 + contourMask * 0.65 + meridianMask * 0.45);
          gl_FragColor.rgb = mix(gl_FragColor.rgb, scanWhite, coreLine * 0.85);

          #include <dithering_fragment>
          `
        );
    };

    mat.customProgramCacheKey = () => "veridica-face-scan-shader-v1";
    return mat;
  }, [scanUniforms]);

  useEffect(() => {
    return () => {
      headGeometry?.dispose();
      headMaterial.dispose();
    };
  }, [headGeometry, headMaterial]);

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    scanUniforms.uTime.value = t;

    // Smooth oscillating vertical laser pass over forehead, eyes, nose, lips, chin
    const sweepY = Math.sin(t * 1.45) * 0.72 + 0.12;
    scanUniforms.uScanY.value = sweepY;

    if (headGroupRef.current) {
      // Restrained editorial 3/4 turn exposing real depth of nose bridge, cheekbones & jawline
      headGroupRef.current.rotation.y = -0.22 + Math.sin(t * 0.58) * 0.42;
      headGroupRef.current.rotation.x = 0.05 + Math.cos(t * 0.42) * 0.035;
    }

    if (scanRingRef.current) {
      scanRingRef.current.position.y = sweepY;
    }
    if (scanInnerRingRef.current) {
      scanInnerRingRef.current.position.y = sweepY;
      scanInnerRingRef.current.rotation.z = t * 0.5;
    }
    if (hudFrameRef.current) {
      hudFrameRef.current.rotation.y = Math.sin(t * 0.58) * 0.16 - 0.08;
    }
  });

  if (!headGeometry) return null;

  return (
    <group>
      {/* Layer -0.8: Subtle architectural Z-depth aperture frame behind the bust */}
      <group ref={hudFrameRef} position={[0, 0.04, -0.75]}>
        <mesh>
          <ringGeometry args={[1.22, 1.235, 64]} />
          <meshBasicMaterial color="#262626" transparent opacity={0.8} side={THREE.DoubleSide} />
        </mesh>
        <mesh rotation={[0, 0, Math.PI / 4]}>
          <ringGeometry args={[1.38, 1.39, 4]} />
          <meshBasicMaterial color="#3B82F6" transparent opacity={0.28} side={THREE.DoubleSide} />
        </mesh>
      </group>

      {/* Layer 0: Real 3D Laser-Scanned Human Head & Shoulders Bust */}
      <group ref={headGroupRef} position={[0, -0.14, 0]}>
        <mesh
          geometry={headGeometry}
          material={headMaterial}
          scale={[0.285, 0.285, 0.285]}
        />

        {/* Hairline 3D facial inspection brackets hovering cleanly forward along +Z (never intersecting face) */}
        <group position={[-0.17, 0.26, 0.78]}>
          <mesh>
            <ringGeometry args={[0.042, 0.048, 28]} />
            <meshBasicMaterial color="#3B82F6" transparent opacity={0.9} side={THREE.DoubleSide} />
          </mesh>
        </group>
        <group position={[0.2, 0.11, 0.82]}>
          <mesh>
            <ringGeometry args={[0.048, 0.055, 28]} />
            <meshBasicMaterial color="#EF4444" transparent opacity={0.9} side={THREE.DoubleSide} />
          </mesh>
        </group>
      </group>

      {/* Dynamic sweeping 3D optical laser ring aligned strictly to uScanY world coordinate */}
      <mesh ref={scanRingRef} rotation={[Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.92, 0.945, 72]} />
        <meshBasicMaterial color="#3B82F6" side={THREE.DoubleSide} transparent opacity={0.92} />
      </mesh>
      <mesh ref={scanInnerRingRef} rotation={[Math.PI / 2, 0, 0]}>
        <ringGeometry args={[1.03, 1.038, 6]} />
        <meshBasicMaterial color="#FFFFFF" side={THREE.DoubleSide} transparent opacity={0.28} />
      </mesh>
    </group>
  );
}

/**
 * Generates a crisp 1024x1360 printed dark broadsheet editorial front page texture.
 */
function createBroadsheetTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 1024;
  canvas.height = 1360;
  const ctx = canvas.getContext("2d");
  if (!ctx) return new THREE.CanvasTexture(canvas);

  ctx.fillStyle = "#0D0D0D";
  ctx.fillRect(0, 0, 1024, 1360);

  ctx.strokeStyle = "#333333";
  ctx.lineWidth = 3;
  ctx.strokeRect(36, 36, 952, 1288);
  ctx.strokeStyle = "#222222";
  ctx.lineWidth = 1;
  ctx.strokeRect(46, 46, 932, 1268);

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

  ctx.fillStyle = "#FFFFFF";
  ctx.font = '700 44px "IBM Plex Serif", Georgia, serif';
  ctx.fillText("GLOBAL SUMMIT CLAIM SPARKS", 68, 276);
  ctx.fillText("RAPID SOURCE VERIFICATION", 68, 330);

  ctx.fillStyle = "#A3A3A3";
  ctx.font = 'italic 22px "IBM Plex Serif", Georgia, serif';
  ctx.fillText("Cross-referencing breaking syndicate dispatches against primary registries", 68, 372);

  ctx.strokeStyle = "#262626";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(354, 405);
  ctx.lineTo(354, 1280);
  ctx.moveTo(670, 405);
  ctx.lineTo(670, 1280);
  ctx.stroke();

  ctx.fillStyle = "#161616";
  ctx.fillRect(68, 410, 578, 268);
  ctx.strokeStyle = "#333333";
  ctx.lineWidth = 1.5;
  ctx.strokeRect(68, 410, 578, 268);

  const photoGrad = ctx.createLinearGradient(68, 410, 68, 678);
  photoGrad.addColorStop(0, "#1E293B");
  photoGrad.addColorStop(0.65, "#111827");
  photoGrad.addColorStop(1, "#09090B");
  ctx.fillStyle = photoGrad;
  ctx.fillRect(70, 412, 574, 264);

  ctx.fillStyle = "#080808";
  const heights = [120, 165, 95, 190, 140, 110, 155, 85];
  heights.forEach((h, i) => {
    ctx.fillRect(92 + i * 68, 676 - h, 52, h);
    ctx.fillStyle = "#262626";
    ctx.fillRect(98 + i * 68, 684 - h, 40, 4);
    ctx.fillStyle = "#080808";
  });

  ctx.fillStyle = "rgba(255,255,255,0.03)";
  for (let sy = 414; sy < 676; sy += 6) {
    ctx.fillRect(70, sy, 574, 2);
  }

  ctx.fillStyle = "#A3A3A3";
  ctx.font = '500 15px "Inter", system-ui, sans-serif';
  ctx.fillText("FIG 1.2: ARCHIVAL SYNDICATE PHOTOGRAPH CHECKED FOR MANIPULATION", 68, 704);

  const drawBodyBlock = (
    x: number,
    startY: number,
    width: number,
    lines: number,
    dropCap?: string,
    highlightRows?: { row: number; color: string }[]
  ) => {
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

  drawBodyBlock(68, 738, 260, 23, "I", [
    { row: 8, color: "rgba(59, 130, 246, 0.30)" },
    { row: 9, color: "rgba(59, 130, 246, 0.30)" },
  ]);

  drawBodyBlock(382, 738, 260, 23, undefined, [
    { row: 5, color: "rgba(239, 68, 68, 0.35)" },
    { row: 6, color: "rgba(239, 68, 68, 0.35)" },
    { row: 7, color: "rgba(239, 68, 68, 0.35)" },
  ]);

  ctx.strokeStyle = "#EF4444";
  ctx.lineWidth = 3;
  ctx.strokeRect(376, 834, 272, 72);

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
    const geo = new THREE.PlaneGeometry(1.98, 2.62, 28, 36);
    const pos = geo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const px = pos.getX(i);
      const py = pos.getY(i);
      const u = px / 0.99;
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
      groupRef.current.rotation.y = -0.2 + Math.sin(t * 0.45) * 0.22;
      groupRef.current.rotation.x = 0.12 + Math.cos(t * 0.35) * 0.03;
    }
    const sweep = ((t * 0.42) % 1) * 2.4 - 1.2;
    if (beamRef.current) {
      beamRef.current.position.y = -sweep;
    }
    if (badgeTopRef.current) {
      badgeTopRef.current.position.z = 0.24 + Math.sin(t * 1.1) * 0.025;
    }
    if (badgeBottomRef.current) {
      badgeBottomRef.current.position.z = 0.27 + Math.cos(t * 1.1) * 0.025;
    }
  });

  return (
    <group ref={groupRef}>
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
          roughness={0.62}
          metalness={0.08}
          side={THREE.DoubleSide}
        />
      </mesh>

      <mesh position={[0.66, 0.28, 0.14]}>
        <boxGeometry args={[0.008, 0.008, 0.18]} />
        <meshBasicMaterial color="#3B82F6" />
      </mesh>
      <mesh ref={badgeTopRef} position={[0.72, 0.38, 0.24]} rotation={[0, -0.08, 0]}>
        <planeGeometry args={[0.92, 0.27]} />
        <meshBasicMaterial map={badgeVerifiedTex} />
      </mesh>

      <mesh position={[0.02, -0.34, 0.15]}>
        <boxGeometry args={[0.008, 0.008, 0.2]} />
        <meshBasicMaterial color="#EF4444" />
      </mesh>
      <mesh ref={badgeBottomRef} position={[-0.18, -0.44, 0.27]} rotation={[0, 0.06, 0]}>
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
  );
}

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

    const start = performance.now();
    const totalMs = 13200;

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
      } else if (elapsed < 8200) {
        stage0DoneRef.current = true;
        setShowBridgeSweep(false);
        setScene(1);
        setPhaseLabel(
          elapsed < 6400
            ? "Scanning 3D facial depth geometry & surface residuals"
            : "Calibrating Real vs. AI-generated likelihood"
        );
      } else if (elapsed < 11700) {
        setScene(2);
        setPhaseLabel(
          elapsed < 10000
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
            ? "02 / 3D FACE SCAN"
            : scene === 2
            ? "03 / SOURCE AUDIT"
            : "04 / WORKBENCH"}
        </span>
      </div>

      {/* 3D Perspective Stage container (perspective stays on outer parent per figma-3d-transforms) */}
      <div
        className="relative z-10 flex flex-1 flex-col items-center justify-center px-4"
        style={{ perspective: "1200px" }}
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
              className="flex w-full max-w-xl flex-col items-center text-center"
            >
              {/* Filled parent preserves perspective while inner preserve-3d frame isolates WebGL viewport */}
              <div className="relative h-[320px] w-full sm:h-[360px] rounded border border-[#262626] bg-[#0A0A0A] overflow-hidden">
                <Canvas camera={{ position: [0, 0.08, 4.1], fov: 32 }} dpr={[1, 2]}>
                  <ambientLight intensity={0.45} />
                  {/* Strong 3-point photography studio rim & key lighting to sculpt facial plains */}
                  <directionalLight position={[2.6, 2.8, 3.8]} intensity={2.7} color="#FFFFFF" />
                  <directionalLight position={[-3.4, 1.2, 1.4]} intensity={2.1} color="#3B82F6" />
                  <directionalLight position={[0.4, 3.4, -2.5]} intensity={1.7} color="#FFFFFF" />
                  <directionalLight position={[-0.8, -2.5, 2.0]} intensity={0.65} color="#EF4444" />
                  <Suspense fallback={null}>
                    <RealHumanFaceMesh />
                  </Suspense>
                </Canvas>

                {/* Floating 3D-layered corner calibration pills isolated ahead in Z-space */}
                <div
                  style={{ transform: "translateZ(24px)" }}
                  className="pointer-events-none absolute left-3 top-3 rounded border border-[#262626] bg-[#000000]/80 px-2.5 py-1 font-mono text-[10px] text-[#FFFFFF]"
                >
                  SURFACE MESH: 9,279 VERTICES
                </div>
                <div
                  style={{ transform: "translateZ(24px)" }}
                  className="pointer-events-none absolute right-3 top-3 rounded border border-[#EF4444]/60 bg-[#EF4444]/10 px-2.5 py-1 font-mono text-[10px] text-[#EF4444]"
                >
                  ELA PATCH LOCK
                </div>
                <div className="pointer-events-none absolute inset-x-0 bottom-0 flex items-center justify-between border-t border-[#262626]/80 bg-[#000000]/85 px-3.5 py-2 text-[11px] font-mono text-[#A3A3A3]">
                  <span>VOLUMETRIC FACE GEOMETRY</span>
                  <span className="text-[#3B82F6]">OPTICAL SWEEP ACTIVE</span>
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
              className="flex w-full max-w-xl flex-col items-center text-center"
            >
              <div className="relative h-[320px] w-full sm:h-[360px] rounded border border-[#262626] bg-[#0A0A0A] overflow-hidden">
                <Canvas camera={{ position: [0, 0, 4.35], fov: 36 }} dpr={[1, 2]}>
                  <ambientLight intensity={0.85} />
                  <directionalLight position={[2.5, 3, 4.5]} intensity={1.35} color="#FFFFFF" />
                  <directionalLight position={[-2.5, -1, 3]} intensity={0.5} color="#3B82F6" />
                  <RealisticBroadsheetMesh />
                </Canvas>
                <div className="pointer-events-none absolute inset-x-0 bottom-0 flex items-center justify-between border-t border-[#262626]/80 bg-[#000000]/85 px-3.5 py-2 text-[11px] font-mono text-[#A3A3A3]">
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
