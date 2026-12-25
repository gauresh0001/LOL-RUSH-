import React, { useRef, useState } from 'react';
import { Flame, Hand, Smile, Sparkles, Zap } from 'lucide-react';
import { AbilityId } from '../types/game';
import { ABILITIES } from '../data/catalog';

interface TouchControlsProps {
  handedness: 'right' | 'left';
  buttonScale: number;
  abilityId: AbilityId;
  abilityCooldown: number;
  abilityMaxCooldown: number;
  slapCooldown: number;
  slapMaxCooldown: number;
  onMove: (x: number, y: number) => void;
  onJump: () => void;
  onSprint: (held: boolean) => void;
  onSlap: () => void;
  onAbility: () => void;
  onOpenEmotes: () => void;
}

export const TouchControls: React.FC<TouchControlsProps> = ({
  handedness,
  buttonScale,
  abilityId,
  abilityCooldown,
  abilityMaxCooldown,
  slapCooldown,
  slapMaxCooldown,
  onMove,
  onJump,
  onSprint,
  onSlap,
  onAbility,
  onOpenEmotes,
}) => {
  const padRef = useRef<HTMLDivElement>(null);
  const activePointer = useRef<number | null>(null);
  const [knob, setKnob] = useState({ x: 0, y: 0 });
  const [sprinting, setSprinting] = useState(false);

  const abDef = ABILITIES.find((a) => a.id === abilityId) ?? ABILITIES[1];
  const maxR = 42;

  const updateStick = (clientX: number, clientY: number) => {
    const el = padRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const scale = el.offsetWidth > 0 ? rect.width / el.offsetWidth : 1;
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    let dx = (clientX - cx) / scale;
    let dy = (clientY - cy) / scale;
    const d = Math.hypot(dx, dy);
    if (d > maxR) {
      dx = (dx / d) * maxR;
      dy = (dy / d) * maxR;
    }
    setKnob({ x: dx, y: dy });
    onMove(dx / maxR, dy / maxR);
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    activePointer.current = e.pointerId;
    e.currentTarget.setPointerCapture(e.pointerId);
    updateStick(e.clientX, e.clientY);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (activePointer.current !== e.pointerId) return;
    e.stopPropagation();
    updateStick(e.clientX, e.clientY);
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (activePointer.current !== e.pointerId) return;
    e.stopPropagation();
    activePointer.current = null;
    setKnob({ x: 0, y: 0 });
    onMove(0, 0);
  };

  const isLeftHanded = handedness === 'left';
  const joystickEl = (
    <div
      ref={padRef}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      className="pointer-events-auto relative flex items-center justify-center rounded-full border-2 border-white/35 bg-slate-950/45 shadow-lg"
      style={{
        width: 118 * buttonScale,
        height: 118 * buttonScale,
        touchAction: 'none',
      }}
      aria-label="Movement Joystick"
    >
      <div
        className="pointer-events-none h-12 w-12 rounded-full border-2 border-white/80 bg-white/85 shadow-md"
        style={{
          transform: `translate3d(${knob.x}px, ${knob.y}px, 0)`,
        }}
      />
    </div>
  );

  const actionsEl = (
    <div className="pointer-events-auto flex flex-col items-end gap-2.5">
      <div className="flex items-center gap-2.5">
        <button
          type="button"
          onPointerDown={(e) => {
            e.stopPropagation();
            onOpenEmotes();
          }}
          className="btn-arcade flex h-12 w-12 items-center justify-center rounded-full border-2 border-amber-300 bg-amber-400 text-slate-950 shadow-lg"
          aria-label="Open Emote Wheel"
          title="Emotes (1-6)"
        >
          <Smile className="h-6 w-6" />
        </button>

        <button
          type="button"
          onPointerDown={(e) => {
            e.stopPropagation();
            onAbility();
          }}
          className="btn-arcade relative flex h-14 w-14 flex-col items-center justify-center rounded-full border-2 border-white/60 text-white shadow-lg"
          style={{
            backgroundColor: abilityCooldown > 0 ? 'rgba(30,41,59,0.85)' : abDef.color,
            transform: `scale(${buttonScale})`,
          }}
          aria-label={abDef.name}
          title={`${abDef.name} (Q)`}
        >
          <Sparkles className="h-5 w-5" />
          <span className="font-mono-nums text-[10px] font-bold">
            {abilityCooldown > 0 ? `${abilityCooldown.toFixed(1)}` : 'POWER'}
          </span>
          {abilityCooldown > 0 && abilityMaxCooldown > 0 && (
            <span className="sr-only">Cooldown</span>
          )}
        </button>
      </div>

      <div className="flex items-center gap-3">
        <button
          type="button"
          onPointerDown={(e) => {
            e.stopPropagation();
            setSprinting(true);
            onSprint(true);
          }}
          onPointerUp={(e) => {
            e.stopPropagation();
            setSprinting(false);
            onSprint(false);
          }}
          onPointerCancel={() => {
            setSprinting(false);
            onSprint(false);
          }}
          onPointerLeave={() => {
            setSprinting(false);
            onSprint(false);
          }}
          className={`btn-arcade flex h-14 w-14 flex-col items-center justify-center rounded-full border-2 shadow-lg ${
            sprinting
              ? 'border-yellow-200 bg-yellow-400 text-slate-950'
              : 'border-white/50 bg-sky-500 text-white'
          }`}
          style={{ transform: `scale(${buttonScale})` }}
          aria-label="Sprint"
          title="Sprint (Shift)"
        >
          <Zap className="h-5 w-5" />
          <span className="text-[10px] font-bold">RUN</span>
        </button>

        <button
          type="button"
          onPointerDown={(e) => {
            e.stopPropagation();
            onSlap();
          }}
          className="btn-arcade relative flex h-16 w-16 flex-col items-center justify-center rounded-full border-2 border-white/70 text-white shadow-lg"
          style={{
            backgroundColor: slapCooldown > 0 ? 'rgba(30,41,59,0.85)' : '#EC4899',
            transform: `scale(${buttonScale})`,
          }}
          aria-label="Slap"
          title="Slap (E)"
        >
          <Hand className="h-6 w-6" />
          <span className="font-mono-nums text-[10px] font-bold">
            {slapCooldown > 0 ? `${slapCooldown.toFixed(1)}` : 'SLAP'}
          </span>
          {slapCooldown > 0 && slapMaxCooldown > 0 && <span className="sr-only">Slap cooling</span>}
        </button>

        <button
          type="button"
          onPointerDown={(e) => {
            e.stopPropagation();
            onJump();
          }}
          className="btn-arcade flex h-[74px] w-[74px] flex-col items-center justify-center rounded-full border-4 border-white bg-emerald-500 text-white shadow-xl"
          style={{ transform: `scale(${buttonScale})` }}
          aria-label="Jump"
          title="Jump (Space)"
        >
          <Flame className="h-7 w-7 -rotate-12" />
          <span className="text-xs font-extrabold">JUMP</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-0 z-20 flex items-end justify-between px-4 pb-4 safe-bottom safe-x">
      {isLeftHanded ? actionsEl : joystickEl}
      {isLeftHanded ? joystickEl : actionsEl}
    </div>
  );
};
