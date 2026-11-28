import { useTexture } from "@react-three/drei";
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

// Immediately preload both the documentary specimen photo and its real JPEG ELA residual map during Scene 0
useTexture.preload("/scan-specimen.jpg");
useTexture.preload("/scan-specimen-ela.png");

/**
 * Dead-center, high-DPI vector Search Pill sequence inspired by Search.mp4,
 * choreographed with /figma-use-motion stages:
 *   1. Compact centered lens pill emergence
 *   2. Symmetric horizontal width expansion via CUSTOM_CUBIC_BEZIER
 *   3. Crisp typewriter query + blinking #3B82F6 caret
 *   4. Decisive dispatch highlight & 3D aperture handoff into Image Forensics
 */
function CenteredSearchMotionSequence() {
  const [phase, setPhase] = useState<"dot" | "expand" | "typed" | "submit">("dot");
  const [charCount, setCharCount] = useState(0);

  useEffect(() => {
    const tExpand = window.setTimeout(() => setPhase("expand"), 280);
    const tTypeStart = window.setTimeout(() => setPhase("typed"), 720);
    const tSubmit = window.setTimeout(() => setPhase("submit"), 2650);

    let typerId = 0;
    const startType = window.setTimeout(() => {
      const startTime = performance.now();
      const durationMs = 1650;
      const tick = (now: number) => {
        const progress = Math.min(1, (now - startTime) / durationMs);
        const eased = 1 - Math.pow(1 - progress, 1.4);
        const count = Math.round(eased * SEARCH_QUERY.length);
        setCharCount(count);
        if (progress < 1) {
          typerId = window.requestAnimationFrame(tick);
        }
      };
      typerId = window.requestAnimationFrame(tick);
    }, 620);

    return () => {
      window.clearTimeout(tExpand);
      window.clearTimeout(tTypeStart);
      window.clearTimeout(tSubmit);
      window.clearTimeout(startType);
      if (typerId) window.cancelAnimationFrame(typerId);
    };
  }, []);

  const isExpanded = phase !== "dot";
  const isSubmitting = phase === "submit";

  return (
    <div className="flex w-full flex-col items-center justify-center">
      <motion.div
        initial={{ width: 64, scale: 0.86, opacity: 0 }}
        animate={{
          width: isExpanded ? "min(720px, 92vw)" : 64,
          scale: isSubmitting ? [1, 0.985, 1] : 1,
          opacity: 1,
        }}
        transition={{
          width: { duration: 0.62, ease: EASE_IN_AND_OUT },
          scale: { duration: 0.35, ease: EASE_OUT },
          opacity: { duration: 0.3, ease: EASE_OUT },
        }}
        className={`relative mx-auto flex h-16 items-center overflow-hidden rounded-full bg-[#FFFFFF] text-[#0A0A0A] transition-shadow duration-300 ${
          isExpanded ? "px-5 sm:px-6" : "justify-center px-0"
        } ${isSubmitting ? "ring-2 ring-[#3B82F6] ring-offset-2 ring-offset-[#000000]" : ""}`}
      >
        <Search
          className={`h-5 w-5 shrink-0 transition-colors duration-300 ${
            isSubmitting ? "text-[#3B82F6]" : "text-[#737373]"
          }`}
        />

        {isExpanded && (
          <div className="ml-3.5 flex flex-1 items-center justify-between gap-3 overflow-hidden">
            <div className="flex items-center overflow-hidden text-left">
              <span className="truncate text-sm font-medium tracking-tight text-[#0A0A0A] sm:text-[17px]">
                {SEARCH_QUERY.slice(0, charCount)}
              </span>
              <motion.span
                animate={{ opacity: isSubmitting ? 0 : [1, 1, 0, 0] }}
                transition={{
                  duration: 0.8,
                  repeat: Infinity,
                  times: [0, 0.48, 0.52, 1],
                }}
                className="ml-0.5 inline-block h-5 w-[2px] shrink-0 bg-[#3B82F6]"
              />
            </div>

            <motion.span
              initial={{ opacity: 0, x: 10 }}
              animate={{
                opacity: isSubmitting ? 1 : 0,
                x: isSubmitting ? 0 : 10,
              }}
              transition={{ duration: 0.25, ease: EASE_OUT }}
              className="hidden sm:inline-flex shrink-0 items-center rounded-full bg-[#3B82F6] px-3 py-1 font-mono text-[11px] font-semibold text-[#FFFFFF]"
            >
              VERIDICA
            </motion.span>
          </div>
        )}
      </motion.div>
    </div>
  );
}

/**
 * Generates crisp 640x184 telemetry badge textures rendered in true 3D forward Z-layers.
 */
