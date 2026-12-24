import React, { useMemo, useState } from 'react';
import { CircleHelp, Eye, Layers, MapPin, Navigation } from 'lucide-react';
import { HarvesterState, SectorCell, SimulationState } from '../types/simulation';
import Help from '../pages/Help';

interface DesertMapProps {
  state: SimulationState;
}

const CELL = 32;

const TERRAIN_FILL: Record<SectorCell['terrain'], string> = {
  sand: 'var(--map-sand)',
  rock: 'var(--map-rock)',
  difficult: 'var(--map-difficult)',
  spice: 'var(--map-spice)',
  base: 'var(--map-base)',
  blocked: 'var(--map-blocked)',
};

function riskOverlayColor(score: number): string {
  if (score >= 80) return 'var(--map-risk-high)';
  if (score >= 60) return 'var(--map-risk-medium)';
  if (score >= 30) return 'rgba(217, 164, 65, 0.34)';
  return 'var(--map-risk-low)';
}

export default function DesertMap({ state }: DesertMapProps) {
  const [showHeatmap, setShowHeatmap] = useState(true);
  const [showRoutes, setShowRoutes] = useState(true);
  const [selectedHarvesterId, setSelectedHarvesterId] = useState<string>('H-02');
  const [selectedSectorId, setSelectedSectorId] = useState<string | null>(null);
  const [showHelp, setShowHelp] = useState(false);

  const width = state.grid_cols * CELL;
  const height = state.grid_rows * CELL;

  const selectedHarvester: HarvesterState | undefined = useMemo(
    () => state.harvesters.find((h) => h.id === selectedHarvesterId) ?? state.harvesters[0],
    [state.harvesters, selectedHarvesterId]
  );

  const selectedSector: SectorCell | undefined = useMemo(() => {
    if (!selectedSectorId) return undefined;
    return state.sectors.find((s) => s.id === selectedSectorId);
  }, [state.sectors, selectedSectorId]);

  return (
    <div className="bg-[#14191E] border-2 border-[#293038] rounded-[3px] p-4 flex flex-col gap-3">
      {/* Map Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[#293038]">
        <div className="flex items-center gap-2">
          <MapPin className="w-4 h-4 text-[#D9A441]" />
          <h2 className="font-display text-sm uppercase tracking-wider font-bold text-[#E5E7EB]">
            Arrakis Tactical Sector Grid ({state.grid_cols}x{state.grid_rows})
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowHelp(true)}
            aria-label="Open help and how to play"
            title="Help & How to Play"
            className="cmd-btn px-2 py-1 text-[11px] inline-flex items-center gap-1.5 bg-[#0B0E11] text-[#D9A441]"
          >
            <CircleHelp className="w-4 h-4" />
            <span className="sr-only">Help</span>
          </button>
          <button
            type="button"
            onClick={() => setShowHeatmap((v) => !v)}
            aria-pressed={showHeatmap}
            title="Show or hide the risk colors. This does not change simulation decisions or routes."
            className={`cmd-btn px-2.5 py-1 text-[11px] inline-flex items-center gap-1.5 ${
              showHeatmap ? 'cmd-btn-active' : 'bg-[#0B0E11] text-[#E5E7EB]'
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            <span>Risk Heatmap</span>
          </button>
          <button
            type="button"
            onClick={() => setShowRoutes((v) => !v)}
            aria-pressed={showRoutes}
            title="Show or hide route lines. Route planning continues while hidden."
            className={`cmd-btn px-2.5 py-1 text-[11px] inline-flex items-center gap-1.5 ${
              showRoutes ? 'cmd-btn-active' : 'bg-[#0B0E11] text-[#E5E7EB]'
            }`}
          >
            <Navigation className="w-3.5 h-3.5" />
            <span>A* Routes</span>
          </button>
        </div>
      </div>

      {showHelp && <Help onClose={() => setShowHelp(false)} />}

      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[10px] font-mono text-[#9CA3AF]" aria-label="Risk heatmap legend">
        <span className="uppercase tracking-wide text-[#E5E7EB]">Risk display {showHeatmap ? 'ON' : 'OFF'}:</span>
        <span className="inline-flex items-center gap-1"><i className="w-3 h-3 rounded-sm bg-[#79b86b] border border-[#293038]" />Low 0–29</span>
        <span className="inline-flex items-center gap-1"><i className="w-3 h-3 rounded-sm bg-[#d9a441] border border-[#293038]" />Elevated 30–59</span>
        <span className="inline-flex items-center gap-1"><i className="w-3 h-3 rounded-sm bg-[#f08a42] border border-[#293038]" />High 60–79</span>
        <span className="inline-flex items-center gap-1"><i className="w-3 h-3 rounded-sm bg-[#ef625b] border border-[#293038]" />Critical 80+</span>
        <span className="basis-full">Display only. Risk-aware routing keeps running when the overlay is hidden.</span>
      </div>

      {/* SVG Map */}
      <div className="relative overflow-x-auto bg-[#0B0E11] border border-[#293038]">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="w-full h-auto min-w-[620px] block select-none"
          role="img"
          aria-label="Interactive 24 by 16 desert map showing terrain, spice deposits, worm risk heatmap, and harvester routes"
        >
          {/* Subtle Topographic Dune Contours */}
          <defs>
            <pattern id="dune-contour" width="96" height="64" patternUnits="userSpaceOnUse">
              <path
                d="M0 32 Q 24 16, 48 32 T 96 32"
                fill="none"
                stroke="var(--map-line)"
                strokeOpacity=".35"
                strokeWidth="1"
              />
              <path
                d="M0 54 Q 24 40, 48 54 T 96 54"
                fill="none"
                stroke="var(--map-line)"
                strokeOpacity=".22"
                strokeWidth="1"
              />
            </pattern>
          </defs>

          {/* Grid Cells */}
          {state.sectors.map((cell) => {
            const x = cell.col * CELL;
            const y = cell.row * CELL;
            const isSelected = selectedSectorId === cell.id;

            return (
              <g
                key={cell.id}
                onClick={() => setSelectedSectorId(cell.id)}
                className="cursor-pointer"
              >
                <rect
                  x={x}
                  y={y}
                  width={CELL}
                  height={CELL}
                  fill={TERRAIN_FILL[cell.terrain]}
                  stroke={isSelected ? 'var(--map-route)' : 'var(--map-line)'}
                  strokeWidth={isSelected ? 2 : 0.75}
                />
                {cell.terrain === 'sand' && (
                  <rect x={x} y={y} width={CELL} height={CELL} fill="url(#dune-contour)" />
                )}
                {cell.terrain === 'blocked' && (
                  <path
                    d={`M${x + 4} ${y + 4} L${x + CELL - 4} ${y + CELL - 4} M${x + CELL - 4} ${y + 4} L${x + 4} ${y + CELL - 4}`}
                    stroke="var(--map-line)"
                    strokeWidth="1.5"
                  />
                )}
                {cell.terrain === 'difficult' && (
                  <path
                    d={`M${x + 6} ${y + 22} L${x + 16} ${y + 10} L${x + 26} ${y + 22}`}
                    fill="none"
                    stroke="var(--map-route-alert)"
                    strokeWidth="1.5"
                  />
                )}
                {showHeatmap && cell.terrain !== 'base' && cell.terrain !== 'blocked' && (
                  <rect
                    x={x + 1}
                    y={y + 1}
                    width={CELL - 2}
                    height={CELL - 2}
                    fill={riskOverlayColor(cell.risk_score)}
                    pointerEvents="none"
                  />
                )}
                {cell.terrain === 'spice' && cell.spice_remaining > 0 && (
                  <g pointerEvents="none">
                    <polygon
                      points={`${x + CELL / 2},${y + 6} ${x + CELL - 6},${y + CELL / 2} ${x + CELL / 2},${y + CELL - 6} ${x + 6},${y + CELL / 2}`}
                      fill="var(--map-spice)"
                      stroke="var(--map-route-alert)"
                      strokeWidth="1.2"
                    />
                  </g>
                )}
                {cell.terrain === 'base' && (
                  <g pointerEvents="none">
                    <rect
                      x={x + 4}
                      y={y + 4}
                      width={CELL - 8}
                      height={CELL - 8}
                      fill="var(--map-base)"
                      stroke="var(--map-route)"
                      strokeWidth="2"
                    />
                    <text
                      x={x + CELL / 2}
                      y={y + CELL / 2 + 3}
                      textAnchor="middle"
                      fill="var(--map-route)"
                      fontSize="8"
                      fontFamily="monospace"
                      fontWeight="bold"
                    >
                      BASE
                    </text>
                  </g>
                )}
              </g>
            );
          })}

          {/* Routes Overlay */}
          {showRoutes &&
            state.harvesters.map((h) => {
              if (!h.current_route || h.current_route.length < 2) return null;
              const isSelected = selectedHarvester?.id === h.id;
              const pts = h.current_route
                .map((p) => `${p.col * CELL + CELL / 2},${p.row * CELL + CELL / 2}`)
                .join(' ');
              const isRerouted = h.status === 'rerouted' || h.status === 'returning';
              return (
                <polyline
                  key={`route-${h.id}`}
                  points={pts}
                  fill="none"
                  stroke={isRerouted ? 'var(--map-route-alert)' : 'var(--map-route)'}
                  strokeWidth={isSelected ? 2.8 : 1.7}
                  strokeDasharray={isRerouted ? undefined : '5 4'}
                  opacity={isSelected ? 0.95 : 0.6}
                  pointerEvents="none"
                />
              );
            })}

          {/* Harvesters */}
          {state.harvesters.map((h) => {
            const cx = h.col * CELL + CELL / 2;
            const cy = h.row * CELL + CELL / 2;
            const isSelected = selectedHarvester?.id === h.id;
            const fill =
              h.status === 'paused'
                ? '#8b2948'
                : h.status === 'rerouted'
                ? 'var(--map-route-alert)'
                : 'var(--map-safe)';

            return (
              <g
                key={h.id}
                onClick={(e) => {
                  e.stopPropagation();
                  setSelectedHarvesterId(h.id);
                }}
                className="cursor-pointer"
              >
                {isSelected && (
                  <circle
                    cx={cx}
                    cy={cy}
                    r={14}
                    fill="none"
                    stroke="var(--map-route)"
                    strokeWidth="2"
                  />
                )}
                <rect
                  x={cx - 10}
                  y={cy - 10}
                  width={20}
                  height={20}
                  rx={2}
                  fill={fill}
                  stroke="var(--map-line)"
                  strokeWidth="2"
                />
                <text
                  x={cx}
                  y={cy + 3}
                  textAnchor="middle"
                  fill="var(--map-base)"
                  fontSize="8"
                  fontFamily="monospace"
                  fontWeight="bold"
                >
                  {h.id.replace('H-', '')}
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      {/* Legend + Inspector Strip */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 pt-1">
        <div className="bg-[#0B0E11] border border-[#293038] p-3 text-xs space-y-1.5">
          <div className="flex items-center justify-between">
            <span className="font-mono uppercase text-[#38BDF8] font-bold">
              Selected Unit: {selectedHarvester?.id} ({selectedHarvester?.name})
            </span>
            <span className="font-mono px-1.5 py-0.5 bg-[#14191E] border border-[#293038] uppercase text-[10px]">
              {selectedHarvester?.status}
            </span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 font-mono text-[11px] text-[#9CA3AF]">
            <div>Dest: <strong className="text-[#E5E7EB]">{selectedHarvester?.destination_sector ?? 'None'}</strong></div>
            <div>Cost: <strong className="text-[#D9A441]">{selectedHarvester?.route_cost ?? 0}</strong></div>
            <div>ETA: <strong className="text-[#E5E7EB]">{selectedHarvester?.eta_ticks ?? 0} ticks</strong></div>
            <div>Cargo: <strong className="text-[#22C55E]">{selectedHarvester?.spice_cargo ?? 0}t</strong></div>
          </div>
        </div>

        <div className="bg-[#0B0E11] border border-[#293038] p-3 text-xs space-y-1.5">
          <div className="flex items-center justify-between">
            <span className="font-mono uppercase text-[#D9A441] font-bold inline-flex items-center gap-1.5">
              <Eye className="w-3.5 h-3.5" />
              {selectedSector ? `Sector ${selectedSector.id} (${selectedSector.terrain})` : 'Click any sector cell to inspect'}
            </span>
            {selectedSector && (
              <span className="font-mono text-[11px]">
                Risk: <strong>{selectedSector.risk_score}</strong> ({selectedSector.risk_category})
              </span>
            )}
          </div>
          {selectedSector ? (
            <p className="text-[11px] text-[#9CA3AF]">
              Spice: <strong className="text-[#D9A441]">{selectedSector.spice_remaining}t</strong> | Factors:{' '}
              {selectedSector.risk_factors.join(', ')}
            </p>
          ) : (
            <p className="text-[11px] text-[#9CA3AF]">
              Legend: Blue Base | Gold Diamond = Spice | Green/Amber/Red = Worm Risk | Solid Amber Line = Rerouted Safe Path
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
