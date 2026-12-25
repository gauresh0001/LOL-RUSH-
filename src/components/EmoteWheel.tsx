import React from 'react';
import { X } from 'lucide-react';
import { EmoteId } from '../types/game';
import { EMOTES } from '../data/catalog';

interface EmoteWheelProps {
  equippedEmotes: EmoteId[];
  onSelect: (emote: EmoteId) => void;
  onClose: () => void;
}

export const EmoteWheel: React.FC<EmoteWheelProps> = ({ equippedEmotes, onSelect, onClose }) => {
  const list = equippedEmotes
    .map((id) => EMOTES.find((e) => e.id === id))
    .filter((e): e is NonNullable<typeof e> => Boolean(e))
    .slice(0, 8);

  const radius = 104;

  return (
    <div
      className="pointer-events-auto fixed inset-0 z-40 flex items-center justify-center bg-slate-950/55"
      onClick={onClose}
      role="dialog"
      aria-label="Emote Wheel"
    >
      <div
        className="relative flex h-[288px] w-[288px] items-center justify-center rounded-full border-4 border-white/30 bg-[#0F1B3D]/95 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {list.map((em, i) => {
          const angle = (i / list.length) * Math.PI * 2 - Math.PI / 2;
          const x = Math.cos(angle) * radius;
          const y = Math.sin(angle) * radius;
          return (
            <button
              key={em.id}
              type="button"
              onClick={() => {
                onSelect(em.id);
                onClose();
              }}
              className="btn-arcade absolute flex h-[68px] w-[68px] flex-col items-center justify-center rounded-full border-2 border-white/80 px-1 text-center text-[11px] font-extrabold leading-tight text-slate-950 shadow-lg"
              style={{
                backgroundColor: em.color,
                transform: `translate(${x}px, ${y}px)`,
              }}
            >
              <span>{em.name}</span>
            </button>
          );
        })}
        <button
          type="button"
          onClick={onClose}
          className="btn-arcade flex h-14 w-14 items-center justify-center rounded-full border-2 border-white/40 bg-slate-800 text-white shadow-lg"
          aria-label="Close Emote Wheel"
        >
          <X className="h-6 w-6" />
        </button>
      </div>
    </div>
  );
};
