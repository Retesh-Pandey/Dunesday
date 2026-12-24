import React from 'react';
import { BookOpen, CircleHelp, Compass, Gauge, Layers, ShieldAlert, X } from 'lucide-react';

const sections = [
  {
    icon: Compass,
    title: 'Start a command run',
    body: 'Command Overview is the main play screen. Use Start in the header to run continuously, Pause to stop, Advance +1 Tick for a single simulation turn, or Run Guided Demo to watch a narrated sequence of events. Choose 1x, 2x, or 5x to change how quickly the simulation advances. Reset starts a fresh run with the selected seed (the header Reset button uses seed 42).',
  },
  {
    icon: Layers,
    title: 'Read and inspect the map',
    body: 'The tactical grid shows terrain, spice deposits, the colony base, harvesters, and their planned paths. Click a sector to inspect its terrain, spice remaining, risk score, risk category, and risk factors. Click a harvester to see its destination, route cost, ETA, cargo, and status.',
  },
  {
    icon: ShieldAlert,
    title: 'Risk Heatmap: what the switch does',
    body: 'Risk Heatmap only shows or hides the colored risk layer on the map. It does not change risk scores, simulation behavior, or harvester routes. Risk scores are still calculated in the background, and the intelligent routing system uses them to choose safer paths and reroute around rising threats. For the numbers and contributing factors, open Threat Intelligence or click a map sector.',
  },
  {
    icon: Gauge,
    title: 'Routes and colony resources',
    body: 'A* Routes shows or hides route lines; it is a display switch, so route planning continues either way. Resource & Threat Trends tracks water and spice over time. Resource Management shows water allocation, available reserves, deposits, extraction rates, and harvester recommendations. Keep an eye on colony survival water as harvesters consume water each tick.',
  },
  {
    icon: BookOpen,
    title: 'Other command screens',
    body: 'Threat Intelligence lists the highest-risk sectors, model metrics, and risk factors. Transaction Monitor lists ledger activity and anomaly flags; inspect a row, then approve or reject items pending review. Strategy Lab compares baseline and intelligent strategies for a chosen seed and duration. Decision History keeps the simulation’s recorded alerts and actions so you can review why the system changed course.',
  },
];

export default function Help({ onClose }: { onClose: () => void }) {
  return (
    <div className="fixed inset-0 z-[70] bg-black/60 p-3 sm:p-6 flex items-center justify-center" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <div role="dialog" aria-modal="true" aria-labelledby="help-title" className="w-[92vw] sm:w-[min(50vw,680px)] max-h-[65vh] overflow-hidden flex flex-col bg-[#0B0E11] border-2 border-[#D9A441] rounded-[3px] shadow-2xl">
      <section className="shrink-0 bg-[#14191E] border-b-2 border-[#D9A441] p-4 sm:p-5">
        <div className="flex items-start gap-3">
          <CircleHelp className="w-6 h-6 text-[#D9A441] shrink-0 mt-0.5" />
          <div className="flex-1">
            <div className="flex justify-between items-start gap-3">
              <h1 id="help-title" className="font-display text-lg sm:text-xl font-bold uppercase tracking-wide">Help &amp; How to Play</h1>
              <button type="button" onClick={onClose} aria-label="Close help" title="Close help" className="cmd-btn px-2 py-1 text-[#E5E7EB]"><X className="w-4 h-4" /></button>
            </div>
            <p className="text-xs text-[#9CA3AF] mt-2 max-w-3xl leading-relaxed">
              Sietch Command is a live Arrakis colony operations simulation. Guide harvesters to spice, protect water reserves, react to worm threats, and review suspicious ledger activity. There is no fixed win screen or final tick: a run continues until you pause or reset it. Use the dashboards to judge how well the colony is balancing extraction, safety, and survival.
            </p>
          </div>
        </div>
      </section>

      <div className="overflow-y-auto overscroll-contain p-3 sm:p-4 space-y-3">
      <div className="grid grid-cols-1 gap-3">
        {sections.map(({ icon: Icon, title, body }) => (
          <section key={title} className="bg-[#14191E] border-2 border-[#293038] rounded-[3px] p-4">
            <h2 className="font-display text-sm font-bold uppercase tracking-wide inline-flex items-center gap-2">
              <Icon className="w-4 h-4 text-[#D9A441]" />{title}
            </h2>
            <p className="text-xs text-[#9CA3AF] leading-relaxed mt-3">{body}</p>
          </section>
        ))}
      </div>

      <section className="bg-[#14191E] border-2 border-[#293038] rounded-[3px] p-4">
        <h2 className="font-display text-sm font-bold uppercase tracking-wide">A practical first run</h2>
        <ol className="list-decimal list-inside text-xs text-[#9CA3AF] leading-7 mt-2">
          <li>Open Command Overview and start the simulation or run the guided demo.</li>
          <li>Turn on Risk Heatmap and A* Routes, then inspect a high-risk sector and a harvester.</li>
          <li>Watch water, spice, threat trends, and Decision Feed as ticks pass.</li>
          <li>Try a Worm Surge, Water Crisis, Spice Discovery, or Suspicious Transfer scenario and observe the response.</li>
          <li>Review the response in Threat Intelligence, Resource Management, Transaction Monitor, and Decision History.</li>
          <li>Use Strategy Lab to compare outcomes, then reset to begin another run.</li>
        </ol>
      </section>
      </div>
      </div>
    </div>
  );
}
