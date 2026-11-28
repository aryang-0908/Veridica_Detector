import { Canvas, useFrame } from "@react-three/fiber";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { SkipForward } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";

interface CinematicIntroProps {
  onComplete: () => void;
}

type IntroScene = 1 | 2 | 3;

function FaceScanMesh() {
  const groupRef = useRef<THREE.Group>(null);
  const scanRingRef = useRef<THREE.Mesh>(null);

  // Sculpted 3D facial landmark points (eyes, brow, nose, cheeks, lips, jaw)
  const landmarks = useMemo(() => {
    const pts: [number, number, number][] = [
      // Left eye & brow
      [-0.42, 0.25, 0.88],
      [-0.32, 0.28, 0.92],
      [-0.22, 0.25, 0.9],
      [-0.45, 0.4, 0.84],
      [-0.25, 0.42, 0.89],
      // Right eye & brow
      [0.42, 0.25, 0.88],
      [0.32, 0.28, 0.92],
      [0.22, 0.25, 0.9],
      [0.45, 0.4, 0.84],
      [0.25, 0.42, 0.89],
      // Nose bridge & tip
      [0, 0.28, 0.98],
      [0, 0.08, 1.08],
      [0, -0.06, 1.12],
      [-0.12, -0.1, 0.98],
      [0.12, -0.1, 0.98],
      // Mouth
      [-0.24, -0.34, 0.9],
      [0, -0.31, 0.96],
      [0.24, -0.34, 0.9],
      [0, -0.43, 0.92],
      // Cheekbones & Jawline
      [-0.65, 0.02, 0.65],
      [0.65, 0.02, 0.65],
      [-0.56, -0.42, 0.62],
      [0.56, -0.42, 0.62],
      [-0.32, -0.74, 0.7],
      [0.32, -0.74, 0.7],
      [0, -0.88, 0.76],
    ];
    return pts;
  }, []);

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    if (groupRef.current) {
      groupRef.current.rotation.y = Math.sin(t * 0.75) * 0.45;
      groupRef.current.rotation.x = Math.sin(t * 0.4) * 0.08;
    }
    if (scanRingRef.current) {
      scanRingRef.current.position.y = Math.sin(t * 2.4) * 1.1;
    }
  });

  return (
    <group ref={groupRef}>
      {/* Stylized cranial/facial wireframe volume */}
      <mesh scale={[0.88, 1.16, 0.96]}>
        <icosahedronGeometry args={[1.05, 3]} />
        <meshStandardMaterial
          color="#0ea5e9"
          wireframe
          transparent
          opacity={0.32}
          emissive="#22d3ee"
          emissiveIntensity={0.45}
        />
      </mesh>

      {/* Inner translucent holographic core */}
      <mesh scale={[0.84, 1.12, 0.92]}>
        <sphereGeometry args={[1.02, 32, 32]} />
        <meshStandardMaterial
          color="#082f49"
          transparent
          opacity={0.42}
          roughness={0.3}
          metalness={0.6}
        />
      </mesh>

      {/* Facial tracking landmarks */}
      {landmarks.map((pos, idx) => (
        <mesh key={idx} position={pos}>
          <sphereGeometry args={[0.028, 12, 12]} />
          <meshBasicMaterial color={idx % 3 === 0 ? "#a78bfa" : "#22d3ee"} />
        </mesh>
      ))}

      {/* Animated laser scanning ring */}
      <mesh ref={scanRingRef} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[1.22, 0.016, 16, 64]} />
        <meshBasicMaterial color="#22d3ee" transparent opacity={0.95} />
      </mesh>
    </group>
  );
}

