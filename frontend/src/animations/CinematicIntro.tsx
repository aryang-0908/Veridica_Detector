import { Canvas, useFrame } from "@react-three/fiber";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { SkipForward } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";

interface CinematicIntroProps {
  onComplete: () => void;
}

type IntroScene = 1 | 2 | 3;

const EASE_OUT = [0.16, 1, 0.3, 1] as const;

function FaceScanMesh() {
  const groupRef = useRef<THREE.Group>(null);
  const scanRingRef = useRef<THREE.Mesh>(null);

  const landmarks = useMemo(() => {
    const pts: [number, number, number][] = [
      [-0.42, 0.25, 0.88],
      [-0.32, 0.28, 0.92],
      [-0.22, 0.25, 0.9],
      [-0.45, 0.4, 0.84],
      [-0.25, 0.42, 0.89],
      [0.42, 0.25, 0.88],
      [0.32, 0.28, 0.92],
      [0.22, 0.25, 0.9],
      [0.45, 0.4, 0.84],
      [0.25, 0.42, 0.89],
      [0, 0.28, 0.98],
      [0, 0.08, 1.08],
      [0, -0.06, 1.12],
      [-0.12, -0.1, 0.98],
      [0.12, -0.1, 0.98],
      [-0.24, -0.34, 0.9],
      [0, -0.31, 0.96],
      [0.24, -0.34, 0.9],
      [0, -0.43, 0.92],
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
      groupRef.current.rotation.y = Math.sin(t * 0.8) * 0.42;
      groupRef.current.rotation.x = Math.sin(t * 0.45) * 0.07;
    }
    if (scanRingRef.current) {
      scanRingRef.current.position.y = Math.sin(t * 2.5) * 1.1;
    }
  });

  return (
    <group ref={groupRef}>
      <mesh scale={[0.88, 1.16, 0.96]}>
        <icosahedronGeometry args={[1.05, 3]} />
        <meshStandardMaterial
          color="#36D6C3"
          wireframe
          transparent
          opacity={0.38}
          emissive="#36D6C3"
          emissiveIntensity={0.25}
        />
      </mesh>

      <mesh scale={[0.84, 1.12, 0.92]}>
        <sphereGeometry args={[1.02, 32, 32]} />
        <meshStandardMaterial
          color="#131E29"
          transparent
          opacity={0.75}
          roughness={0.4}
          metalness={0.5}
        />
      </mesh>

      {landmarks.map((pos, idx) => (
        <mesh key={idx} position={pos}>
          <sphereGeometry args={[0.026, 12, 12]} />
          <meshBasicMaterial color={idx % 3 === 0 ? "#568BFF" : "#36D6C3"} />
        </mesh>
      ))}

      <mesh ref={scanRingRef} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[1.22, 0.015, 16, 64]} />
        <meshBasicMaterial color="#36D6C3" transparent opacity={0.9} />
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
      groupRef.current.rotation.y = Math.sin(t * 0.85) * 0.36;
      groupRef.current.rotation.x = -0.1 + Math.cos(t * 0.6) * 0.05;
      groupRef.current.position.y = Math.sin(t * 1.4) * 0.06;
    }
    if (beamRef.current) {
      beamRef.current.position.y = Math.sin(t * 2.5) * 1.05;
    }
  });

  return (
    <group ref={groupRef}>
      <mesh>
        <boxGeometry args={[2.1, 2.55, 0.05]} />
        <meshStandardMaterial color="#131E29" roughness={0.4} metalness={0.3} />
      </mesh>

      <mesh>
        <boxGeometry args={[2.12, 2.57, 0.06]} />
        <meshBasicMaterial color="#293A48" wireframe />
      </mesh>

      {/* Masthead */}
      <mesh position={[0, 0.96, 0.04]}>
        <boxGeometry args={[1.75, 0.22, 0.02]} />
        <meshBasicMaterial color="#36D6C3" transparent opacity={0.85} />
      </mesh>

      {/* Headline */}
      <mesh position={[0, 0.62, 0.04]}>
        <boxGeometry args={[1.75, 0.14, 0.02]} />
        <meshBasicMaterial color="#568BFF" transparent opacity={0.9} />
      </mesh>

      {/* Columns */}
      {[-0.55, 0, 0.55].map((xPos, colIdx) =>
        [0.3, 0.1, -0.1, -0.3, -0.5, -0.7, -0.9].map((yPos, rowIdx) => (
          <mesh key={`${colIdx}-${rowIdx}`} position={[xPos, yPos, 0.04]}>
            <boxGeometry args={[0.46, 0.065, 0.015]} />
            <meshBasicMaterial
              color={(colIdx + rowIdx) % 4 === 0 ? "#36D6C3" : "#293A48"}
              transparent
              opacity={(colIdx + rowIdx) % 4 === 0 ? 0.85 : 0.8}
            />
          </mesh>
        ))
      )}

      {/* Scanning Beam */}
      <mesh ref={beamRef} position={[0, 0, 0.1]}>
        <boxGeometry args={[2.3, 0.045, 0.03]} />
        <meshBasicMaterial color="#36D6C3" transparent opacity={0.95} />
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
      setProgress(100);
      setScene(3);
      const quickTimer = window.setTimeout(onComplete, 900);
      return () => window.clearTimeout(quickTimer);
    }

    const start = performance.now();
    const totalMs = 8500; // 8.5 seconds (7-10s target)

    const interval = window.setInterval(() => {
      const elapsed = performance.now() - start;
      const pct = Math.min(100, (elapsed / totalMs) * 100);
      setProgress(pct);

      if (elapsed < 3100) {
        setScene(1);
        if (elapsed > 1700) setFaceResultIndex(1);
      } else if (elapsed < 6200) {
        setScene(2);
        if (elapsed > 4800) setNewsResultIndex(1);
      } else {
        setScene(3);
      }

      if (elapsed >= totalMs) {
        window.clearInterval(interval);
        onComplete();
      }
    }, 40);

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
      transition={{ duration: 0.45, ease: EASE_OUT }}
      className="fixed inset-0 z-50 flex flex-col justify-between bg-[#0B1118] text-[#F3F5F4] surface-grid overflow-hidden"
    >
      {/* Top Bar */}
      <div className="relative z-10 flex items-center justify-between border-b border-[#293A48] bg-[#0B1118]/90 px-6 py-4 sm:px-10">
        <div className="flex items-center gap-3">
          <span className="h-2 w-2 rounded-full bg-[#36D6C3]" />
          <span className="text-xs font-medium tracking-[0.12em] text-[#9BAAB5]">
            VERIDICA: SYSTEM INITIALIZATION
          </span>
        </div>

        <button
          type="button"
          onClick={onComplete}
          className="inline-flex items-center gap-2 rounded-md border border-[#293A48] bg-[#131E29] px-3.5 py-1.5 text-xs font-medium text-[#F3F5F4] hover:border-[#36D6C3] transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#36D6C3]"
        >
          <span>Skip intro</span>
          <SkipForward className="h-3.5 w-3.5 text-[#36D6C3]" />
        </button>
      </div>

      {/* Main 3D Stage */}
      <div className="relative z-10 flex flex-1 flex-col items-center justify-center px-4">
        <AnimatePresence mode="wait">
          {scene === 1 && !prefersReducedMotion && (
            <motion.div
              key="scene-1"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.35, ease: EASE_OUT }}
              className="flex w-full max-w-xl flex-col items-center text-center"
            >
              <div className="h-[290px] w-full sm:h-[340px] rounded-lg border border-[#293A48] bg-[#131E29]/80">
                <Canvas camera={{ position: [0, 0, 3.6], fov: 45 }}>
                  <ambientLight intensity={0.85} />
                  <pointLight position={[3, 3, 4]} intensity={1.8} color="#36D6C3" />
                  <pointLight position={[-3, -2, 3]} intensity={1.1} color="#568BFF" />
                  <FaceScanMesh />
                </Canvas>
              </div>

              <p className="mt-5 text-base font-medium text-[#F3F5F4]">
                Scanning 3D facial geometry for synthetic artifacts...
              </p>

              <div className="mt-4 flex flex-wrap items-center justify-center gap-3">
                <span
                  className={`rounded-md border px-3.5 py-1 text-xs font-semibold tracking-wider transition-colors ${
                    faceResultIndex === 0
                      ? "border-[#34C78A] bg-[#34C78A]/15 text-[#34C78A]"
                      : "border-[#293A48] bg-[#131E29] text-[#9BAAB5]"
                  }`}
                >
                  REAL IMAGE
                </span>
                <span
                  className={`rounded-md border px-3.5 py-1 text-xs font-semibold tracking-wider transition-colors ${
                    faceResultIndex === 1
                      ? "border-[#F16F76] bg-[#F16F76]/15 text-[#F16F76]"
                      : "border-[#293A48] bg-[#131E29] text-[#9BAAB5]"
                  }`}
                >
                  AI GENERATED
                </span>
              </div>
              <p className="mt-3 text-[11px] text-[#9BAAB5]">
                Simulated introductory preview (not live inference)
              </p>
            </motion.div>
          )}

          {scene === 2 && !prefersReducedMotion && (
            <motion.div
              key="scene-2"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.35, ease: EASE_OUT }}
              className="flex w-full max-w-xl flex-col items-center text-center"
            >
              <div className="h-[290px] w-full sm:h-[340px] rounded-lg border border-[#293A48] bg-[#131E29]/80">
                <Canvas camera={{ position: [0, 0, 4.1], fov: 45 }}>
                  <ambientLight intensity={0.9} />
                  <pointLight position={[3, 2, 4]} intensity={1.8} color="#568BFF" />
                  <pointLight position={[-3, -2, 3]} intensity={1.3} color="#36D6C3" />
                  <NewspaperScanMesh />
                </Canvas>
              </div>

              <p className="mt-5 text-base font-medium text-[#F3F5F4]">
                Scanning news article structure and source claims...
              </p>

              <div className="mt-4 flex flex-wrap items-center justify-center gap-3">
                <span
                  className={`rounded-md border px-3.5 py-1 text-xs font-semibold tracking-wider transition-colors ${
                    newsResultIndex === 0
                      ? "border-[#34C78A] bg-[#34C78A]/15 text-[#34C78A]"
                      : "border-[#293A48] bg-[#131E29] text-[#9BAAB5]"
                  }`}
                >
                  REAL NEWS
                </span>
                <span
                  className={`rounded-md border px-3.5 py-1 text-xs font-semibold tracking-wider transition-colors ${
                    newsResultIndex === 1
                      ? "border-[#F1B95B] bg-[#F1B95B]/15 text-[#F1B95B]"
                      : "border-[#293A48] bg-[#131E29] text-[#9BAAB5]"
                  }`}
                >
                  FAKE / MISLEADING
                </span>
              </div>
              <p className="mt-3 text-[11px] text-[#9BAAB5]">
                Simulated introductory preview (not live verification)
              </p>
            </motion.div>
          )}

          {(scene === 3 || prefersReducedMotion) && (
            <motion.div
              key="scene-3"
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.45, ease: EASE_OUT }}
              className="relative flex flex-col items-center text-center px-4"
            >
              {/* Crisp Framed Focus Reveal */}
              <motion.div
                initial={{ borderColor: "#293A48" }}
                animate={{ borderColor: "#36D6C3" }}
                transition={{ duration: 0.8, ease: EASE_OUT }}
                className="relative rounded-lg border bg-[#131E29] px-10 py-10 sm:px-16 sm:py-12"
              >
                {/* Corner registration frames */}
                <span className="absolute left-2 top-2 h-3 w-3 border-l-2 border-t-2 border-[#36D6C3]" />
                <span className="absolute right-2 top-2 h-3 w-3 border-r-2 border-t-2 border-[#36D6C3]" />
                <span className="absolute bottom-2 left-2 h-3 w-3 border-b-2 border-l-2 border-[#36D6C3]" />
                <span className="absolute bottom-2 right-2 h-3 w-3 border-b-2 border-r-2 border-[#36D6C3]" />

                <motion.h1
                  initial={{ y: 14, opacity: 0 }}
                  animate={{ y: 0, opacity: 1 }}
                  transition={{ duration: 0.5, ease: EASE_OUT }}
                  className="font-editorial text-5xl font-bold tracking-[0.14em] text-[#F3F5F4] sm:text-6xl"
                >
                  VERIDICA
                </motion.h1>
                <motion.p
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ delay: 0.25, duration: 0.4 }}
                  className="mt-3 text-sm text-[#9BAAB5] sm:text-base"
                >
                  See Beyond the Image. Verify Beyond the Headlines.
                </motion.p>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Bottom 0-100% Loading Bar */}
      <div className="relative z-10 mx-auto w-full max-w-xl px-6 pb-8">
        <div className="mb-2 flex items-center justify-between text-xs text-[#9BAAB5]">
          <span>
            {scene === 1 && "Scanning 3D Facial Geometry"}
            {scene === 2 && "Scanning 3D News Broadsheet"}
            {scene === 3 && "Launching VERIDICA Workbench"}
          </span>
          <span className="font-mono font-medium text-[#36D6C3]">
            {Math.round(progress)}%
          </span>
        </div>
        <div className="h-2 w-full overflow-hidden rounded-sm border border-[#293A48] bg-[#131E29]">
          <div
            className="h-full bg-[#36D6C3] transition-all duration-75"
            style={{ width: `${progress}%` }}
          />
        </div>
      </div>
    </motion.div>
  );
}