function createCalloutTexture(
  title: string,
  detail: string,
  accent: "#3B82F6" | "#EF4444"
): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 640;
  canvas.height = 184;
  const ctx = canvas.getContext("2d");
  if (!ctx) return new THREE.CanvasTexture(canvas);

  ctx.fillStyle = "#080808";
  ctx.fillRect(0, 0, 640, 184);
  ctx.strokeStyle = accent;
  ctx.lineWidth = 4;
  ctx.strokeRect(2, 2, 636, 180);

  ctx.fillStyle = accent;
  ctx.fillRect(2, 2, 14, 180);

  ctx.fillStyle = accent;
  ctx.font = '700 24px "Inter", system-ui, sans-serif';
  ctx.fillText(title, 38, 64);

  ctx.fillStyle = "#FFFFFF";
  ctx.font = '500 28px "IBM Plex Serif", Georgia, serif';
  ctx.fillText(detail, 38, 122);

  const tex = new THREE.CanvasTexture(canvas);
  tex.anisotropy = 8;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Generates a razor-sharp 1440x1920 authentic editorial newspaper front page with real legible copy,
 * embedded halftone wire photograph, red isolated claim callout, and blue verified citation block.
 */
function createLegibleBroadsheetTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 1440;
  canvas.height = 1920;
  const ctx = canvas.getContext("2d");
  if (!ctx) return new THREE.CanvasTexture(canvas);

  // Matte charcoal newsprint base
  ctx.fillStyle = "#0E0E0E";
  ctx.fillRect(0, 0, 1440, 1920);

  // Outer editorial framing rules
  ctx.strokeStyle = "#3A3A3A";
  ctx.lineWidth = 4;
  ctx.strokeRect(48, 48, 1344, 1824);
  ctx.strokeStyle = "#262626";
  ctx.lineWidth = 1.5;
  ctx.strokeRect(62, 62, 1316, 1796);

  // Dateline header
  ctx.fillStyle = "#A3A3A3";
  ctx.font = '600 23px "Inter", system-ui, sans-serif';
  ctx.fillText("VOL. CXIV • ISSUE 4092", 92, 118);
  ctx.textAlign = "right";
  ctx.fillText("PUBLIC SOURCE & CLAIM AUDIT", 1348, 118);
  ctx.textAlign = "left";

  ctx.strokeStyle = "#3B82F6";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(92, 142);
  ctx.lineTo(1348, 142);
  ctx.stroke();

  // Masthead
  ctx.fillStyle = "#FFFFFF";
  ctx.textAlign = "center";
  ctx.font = '700 94px "IBM Plex Serif", Georgia, serif';
  ctx.fillText("THE DAILY DISPATCH", 720, 246);
  ctx.textAlign = "left";

  ctx.strokeStyle = "#525252";
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(92, 282);
  ctx.lineTo(1348, 282);
  ctx.stroke();
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(92, 294);
  ctx.lineTo(1348, 294);
  ctx.stroke();

  // Lead Headline
  ctx.fillStyle = "#FFFFFF";
  ctx.font = '700 58px "IBM Plex Serif", Georgia, serif';
  ctx.fillText("VIRAL POLICY STATEMENT DRAWS", 92, 378);
  ctx.fillText("CROSS-REGISTRY SCRUTINY", 92, 448);

  ctx.fillStyle = "#B3B3B3";
  ctx.font = 'italic 29px "IBM Plex Serif", Georgia, serif';
  ctx.fillText(
    "Independent verifiers compare syndicate claims against primary statistical records",
    92,
    504
  );

  // Three-column vertical hairlines
  ctx.strokeStyle = "#292929";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(498, 548);
  ctx.lineTo(498, 1808);
  ctx.moveTo(942, 548);
  ctx.lineTo(942, 1808);
  ctx.stroke();

  // Wire Photo Halftone Plate across Columns 1 & 2
  ctx.fillStyle = "#161616";
  ctx.fillRect(92, 554, 814, 376);
  ctx.strokeStyle = "#3F3F46";
  ctx.lineWidth = 2;
  ctx.strokeRect(92, 554, 814, 376);

  const skyGrad = ctx.createLinearGradient(92, 554, 92, 930);
  skyGrad.addColorStop(0, "#1E293B");
  skyGrad.addColorStop(0.65, "#111827");
  skyGrad.addColorStop(1, "#09090B");
  ctx.fillStyle = skyGrad;
  ctx.fillRect(94, 556, 810, 372);

  // Architectural silhouettes in press photo
  const bHeights = [165, 224, 130, 260, 192, 152, 212, 120, 178];
  bHeights.forEach((h, idx) => {
    ctx.fillStyle = "#080808";
    ctx.fillRect(120 + idx * 86, 928 - h, 66, h);
    ctx.fillStyle = "#2A2A2A";
    ctx.fillRect(128 + idx * 86, 938 - h, 50, 5);
  });

  // Subtle halftone scan lines across photo
  ctx.fillStyle = "rgba(255,255,255,0.035)";
  for (let sy = 558; sy < 928; sy += 7) {
    ctx.fillRect(94, sy, 810, 2);
  }

  ctx.fillStyle = "#A3A3A3";
  ctx.font = '600 19px "Inter", system-ui, sans-serif';
  ctx.fillText("FIG 1.2: ARCHIVAL WIRE DISPATCH PHOTOGRAPH INDEXED AT PRESS TIME", 92, 968);

  // Helper to render crisp readable serif copy lines
  const drawParagraphLines = (
    x: number,
    yStart: number,
    lines: string[],
    dropCap?: string,
    highlightRange?: { startIdx: number; endIdx: number; bg: string; border: string; tag?: string }
  ) => {
    let y = yStart;
    const lineH = 34;

    if (dropCap) {
      ctx.fillStyle = "#FFFFFF";
      ctx.font = '700 68px "IBM Plex Serif", Georgia, serif';
      ctx.fillText(dropCap, x, yStart + 46);
    }

    if (highlightRange) {
      const boxY = yStart + highlightRange.startIdx * lineH - 25;
      const boxH = (highlightRange.endIdx - highlightRange.startIdx + 1) * lineH + 10;
      ctx.fillStyle = highlightRange.bg;
      ctx.fillRect(x - 10, boxY, 396, boxH);
      ctx.strokeStyle = highlightRange.border;
      ctx.lineWidth = 3;
      ctx.strokeRect(x - 10, boxY, 396, boxH);

      if (highlightRange.tag) {
        ctx.fillStyle = highlightRange.border;
        ctx.font = '700 15px "Inter", system-ui, sans-serif';
        ctx.fillText(highlightRange.tag, x, boxY - 8);
      }
    }

    ctx.font = '400 22px "IBM Plex Serif", Georgia, serif';
    lines.forEach((line, idx) => {
      const indented = Boolean(dropCap && idx < 2);
      const lx = indented ? x + 56 : x;
      const isHighlighted =
        highlightRange && idx >= highlightRange.startIdx && idx <= highlightRange.endIdx;
      ctx.fillStyle = isHighlighted ? "#FFFFFF" : "#B8B8B8";
      ctx.fillText(line, lx, y);
      y += lineH;
    });
  };

  // Column 1 legible copy
  drawParagraphLines(
    92,
    1024,
    [
      "fficial filings published",
      "early Friday show that",
      "preliminary headline summaries",
      "omitted baseline reserve figures",
      "verified across three national",
      "statistical bureaus earlier this",
      "quarter. Independent reviewers",
      "cross-examined original ledger",
      "transcripts dated October 14",
      "and confirmed that regional",
      "inventories remained unchanged",
      "throughout the reporting cycle.",
      "",
      "Auditors noted that rapid social",
      "reposting compressed key policy",
      "conditions into short excerpts,",
      "stripping temporal qualifiers",
      "from official regulatory bulletins.",
    ],
    "O",
    {
      startIdx: 6,
      endIdx: 9,
      bg: "rgba(59, 130, 246, 0.22)",
      border: "#3B82F6",
      tag: "VERIFIED RECORD MATCH",
    }
  );

  // Column 2 legible copy with Red Flagged Claim block
  drawParagraphLines(
    532,
    1024,
    [
      "Circulating syndicate summaries",
      "cited an anonymous memo claiming",
      "that sovereign treasury mandates",
      "eliminated standard reserve ratios",
      "across all member jurisdictions",
      "without parliamentary notice.",
      "",
      "Subsequent inspection of signed",
      "central bank minutes reveals no",
      "such directive was enacted or",
      "tabled for committee review,",
      "contradicting viral headlines",
      "shared by unverified outlets.",
      "",
      "archival timestamps confirm the",
      "memo phrase originated from a",
      "disputed commentary column.",
    ],
    undefined,
    {
      startIdx: 1,
      endIdx: 5,
      bg: "rgba(239, 68, 68, 0.22)",
      border: "#EF4444",
      tag: "CLAIM FLAGGED • CONTRADICTED",
    }
  );

  // Column 3 Subhead & Source Corroboration
  ctx.fillStyle = "#FFFFFF";
  ctx.font = '700 30px "IBM Plex Serif", Georgia, serif';
  ctx.fillText("PRIMARY REGISTRY", 974, 588);
  ctx.fillText("CORROBORATION", 974, 626);

  drawParagraphLines(
    974,
    690,
    [
      "ccording to public docket",
      "entries indexed by Tier 1",
      "editorial wires, statutory rules",
      "remained fully in effect during",
      "the contested policy window.",
      "",
      "Three corroborating press offices",
      "and original ministry releases",
      "retain direct document hashes",
      "matching verified press editions.",
      "",
      "Readers should verify source URLs",
      "prior to redistribution across",
      "public discussion channels.",
    ],
    "A",
    {
      startIdx: 1,
      endIdx: 4,
      bg: "rgba(59, 130, 246, 0.20)",
      border: "#3B82F6",
    }
  );

  // Horizontal center fold crease vignette for realistic 3D broadsheet paper shadow
  const foldGrad = ctx.createLinearGradient(0, 910, 0, 1010);
  foldGrad.addColorStop(0, "rgba(0,0,0,0)");
  foldGrad.addColorStop(0.5, "rgba(0,0,0,0.48)");
  foldGrad.addColorStop(0.52, "rgba(255,255,255,0.06)");
  foldGrad.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = foldGrad;
  ctx.fillRect(0, 910, 1440, 100);

  const texture = new THREE.CanvasTexture(canvas);
  texture.anisotropy = 16;
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