function NewspaperScanMesh() {
  const groupRef = useRef<THREE.Group>(null);
  const beamRef = useRef<THREE.Mesh>(null);

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    if (groupRef.current) {
      groupRef.current.rotation.y = Math.sin(t * 0.85) * 0.38;
      groupRef.current.rotation.x = -0.12 + Math.cos(t * 0.6) * 0.06;
      groupRef.current.position.y = Math.sin(t * 1.5) * 0.08;
    }
    if (beamRef.current) {
      beamRef.current.position.y = Math.sin(t * 2.5) * 1.05;
    }
  });

  return (
    <group ref={groupRef}>
      {/* Broadsheet backing */}
      <mesh>
        <boxGeometry args={[2.1, 2.55, 0.05]} />
        <meshStandardMaterial
          color="#0f172a"
          roughness={0.35}
          metalness={0.4}
        />
      </mesh>

      {/* Wireframe border */}
      <mesh>
        <boxGeometry args={[2.13, 2.58, 0.06]} />
        <meshBasicMaterial color="#38bdf8" wireframe transparent opacity={0.35} />
      </mesh>

      {/* Masthead block */}
      <mesh position={[0, 0.96, 0.04]}>
        <boxGeometry args={[1.75, 0.24, 0.02]} />
        <meshBasicMaterial color="#38bdf8" transparent opacity={0.85} />
      </mesh>

      {/* Headline highlight bar */}
      <mesh position={[0, 0.62, 0.04]}>
        <boxGeometry args={[1.75, 0.16, 0.02]} />
        <meshBasicMaterial color="#a78bfa" transparent opacity={0.9} />
      </mesh>

      {/* Article columns */}
      {[-0.55, 0, 0.55].map((xPos, colIdx) =>
        [0.3, 0.1, -0.1, -0.3, -0.5, -0.7, -0.9].map((yPos, rowIdx) => (
          <mesh
            key={`${colIdx}-${rowIdx}`}
            position={[xPos, yPos, 0.04]}
          >
            <boxGeometry args={[0.46, 0.07, 0.015]} />
            <meshBasicMaterial
              color={(colIdx + rowIdx) % 4 === 0 ? "#22d3ee" : "#475569"}
              transparent
              opacity={(colIdx + rowIdx) % 4 === 0 ? 0.85 : 0.6}
            />
          </mesh>
        ))
      )}

      {/* Scanning beam */}
      <mesh ref={beamRef} position={[0, 0, 0.1]}>
        <boxGeometry args={[2.35, 0.055, 0.03]} />
        <meshBasicMaterial color="#22d3ee" transparent opacity={0.9} />
      </mesh>
    </group>
  );
}

