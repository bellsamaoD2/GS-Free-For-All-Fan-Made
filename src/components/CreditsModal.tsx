import React from 'react';
import { ShieldCheck, Heart, X } from 'lucide-react';

interface Props {
  onClose: () => void;
}

export const CreditsModal: React.FC<Props> = ({ onClose }) => {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4 backdrop-blur-xs">
      <div className="w-full max-w-md rounded-2xl border border-zinc-800 bg-zinc-950 p-5 text-zinc-200 shadow-2xl">
        <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-amber-400" />
            <h2 className="text-base font-bold tracking-wide text-amber-400">GS-FFA WORKSHOP</h2>
          </div>
          <button onClick={onClose} className="rounded-lg p-1 text-zinc-400 hover:bg-zinc-900 hover:text-white">
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-4 space-y-3 text-xs leading-relaxed text-zinc-300">
          <p className="rounded-xl border border-zinc-800 bg-zinc-900/70 p-3">
            <strong className="text-white">Non-Profit Community Tool:</strong> GS-FFA is a 100% free, offline, open-source battle simulator created by fans for theorycrafting and testing team rotations.
          </p>

          <div>
            <h3 className="mb-1 flex items-center gap-1.5 font-semibold text-amber-300">
              <Heart className="h-3.5 w-3.5 text-rose-400" /> Official Publishers & Developers
            </h3>
            <p>
              Sincere gratitude to <strong>Good Smile Company, Inc.</strong>, <strong>NextNinja Co., Ltd.</strong>, and <strong>AIDIS Inc.</strong> All original character names, artwork, and game mechanics belong to their respective owners.
            </p>
          </div>

          <div>
            <h3 className="mb-1 font-semibold text-sky-300">Community Data Acknowledgments</h3>
            <p>
              Unit statistics, per-hit timelines, and damage formulas are referenced from <strong>GS Companion</strong> and the Grand Summoners player community.
            </p>
          </div>
        </div>

        <button
          onClick={onClose}
          className="mt-5 w-full rounded-xl bg-amber-500 py-2.5 text-xs font-bold tracking-wide text-zinc-950 hover:bg-amber-400"
        >
          ENTER WORKSHOP
        </button>
      </div>
    </div>
  );
};
