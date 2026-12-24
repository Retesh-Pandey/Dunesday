import React from 'react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Droplets, Flame } from 'lucide-react';
import { SimulationState } from '../types/simulation';

interface ResourceManagementProps {
  state: SimulationState;
}

export default function ResourceManagement({ state }: ResourceManagementProps) {
  const wa = state.water_allocation;
  const chartData = [
    { pool: 'Colony Survival', liters: wa.colony_survival_reserve },
    { pool: 'Emergency Reserve', liters: wa.emergency_reserve },
    { pool: 'Harvester Ops', liters: wa.harvester_operations },
    { pool: 'Extraction Ops', liters: wa.extraction_operations },
  ];

  const deposits = state.sectors.filter((s) => s.terrain === 'spice');

  return (
    <div className="space-y-6">
      {/* LP Water Allocation Panel */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-5 bg-[#14191E] border-2 border-[#293038] p-5 rounded-[3px] space-y-4">
          <div className="flex items-center justify-between">
            <h1 className="font-display text-xl font-bold uppercase inline-flex items-center gap-2">
              <Droplets className="w-5 h-5 text-[#38BDF8]" />
              <span>Water LP Allocation</span>
            </h1>
            <span
              className={`text-[11px] font-mono px-2 py-0.5 border ${
                wa.feasible
                  ? 'border-[#22C55E] text-[#22C55E]'
                  : 'border-[#EF4444] text-[#EF4444]'
              }`}
            >
              {wa.status_label}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-3 text-xs font-mono">
            <div className="bg-[#0B0E11] border border-[#293038] p-3">
              <div className="text-[#9CA3AF]">Available Water</div>
              <div className="text-lg font-bold text-[#38BDF8] mt-1">{wa.available_water} L</div>
            </div>
            <div className="bg-[#0B0E11] border border-[#293038] p-3">
              <div className="text-[#9CA3AF]">Total Allocated</div>
              <div className="text-lg font-bold text-[#E5E7EB] mt-1">{wa.total_allocated} L</div>
            </div>
          </div>

          <p className="text-xs text-[#9CA3AF] leading-relaxed bg-[#0B0E11] border border-[#293038] p-3">
            {wa.tradeoff_explanation}
          </p>
        </div>

        <div className="lg:col-span-7 bg-[#14191E] border-2 border-[#293038] p-5 rounded-[3px]">
          <h2 className="font-display text-sm uppercase tracking-wider font-bold mb-3">
            Allocation Breakdown (SciPy HiGHS Linear Program)
          </h2>
          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData}>
                <CartesianGrid stroke="#293038" strokeDasharray="3 3" />
                <XAxis dataKey="pool" stroke="#9CA3AF" fontSize={11} />
                <YAxis stroke="#9CA3AF" fontSize={11} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0B0E11',
                    borderColor: '#38BDF8',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="liters" name="Allocated (L)" fill="#38BDF8" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Spice Deposits & Harvester Assignments */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-[#14191E] border-2 border-[#293038] p-5 rounded-[3px]">
          <h2 className="font-display text-lg font-bold uppercase mb-3 inline-flex items-center gap-2">
            <Flame className="w-4 h-4 text-[#D9A441]" />
            <span>Spice Deposits ({deposits.length})</span>
          </h2>
          <div className="space-y-2 text-xs">
            {deposits.map((dep) => (
              <div
                key={dep.id}
                className="bg-[#0B0E11] border border-[#293038] p-3 flex items-center justify-between font-mono"
              >
                <span>
                  Sector <strong className="text-[#D9A441]">{dep.id}</strong> | Rate: {dep.extraction_rate}t/tick
                </span>
                <span>
                  Remaining: <strong>{dep.spice_remaining}t</strong> | Risk: {dep.risk_score}
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-[#14191E] border-2 border-[#293038] p-5 rounded-[3px]">
          <h2 className="font-display text-lg font-bold uppercase mb-3">
            Harvester Assignment Optimizer
          </h2>
          <div className="space-y-2 text-xs">
            {state.harvesters.map((h) => (
              <div key={h.id} className="bg-[#0B0E11] border border-[#293038] p-3 space-y-1 font-mono">
                <div className="flex justify-between">
                  <strong className="text-[#E5E7EB]">{h.id} ({h.name})</strong>
                  <span className="text-[#F59E0B] uppercase">{h.status}</span>
                </div>
                <div className="text-[#9CA3AF]">
                  Recommended: {h.recommended_deposit ?? h.destination_sector ?? 'N/A'} | Expected Yield: {h.expected_yield}t | Risk-Adj Value: {h.risk_adjusted_value}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
