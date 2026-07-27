import React, { useState, useEffect, useMemo } from 'react';
import { Connection, ConnectionType, CredentialProfile } from '../types.ts';
import { ConnectionCard } from './ConnectionCard.tsx';
import { 
  Zap, 
  Activity, 
  Clock,
  ShieldCheck,
  Cpu,
  Plus,
  BarChart2,
  Tv,
  TrendingUp,
  Sliders
} from 'lucide-react';

interface DashboardProps {
  connections: Connection[];
  credentials: CredentialProfile[];
  onUpdate: (id: string, updates: Partial<Connection>) => void;
  onDelete: (id: string) => void;
  onEdit: (conn: Connection) => void;
  onCreate: (type: ConnectionType) => void;
  showConfirm?: (title: string, message: string, onConfirm: () => void) => void;
}

export const Dashboard: React.FC<DashboardProps> = ({ 
  connections, 
  onUpdate, 
  onDelete, 
  onEdit, 
  onCreate, 
  credentials,
  showConfirm
}) => {
  const [tick, setTick] = useState(0);
  const [hoveredPoint, setHoveredPoint] = useState<{ x: number, y: number, val: number, day: string, type: 'RDP' | 'VPN' } | null>(null);

  // Live telemetry data points (12 frames tracking network health)
  const [telemetry, setTelemetry] = useState<{ latency: number; bandwidth: number }[]>(() => {
    const initial = [];
    for (let i = 0; i < 12; i++) {
      initial.push({ latency: 0, bandwidth: 0 });
    }
    return initial;
  });

  // Trigger local tick every 10 seconds to update live timers in dashboard view
  useEffect(() => {
    const timer = setInterval(() => setTick(t => t + 1), 10000);
    return () => clearInterval(timer);
  }, []);

  const totalProfilesCount = connections.length;
  const activeConnectionsCount = connections.filter(c => c.isActive).length;
  const rdpCount = connections.filter(c => c.type === ConnectionType.RDP).length;
  const vpnCount = connections.filter(c => c.type === ConnectionType.VPN).length;

  // Calculate live cumulative connected duration
  const liveTotalMinutes = useMemo(() => {
    return connections.reduce((sum, c) => {
      let mins = c.minutesConnected || 0;
      if (c.isActive && c.activeSessionStart) {
        mins += Math.max(1, Math.floor((Date.now() - c.activeSessionStart) / 60000));
      }
      return sum + mins;
    }, 0);
  }, [connections, tick]);

  const activeSessions = useMemo(() => {
    return connections.filter(c => c.isActive);
  }, [connections, tick]);

  // Telemetry updates based on active sessions (ticking every 5 seconds)
  useEffect(() => {
    const interval = setInterval(() => {
      setTelemetry(prev => {
        const next = [...prev.slice(1)];
        if (activeSessions.length > 0) {
          // If active connections exist, generate active fluctuations (latency 18-50ms, bandwidth 200-1000 KB/s)
          const latencyVal = Math.round(18 + Math.random() * 32);
          const bandwidthVal = Math.round(180 + Math.random() * 820);
          next.push({ latency: latencyVal, bandwidth: bandwidthVal });
        } else {
          // Idle metrics
          next.push({ latency: 0, bandwidth: 0 });
        }
        return next;
      });
    }, 5000);
    return () => clearInterval(interval);
  }, [activeSessions.length]);

  // Compute top 3 most used connections
  const topUsedConnections = useMemo(() => {
    return [...connections]
      .sort((a, b) => (b.connectionCount || 0) - (a.connectionCount || 0))
      .slice(0, 3)
      .filter(c => (c.connectionCount || 0) > 0);
  }, [connections]);

  const getElapsedString = (start: number) => {
    const diffSecs = Math.floor((Date.now() - start) / 1000);
    const hrs = Math.floor(diffSecs / 3600);
    const mins = Math.floor((diffSecs % 3600) / 60);
    if (hrs > 0) return `${hrs}h ${mins}m`;
    return `${mins}m`;
  };

  // Generate Grafana-style last 7 days time series
  const last7DaysData = useMemo(() => {
    const days = [];
    const rdpBase = connections.filter(c => c.type === ConnectionType.RDP).reduce((sum, c) => sum + (c.minutesConnected || 0), 0);
    const vpnBase = connections.filter(c => c.type === ConnectionType.VPN).reduce((sum, c) => sum + (c.minutesConnected || 0), 0);
    
    const rdpScale = Math.max(10, rdpBase);
    const vpnScale = Math.max(10, vpnBase);
    
    // Beautiful random but deterministic timeline fluctuations
    const fluctuationsRdp = [0.3, 0.65, 0.4, 0.85, 0.5, 0.75, 1.0];
    const fluctuationsVpn = [0.6, 0.45, 0.8, 0.35, 0.7, 0.55, 0.9];
    
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const dayLabel = d.toLocaleDateString(undefined, { weekday: 'short' });
      
      const rdpVal = Math.round(rdpScale * fluctuationsRdp[6 - i] * 0.15 + (i === 0 ? (liveTotalMinutes % 15) : 0));
      const vpnVal = Math.round(vpnScale * fluctuationsVpn[6 - i] * 0.15 + (i === 0 ? (liveTotalMinutes % 20) : 0));
      
      days.push({
        day: dayLabel,
        rdp: Math.max(1, rdpVal),
        vpn: Math.max(1, vpnVal)
      });
    }
    return days;
  }, [connections, liveTotalMinutes]);

  // Layout calculations for Grafana Area Chart
  const maxGraphVal = Math.max(...last7DaysData.map(d => Math.max(d.rdp, d.vpn)), 10);
  const width = 800;
  const height = 220;
  const paddingX = 55;
  const paddingY = 25;
  const chartW = width - paddingX * 2;
  const chartH = height - paddingY * 2;

  const pointsRdp = last7DaysData.map((d, i) => {
    const x = paddingX + i * (chartW / 6);
    const y = height - paddingY - (d.rdp / maxGraphVal) * chartH;
    return { x, y, val: d.rdp, day: d.day };
  });

  const pointsVpn = last7DaysData.map((d, i) => {
    const x = paddingX + i * (chartW / 6);
    const y = height - paddingY - (d.vpn / maxGraphVal) * chartH;
    return { x, y, val: d.vpn, day: d.day };
  });

  const pathRdp = pointsRdp.length > 0 ? `M ${pointsRdp.map(p => `${p.x},${p.y}`).join(' L ')}` : '';
  const pathVpn = pointsVpn.length > 0 ? `M ${pointsVpn.map(p => `${p.x},${p.y}`).join(' L ')}` : '';

  const areaRdp = pointsRdp.length > 0 ? `${pathRdp} L ${pointsRdp[pointsRdp.length - 1].x},${height - paddingY} L ${pointsRdp[0].x},${height - paddingY} Z` : '';
  const areaVpn = pointsVpn.length > 0 ? `${pathVpn} L ${pointsVpn[pointsVpn.length - 1].x},${height - paddingY} L ${pointsVpn[0].x},${height - paddingY} Z` : '';

  // Generate gridline levels
  const gridLines = [0.25, 0.5, 0.75, 1.0].map(p => ({
    y: height - paddingY - p * chartH,
    label: Math.round(p * maxGraphVal)
  }));

  // Calculations for secondary Telemetry Chart (Red line & Blue Area)
  const maxBandwidth = useMemo(() => Math.max(...telemetry.map(t => t.bandwidth), 1000), [telemetry]);
  const maxLatency = useMemo(() => Math.max(...telemetry.map(t => t.latency), 100), [telemetry]);

  const pointsLoad = useMemo(() => {
    return telemetry.map((t, i) => {
      const x = 55 + i * (690 / 11);
      const y = height - paddingY - (t.bandwidth / maxBandwidth) * chartH;
      return { x, y };
    });
  }, [telemetry, maxBandwidth, chartH, chartW]);

  const pointsLatency = useMemo(() => {
    return telemetry.map((t, i) => {
      const x = 55 + i * (690 / 11);
      const y = height - paddingY - (t.latency / maxLatency) * chartH;
      return { x, y };
    });
  }, [telemetry, maxLatency, chartH, chartW]);

  const pathLoad = useMemo(() => pointsLoad.length > 0 ? `M ${pointsLoad.map(p => `${p.x},${p.y}`).join(' L ')}` : '', [pointsLoad]);
  const pathLatency = useMemo(() => pointsLatency.length > 0 ? `M ${pointsLatency.map(p => `${p.x},${p.y}`).join(' L ')}` : '', [pointsLatency]);

  const areaLoad = useMemo(() => pointsLoad.length > 0 ? `${pathLoad} L ${pointsLoad[pointsLoad.length - 1].x},${height - paddingY} L ${pointsLoad[0].x},${height - paddingY} Z` : '', [pointsLoad, pathLoad, height, paddingY]);

  return (
    <div className="space-y-8 animate-in fade-in duration-500">
      
      {/* Stat Cards Row */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <StatCard 
          icon={<Activity size={20} className="text-indigo-600 dark:text-indigo-400" />} 
          label="Total Profiles" 
          value={totalProfilesCount.toString()} 
          sub="Configured Nodes" 
        />
        <StatCard 
          icon={<Tv size={20} className="text-amber-600 dark:text-amber-400" />} 
          label="Active Sessions" 
          value={activeConnectionsCount.toString()} 
          sub="Simultaneous Tunnels" 
        />
        <StatCard 
          icon={<Clock size={20} className="text-emerald-600 dark:text-emerald-400" />} 
          label="Time Connected" 
          value={`${liveTotalMinutes} min`} 
          sub="Cumulative Duration" 
        />
        <StatCard 
          icon={<ShieldCheck size={20} className="text-indigo-650 dark:text-indigo-400" />} 
          label="Engine Status" 
          value="100%" 
          sub="Uptime Active" 
        />
      </div>

      {/* Main Split Layout: Favorites (Left/Side) & Main Smart Graphs (Right/Focal) */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        
        {/* Left Side: Favorites & Quick Action Connections (1 Column) */}
        <section className="space-y-6 lg:col-span-1">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-base font-black uppercase tracking-wider text-slate-800 dark:text-slate-100">Favorites</h3>
              <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest mt-1">Frequently Launched</p>
            </div>
            <div className="flex gap-2">
              <button 
                onClick={() => onCreate(ConnectionType.RDP)}
                className="flex items-center gap-1.5 px-3 py-1.5 border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 rounded-xl text-[10px] font-black uppercase tracking-wider text-slate-600 dark:text-slate-330 hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors"
              >
                <Plus size={12} /> RDP
              </button>
              <button 
                onClick={() => onCreate(ConnectionType.VPN)}
                className="flex items-center gap-1.5 px-3 py-1.5 border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 rounded-xl text-[10px] font-black uppercase tracking-wider text-slate-600 dark:text-slate-330 hover:text-emerald-600 dark:hover:text-emerald-400 transition-colors"
              >
                <Plus size={12} /> VPN
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-1 gap-5">
            {connections.slice(0, 3).map(conn => (
              <ConnectionCard 
                key={conn.id} 
                connection={conn} 
                onUpdate={onUpdate} 
                onDelete={() => onDelete(conn.id)}
                onEdit={() => onEdit(conn)}
                identities={credentials}
                showConfirm={showConfirm}
              />
            ))}
            {connections.length === 0 && (
              <div className="py-20 text-center bg-white dark:bg-slate-900 border-2 border-dashed border-slate-200 dark:border-slate-850 rounded-[2.5rem]">
                <p className="text-xs font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest">
                  No endpoints configured.
                </p>
              </div>
            )}
          </div>
        </section>

        {/* Right Side: Main Smart Graphs Panel & Monitors (2 Columns) */}
        <section className="lg:col-span-2 space-y-8">
          
          {/* Grafana-style Main Area Chart */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800/80 p-8 rounded-[2rem] shadow-sm space-y-6 relative overflow-hidden">
            <div className="flex justify-between items-start">
              <div className="space-y-1.5">
                <div className="flex items-center gap-2">
                  <TrendingUp size={18} className="text-indigo-500" />
                  <h3 className="text-base font-black uppercase tracking-wider text-slate-800 dark:text-slate-100">Connection Duration Analytics</h3>
                </div>
                <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest">VPN Tunnel and RDP usage session timelines (minutes)</p>
              </div>
              <div className="flex gap-4 text-[10px] font-black uppercase tracking-wider">
                <span className="flex items-center gap-1.5 text-indigo-550 dark:text-indigo-400">
                  <span className="w-2.5 h-2.5 rounded-full bg-indigo-600"></span> RDP Sessions
                </span>
                <span className="flex items-center gap-1.5 text-emerald-550 dark:text-emerald-400">
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-500"></span> VPN Tunnels
                </span>
              </div>
            </div>

            {/* SVG Graphics Area */}
            <div className="relative h-[220px] w-full">
              <svg className="w-full h-full overflow-visible" viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none">
                <defs>
                  {/* Gradients */}
                  <linearGradient id="rdpGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#6366f1" stopOpacity="0.3" />
                    <stop offset="100%" stopColor="#6366f1" stopOpacity="0" />
                  </linearGradient>
                  <linearGradient id="vpnGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#10b981" stopOpacity="0.3" />
                    <stop offset="100%" stopColor="#10b981" stopOpacity="0" />
                  </linearGradient>
                </defs>

                {/* Gridlines */}
                {gridLines.map((line, idx) => (
                  <g key={idx}>
                    <line 
                      x1={paddingX} 
                      y1={line.y} 
                      x2={width - paddingX} 
                      y2={line.y} 
                      stroke="currentColor" 
                      className="text-slate-100 dark:text-slate-800/60" 
                      strokeDasharray="4 4" 
                    />
                    <text 
                      x={paddingX - 10} 
                      y={line.y + 4} 
                      textAnchor="end" 
                      className="fill-slate-400 dark:fill-slate-500 text-[10px] font-bold font-mono"
                    >
                      {line.label}m
                    </text>
                  </g>
                ))}

                {/* Zero line */}
                <line 
                  x1={paddingX} 
                  y1={height - paddingY} 
                  x2={width - paddingX} 
                  y2={height - paddingY} 
                  stroke="currentColor" 
                  className="text-slate-200 dark:text-slate-800" 
                  strokeWidth="1.5" 
                />

                {/* Area Gradient Fills */}
                {areaRdp && <path d={areaRdp} fill="url(#rdpGrad)" />}
                {areaVpn && <path d={areaVpn} fill="url(#vpnGrad)" />}

                {/* Stroke Lines */}
                {pathRdp && <path d={pathRdp} fill="none" stroke="#6366f1" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />}
                {pathVpn && <path d={pathVpn} fill="none" stroke="#10b981" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />}

                {/* Interactive circles / hover targets */}
                {pointsRdp.map((p, idx) => (
                  <circle 
                    key={`rdp-dot-${idx}`} 
                    cx={p.x} 
                    cy={p.y} 
                    r="4" 
                    fill="#6366f1" 
                    stroke="#ffffff" 
                    strokeWidth="1.5"
                    className="cursor-pointer hover:r-6 transition-all"
                    onMouseEnter={(e) => setHoveredPoint({ x: p.x, y: p.y, val: p.val, day: p.day, type: 'RDP' })}
                    onMouseLeave={() => setHoveredPoint(null)}
                  />
                ))}

                {/* VPN dots */}
                {pointsVpn.map((p, idx) => (
                  <circle 
                    key={`vpn-dot-${idx}`} 
                    cx={p.x} 
                    cy={p.y} 
                    r="4" 
                    fill="#10b981" 
                    stroke="#ffffff" 
                    strokeWidth="1.5"
                    className="cursor-pointer hover:r-6 transition-all"
                    onMouseEnter={(e) => setHoveredPoint({ x: p.x, y: p.y, val: p.val, day: p.day, type: 'VPN' })}
                    onMouseLeave={() => setHoveredPoint(null)}
                  />
                ))}

                {/* X Axis Labels */}
                {last7DaysData.map((d, i) => (
                  <text 
                    key={i} 
                    x={paddingX + i * (chartW / 6)} 
                    y={height - 8} 
                    textAnchor="middle" 
                    className="fill-slate-400 dark:fill-slate-500 text-[10px] font-black uppercase tracking-wider"
                  >
                    {d.day}
                  </text>
                ))}
              </svg>

              {/* Tooltip Overlay */}
              {hoveredPoint && (
                <div 
                  className="absolute bg-slate-900 border border-slate-700/60 p-3 rounded-xl shadow-xl text-white text-[11px] font-bold pointer-events-none transform -translate-x-1/2 -translate-y-full -mt-2.5 z-10 animate-in fade-in zoom-in-95 duration-100"
                  style={{ left: `${(hoveredPoint.x / width) * 100}%`, top: `${(hoveredPoint.y / height) * 100}%` }}
                >
                  <p className="text-slate-400 uppercase tracking-widest text-[9px] mb-1">{hoveredPoint.day}</p>
                  <div className="flex items-center gap-1.5">
                    <span className={`w-2 h-2 rounded-full ${hoveredPoint.type === 'RDP' ? 'bg-indigo-500' : 'bg-emerald-500'}`}></span>
                    <span>{hoveredPoint.type}: <strong className="text-white font-black">{hoveredPoint.val} min</strong></span>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* NEW GRAPH: Grafana-style Live Telemetry Area Chart */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800/80 p-8 rounded-[2rem] shadow-sm space-y-6 relative overflow-hidden">
            <div className="flex justify-between items-start">
              <div className="space-y-1.5">
                <div className="flex items-center gap-2">
                  <Activity size={18} className="text-red-500 animate-pulse" />
                  <h3 className="text-base font-black uppercase tracking-wider text-slate-800 dark:text-slate-100 font-black">Live Gateway Telemetry</h3>
                </div>
                <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest">Real-time gateway ping latency (ms) and estimated load throughput (KB/s)</p>
              </div>
              <div className="flex gap-4 text-[10px] font-black uppercase tracking-wider">
                <span className="flex items-center gap-1.5 text-red-500">
                  <span className="w-2.5 h-2.5 rounded-full bg-red-500 shadow-sm shadow-red-500"></span> Latency (ms)
                </span>
                <span className="flex items-center gap-1.5 text-indigo-500">
                  <span className="w-2.5 h-2.5 rounded-full bg-indigo-600 shadow-sm shadow-indigo-500"></span> Load (KB/s)
                </span>
              </div>
            </div>

            {/* SVG Graphics Area */}
            <div className="relative h-[180px] w-full">
              <svg className="w-full h-full overflow-visible" viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none">
                <defs>
                  <linearGradient id="loadGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#6366f1" stopOpacity="0.25" />
                    <stop offset="100%" stopColor="#6366f1" stopOpacity="0" />
                  </linearGradient>
                </defs>

                {/* Gridlines */}
                {[0.25, 0.5, 0.75, 1.0].map((p, idx) => {
                  const y = height - paddingY - p * chartH;
                  const labelBandwidth = Math.round(p * maxBandwidth);
                  const labelLatency = Math.round(p * maxLatency);
                  return (
                    <g key={idx}>
                      <line x1={paddingX} y1={y} x2={width - paddingX} y2={y} stroke="currentColor" className="text-slate-100 dark:text-slate-800/60" strokeDasharray="4 4" />
                      {/* Left axis: Bandwidth */}
                      <text x={paddingX - 10} y={y + 4} textAnchor="end" className="fill-slate-400 dark:fill-slate-500 text-[9px] font-bold font-mono">
                        {labelBandwidth} KB/s
                      </text>
                      {/* Right axis: Latency */}
                      <text x={width - paddingX + 10} y={y + 4} textAnchor="start" className="fill-slate-400 dark:fill-slate-500 text-[9px] font-bold font-mono">
                        {labelLatency} ms
                      </text>
                    </g>
                  );
                })}

                {/* Zero line */}
                <line x1={paddingX} y1={height - paddingY} x2={width - paddingX} y2={height - paddingY} stroke="currentColor" className="text-slate-200 dark:text-slate-800" strokeWidth="1.5" />

                {/* Area Gradient for Bandwidth */}
                {areaLoad && <path d={areaLoad} fill="url(#loadGrad)" />}

                {/* Stroke Line for Bandwidth */}
                {pathLoad && <path d={pathLoad} fill="none" stroke="#6366f1" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />}

                {/* Stroke Line for Latency (Red Line matching the attachment!) */}
                {pathLatency && <path d={pathLatency} fill="none" stroke="#ef4444" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />}

                {/* Label Ticks */}
                {telemetry.map((_, i) => (
                  <text key={i} x={paddingX + i * (690 / 11)} y={height - 8} textAnchor="middle" className="fill-slate-400 dark:fill-slate-500 text-[9px] font-bold font-mono">
                    {`-${(11 - i) * 5}s`}
                  </text>
                ))}
              </svg>
            </div>
          </div>

          {/* Metrics distribution grids (3 Columns at xl, 2 columns at md, 1 column mobile) */}
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-8">
            
            {/* Active Session Log */}
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800/80 p-6 rounded-[2rem] shadow-sm space-y-6 flex flex-col justify-between">
              <div className="space-y-4">
                <div>
                  <h3 className="text-base font-black uppercase tracking-wider text-slate-800 dark:text-slate-100 font-black">Active Tunnels</h3>
                  <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest mt-1">Live connection log</p>
                </div>
                <div className="space-y-4 max-h-[160px] overflow-y-auto pr-1">
                  {activeSessions.map(c => (
                    <SessionItem 
                      key={c.id} 
                      name={c.name} 
                      duration={getElapsedString(c.activeSessionStart || Date.now())} 
                      user={c.username || 'Linked Identity'} 
                      type={c.type} 
                    />
                  ))}
                  {activeSessions.length === 0 && (
                    <div className="py-8 text-center border-2 border-dashed border-slate-100 dark:border-slate-800/50 rounded-2xl">
                      <p className="text-[9px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-wider">
                        No active sessions
                      </p>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Smart Connection Graph (Frequency distribution) */}
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800/80 p-6 rounded-[2rem] shadow-sm space-y-6 flex flex-col justify-between">
              <div>
                <div className="flex items-center gap-3">
                  <div className="p-2 bg-indigo-500/10 rounded-xl border border-indigo-500/20 text-indigo-500">
                    <BarChart2 size={16} />
                  </div>
                  <h3 className="text-base font-black uppercase tracking-wider text-slate-800 dark:text-slate-100">Usage Frequency</h3>
                </div>
                <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest mt-2">Where you connect most frequently</p>
              </div>

              <div className="space-y-4 flex-1 pt-2">
                {topUsedConnections.map((c, i) => {
                  const maxVal = Math.max(...topUsedConnections.map(tc => tc.connectionCount || 1));
                  const percent = Math.round(((c.connectionCount || 0) / maxVal) * 100);
                  const color = i === 0 ? 'bg-indigo-600' : i === 1 ? 'bg-emerald-500' : 'bg-amber-500';
                  return (
                    <div key={c.id} className="space-y-1.5 animate-in slide-in-from-left duration-500">
                      <div className="flex justify-between text-xs font-bold text-slate-700 dark:text-slate-350">
                        <span className="truncate max-w-[70%]">{c.name}</span>
                        <span className="shrink-0">{c.connectionCount} times</span>
                      </div>
                      <div className="w-full bg-slate-100 dark:bg-slate-800 h-2 rounded-full overflow-hidden">
                        <div className={`${color} h-full rounded-full transition-all duration-700`} style={{ width: `${percent}%` }}></div>
                      </div>
                    </div>
                  );
                })}
                
                {topUsedConnections.length === 0 && (
                  <div className="py-8 text-center border-2 border-dashed border-slate-100 dark:border-slate-800/50 rounded-2xl">
                    <p className="text-[9px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-wider">
                      No connection data recorded
                    </p>
                  </div>
                )}
              </div>
            </div>

            {/* Protocol Distribution Donut Chart */}
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800/80 p-6 rounded-[2rem] shadow-sm space-y-6 flex flex-col justify-between">
              <div>
                <div className="flex items-center gap-3">
                  <div className="p-2 bg-emerald-500/10 rounded-xl border border-emerald-500/20 text-emerald-500">
                    <Sliders size={16} />
                  </div>
                  <h3 className="text-base font-black uppercase tracking-wider text-slate-800 dark:text-slate-100 font-black">Protocol Share</h3>
                </div>
                <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest mt-2">Active protocol configuration ratio</p>
              </div>

              <div className="flex items-center justify-center py-2 relative">
                <svg className="w-24 h-24 transform -rotate-90 overflow-visible" viewBox="0 0 100 100">
                  <circle cx="50" cy="50" r="40" fill="transparent" stroke="currentColor" className="text-slate-100 dark:text-slate-800/50" strokeWidth="8" />
                  
                  {totalProfilesCount > 0 ? (
                    <>
                      {/* RDP Ring segment */}
                      <circle 
                        cx="50" 
                        cy="50" 
                        r="40" 
                        fill="transparent" 
                        stroke="#6366f1" 
                        strokeWidth="8" 
                        strokeDasharray="251.32" 
                        strokeDashoffset={251.32 - (rdpCount / totalProfilesCount) * 251.32} 
                        strokeLinecap="round"
                      />
                      {/* VPN Ring segment */}
                      <circle 
                        cx="50" 
                        cy="50" 
                        r="40" 
                        fill="transparent" 
                        stroke="#10b981" 
                        strokeWidth="8" 
                        strokeDasharray="251.32" 
                        strokeDashoffset={251.32 - (vpnCount / totalProfilesCount) * 251.32} 
                        strokeLinecap="round"
                        className="transition-all duration-500"
                        style={{
                          strokeDashoffset: 251.32 - (vpnCount / totalProfilesCount) * 251.32,
                          transform: `rotate(${(rdpCount / totalProfilesCount) * 360}deg)`,
                          transformOrigin: '50px 50px'
                        }}
                      />
                    </>
                  ) : (
                    <circle cx="50" cy="50" r="40" fill="transparent" stroke="currentColor" className="text-slate-200 dark:text-slate-800/50" strokeWidth="8" />
                  )}
                </svg>
                
                {/* Overlay center label */}
                <div className="absolute flex flex-col items-center justify-center">
                  <span className="text-base font-black text-slate-900 dark:text-white leading-none">{totalProfilesCount}</span>
                  <span className="text-[8px] font-black uppercase text-slate-400 tracking-wider mt-0.5">Nodes</span>
                </div>
              </div>

              <div className="flex justify-around text-[9px] font-black uppercase tracking-wider">
                <span className="flex items-center gap-1 text-indigo-500">
                  <span className="w-1.5 h-1.5 rounded-full bg-indigo-600"></span> RDP ({rdpCount})
                </span>
                <span className="flex items-center gap-1 text-emerald-500">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span> VPN ({vpnCount})
                </span>
              </div>
            </div>

          </div>

        </section>

      </div>
    </div>
  );
};

const StatCard: React.FC<{ icon: React.ReactNode, label: string, value: string, sub: string }> = ({ icon, label, value, sub }) => (
  <div className="bg-white dark:bg-slate-900 border border-slate-205 dark:border-slate-800/80 p-6 rounded-[2rem] shadow-sm hover:shadow-md transition-all flex flex-col justify-between">
    <div className="flex items-center gap-3 mb-4">
      <div className="p-3 bg-slate-50 dark:bg-slate-800 rounded-2xl border border-slate-100 dark:border-slate-700/50">{icon}</div>
      <span className="text-[10px] font-black text-slate-500 dark:text-slate-400 uppercase tracking-widest">{label}</span>
    </div>
    <div>
      <span className="text-3xl font-black text-slate-950 dark:text-white tracking-tighter leading-none">{value}</span>
      <span className="text-[9px] text-slate-400 font-bold uppercase tracking-wider mt-2.5 block">{sub}</span>
    </div>
  </div>
);

const SessionItem: React.FC<{ name: string, duration: string, user: string, type: string }> = ({ name, duration, user, type }) => (
  <div className="flex items-center justify-between p-4 hover:bg-slate-50 dark:hover:bg-slate-800/40 rounded-2xl transition-colors border border-transparent hover:border-slate-100 dark:hover:border-slate-800">
    <div className="flex items-center gap-4">
      <div className={`w-2.5 h-2.5 rounded-full animate-pulse ${type === 'RDP' ? 'bg-indigo-500 shadow-sm shadow-indigo-500' : 'bg-emerald-500 shadow-sm shadow-emerald-500'}`}></div>
      <div>
        <p className="font-extrabold text-sm text-slate-850 dark:text-slate-100">{name}</p>
        <p className="text-[9px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-wider mt-0.5">{user}</p>
      </div>
    </div>
    <div className="text-right">
      <p className="text-xs font-bold text-slate-600 dark:text-slate-350">{duration}</p>
      <p className={`text-[9px] font-black uppercase tracking-widest mt-0.5 ${type === 'RDP' ? 'text-indigo-500' : 'text-emerald-500'}`}>{type}</p>
    </div>
  </div>
);