/**
 * Generates a high-DPI hinged secondary archival companion sheet texture.
 */
function createCompanionSheetTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 720;
  canvas.height = 1700;
  const ctx = canvas.getContext("2d");
  if (!ctx) return new THREE.CanvasTexture(canvas);

  ctx.fillStyle = "#090909";
  ctx.fillRect(0, 0, 720, 1700);
  ctx.strokeStyle = "#262626";
  ctx.lineWidth = 3;
  ctx.strokeRect(24, 24, 672, 1652);

  ctx.fillStyle = "#525252";
  ctx.font = '700 26px "Inter", system-ui, sans-serif';
  ctx.fillText("SUPPLEMENT B • ARCHIVE", 52, 88);

  ctx.strokeStyle = "#262626";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(52, 114);
  ctx.lineTo(668, 114);
  ctx.stroke();

  ctx.fillStyle = "#2D2D2D";
  for (let y = 164; y < 1600; y += 36) {
    const w = ((y * 7) % 140) + 460;
    ctx.fillRect(52, y, Math.min(w, 610), 12);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.anisotropy = 8;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Persistent Pre-Warmed 3D Canvas Stage holding:
 *   Scene 1: 3D Image Forensic Plate + Real Pixel JPEG ELA Residual Sweep + Floating 4x4 Spatial Grid
 *   Scene 2: 3D Hinged Fold-Out Broadsheet Newspaper + Flowing Curve + Parallax Claim Callout Cards
 */
function UnifiedForensicStage({ activeScene }: { activeScene: IntroScene }) {
  const [origTex, elaTex] = useTexture(["/scan-specimen.jpg", "/scan-specimen-ela.png"]);

  // Scene 1 refs (3D Image Scan)
  const imageStageRef = useRef<THREE.Group>(null);
  const imageRigRef = useRef<THREE.Group>(null);
  const imageLaserRef = useRef<THREE.Group>(null);
  const imageGridRef = useRef<THREE.Group>(null);
  const imgBadgeTopRef = useRef<THREE.Mesh>(null);
  const imgBadgeBottomRef = useRef<THREE.Mesh>(null);

  // Scene 2 refs (3D Newspaper Broadsheet Scan)
  const newsStageRef = useRef<THREE.Group>(null);
  const broadsheetGroupRef = useRef<THREE.Group>(null);
  const wingSheetRef = useRef<THREE.Group>(null);
  const beamRef = useRef<THREE.Group>(null);
  const newsBadgeTopRef = useRef<THREE.Mesh>(null);
  const newsBadgeBottomRef = useRef<THREE.Mesh>(null);

  // Scene 1: Real Specimen Image -> ELA Residual Shader Uniforms
  const imageShaderUniforms = useMemo(
    () => ({
      uOrigTex: { value: origTex },
      uElaTex: { value: elaTex },
      uScanY: { value: 0.72 },
    }),
    [origTex, elaTex]
  );

  useEffect(() => {
    origTex.anisotropy = 16;
    origTex.colorSpace = THREE.SRGBColorSpace;
    elaTex.anisotropy = 16;
    elaTex.colorSpace = THREE.SRGBColorSpace;
  }, [origTex, elaTex]);

  const imageScanMaterial = useMemo(() => {
    return new THREE.ShaderMaterial({
      uniforms: imageShaderUniforms,
      vertexShader: `
        varying vec2 vUv;
        varying vec3 vLocalPos;
        void main() {
          vUv = uv;
          vLocalPos = position;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform sampler2D uOrigTex;
        uniform sampler2D uElaTex;
        uniform float uScanY;
        varying vec2 vUv;
        varying vec3 vLocalPos;

        void main() {
          vec4 orig = texture2D(uOrigTex, vUv);
          vec4 ela = texture2D(uElaTex, vUv);

          // Laser sweeps across normalized local Y (-0.75 .. +0.75)
          float distFromLaser = vLocalPos.y - uScanY;

          // Trailing optical window reveals real ELA residual heatmap behind the sweeping bar
          float elaTrailMask = smoothstep(-0.01, -0.14, distFromLaser) * smoothstep(-0.72, -0.34, distFromLaser);

          // Soft ambient tint inside the active inspection strip
          vec3 mixed = mix(orig.rgb, mix(orig.rgb * 0.22, ela.rgb, 0.92), elaTrailMask);

          // Razor-sharp 4x4 ELA quadrant divider lines revealed along the scanned ribbon
          float gx = abs(fract(vUv.x * 4.0 - 0.5) - 0.5) / max(fwidth(vUv.x * 4.0), 0.001);
          float gy = abs(fract(vUv.y * 4.0 - 0.5) - 0.5) / max(fwidth(vUv.y * 4.0), 0.001);
          float gridLine = 1.0 - min(smoothstep(0.0, 1.25, gx), smoothstep(0.0, 1.25, gy));
          mixed = mix(mixed, vec3(0.231, 0.510, 0.965), gridLine * (0.28 + 0.52 * elaTrailMask));

          // Active razor-sharp horizontal #3B82F6 laser core
          float laserCore = smoothstep(0.016, 0.0, abs(distFromLaser));
          float laserHalo = smoothstep(0.085, 0.0, abs(distFromLaser));
          mixed += vec3(0.231, 0.510, 0.965) * laserHalo * 0.65;
          mixed = mix(mixed, vec3(0.95, 0.98, 1.0), laserCore * 0.95);

          gl_FragColor = vec4(mixed, 1.0);
        }
      `,
    });
  }, [imageShaderUniforms]);

  // Pre-build 4x4 floating grid line segments for Layer +0.14 ahead of specimen photo
  const gridLinesGeo = useMemo(() => {
    const w = 2.08;
    const h = 1.56;
    const pts: number[] = [];
    for (let i = 0; i <= 4; i++) {
      const x = -w / 2 + (w * i) / 4;
      pts.push(x, -h / 2, 0, x, h / 2, 0);
      const y = -h / 2 + (h * i) / 4;
      pts.push(-w / 2, y, 0, w / 2, y, 0);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(pts, 3));
    return geo;
  }, []);

  // Pre-build textures & curved broadsheet geometry
  const {
    paperGeo,
    frontTexture,
    wingTexture,
    imgBadgeTopTex,
    imgBadgeBottomTex,
    newsBadgeTopTex,
    newsBadgeBottomTex,
  } = useMemo(() => {
    const geo = new THREE.PlaneGeometry(1.94, 2.58, 36, 44);
    const pos = geo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const px = pos.getX(i);
      const py = pos.getY(i);
      const u = px / 0.97;
      const pageArch = (1 - u * u) * 0.07;
      const centerFold = -Math.exp(-Math.pow(py / 0.085, 2)) * 0.036;
      pos.setZ(i, pageArch + centerFold);
    }
    geo.computeVertexNormals();

    return {
      paperGeo: geo,
      frontTexture: createLegibleBroadsheetTexture(),
      wingTexture: createCompanionSheetTexture(),
      imgBadgeTopTex: createCalloutTexture("SMAUG VISION MODEL", "Global + 4x4 Spatial Patches", "#3B82F6"),
      imgBadgeBottomTex: createCalloutTexture("ELA RESIDUAL ISOLATED", "Local Compression Divergence", "#EF4444"),
      newsBadgeTopTex: createCalloutTexture("CLAIM ISOLATED", "Contradicted by primary record", "#EF4444"),
      newsBadgeBottomTex: createCalloutTexture("REGISTRY CORROBORATED", "Tier 1 archival records matched", "#3B82F6"),
    };
  }, []);

  useEffect(() => {
    return () => {
      imageScanMaterial.dispose();
      gridLinesGeo.dispose();
      paperGeo.dispose();
      frontTexture.dispose();
      wingTexture.dispose();
      imgBadgeTopTex.dispose();
      imgBadgeBottomTex.dispose();
      newsBadgeTopTex.dispose();
      newsBadgeBottomTex.dispose();
    };
  }, [
    imageScanMaterial,
    gridLinesGeo,
    paperGeo,
    frontTexture,
    wingTexture,
    imgBadgeTopTex,
    imgBadgeBottomTex,
    newsBadgeTopTex,
    newsBadgeBottomTex,
  ]);

  // Track exact elapsed time inside Scene 2 for smooth hinged spine unfold
  const newsEnterElapsedRef = useRef(0);

  useFrame(({ clock }, delta) => {
    const dt = Math.min(delta, 0.05);
    const t = clock.getElapsedTime();

    const isImg = activeScene === 1;
    const isNews = activeScene === 2;

    if (isNews) {
      newsEnterElapsedRef.current += dt;
    } else if (activeScene < 2) {
      newsEnterElapsedRef.current = 0;
    }

    // Damped Z-depth camera staging between Scene 1 (Image) and Scene 2 (Broadsheet)
    if (imageStageRef.current) {
      const targetZ = isImg ? 0 : activeScene < 1 ? -1.4 : -3.2;
      const targetScale = isImg ? 1.04 : 0.72;
      imageStageRef.current.position.z = THREE.MathUtils.damp(imageStageRef.current.position.z, targetZ, 7, dt);
      const s = THREE.MathUtils.damp(imageStageRef.current.scale.x, targetScale, 7, dt);
      imageStageRef.current.scale.setScalar(s);
      imageStageRef.current.visible = activeScene === 0 || imageStageRef.current.position.z > -2.9;
    }

    if (newsStageRef.current) {
      const targetZ = isNews ? 0 : activeScene < 2 ? -3.1 : 1.7;
      const targetScale = isNews ? 0.86 : 0.68;
      newsStageRef.current.position.z = THREE.MathUtils.damp(newsStageRef.current.position.z, targetZ, 7, dt);
      const s = THREE.MathUtils.damp(newsStageRef.current.scale.x, targetScale, 7, dt);
      newsStageRef.current.scale.setScalar(s);
      newsStageRef.current.visible =
        activeScene === 0 || (newsStageRef.current.position.z > -2.85 && newsStageRef.current.position.z < 1.45);
    }

    // Scene 1: Smooth 3D perspective specimen inspection + continuous vertical ELA optical sweep
    const imgSweepY = Math.cos(t * 1.15) * 0.72;
    imageShaderUniforms.uScanY.value = imgSweepY;

    if (imageRigRef.current) {
      imageRigRef.current.rotation.y = -0.14 + Math.sin(t * 0.55) * 0.22;
      imageRigRef.current.rotation.x = 0.08 + Math.cos(t * 0.42) * 0.03;
    }
    if (imageLaserRef.current) {
      imageLaserRef.current.position.y = imgSweepY;
    }
    if (imageGridRef.current) {
      imageGridRef.current.position.z = 0.14 + Math.sin(t * 1.1) * 0.012;
    }
    if (imgBadgeTopRef.current) {
      imgBadgeTopRef.current.position.z = 0.26 + Math.sin(t * 1.2) * 0.02;
    }
    if (imgBadgeBottomRef.current) {
      imgBadgeBottomRef.current.position.z = 0.28 + Math.cos(t * 1.2) * 0.02;
    }

    // Scene 2: Hinged Broadsheet unfold (using spine pivot at left edge!) + multi-layer Z parallax
    if (broadsheetGroupRef.current) {
      broadsheetGroupRef.current.rotation.y = -0.16 + Math.sin(t * 0.46) * 0.22;
      broadsheetGroupRef.current.rotation.x = 0.1 + Math.cos(t * 0.34) * 0.03;
    }
    if (wingSheetRef.current) {
      // Opens backward/outward smoothly around the spine hinge after Scene 2 enters
      const unfoldProgress = Math.min(1, newsEnterElapsedRef.current / 1.1);
      const easedUnfold = 1 - Math.pow(1 - unfoldProgress, 3);
      wingSheetRef.current.rotation.y = THREE.MathUtils.lerp(-0.08, -0.52, easedUnfold);
    }
    const newsSweep = ((t * 0.4) % 1) * 2.3 - 1.15;
    if (beamRef.current) {
      beamRef.current.position.y = -newsSweep;
    }
    if (newsBadgeTopRef.current) {
      newsBadgeTopRef.current.position.z = 0.27 + Math.sin(t * 1.1) * 0.025;
    }
    if (newsBadgeBottomRef.current) {
      newsBadgeBottomRef.current.position.z = 0.3 + Math.cos(t * 1.1) * 0.025;
    }
  });

  return (
    <>
      {/* SCENE 1: 3D Image Forensics & ELA Residual Stage */}
      <group ref={imageStageRef} position={[0, 0.02, -1.4]}>
        <group ref={imageRigRef}>
          {/* Layer -0.14: Matte brushed aluminum specimen mount plate */}
          <mesh position={[0, 0, -0.14]}>
            <boxGeometry args={[2.24, 1.72, 0.024]} />
            <meshStandardMaterial color="#0A0A0A" roughness={0.65} metalness={0.35} />
          </mesh>
          <mesh position={[0, 0, -0.126]}>
            <planeGeometry args={[2.22, 1.7]} />
            <meshBasicMaterial color="#262626" wireframe transparent opacity={0.45} />
          </mesh>

          {/* Layer 0.00: Crisp Real Photograph + Dynamic Optical ELA Shader */}
          <mesh material={imageScanMaterial} position={[0, 0, 0]}>
            <planeGeometry args={[2.08, 1.56]} />
          </mesh>

          {/* Layer +0.14: Floating 3D 4x4 Spatial ELA Cage (clear physical Z parallax) */}
          <group ref={imageGridRef} position={[0, 0, 0.14]}>
            <lineSegments geometry={gridLinesGeo}>
              <lineBasicMaterial color="#3B82F6" transparent opacity={0.48} />
            </lineSegments>
            {/* Central #EF4444 ELA Anomaly Frame locked over portrait torso/head zone */}
            <mesh position={[0, 0.09, 0.02]}>
              <ringGeometry args={[0.31, 0.324, 4]} />
              <meshBasicMaterial color="#EF4444" transparent opacity={0.85} side={THREE.DoubleSide} />
            </mesh>
          </group>

          {/* Layer +0.08: Physical optical scanner laser assembly */}
          <group ref={imageLaserRef} position={[0, 0, 0.08]}>
            <mesh>
              <planeGeometry args={[2.24, 0.018]} />
              <meshBasicMaterial color="#3B82F6" transparent opacity={0.95} />
            </mesh>
            <mesh position={[0, 0.08, -0.01]}>
              <planeGeometry args={[2.16, 0.15]} />
              <meshBasicMaterial color="#3B82F6" transparent opacity={0.08} />
            </mesh>
          </group>

          {/* Layer +0.26 / +0.28: Floating 3D Telemetry Callouts */}
          <mesh position={[0.68, 0.42, 0.14]}>
            <boxGeometry args={[0.008, 0.008, 0.2]} />
            <meshBasicMaterial color="#3B82F6" />
          </mesh>
          <mesh ref={imgBadgeTopRef} position={[0.74, 0.48, 0.26]} rotation={[0, -0.08, 0]}>
            <planeGeometry args={[0.88, 0.25]} />
            <meshBasicMaterial map={imgBadgeTopTex} />
          </mesh>

          <mesh position={[-0.14, -0.34, 0.14]}>
            <boxGeometry args={[0.008, 0.008, 0.22]} />
            <meshBasicMaterial color="#EF4444" />
          </mesh>
          <mesh ref={imgBadgeBottomRef} position={[-0.64, -0.44, 0.28]} rotation={[0, 0.06, 0]}>
            <planeGeometry args={[0.92, 0.26]} />
            <meshBasicMaterial map={imgBadgeBottomTex} />
          </mesh>
        </group>
      </group>

      {/* SCENE 2: 3D Folded Broadsheet Newspaper + Hinged Wing + Claim Callouts */}
      <group ref={newsStageRef} position={[0, 0, -3.1]}>
        <group ref={broadsheetGroupRef}>
          {/* Layer -0.16: Archival folio backing board */}
          <mesh position={[0.05, -0.03, -0.16]} rotation={[0, 0, 0.025]}>
            <boxGeometry args={[1.94, 2.58, 0.014]} />
            <meshStandardMaterial color="#070707" roughness={0.85} metalness={0.1} />
          </mesh>

          {/* Left Spine-Pivoted Hinged Companion Wing Sheet (/figma-3d-transforms transformOrigin hinge!) */}
          <group position={[-0.95, 0, -0.04]} ref={wingSheetRef}>
            <mesh position={[-0.48, 0, 0]}>
              <planeGeometry args={[0.96, 2.54]} />
              <meshStandardMaterial
                map={wingTexture}
                roughness={0.72}
                metalness={0.06}
                side={THREE.DoubleSide}
              />
            </mesh>
          </group>

          {/* Layer 0.00: Sculpted & curved legible Broadsheet Front Page */}
          <mesh geometry={paperGeo}>
            <meshStandardMaterial
              map={frontTexture}
              roughness={0.55}
              metalness={0.08}
              side={THREE.DoubleSide}
            />
          </mesh>

          {/* Layer +0.27: Floating Red Claim Callout anchored strictly to Col 2 Claim */}
          <mesh position={[0.02, -0.26, 0.15]}>
            <boxGeometry args={[0.008, 0.008, 0.22]} />
            <meshBasicMaterial color="#EF4444" />
          </mesh>
          <mesh ref={newsBadgeTopRef} position={[-0.22, -0.18, 0.27]} rotation={[0, 0.07, 0]}>
            <planeGeometry args={[0.92, 0.26]} />
            <meshBasicMaterial map={newsBadgeTopTex} />
          </mesh>

          {/* Layer +0.30: Floating Blue Source Corroboration anchored to Col 3 */}
          <mesh position={[0.66, 0.34, 0.16]}>
            <boxGeometry args={[0.008, 0.008, 0.24]} />
            <meshBasicMaterial color="#3B82F6" />
          </mesh>
          <mesh ref={newsBadgeBottomRef} position={[0.72, 0.44, 0.3]} rotation={[0, -0.08, 0]}>
            <planeGeometry args={[0.94, 0.27]} />
            <meshBasicMaterial map={newsBadgeBottomTex} />
          </mesh>

          {/* Optical verification reader laser sweep */}
          <group ref={beamRef} position={[0, 0, 0.11]}>
            <mesh>
              <planeGeometry args={[2.16, 0.018]} />
              <meshBasicMaterial color="#3B82F6" transparent opacity={0.95} />
            </mesh>
            <mesh position={[0, 0.075, -0.01]}>
              <planeGeometry args={[2.1, 0.14]} />
              <meshBasicMaterial color="#3B82F6" transparent opacity={0.09} />
            </mesh>
          </group>
        </group>
      </group>
    </>
  );
}

