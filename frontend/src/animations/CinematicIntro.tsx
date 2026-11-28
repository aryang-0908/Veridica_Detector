import { Canvas, useFrame } from "@react-three/fiber";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";

interface CinematicIntroProps {
  onComplete: () => void;
}

type IntroScene = 1 | 2 | 3;

const EASE_OUT = [0.16, 1, 0.3, 1] as const;

function ArchitecturalFaceMesh() {
  const groupRef = useRef<THREE.Group>(null);
  const scanPlaneRef = useRef<THREE.Mesh>(null);

  // Subtle anatomical reference points (muted, non-gamey)
  const landmarks = useMemo(() => {
    const pts: [number, number, number][] = [
      [-0.36, 0.24, 0.88],
      [0.36, 0.24, 0.88],
      [0, 0.14, 1.02],
      [0, -0.05, 1.08],
      [-0.22, -0.34, 0.9],
      [0.22, -0.34, 0.9],
      [-0.58, -0.1, 0.68],
      [0.58, -0.1, 0.68],
      [0, -0.82, 0.74],
    ];
    return pts;
  }, []);

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    if (groupRef.current) {
      // Slow, restrained editorial turn (no fast spinning)
      groupRef.current.rotation.y = Math.sin(t * 0.35) * 0.28;
      groupRef.current.rotation.x = 0.06 + Math.cos(t * 0.25) * 0.03;
    }
    if (scanPlaneRef.current) {
      // Smooth single-direction optical sweep
      const cycle = ((t * 0.45) % 1) * 2.2 - 1.1;
      scanPlaneRef.current.position.y = -cycle;
    }
  });

  return (
    <group ref={groupRef}>
      {/* Matte black sculptural volume */}
      <mesh scale={[0.84, 1.12, 0.92]}>
        <sphereGeometry args={[1.0, 36, 36]} />
        <meshStandardMaterial
          color="#0A0A0A"
          roughness={0.75}
          metalness={0.15}
        />
      </mesh>

      {/* Hairline structural lattice */}
      <mesh scale={[0.855, 1.135, 0.935]}>
        <icosahedronGeometry args={[1.02, 2]} />
        <meshBasicMaterial color="#262626" wireframe transparent opacity={0.75} />
      </mesh>

      {/* Minimalist reference markers */}
      {landmarks.map((pos, idx) => (
        <mesh key={idx} position={pos}>
          <sphereGeometry args={[0.018, 10, 10]} />
          <meshBasicMaterial color={idx % 3 === 0 ? "#EF4444" : "#3B82F6"} transparent opacity={0.9} />
        </mesh>
      ))}

      {/* Hairline horizontal optical scan plane */}
      <mesh ref={scanPlaneRef} rotation={[Math.PI / 2, 0, 0]}>
        <ringGeometry args={[1.08, 1.105, 64]} />
        <meshBasicMaterial
          color="#3B82F6"
          side={THREE.DoubleSide}
          transparent
          opacity={0.85}
        />
      </mesh>
    </group>
  );
}

function EditorialBroadsheetMesh() {
  const groupRef = useRef<THREE.Group>(null);
  const beamRef = useRef<THREE.Mesh>(null);

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    if (groupRef.current) {
      // Subtle architectural perspective tilt (no bobbing)
      groupRef.current.rotation.y = -0.18 + Math.sin(t * 0.35) * 0.16;
      groupRef.current.rotation.x = -0.12;
    }
    if (beamRef.current) {
      const cycle = ((t * 0.45) % 1) * 2.1 - 1.05;
      beamRef.current.position.y = -cycle;
    }
  });

  return (
    <group ref={groupRef}>
      {/* Matte paper plate */}
      <mesh>
        <boxGeometry args={[2.05, 2.5, 0.035]} />
        <meshStandardMaterial color="#0A0A0A" roughness={0.8} metalness={0.1} />
      </mesh>

      {/* 1px border frame */}
      <mesh position={[0, 0, 0.02]}>
        <planeGeometry args={[1.98, 2.43]} />
        <meshBasicMaterial color="#262626" wireframe />
      </mesh>

      {/* Masthead rule */}
      <mesh position={[0, 0.94, 0.025]}>
        <planeGeometry args={[1.7, 0.14]} />
        <meshBasicMaterial color="#171717" />
      </mesh>

      {/* Headline bar */}
      <mesh position={[0, 0.66, 0.025]}>
        <planeGeometry args={[1.7, 0.1]} />
        <meshBasicMaterial color="#FFFFFF" transparent opacity={0.8} />
      </mesh>

      {/* Editorial columns */}
      {[-0.55, 0, 0.55].map((xPos, colIdx) =>
        [0.36, 0.16, -0.04, -0.24, -0.44, -0.64, -0.84].map((yPos, rowIdx) => (
          <mesh key={`${colIdx}-${rowIdx}`} position={[xPos, yPos, 0.025]}>
            <planeGeometry args={[0.45, 0.045]} />
            <meshBasicMaterial
              color={colIdx === 1 && rowIdx === 2 ? "#EF4444" : "#262626"}
              transparent
              opacity={colIdx === 1 && rowIdx === 2 ? 0.85 : 0.9}
            />
          </mesh>
        ))
      )}

      {/* Hairline optical reader */}
      <mesh ref={beamRef} position={[0, 0, 0.04]}>
        <planeGeometry args={[2.15, 0.018]} />
        <meshBasicMaterial color="#3B82F6" transparent opacity={0.9} />
      </mesh>
    </group>
  );
}

