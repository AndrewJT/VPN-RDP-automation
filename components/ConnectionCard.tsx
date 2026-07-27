import React, { useState, useEffect } from 'react';
import { Connection, ConnectionType, CredentialProfile } from '../types.ts';
import { 
  Monitor, 
  Shield, 
  MoreVertical, 
  Trash2, 
  Download, 
  Loader2, 
  CheckCircle2, 
  Lock, 
  Globe, 
  Cpu, 
  Laptop, 
  Cloud, 
  Terminal,
  Activity,
  Edit3,
  X
} from 'lucide-react';

const ICONS: Record<string, React.ReactNode> = {
  server: <Monitor size={18} />,
  shield: <Shield size={18} />,
  globe: <Globe size={18} />,
  cpu: <Cpu size={18} />,
  laptop: <Laptop size={18} />,
  cloud: <Cloud size={18} />
};

interface ConnectionCardProps {
  connection: Connection;
  onDelete?: () => void;
  onUpdate: (id: string, updates: Partial<Connection>) => void;
  onEdit?: () => void;
  identities?: CredentialProfile[];
  showConfirm?: (title: string, message: string, onConfirm: () => void) => void;
}

export const ConnectionCard: React.FC<ConnectionCardProps> = ({ 
  connection, 
  onDelete, 
  onUpdate, 
  onEdit, 
  identities = [],
  showConfirm
}) => {
  const [showMenu, setShowMenu] = useState(false);
  const [launchStatus, setLaunchStatus] = useState<'idle' | 'connecting' | 'connected'>('idle');
  const [networkStatus, setNetworkStatus] = useState<'idle' | 'checking' | 'online' | 'offline'>('idle');
  const [isHoveringActive, setIsHoveringActive] = useState(false);

  // Asynchronous background status checking
  useEffect(() => {
    let isMounted = true;
    const checkStatus = async () => {
      const py = (window as any).pywebview?.api;
      if (!py?.check_host_status) return;
      
      if (isMounted) setNetworkStatus('checking');
      try {
        const portToCheck = connection.type === ConnectionType.RDP 
          ? connection.port || '3389' 
          : '443';
        
        const isOnline = await py.check_host_status(connection.host, portToCheck);
        if (isMounted) {
          setNetworkStatus(isOnline ? 'online' : 'offline');
        }
      } catch (err) {
        if (isMounted) setNetworkStatus('offline');
      }
    };

    checkStatus();
    const interval = setInterval(checkStatus, 30000);
    
    return () => {
      isMounted = false;
      clearInterval(interval);
    };
  }, [connection.host, connection.port, connection.type]);

  const [elapsedSecs, setElapsedSecs] = useState(0);

  // Connection active timer tracking
  useEffect(() => {
    if (!connection.isActive || !connection.activeSessionStart) {
      setElapsedSecs(0);
      return;
    }
    const update = () => {
      const secs = Math.floor((Date.now() - connection.activeSessionStart!) / 1000);
      setElapsedSecs(secs);
    };
    update();
    const timer = setInterval(update, 1000);
    return () => clearInterval(timer);
  }, [connection.isActive, connection.activeSessionStart]);

  // Find linked credential profile
  const linkedIdentity = identities.find(i => i.id === connection.identityId || i.id === connection.credentialId);

  const handleConnect = async () => {
    setLaunchStatus('connecting');
    const py = (window as any).pywebview?.api;
    
    // Resolve credentials
    let user = connection.username || '';
    let pass = connection.password || '';
    let domain = connection.domain || '';
    
    if (linkedIdentity) {
      user = linkedIdentity.username;
      pass = linkedIdentity.password || '';
      domain = linkedIdentity.domain || '';
    }

    if (py) {
      try {
        let res: any;
        if (connection.type === ConnectionType.RDP) {
          res = await py.launch_rdp(
            connection.host, 
            user || 'Admin', 
            pass, 
            domain, 
            connection.port || '3389'
          );
        } else {
          res = await py.toggle_vpn(
            connection.protocol, 
            connection.host, 
            user, 
            pass, 
            false, // disconnect
            !!connection.sso, 
            connection.gateway || '',
            connection.port || '',
            connection.name || ''
          );
        }

        const isSuccess = typeof res === 'object' ? !!res.success : !!res;
        const errMsg = typeof res === 'object' ? res.error : '';

        if (isSuccess) {
          setLaunchStatus('connected');
          onUpdate(connection.id, { 
            lastConnected: Date.now(),
            isActive: true,
            activeSessionStart: Date.now(),
            connectionCount: (connection.connectionCount || 0) + 1
          });
          setTimeout(() => setLaunchStatus('idle'), 3000);
        } else {
          setLaunchStatus('idle');
          const title = `${connection.type} Launch Failed`;
          const msg = errMsg || `Unable to establish connection to ${connection.host}. Please verify client installation.`;
          if (showConfirm) {
            showConfirm(title, msg, () => {});
          } else {
            alert(msg);
          }
        }
      } catch (err: any) {
        console.error("[Engine] Connection launch failed:", err);
        setLaunchStatus('idle');
        const msg = `An unexpected error occurred: ${err.message || err}`;
        if (showConfirm) {
          showConfirm("Execution Error", msg, () => {});
        } else {
          alert(msg);
        }
      }
    } else {
      console.warn("[Engine] Native window api not found. RDP launch requires python context.");
      setLaunchStatus('idle');
    }
  };

  const handleDisconnect = () => {
    const py = (window as any).pywebview?.api;
    
    // Calculate elapsed minutes (round up to at least 1 minute)
    const elapsedMinutes = Math.max(1, Math.round(elapsedSecs / 60));
    
    if (connection.type === ConnectionType.RDP && py) {
      py.close_rdp(connection.id, connection.host, connection.name);
    } else if (connection.type === ConnectionType.VPN && py) {
      // Resolve credentials
      let user = connection.username || '';
      let pass = connection.password || '';
      if (linkedIdentity) {
        user = linkedIdentity.username;
        pass = linkedIdentity.password || '';
      }
      py.toggle_vpn(
        connection.protocol, 
        connection.host, 
        user, 
        pass, 
        true, // disconnect = true
        !!connection.sso, 
        connection.gateway || '',
        connection.port || '',
        connection.name || ''
      );
    }
    
    onUpdate(connection.id, {
      isActive: false,
      minutesConnected: (connection.minutesConnected || 0) + elapsedMinutes
    });
  };

  const formatTime = (totalSecs: number) => {
    const mins = Math.floor(totalSecs / 60);
    const secs = totalSecs % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  const handleExportRdp = () => {
    const py = (window as any).pywebview?.api;
    
    let user = connection.username || '';
    let pass = connection.password || '';
    let domain = connection.domain || '';
    
    if (linkedIdentity) {
      user = linkedIdentity.username;
      pass = linkedIdentity.password || '';
      domain = linkedIdentity.domain || '';
    }

    if (py?.export_rdp_file) {
      py.export_rdp_file(
        connection.host,
        user,
        pass,
        domain,
        connection.port || '3389',
        connection.name || 'connection'
      );
    } else {
      console.warn("[Engine] Native export_rdp_file method not found in webview api.");
    }
  };

  return (
    <div className="group relative bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800/80 p-6 rounded-3xl shadow-sm hover:shadow-2xl hover:border-indigo-500/30 dark:hover:border-indigo-400/20 transition-all duration-300 overflow-hidden animate-in fade-in duration-300">
      
      {/* Background radial highlight glow */}
      <div className="absolute top-0 right-0 w-24 h-24 bg-gradient-to-br from-indigo-500/5 to-transparent rounded-full blur-xl pointer-events-none group-hover:scale-150 transition-transform"></div>

      <div className="flex justify-between items-start mb-6">
        <div className="flex items-center gap-3">
          <div className={`p-3.5 rounded-2xl shadow-sm ${
            connection.type === ConnectionType.RDP 
              ? 'bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 border border-indigo-500/20' 
              : 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20'
          }`}>
            {ICONS[connection.icon] || (connection.type === ConnectionType.RDP ? <Monitor size={18} /> : <Shield size={18} />)}
          </div>
          
          {/* Dynamic Network Status Badge */}
          <div className="flex items-center gap-1.5 px-2.5 py-1 bg-slate-100 dark:bg-slate-800 rounded-full border border-slate-200 dark:border-slate-700">
            <span className={`w-1.5 h-1.5 rounded-full ${
              networkStatus === 'online' ? 'bg-emerald-500 shadow-sm shadow-emerald-500' :
              networkStatus === 'offline' ? 'bg-red-500 shadow-sm shadow-red-500' :
              'bg-slate-400 animate-pulse'
            }`}></span>
            <span className="text-[9px] font-black uppercase tracking-wider text-slate-500 dark:text-slate-400">
              {networkStatus === 'online' ? 'Online' :
               networkStatus === 'offline' ? 'Offline' :
               'Ping...'}
            </span>
          </div>
        </div>

        <div className="relative">
          <button 
            onClick={() => setShowMenu(!showMenu)} 
            className="p-2 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 transition-colors"
          >
            <MoreVertical size={16} />
          </button>
          
          {showMenu && (
            <>
              <div className="fixed inset-0 z-10" onClick={() => setShowMenu(false)}></div>
              <div className="absolute right-0 mt-2 w-52 bg-white dark:bg-slate-900 rounded-2xl shadow-xl border border-slate-200/80 dark:border-slate-800 z-20 py-2 animate-in fade-in slide-in-from-top-2">
                <MenuOption onClick={() => { onEdit?.(); setShowMenu(false); }} icon={<Edit3 size={14} />} label="Edit Profile" />
                {connection.type === ConnectionType.RDP && (
                  <MenuOption onClick={() => { handleExportRdp(); setShowMenu(false); }} icon={<Download size={14} />} label="Export .RDP File" />
                )}
                <div className="h-px bg-slate-100 dark:bg-slate-800 my-1.5 mx-2"></div>
                <MenuOption onClick={() => { onDelete?.(); setShowMenu(false); }} icon={<Trash2 size={14} />} label="Delete Connection" danger />
              </div>
            </>
          )}
        </div>
      </div>

      {/* Title & Connection Target Details */}
      <div className="space-y-1 mb-6">
        <div className="flex items-center gap-2">
          <h4 className="text-base font-extrabold text-slate-900 dark:text-white truncate flex-1" title={connection.name}>
            {connection.name}
          </h4>
          {linkedIdentity && <Lock size={12} className="text-indigo-500/80 dark:text-indigo-400/80" title="Secure Identity Linked" />}
        </div>
        <p className="text-[11px] text-slate-500 dark:text-slate-400 font-bold font-mono tracking-tight uppercase">
          {connection.host}{connection.port && connection.port !== '3389' && connection.port !== '443' ? `:${connection.port}` : ''}
        </p>
        
        {/* Info tags */}
        <div className="flex flex-wrap gap-2 mt-4">
          <span className={`text-[8.5px] font-black px-2 py-0.5 rounded-md uppercase tracking-wider ${
            connection.type === ConnectionType.RDP 
              ? 'bg-indigo-50 dark:bg-indigo-950/30 text-indigo-700 dark:text-indigo-400 border border-indigo-100 dark:border-indigo-900/30' 
              : 'bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-400 border border-emerald-100 dark:border-emerald-900/30'
          }`}>
            {connection.type}
          </span>
          {connection.protocol && (
            <span className="text-[8.5px] font-black bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 px-2 py-0.5 rounded-md uppercase tracking-wider border border-slate-200 dark:border-slate-700/60">
              {connection.protocol}
            </span>
          )}
          {connection.group && (
            <span className="text-[8.5px] font-black bg-slate-100 dark:bg-slate-800/40 text-slate-500 dark:text-slate-500 px-2 py-0.5 rounded-md uppercase tracking-wider">
              {connection.group}
            </span>
          )}
        </div>
      </div>

      {/* Action Connection Button */}
      <button 
        onClick={connection.isActive ? handleDisconnect : handleConnect} 
        disabled={launchStatus === 'connecting'} 
        onMouseEnter={() => setIsHoveringActive(true)}
        onMouseLeave={() => setIsHoveringActive(false)}
        className={`w-full flex items-center justify-center gap-2 py-3.5 rounded-2xl font-black text-xs uppercase tracking-widest transition-all duration-300 ${
          connection.isActive
            ? isHoveringActive
              ? 'bg-red-650 hover:bg-red-700 text-white shadow-lg shadow-red-600/25 active:scale-[0.98]'
              : 'bg-emerald-500 text-white shadow-lg shadow-emerald-500/20'
            : launchStatus === 'connected' 
              ? 'bg-emerald-500 text-white shadow-lg shadow-emerald-500/20' 
              : 'bg-indigo-600 hover:bg-indigo-700 dark:bg-indigo-600 dark:hover:bg-indigo-700 text-white shadow-lg shadow-indigo-600/10 active:scale-[0.98]'
        }`}
      >
        {connection.isActive ? (
          isHoveringActive ? <X size={14} /> : <Activity size={14} className="animate-pulse" />
        ) : launchStatus === 'connecting' ? (
          <Loader2 size={14} className="animate-spin" />
        ) : launchStatus === 'connected' ? (
          <CheckCircle2 size={14} />
        ) : (
          <Terminal size={14} />
        )}
        <span>
          {connection.isActive ? (
            isHoveringActive ? 'Disconnect Session' : `Active: ${formatTime(elapsedSecs)}`
          ) : launchStatus === 'connecting' ? (
            'Connecting...'
          ) : launchStatus === 'connected' ? (
            'Session Launched'
          ) : (
            `Launch ${connection.type}`
          )}
        </span>
      </button>

      {/* Footer Info details */}
      <div className="mt-4 flex items-center justify-between text-[9px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider">
        <span className="flex items-center gap-1">
          {linkedIdentity ? (
            <><Lock size={10} /> {linkedIdentity.username}</>
          ) : connection.username ? (
            <><Terminal size={10} /> {connection.username}</>
          ) : (
            'Manual Login'
          )}
        </span>
        <span>
          {connection.lastConnected 
            ? `Last: ${new Date(connection.lastConnected).toLocaleDateString()}` 
            : 'Never Connected'}
        </span>
      </div>
    </div>
  );
};

const MenuOption = ({ onClick, icon, label, danger, highlight }: any) => (
  <button 
    onClick={onClick} 
    className={`w-full text-left px-4 py-2.5 text-xs font-bold flex items-center gap-3 transition-colors ${
      danger 
        ? 'text-red-500 hover:bg-red-50 dark:hover:bg-red-950/20' 
        : highlight 
          ? 'text-indigo-600 dark:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-950/20' 
          : 'text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
    }`}
  >
    {icon} <span>{label}</span>
  </button>
);