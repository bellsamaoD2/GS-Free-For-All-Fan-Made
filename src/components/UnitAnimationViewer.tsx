import React, { useEffect, useRef, useState } from 'react';
import { Play, Pause, RotateCcw } from 'lucide-react';
import type { GSUnit, HitTimeline } from '../types/gs';

interface Props {
  unit: GSUnit;
}

export const UnitAnimationViewer: React.FC<Props> = ({ unit }) => {
  const options: { key: string; animCode: string; label: string; timeline: HitTimeline }[] = [
    ...unit.moves.map(m => ({
      key: m.key,
      animCode: m.key === 'skill' ? 'skill1' : m.key === 'arts' ? 'skill2' : m.key === 'trueArts' ? 'skill3' : 'skill5',
      label: m.key.toUpperCase(),
      timeline: m.timeline
    })),
    { key: 'normal', animCode: 'attack1', label: 'NORMAL', timeline: unit.normalAttack }
  ];

  const [selectedKey, setSelectedKey] = useState<string>(options[0]?.key || 'normal');
  const [elapsed, setElapsed] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [spineReady, setSpineReady] = useState(false);

  const canvasHostRef = useRef<HTMLDivElement | null>(null);
  const painterRef = useRef<any>(null);
  const hasEffectRef = useRef(false);

  const activeOpt = options.find(o => o.key === selectedKey) || options[0];
  const { duration, hits, hitTimes, distribution } = activeOpt.timeline;

  const markers = (hitTimes && hitTimes.length === hits)
    ? hitTimes
    : hits === 1
      ? [Number((duration * 0.68).toFixed(2))]
      : Array.from({ length: hits }, (_, i) => Number((duration * (0.3 + 0.6 * (i / Math.max(1, hits - 1)))).toFixed(2)));

  useEffect(() => {
    let cancelled = false;
    setSpineReady(false);
    painterRef.current = null;
    hasEffectRef.current = false;

    const spineInfo = (unit as any).spineData;
    if (!spineInfo?.rig || !canvasHostRef.current) return;

    (async () => {
      try {
        // @ts-ignore
        const mod = await import('../engine/live-art.js');
        const loadRig = mod.n;
        const createPainter = mod.t;
        const baseBattleUrl = '/images/battle';

        const bgImg = new Image();
        bgImg.src = '/offline-spine/colosseum.webp';
        await new Promise(res => { bgImg.onload = res; bgImg.onerror = res; });

        const [rigData, efData] = await Promise.all([
          loadRig(spineInfo.rig, baseBattleUrl, spineInfo.v || ''),
          spineInfo.ef ? loadRig(spineInfo.ef, baseBattleUrl, spineInfo.v || '') : Promise.resolve(null)
        ]);

        if (cancelled || !rigData || !canvasHostRef.current) return;

        const canvas = document.createElement('canvas');
        canvas.className = 'h-full w-full object-contain';
        canvasHostRef.current.innerHTML = '';
        canvasHostRef.current.appendChild(canvas);

        hasEffectRef.current = Boolean(efData);
        const painter = createPainter(efData ? [rigData, efData] : [rigData], canvas, {
          nearest: true,
          background:[11, 13, 19],
          backdrop: bgImg.complete && bgImg.naturalWidth > 0 ? { image: bgImg, ground: 600 } : null
        });

        if (painter) {
          painterRef.current = painter;
          setSpineReady(true);
        }
      } catch (err) {
        console.warn('Spine fallback:', err);
        setSpineReady(false);
      }
    })();

    return () => {
      cancelled = true;
      painterRef.current?.destroy?.();
    };
  }, [unit.slug]);

  useEffect(() => {
    setElapsed(0);
    setPlaying(true);
  }, [selectedKey, unit.slug]);

    // Vẽ đúng khung hình Spine 2D bằng phương thức chính chủ paintLayers
  useEffect(() => {
    const p = painterRef.current;
    if (!p || !spineReady) return;

    const layers = hasEffectRef.current
      ? [
          { art: 0, anim: activeOpt.animCode, t: elapsed, hold: false },
          { art: 1, anim: activeOpt.animCode, t: elapsed, hold: false }
        ]
      : [{ art: 0, anim: activeOpt.animCode, t: elapsed, hold: false }];

    try {
      p.paintLayers(layers, 640);
    } catch {}
  }, [elapsed, activeOpt.animCode, spineReady]);
  
  useEffect(() => {
    if (!playing) return;
    let last = performance.now();
    let raf: number;
    const loop = (now: number) => {
      const dt = (now - last) / 1000;
      last = now;
      setElapsed(prev => (prev + dt >= duration ? 0 : prev + dt));
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [playing, duration]);

  const handleScrub = (newTime: number) => {
    setPlaying(false);
    setElapsed(newTime);
  };

  const activeHitIdx = markers.findIndex(t => Math.abs(elapsed - t) <= 0.08);
  const isLunging = elapsed > duration * 0.06 && elapsed < duration * 0.92;

  return (
    <div className="space-y-3">
      {/* Chọn cấp chiêu thức */}
      <div className="flex flex-wrap gap-1.5">
        {options.map(opt => (
          <button
            key={opt.key}
            onClick={() => setSelectedKey(opt.key)}
            className={`rounded-lg px-2.5 py-1 text-[11px] font-bold transition ${
              selectedKey === opt.key
                ? 'bg-amber-500 text-zinc-950'
                : 'bg-zinc-900 text-zinc-400 hover:text-white border border-zinc-800'
            }`}
          >
            {opt.label}
          </button>
        ))}
      </div>

      {/* Sân diễn Spine 2D Chính Chủ (Nhân vật múa chiêu thật trên nền Colosseum) */}
      <div className="relative flex h-56 items-center justify-center overflow-hidden rounded-2xl border border-zinc-800 bg-[#0b0d13]">
        <div
          ref={canvasHostRef}
          className={`h-full w-full ${spineReady ? 'block' : 'hidden'}`}
        />

        {!spineReady && (
          <div className="flex w-full items-center justify-between px-8">
            <div className={`flex h-16 w-14 items-center justify-center rounded-xl border transition-all ${
              activeHitIdx !== -1 ? 'border-amber-400 bg-amber-500/25 scale-110' : 'border-zinc-700 bg-zinc-950/70'
            }`}>
              <span className="font-mono text-[10px] font-black text-amber-300">
                {activeHitIdx !== -1 ? `HIT #${activeHitIdx + 1}` : 'TARGET'}
              </span>
            </div>
            <div
              style={{ transform: `translateX(-${isLunging ? 105 : 0}px) scale(${activeHitIdx !== -1 ? 1.18 : 1})` }}
              className="transition-transform duration-75"
            >
              <img
                src={unit.localSprite || unit.localImage}
                onError={e => { if (e.currentTarget.src !== unit.localImage) e.currentTarget.src = unit.localImage; }}
                alt={unit.name}
                className="h-20 w-20 rounded-xl border-2 border-zinc-700 object-cover bg-zinc-950"
              />
            </div>
          </div>
        )}
      </div>

      {/* Thanh điều khiển Play/Pause & Kéo tua thời gian Scrubber */}
      <div className="rounded-xl border border-zinc-800 bg-zinc-900/80 p-3">
        <div className="flex items-center justify-between mb-2">
          <div className="flex items-center gap-2">
            <button
              onClick={() => setPlaying(!playing)}
              className="flex h-7 w-7 items-center justify-center rounded-lg border border-zinc-700 bg-zinc-950 text-amber-400 hover:bg-zinc-800"
            >
              {playing ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
            </button>
            <button
              onClick={() => handleScrub(0)}
              className="flex h-7 w-7 items-center justify-center rounded-lg border border-zinc-700 bg-zinc-950 text-zinc-400 hover:text-white"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
            <span className="font-mono text-xs font-bold">
              <span className="text-amber-400">{elapsed.toFixed(2)}</span>
              <span className="text-zinc-500"> / {duration.toFixed(2)}s</span>
            </span>
          </div>
          <span className="font-mono text-xs text-zinc-400">{hits} hits</span>
        </div>

        <div className="relative pt-5 pb-1">
          {activeHitIdx !== -1 && (
            <div
              style={{ left: `${(markers[activeHitIdx] / duration) * 100}%` }}
              className="absolute top-0 -translate-x-1/2 rounded bg-amber-400 px-1.5 py-0.5 font-mono text-[9px] font-black text-zinc-950 shadow"
            >
              {markers[activeHitIdx].toFixed(2)}s
            </div>
          )}

          <div className="relative h-3 w-full rounded bg-zinc-950 border border-zinc-800">
            {markers.map((t, i) => (
              <div
                key={i}
                style={{ left: `${(t / duration) * 100}%` }}
                className={`absolute top-0 bottom-0 w-0.5 ${activeHitIdx === i ? 'bg-amber-400 w-1' : 'bg-zinc-300'}`}
              />
            ))}
            <input
              type="range"
              min={0}
              max={duration}
              step={0.01}
              value={elapsed}
              onChange={e => handleScrub(parseFloat(e.target.value))}
              className="absolute inset-0 h-full w-full cursor-ew-resize opacity-0"
            />
          </div>

          <div className="mt-1.5 flex flex-wrap gap-1 font-mono text-[9px] text-zinc-400">
            {markers.map((t, i) => (
              <button
                key={i}
                onClick={() => handleScrub(t)}
                className={`rounded px-1.5 py-0.5 border ${
                  activeHitIdx === i
                    ? 'border-amber-400 bg-amber-500/20 text-amber-300 font-bold'
                    : 'border-zinc-800 bg-zinc-950 hover:border-zinc-700'
                }`}
              >
                {t.toFixed(2)}s ({distribution[i] || (100 / hits).toFixed(1)}%)
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
