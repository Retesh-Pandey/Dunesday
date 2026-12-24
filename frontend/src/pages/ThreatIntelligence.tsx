import React from 'react';
import { AlertTriangle } from 'lucide-react';
import { SimulationState } from '../types/simulation';

interface ThreatIntelligenceProps {
  state: SimulationState;
}

export default function ThreatIntelligence({ state }: ThreatIntelligenceProps) {
  const highRiskSectors = [...state.sectors]
    .filter((s) => s.terrain !== 'base' && s.terrain !== 'blocked')
    .sort((a, b) => b.risk_score - a.risk_score)
    .slice(0, 14);

  return (
    <div className="space-y-6">
      <div className="bg-[#14191E] border-2 border-[#293038] p-5 rounded-[3px] flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold uppercase tracking-wide">
            Threat Intelligence &amp; Sandworm Risk Model
          </h1>
          <p className="text-xs text-[#9CA3AF] mt-1">
            {state.risk_model_metrics.model_type} | {state.risk_model_metrics.limitation_note}
          </p>
        </div>
        <div className="flex gap-4 font-mono text-xs">
          <div className="bg-[#0B0E11] border border-[#293038] px-3 py-2">
            Held-out MAE: <strong className="text-[#38BDF8]">{state.risk_model_metrics.held_out_mae}</strong>
          </div>
          <div className="bg-[#0B0E11] border border-[#293038] px-3 py-2">
            Held-out R2: <strong className="text-[#22C55E]">{state.risk_model_metrics.held_out_r2}</strong>
          </div>
        </div>
      </div>

      <div className="bg-[#14191E] border-2 border-[#293038] rounded-[3px] overflow-x-auto">
        <table className="w-full text-left border-collapse text-xs">
          <thead className="bg-[#0B0E11] font-mono uppercase text-[#9CA3AF] border-b border-[#293038]">
            <tr>
              <th className="px-4 py-3">Sector</th>
              <th className="px-4 py-3">Terrain</th>
              <th className="px-4 py-3">Vibration</th>
              <th className="px-4 py-3">Risk Score</th>
              <th className="px-4 py-3">Category</th>
              <th className="px-4 py-3">Contributing Factors</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#293038]">
            {highRiskSectors.map((sec) => (
              <tr key={sec.id} className="hover:bg-[#0B0E11]/60">
                <td className="px-4 py-3 font-mono font-bold text-[#E5E7EB]">{sec.id}</td>
                <td className="px-4 py-3 font-mono uppercase">{sec.terrain}</td>
                <td className="px-4 py-3 font-mono">{sec.vibration.toFixed(2)}</td>
                <td className="px-4 py-3 font-mono font-bold">
                  <span
                    className={
                      sec.risk_score >= 80
                        ? 'text-[#EF4444]'
                        : sec.risk_score >= 60
                        ? 'text-[#F59E0B]'
                        : 'text-[#22C55E]'
                    }
                  >
                    {sec.risk_score}
                  </span>
                </td>
                <td className="px-4 py-3 font-mono">
                  <span className="inline-flex items-center gap-1">
                    {sec.risk_score >= 60 && <AlertTriangle className="w-3.5 h-3.5 text-[#F59E0B]" />}
                    {sec.risk_category}
                  </span>
                </td>
                <td className="px-4 py-3 text-[#9CA3AF]">{sec.risk_factors.join('; ')}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
