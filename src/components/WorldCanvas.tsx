import { useEffect, useRef, useState } from 'react';
import { anchorForStation } from '../data/islands';
import { cameraStation, goToStation, sceneRect, sceneStore } from '../lib/store';
import { WorldEngine } from '../three/world/WorldEngine';

interface Props {
  tier: 'A' | 'B';
  reduced: boolean;
  intro: boolean;
  onFallback: () => void;
}

declare global {
  interface Window {
    /** QA hook: GPU memory left after the last dispose (spec §6.2 Clean Read check). */
    __archipelago?: {
      mounts: number;
      disposes: number;
      lastMemory: { geometries: number; textures: number } | null;
      state?: () => unknown;
    };
  }
}

export default function WorldCanvas({ tier, reduced, intro, onFallback }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const labelRef = useRef<HTMLDivElement>(null);
  const [error, setError] = useState<Error | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const labels = labelRef.current;
    if (!canvas || !labels) return;
    const stats = (window.__archipelago ??= { mounts: 0, disposes: 0, lastMemory: null });
    let engine: WorldEngine;
    try {
      const s = sceneStore.get();
      engine = new WorldEngine(canvas, {
        tier,
        reduced,
        intro,
        initial: { station: cameraStation(s), section: s.section },
        labelLayer: labels,
        onStation: (station) => goToStation(anchorForStation[station], station),
        onFallback,
        onSceneRect: (r) => Object.assign(sceneRect, r, { valid: r.right > r.left }),
      });
    } catch (e) {
      setError(e instanceof Error ? e : new Error(String(e)));
      return;
    }
    stats.mounts++;
    stats.state = () => engine.debugState();
    const push = () => {
      const s = sceneStore.get();
      engine.update({ station: cameraStation(s), section: s.section });
    };
    push();
    const unsub = sceneStore.subscribe(push);
    return () => {
      unsub();
      engine.dispose();
      sceneRect.valid = false;
      stats.disposes++;
      stats.state = undefined;
      const m = engine.info.memory;
      stats.lastMemory = { geometries: m.geometries, textures: m.textures };
    };
  }, [tier, reduced, intro, onFallback]);

  if (error) throw error;

  return (
    <>
      <canvas ref={canvasRef} className="block h-full w-full" style={{ touchAction: 'pan-y' }} />
      <div ref={labelRef} className="world-labels" aria-hidden="true" />
    </>
  );
}
