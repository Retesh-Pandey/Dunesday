import React from 'react';
import { AlertTriangle, Droplets, Flame, ShieldAlert, Truck } from 'lucide-react';
import { SimulationState } from '../types/simulation';

interface KpiBarProps {
  state: SimulationState;
}

export default function KpiBar({ state }: KpiBarProps) {
  const activeHarvesters = state.harvesters.filter((h) => h.status !== 'paused').length;
  const flaggedTxCount = state.transactions.filter((t) => t.flagged && t.review_status === 'pending_review').length;

  const waterPct = Math.min(100, Math.round((state.water_reserves / 600) * 100));
  const waterStatus =
    state.water_reserves < 220 ? 'CRITICAL' : state.water_reserves < 340 ? 'LOW' : 'NOMINAL';

  const threatColor =
    state.threat_level >= 80
      ? 'text-[#EF4444]'
      : state.threat_level >= 60
      ? 'text-[#F59E0B]'
      : 'text-[#22C55E]';

  return (
    <section aria-label="Colony Key Performance Indicators" className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-5 gap-3">
      {/* 1. Water Reserves */}
      <div className="bg-[#14191E] border-2 border-[#293038] p-3.5 rounded-[3px] flex flex-col justify-between gap-2">
        <div className="flex items-center justify-between text-xs font-mono uppercase text-[#9CA3AF]">
          <span>Water Reserves</span>
          <Droplets className="w-4 h-4 text-[#38BDF8]" />
        </div>
        <div className="flex items-baseline justify-between">
          <span className="font-display text-2xl font-bold text-[#E5E7EB]">
            {state.water_reserves.toFixed(1)} L
          </span>
          <span
            className={`text-[10px] font-mono px-1.5 py-0.5 border ${
              waterStatus === 'CRITICAL'
                ? 'border-[#EF4444] text-[#EF4444]'
                : waterStatus === 'LOW'
                ? 'border-[#F59E0B] text-[#F59E0B]'
                : 'border-[#22C55E] text-[#22C55E]'
            }`}
          >
            {waterStatus}
          </span>
        </div>
        <div className="h-1.5 bg-[#0B0E11] overflow-hidden">
          <div
            className="h-full bg-[#38BDF8] transition-all duration-300"
            style={{ width: `${waterPct}%` }}
          />
        </div>
      </div>

      {/* 2. Spice Collected */}
      <div className="bg-[#14191E] border-2 border-[#293038] p-3.5 rounded-[3px] flex flex-col justify-between gap-2">
        <div className="flex items-center justify-between text-xs font-mono uppercase text-[#9CA3AF]">
          <span>Spice Collected</span>
          <Flame className="w-4 h-4 text-[#D9A441]" />
        </div>
        <div className="flex items-baseline justify-between">
          <span className="font-display text-2xl font-bold text-[#D9A441]">
            {state.spice_collected.toFixed(1)} t
          </span>
          <span className="text-[10px] font-mono text-[#22C55E]">YIELD</span>
        </div>
        <div className="h-1.5 bg-[#0B0E11] overflow-hidden">
          <div
            className="h-full bg-[#D9A441] transition-all duration-300"
            style={{ width: `${Math.min(100, Math.round((state.spice_collected / 400) * 100))}%` }}
          />
        </div>
      </div>

      {/* 3. Active Harvesters */}
      <div className="bg-[#14191E] border-2 border-[#293038] p-3.5 rounded-[3px] flex flex-col justify-between gap-2">
        <div className="flex items-center justify-between text-xs font-mono uppercase text-[#9CA3AF]">
          <span>Active Harvesters</span>
          <Truck className="w-4 h-4 text-[#F59E0B]" />
        </div>
        <div className="flex items-baseline justify-between">
          <span className="font-display text-2xl font-bold text-[#E5E7EB]">
            {activeHarvesters} / {state.harvesters.length}
          </span>
          <span className="text-[10px] font-mono text-[#38BDF8]">FLEET</span>
        </div>
        <div className="flex gap-1">
          {state.harvesters.map((h) => (
            <span
              key={h.id}
              className={`h-1.5 flex-1 ${
                h.status === 'paused'
                  ? 'bg-[#EF4444]'
                  : h.status === 'rerouted'
                  ? 'bg-[#F59E0B]'
                  : 'bg-[#22C55E]'
              }`}
            />
          ))}
        </div>
      </div>

      {/* 4. Threat Level */}
      <div className="bg-[#14191E] border-2 border-[#293038] p-3.5 rounded-[3px] flex flex-col justify-between gap-2">
        <div className="flex items-center justify-between text-xs font-mono uppercase text-[#9CA3AF]">
          <span>Worm Threat</span>
          <AlertTriangle className={`w-4 h-4 ${threatColor}`} />
        </div>
        <div className="flex items-baseline justify-between">
          <span className={`font-display text-2xl font-bold ${threatColor}`}>
            {state.threat_level.toFixed(0)} / 100
          </span>
          <span className={`text-[10px] font-mono uppercase ${threatColor}`}>
            {state.threat_category}
          </span>
        </div>
        <div className="h-1.5 bg-[#0B0E11] overflow-hidden">
          <div
            className={`h-full transition-all duration-300 ${
              state.threat_level >= 80
                ? 'bg-[#EF4444]'
                : state.threat_level >= 60
                ? 'bg-[#F59E0B]'
                : 'bg-[#22C55E]'
            }`}
            style={{ width: `${Math.min(100, state.threat_level)}%` }}
          />
        </div>
      </div>

      {/* 5. Suspicious Transactions */}
      <div className="bg-[#14191E] border-2 border-[#293038] p-3.5 rounded-[3px] flex flex-col justify-between gap-2 col-span-2 md:col-span-1">
        <div className="flex items-center justify-between text-xs font-mono uppercase text-[#9CA3AF]">
          <span>Flagged Transfers</span>
          <ShieldAlert className={`w-4 h-4 ${flaggedTxCount > 0 ? 'text-[#EF4444]' : 'text-[#22C55E]'}`} />
        </div>
        <div className="flex items-baseline justify-between">
          <span className={`font-display text-2xl font-bold ${flaggedTxCount > 0 ? 'text-[#EF4444]' : 'text-[#E5E7EB]'}`}>
            {flaggedTxCount}
          </span>
          <span className="text-[10px] font-mono text-[#9CA3AF]">
            {flaggedTxCount > 0 ? 'REVIEW NEEDED' : 'CLEAR'}
          </span>
        </div>
        <div className="text-[10px] font-mono text-[#9CA3AF] truncate">
          Total logged: {state.transactions.length}
        </div>
      </div>
    </section>
  );
}
