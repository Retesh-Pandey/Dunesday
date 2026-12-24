import React from 'react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Flame, PlayCircle, ShieldAlert, Sparkles, StepForward, StopCircle, Waves, Zap } from 'lucide-react';
import DecisionFeed from '../components/DecisionFeed';
import DesertMap from '../components/DesertMap';
import KpiBar from '../components/KpiBar';
import { SimulationState } from '../types/simulation';

interface CommandOverviewProps {
  state: SimulationState;
  onSetSpeed: (speed: number) => void;
  onStep: () => void;
  onTriggerScenario: (scenario: string) => void;
  onStartDemo: () => void;
  onStopDemo: () => void;
}

export default function CommandOverview({
  state,
  onSetSpeed,
  onStep,
  onTriggerScenario,
  onStartDemo,
  onStopDemo,
}: CommandOverviewProps) {
  return (
    <div className="space-y-4">
      <KpiBar state={state} />

      {/* Main Area: 65% Interactive Desert Map + 35% AI Decision Feed */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-stretch">
        <div className="xl:col-span-8">
          <DesertMap state={state} />
        </div>
        <div className="xl:col-span-4">
          <DecisionFeed decisions={state.decisions} />
        </div>
      </div>

      {/* Bottom Area: Resource Trends + Simulation Controls + Scenario Injection */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Resource Trends Chart */}
        <div className="lg:col-span-5 bg-[#14191E] border-2 border-[#293038] rounded-[3px] p-4">
          <div className="flex items-center justify-between mb-3">
            <h2 className="font-display text-sm uppercase tracking-wider font-bold">
              Resource &amp; Threat Trends
            </h2>
            <span className="text-[10px] font-mono text-[#9CA3AF]">
              Water (L) / Spice (t)
            </span>
          </div>
          <div className="h-44 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={state.history}>
                <CartesianGrid stroke="#293038" strokeDasharray="3 3" />
                <XAxis dataKey="tick" stroke="#9CA3AF" fontSize={10} />
                <YAxis stroke="#9CA3AF" fontSize={10} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0B0E11',
                    borderColor: '#D9A441',
                    fontSize: '11px',
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="water_reserves"
                  name="Water (L)"
                  stroke="#38BDF8"
                  fill="rgba(56,189,248,0.18)"
                />
                <Area
                  type="monotone"
                  dataKey="spice_collected"
                  name="Spice (t)"
                  stroke="#D9A441"
                  fill="rgba(217,164,65,0.2)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Simulation Speed & Guided Demo */}
        <div className="lg:col-span-3 bg-[#14191E] border-2 border-[#293038] rounded-[3px] p-4 flex flex-col justify-between gap-3">
          <div>
            <h2 className="font-display text-sm uppercase tracking-wider font-bold mb-2">
              Simulation Controls
            </h2>
            <div className="text-[11px] font-mono text-[#9CA3AF] mb-2">
              Speed Multiplier (Seed: {state.seed})
            </div>
            <div className="grid grid-cols-3 gap-2">
              {[1, 2, 5].map((spd) => (
                <button
                  key={spd}
                  type="button"
                  onClick={() => onSetSpeed(spd)}
                  className={`cmd-btn py-2 text-xs ${
                    state.speed === spd ? 'cmd-btn-active' : 'bg-[#0B0E11] text-[#E5E7EB]'
                  }`}
                >
                  {spd}x
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <button
              type="button"
              onClick={onStep}
              className="cmd-btn w-full py-2 px-3 text-xs bg-[#0B0E11] text-[#E5E7EB] inline-flex items-center justify-center gap-2"
            >
              <StepForward className="w-3.5 h-3.5 text-[#38BDF8]" />
              <span>Advance +1 Tick</span>
            </button>
            {state.demo_active ? (
              <button
                type="button"
                onClick={onStopDemo}
                className="cmd-btn w-full py-2.5 px-3 text-xs bg-[#EF4444]/15 text-[#EF4444] border-[#EF4444] inline-flex items-center justify-center gap-2"
              >
                <StopCircle className="w-4 h-4" />
                <span>Stop Guided Demo (T+{state.tick})</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={onStartDemo}
                className="cmd-btn w-full py-2.5 px-3 text-xs bg-[#D9A441] text-[#0B0E11] border-[#D9A441] inline-flex items-center justify-center gap-2"
              >
                <PlayCircle className="w-4 h-4" />
                <span>Run Guided Demo</span>
              </button>
            )}
          </div>
        </div>

        {/* Scenario Injection Deck (chunky reference-style stacked buttons) */}
        <div className="lg:col-span-4 bg-[#14191E] border-2 border-[#293038] rounded-[3px] p-4">
          <h2 className="font-display text-sm uppercase tracking-wider font-bold mb-3">
            Scenario Injection
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => onTriggerScenario('worm_surge')}
              className="cmd-btn py-2 px-3 text-xs bg-[#0B0E11] text-[#EF4444] border-[#EF4444]/60 hover:bg-[#EF4444] hover:text-white inline-flex items-center gap-2"
            >
              <Zap className="w-3.5 h-3.5" />
              <span>Worm Surge</span>
            </button>
            <button
              type="button"
              onClick={() => onTriggerScenario('water_crisis')}
              className="cmd-btn py-2 px-3 text-xs bg-[#0B0E11] text-[#38BDF8] border-[#38BDF8]/60 hover:bg-[#38BDF8] hover:text-[#0B0E11] inline-flex items-center gap-2"
            >
              <Waves className="w-3.5 h-3.5" />
              <span>Water Crisis</span>
            </button>
            <button
              type="button"
              onClick={() => onTriggerScenario('spice_discovery')}
              className="cmd-btn py-2 px-3 text-xs bg-[#0B0E11] text-[#D9A441] border-[#D9A441]/60 hover:bg-[#D9A441] hover:text-[#0B0E11] inline-flex items-center gap-2"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Spice Discovery</span>
            </button>
            <button
              type="button"
              onClick={() => onTriggerScenario('suspicious_transfer')}
              className="cmd-btn py-2 px-3 text-xs bg-[#0B0E11] text-[#F59E0B] border-[#F59E0B]/60 hover:bg-[#F59E0B] hover:text-[#0B0E11] inline-flex items-center gap-2"
            >
              <ShieldAlert className="w-3.5 h-3.5" />
              <span>Suspicious Transfer</span>
            </button>
            <button
              type="button"
              onClick={() => onTriggerScenario('compound_crisis')}
              className="cmd-btn sm:col-span-2 py-2.5 px-3 text-xs bg-[#EF4444]/15 text-[#EF4444] border-[#EF4444] hover:bg-[#EF4444] hover:text-white inline-flex items-center justify-center gap-2"
            >
              <Flame className="w-3.5 h-3.5" />
              <span>Compound Crisis (Worm + Water)</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
