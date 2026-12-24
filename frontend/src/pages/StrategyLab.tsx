import React, { useState } from 'react';
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { GitCompare } from 'lucide-react';
import { api } from '../services/api';
import { ComparisonResult } from '../types/simulation';

export default function StrategyLab() {
  const [seed, setSeed] = useState(42);
  const [duration, setDuration] = useState(60);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<ComparisonResult | null>(null);

  const runComparison = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await api.runComparison(seed, duration);
      setResult(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Comparison failed');
    } finally {
      setLoading(false);
    }
  };

  const chartData = result
    ? [
        {
          metric: 'Spice (t)',
          Baseline: result.baseline.spice_collected,
          Intelligent: result.intelligent.spice_collected,
        },
        {
          metric: 'Water Used (L)',
          Baseline: result.baseline.water_consumed,
          Intelligent: result.intelligent.water_consumed,
        },
        {
          metric: 'High-Risk Ticks',
          Baseline: result.baseline.high_risk_ticks,
          Intelligent: result.intelligent.high_risk_ticks,
        },
        {
          metric: 'End Water (L)',
          Baseline: result.baseline.survival_reserve_end,
          Intelligent: result.intelligent.survival_reserve_end,
        },
      ]
    : [];

  return (
    <div className="space-y-6">
      <div className="bg-[#14191E] border-2 border-[#293038] p-5 rounded-[3px] flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold uppercase inline-flex items-center gap-2">
            <GitCompare className="w-5 h-5 text-[#D9A441]" />
            <span>Strategy Lab: Baseline vs Intelligent</span>
          </h1>
          <p className="text-xs text-[#9CA3AF] mt-1">
            Runs identical initial states, identical seeds, and identical crisis schedules (Worm Surge T+12, Water Crisis T+25, Suspicious Transfer T+35) for an honest quantitative comparison.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <label className="text-xs font-mono flex items-center gap-1.5">
            Seed:
            <input
              type="number"
              value={seed}
              onChange={(e) => setSeed(Number(e.target.value))}
              className="w-20 px-2 py-1.5 bg-[#0B0E11] border border-[#293038] font-mono text-xs"
            />
          </label>
          <label className="text-xs font-mono flex items-center gap-1.5">
            Ticks:
            <input
              type="number"
              min={20}
              max={200}
              value={duration}
              onChange={(e) => setDuration(Number(e.target.value))}
              className="w-20 px-2 py-1.5 bg-[#0B0E11] border border-[#293038] font-mono text-xs"
            />
          </label>
          <button
            type="button"
            onClick={runComparison}
            disabled={loading}
            className="cmd-btn cmd-btn-active px-4 py-2 text-xs"
          >
            {loading ? 'Running...' : 'Run Comparison'}
          </button>
        </div>
      </div>

      {error && (
        <div role="alert" className="p-4 border border-[#EF4444] bg-[#EF4444]/10 text-xs text-[#EF4444]">
          {error}
        </div>
      )}

      {!result && !loading && (
        <div className="bg-[#14191E] border-2 border-dashed border-[#293038] p-10 text-center space-y-2">
          <p className="font-mono text-sm text-[#E5E7EB]">No comparison executed yet.</p>
          <p className="text-xs text-[#9CA3AF]">
            Click Run Comparison above to compute real simulation outcomes across both strategies.
          </p>
        </div>
      )}

      {result && (
        <div className="space-y-4">
          <div className="bg-[#0B0E11] border-2 border-[#D9A441] p-4 text-xs font-mono text-[#E5E7EB]">
            {result.summary}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            <div className="lg:col-span-7 bg-[#14191E] border-2 border-[#293038] p-5 rounded-[3px]">
              <h2 className="font-display text-sm uppercase tracking-wider font-bold mb-3">
                Measured Outcomes Chart
              </h2>
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartData}>
                    <CartesianGrid stroke="#293038" strokeDasharray="3 3" />
                    <XAxis dataKey="metric" stroke="#9CA3AF" fontSize={11} />
                    <YAxis stroke="#9CA3AF" fontSize={11} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#0B0E11',
                        borderColor: '#D9A441',
                        fontSize: '12px',
                      }}
                    />
                    <Legend />
                    <Bar dataKey="Baseline" fill="#6B7280" />
                    <Bar dataKey="Intelligent" fill="#F59E0B" />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="lg:col-span-5 bg-[#14191E] border-2 border-[#293038] p-5 rounded-[3px] overflow-x-auto">
              <h2 className="font-display text-sm uppercase tracking-wider font-bold mb-3">
                Exact Metrics Table
              </h2>
              <table className="w-full text-left text-xs font-mono border-collapse">
                <thead className="border-b border-[#293038] text-[#9CA3AF]">
                  <tr>
                    <th className="py-2">Metric</th>
                    <th className="py-2 text-right">Baseline</th>
                    <th className="py-2 text-right text-[#F59E0B]">Intelligent</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#293038]">
                  <tr>
                    <td className="py-2">Spice Collected</td>
                    <td className="py-2 text-right">{result.baseline.spice_collected}t</td>
                    <td className="py-2 text-right font-bold">{result.intelligent.spice_collected}t</td>
                  </tr>
                  <tr>
                    <td className="py-2">Water Consumed</td>
                    <td className="py-2 text-right">{result.baseline.water_consumed}L</td>
                    <td className="py-2 text-right font-bold">{result.intelligent.water_consumed}L</td>
                  </tr>
                  <tr>
                    <td className="py-2">High-Risk Zone Ticks</td>
                    <td className="py-2 text-right text-[#EF4444]">{result.baseline.high_risk_ticks}</td>
                    <td className="py-2 text-right font-bold text-[#22C55E]">{result.intelligent.high_risk_ticks}</td>
                  </tr>
                  <tr>
                    <td className="py-2">Disruptions</td>
                    <td className="py-2 text-right">{result.baseline.operational_disruptions}</td>
                    <td className="py-2 text-right font-bold">{result.intelligent.operational_disruptions}</td>
                  </tr>
                  <tr>
                    <td className="py-2">Survival Reserve End</td>
                    <td className="py-2 text-right">{result.baseline.survival_reserve_end}L</td>
                    <td className="py-2 text-right font-bold">{result.intelligent.survival_reserve_end}L</td>
                  </tr>
                  <tr>
                    <td className="py-2">Suspicious Detected</td>
                    <td className="py-2 text-right">{result.baseline.suspicious_transfers_detected}</td>
                    <td className="py-2 text-right font-bold">{result.intelligent.suspicious_transfers_detected}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