export function CinematicIntro({ onComplete }: CinematicIntroProps) {
  const prefersReducedMotion = useReducedMotion();
  const [scene, setScene] = useState<IntroScene>(0);
  const [phaseLabel, setPhaseLabel] = useState("Querying AI media & news verification tools");
  const [showBridgeSweep, setShowBridgeSweep] = useState(false);

  const progressFillRef = useRef<HTMLDivElement>(null);
  const progressPctRef = useRef<HTMLSpanElement>(null);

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
    const totalMs = 12800;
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

      if (elapsed < 3650) {
        nextScene = 0;
        nextLabel =
          elapsed < 2500
            ? "Querying AI media & news verification tools"
            : "Routing inquiry to VERIDICA forensic engine";
        if (elapsed >= 3300 && !bridgeShown) {
          bridgeShown = true;
          setShowBridgeSweep(true);
        }
      } else if (elapsed < 7850) {
        nextScene = 1;
        if (bridgeShown) {
          bridgeShown = false;
          setShowBridgeSweep(false);
        }
        nextLabel =
          elapsed < 6050
            ? "Scanning digital image & 4x4 ELA compression residuals"
            : "Calibrating Real vs. AI-generated likelihood";
      } else if (elapsed < 11500) {
        nextScene = 2;
        nextLabel =
          elapsed < 9800
            ? "Unfolding editorial archive & isolating factual claims"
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
            ? "02 / IMAGE FORENSICS"
            : scene === 2
            ? "03 / BROADSHEET AUDIT"
            : "04 / WORKBENCH"}
        </span>
      </div>

      {/* Shared 3D Perspective Stage */}
      <div
        className="relative z-10 flex flex-1 flex-col items-center justify-center px-4"
        style={{ perspective: "1200px" }}
      >
        {/* figma-use-motion aperture bridge beam firing cleanly during Search -> Image Scan transition */}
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

        {/* SCENE 0: Centered Search Pill Morphing + Typewriter Sequence */}
        <AnimatePresence>
          {scene === 0 && !prefersReducedMotion && (
            <motion.div
              key="scene-0"
              initial={{ opacity: 1, scale: 1, rotateX: 0, z: 0 }}
              exit={{
                opacity: 0,
                scale: 0.9,
                rotateX: 14,
                z: -180,
              }}
              transition={{ duration: 0.48, ease: EASE_OUT }}
              style={{ transformStyle: "preserve-3d" }}
              className="absolute inset-0 z-20 flex flex-col items-center justify-center px-4 text-center"
            >
              <CenteredSearchMotionSequence />
            </motion.div>
          )}
        </AnimatePresence>

        {/* SCENES 1 & 2: Pre-warmed Persistent 3D WebGL Canvas Stage */}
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
              <Canvas camera={{ position: [0, 0.02, 4.1], fov: 35 }} dpr={[1, 2]}>
                <ambientLight intensity={0.75} />
                <directionalLight position={[2.6, 2.8, 4.2]} intensity={1.85} color="#FFFFFF" />
                <directionalLight position={[-3.2, 1.0, 2.0]} intensity={1.0} color="#3B82F6" />
                <Suspense fallback={null}>
                  <UnifiedForensicStage activeScene={scene} />
                </Suspense>
              </Canvas>

              <AnimatePresence mode="wait">
                {scene === 1 && (
                  <motion.div
                    key="hud-1"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.28, ease: EASE_OUT }}
                    className="pointer-events-none absolute inset-0"
                  >
                    <div className="absolute left-3 top-3 rounded border border-[#262626] bg-[#000000]/85 px-2.5 py-1 font-mono text-[10px] text-[#FFFFFF]">
                      SMAUG + 4x4 ELA MATRIX
                    </div>
                    <div className="absolute right-3 top-3 rounded border border-[#EF4444]/60 bg-[#EF4444]/10 px-2.5 py-1 font-mono text-[10px] text-[#EF4444]">
                      PATCH RESIDUAL LOCK
                    </div>
                    <div className="absolute inset-x-0 bottom-0 flex items-center justify-between border-t border-[#262626]/80 bg-[#000000]/85 px-3.5 py-2 text-[11px] font-mono text-[#A3A3A3]">
                      <span>DIGITAL SPECIMEN INSPECTION</span>
                      <span className="text-[#3B82F6]">ELA HEATMAP SWEEP</span>
                    </div>
                  </motion.div>
                )}
                {scene === 2 && (
                  <motion.div
                    key="hud-2"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.28, ease: EASE_OUT }}
                    className="pointer-events-none absolute inset-0"
                  >
                    <div className="absolute left-3 top-3 rounded border border-[#262626] bg-[#000000]/85 px-2.5 py-1 font-mono text-[10px] text-[#FFFFFF]">
                      HINGED ARCHIVAL FOLIO
                    </div>
                    <div className="absolute right-3 top-3 rounded border border-[#3B82F6]/60 bg-[#3B82F6]/10 px-2.5 py-1 font-mono text-[10px] text-[#3B82F6]">
                      SOURCE CORROBORATION
                    </div>
                    <div className="absolute inset-x-0 bottom-0 flex items-center justify-between border-t border-[#262626]/80 bg-[#000000]/85 px-3.5 py-2 text-[11px] font-mono text-[#A3A3A3]">
                      <span>EDITORIAL BROADSHEET AUDIT</span>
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
                    ? "Global Smaug vision & spatial compression residual preview"
                    : "Primary public record check & claim isolation"}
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

      {/* Bottom 0-100% GPU-Composited Loading Bar */}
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