export function CinematicIntro({ onComplete }: CinematicIntroProps) {
  const prefersReducedMotion = useReducedMotion();
  const [scene, setScene] = useState<IntroScene>(1);
  const [progress, setProgress] = useState(0);
  const [faceResultIndex, setFaceResultIndex] = useState(0);
  const [newsResultIndex, setNewsResultIndex] = useState(0);

  useEffect(() => {
    if (prefersReducedMotion) {
      const quickTimer = window.setTimeout(onComplete, 900);
      return () => window.clearTimeout(quickTimer);
    }

    const start = performance.now();
    const totalMs = 10500;

    const interval = window.setInterval(() => {
      const elapsed = performance.now() - start;
      const pct = Math.min(100, (elapsed / totalMs) * 100);
      setProgress(pct);

      if (elapsed < 3800) {
        setScene(1);
        if (elapsed > 2300) setFaceResultIndex(1);
      } else if (elapsed < 7400) {
        setScene(2);
        if (elapsed > 5900) setNewsResultIndex(1);
      } else {
        setScene(3);
      }

      if (elapsed >= totalMs) {
        window.clearInterval(interval);
        onComplete();
      }
    }, 50);

    return () => window.clearInterval(interval);
  }, [onComplete, prefersReducedMotion]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onComplete();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onComplete]);

  return (
    <motion.div
      initial={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.6 }}
      className="fixed inset-0 z-50 flex flex-col justify-between bg-[#030612] text-slate-100 overflow-hidden"
    >
      {/* Top HUD */}
      <div className="relative z-10 flex items-center justify-between px-6 py-5 sm:px-10">
        <div className="flex items-center gap-3">
          <span className="h-2.5 w-2.5 rounded-full bg-cyan-400 animate-pulse" />
          <span className="font-display text-xs tracking-[0.28em] text-cyan-300 uppercase">
            VERIDICA // FORENSIC BOOT SEQUENCE
          </span>
        </div>

        <button
          type="button"
          onClick={onComplete}
          className="inline-flex items-center gap-2 rounded-full border border-cyan-400/30 bg-slate-900/70 px-4 py-1.5 text-xs font-semibold uppercase tracking-wider text-cyan-200 hover:bg-cyan-500/20 hover:border-cyan-300 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
        >
          <span>Skip Intro</span>
          <SkipForward className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Main 3D Stage & Overlays */}
      <div className="relative z-10 flex flex-1 flex-col items-center justify-center px-4">
        <AnimatePresence mode="wait">
          {scene === 1 && !prefersReducedMotion && (
            <motion.div
              key="scene-1"
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 1.04 }}
              transition={{ duration: 0.5 }}
              className="flex w-full max-w-2xl flex-col items-center text-center"
            >
              <div className="h-[300px] w-full sm:h-[360px]">
                <Canvas camera={{ position: [0, 0, 3.6], fov: 45 }}>
                  <ambientLight intensity={0.8} />
                  <pointLight position={[3, 3, 4]} intensity={2} color="#22d3ee" />
                  <pointLight position={[-3, -2, 3]} intensity={1.2} color="#8b5cf6" />
                  <FaceScanMesh />
                </Canvas>
              </div>

              <p className="mt-2 font-heading text-lg font-medium tracking-wide text-cyan-200">
                Analyzing facial authenticity...
              </p>

              <div className="mt-4 flex flex-wrap items-center justify-center gap-3">
                <span
                  className={`rounded-full border px-4 py-1 text-xs font-bold tracking-widest transition-all ${
                    faceResultIndex === 0
                      ? "border-emerald-400/60 bg-emerald-500/20 text-emerald-300"
                      : "border-slate-700 bg-slate-900/50 text-slate-500"
                  }`}
                >
                  REAL IMAGE
                </span>
                <span
                  className={`rounded-full border px-4 py-1 text-xs font-bold tracking-widest transition-all ${
                    faceResultIndex === 1
                      ? "border-rose-400/60 bg-rose-500/20 text-rose-300"
                      : "border-slate-700 bg-slate-900/50 text-slate-500"
                  }`}
                >
                  AI GENERATED / FAKE
                </span>
              </div>
              <p className="mt-3 text-[11px] uppercase tracking-[0.2em] text-slate-500">
                Simulated Introductory Animation — Not Live AI Inference
              </p>
            </motion.div>
          )}

          {scene === 2 && !prefersReducedMotion && (
            <motion.div
              key="scene-2"
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 1.04 }}
              transition={{ duration: 0.5 }}
              className="flex w-full max-w-2xl flex-col items-center text-center"
            >
              <div className="h-[300px] w-full sm:h-[360px]">
                <Canvas camera={{ position: [0, 0, 4.1], fov: 45 }}>
                  <ambientLight intensity={0.9} />
                  <pointLight position={[3, 2, 4]} intensity={2} color="#8b5cf6" />
                  <pointLight position={[-3, -2, 3]} intensity={1.4} color="#22d3ee" />
                  <NewspaperScanMesh />
                </Canvas>
              </div>

              <p className="mt-2 font-heading text-lg font-medium tracking-wide text-violet-200">
                Verifying news credibility...
              </p>

              <div className="mt-4 flex flex-wrap items-center justify-center gap-3">
                <span
                  className={`rounded-full border px-4 py-1 text-xs font-bold tracking-widest transition-all ${
                    newsResultIndex === 0
                      ? "border-emerald-400/60 bg-emerald-500/20 text-emerald-300"
                      : "border-slate-700 bg-slate-900/50 text-slate-500"
                  }`}
                >
                  VERIFIED
                </span>
                <span
                  className={`rounded-full border px-4 py-1 text-xs font-bold tracking-widest transition-all ${
                    newsResultIndex === 1
                      ? "border-amber-400/60 bg-amber-500/20 text-amber-300"
                      : "border-slate-700 bg-slate-900/50 text-slate-500"
                  }`}
                >
                  MISLEADING / UNVERIFIED
                </span>
              </div>
              <p className="mt-3 text-[11px] uppercase tracking-[0.2em] text-slate-500">
                Simulated Introductory Animation — Not Live Verification
              </p>
            </motion.div>
          )}

          {(scene === 3 || prefersReducedMotion) && (
            <motion.div
              key="scene-3"
              initial={{ opacity: 0, scale: 0.92 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.6 }}
              className="relative flex flex-col items-center text-center px-6 py-12"
            >
              <div className="relative glass-card rounded-3xl px-10 py-10 sm:px-16 sm:py-12 border border-cyan-400/35">
                <h1 className="font-display text-5xl font-black tracking-[0.22em] sm:text-7xl bg-gradient-to-r from-white via-cyan-200 to-violet-300 bg-clip-text text-transparent">
                  VERIDICA
                </h1>
                <p className="mt-4 font-sora text-sm sm:text-lg tracking-wide text-cyan-100/90">
                  See Beyond the Image. Verify Beyond the Headlines.
                </p>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Progress Indicator */}
      <div className="relative z-10 mx-auto w-full max-w-xl px-6 pb-8">
        <div className="mb-2 flex items-center justify-between text-[11px] uppercase tracking-[0.2em] text-slate-400">
          <span>
            {scene === 1 && "01 / Visual Forensics"}
            {scene === 2 && "02 / Claim Intelligence"}
            {scene === 3 && "03 / Initializing Platform"}
          </span>
          <span>{Math.round(progress)}%</span>
        </div>
        <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-800/80">
          <div
            className="h-full rounded-full bg-gradient-to-r from-cyan-400 via-blue-500 to-violet-500 transition-all duration-100"
            style={{ width: `${progress}%` }}
          />
        </div>
      </div>
    </motion.div>
  );
}