export function CinematicIntro({ onComplete }: CinematicIntroProps) {
  const prefersReducedMotion = useReducedMotion();
  const [scene, setScene] = useState<IntroScene>(1);
  const [progress, setProgress] = useState(0);
  const [phaseLabel, setPhaseLabel] = useState("Analyzing visual authenticity");

  useEffect(() => {
    if (prefersReducedMotion) {
      setProgress(100);
      setScene(3);
      const quickTimer = window.setTimeout(onComplete, 800);
      return () => window.clearTimeout(quickTimer);
    }

    const start = performance.now();
    const totalMs = 8500;

    const interval = window.setInterval(() => {
      const elapsed = performance.now() - start;
      const pct = Math.min(100, (elapsed / totalMs) * 100);
      setProgress(pct);

      if (elapsed < 3200) {
        setScene(1);
        setPhaseLabel(
          elapsed < 1800
            ? "Inspecting facial geometry and compression residuals"
            : "Assessment ready: Real vs. AI-generated"
        );
      } else if (elapsed < 6400) {
        setScene(2);
        setPhaseLabel(
          elapsed < 5000
            ? "Cross-referencing headline claims against public sources"
            : "Assessment ready: Supported vs. Misleading"
        );
      } else {
        setScene(3);
        setPhaseLabel("Opening VERIDICA Workbench");
      }

      if (elapsed >= totalMs) {
        window.clearInterval(interval);
        onComplete();
      }
    }, 40);

    return () => window.clearInterval(interval);
  }, [onComplete, prefersReducedMotion]);

  return (
    <motion.div
      initial={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.4, ease: EASE_OUT }}
      className="fixed inset-0 z-50 flex flex-col justify-between bg-[#000000] text-[#FFFFFF] surface-grid overflow-hidden"
    >
      {/* Minimal Header */}
      <div className="relative z-10 flex items-center justify-between border-b border-[#262626] bg-[#000000] px-6 py-4 sm:px-10">
        <span className="font-editorial text-sm font-semibold tracking-wide text-[#FFFFFF]">
          VERIDICA
        </span>
        <span className="font-mono text-[11px] text-[#A3A3A3]">
          FORENSIC INITIALIZATION
        </span>
      </div>

      {/* Main Stage */}
      <div className="relative z-10 flex flex-1 flex-col items-center justify-center px-4">
        <AnimatePresence mode="wait">
          {scene === 1 && !prefersReducedMotion && (
            <motion.div
              key="scene-1"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.35, ease: EASE_OUT }}
              className="flex w-full max-w-lg flex-col items-center text-center"
            >
              <div className="h-[280px] w-full sm:h-[320px] rounded border border-[#262626] bg-[#0A0A0A]">
                <Canvas camera={{ position: [0, 0, 3.6], fov: 42 }}>
                  <ambientLight intensity={0.9} />
                  <directionalLight position={[2, 3, 4]} intensity={1.1} color="#FFFFFF" />
                  <directionalLight position={[-3, -2, 2]} intensity={0.6} color="#3B82F6" />
                  <ArchitecturalFaceMesh />
                </Canvas>
              </div>
              <p className="mt-5 text-sm font-medium text-[#FFFFFF]">
                {phaseLabel}
              </p>
              <p className="mt-1.5 text-xs text-[#A3A3A3]">
                Simulated visual preview
              </p>
            </motion.div>
          )}

          {scene === 2 && !prefersReducedMotion && (
            <motion.div
              key="scene-2"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.35, ease: EASE_OUT }}
              className="flex w-full max-w-lg flex-col items-center text-center"
            >
              <div className="h-[280px] w-full sm:h-[320px] rounded border border-[#262626] bg-[#0A0A0A]">
                <Canvas camera={{ position: [0, 0, 4.1], fov: 42 }}>
                  <ambientLight intensity={0.95} />
                  <directionalLight position={[2, 2, 4]} intensity={1.0} color="#FFFFFF" />
                  <EditorialBroadsheetMesh />
                </Canvas>
              </div>
              <p className="mt-5 text-sm font-medium text-[#FFFFFF]">
                {phaseLabel}
              </p>
              <p className="mt-1.5 text-xs text-[#A3A3A3]">
                Simulated editorial preview
              </p>
            </motion.div>
          )}

          {(scene === 3 || prefersReducedMotion) && (
            <motion.div
              key="scene-3"
              initial={{ opacity: 0, scale: 0.98 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.4, ease: EASE_OUT }}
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
      <div className="relative z-10 mx-auto w-full max-w-lg px-6 pb-8">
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
