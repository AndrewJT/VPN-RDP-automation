import React, { useState } from 'react';
import { AppConfig } from '../types.ts';
import { Settings as SettingsIcon, Trash2, Download, Upload, Cpu, Database, Info } from 'lucide-react';
import { normalizeConfig } from '../App.tsx';

interface SettingsViewProps {
  config: AppConfig;
  onUpdate: (updates: Partial<AppConfig>) => void;
  isPython: boolean;
  showConfirm?: (title: string, message: string, onConfirm: () => void) => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({ config, onUpdate, isPython, showConfirm }) => {
  const [activeSub, setActiveSub] = useState<'performance' | 'security'>('performance');

  const handleExport = async () => {
    const py = (window as any).pywebview?.api;
    if (py) {
      const dataStr = JSON.stringify(config, null, 2);
      const success = await py.export_config_dialog(dataStr);
      if (success) {
        alert("Configuration profiles backup file exported successfully.");
      }
    } else {
      // Browser environment fallback
      const blob = new Blob([JSON.stringify(config, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'netconnect_profiles_backup.json';
      a.click();
      URL.revokeObjectURL(url);
    }
  };

  const handleImport = async () => {
    const py = (window as any).pywebview?.api;
    if (py) {
      const raw = await py.import_config_dialog();
      if (raw) {
        try {
          const parsed = JSON.parse(raw);
          if (parsed) {
            onUpdate(normalizeConfig(parsed));
            alert("Configuration profiles backup imported successfully.");
          }
        } catch (e) {
          alert("Error: Invalid backup file formatting.");
        }
      }
    } else {
      alert("Import dialog is only supported in native Windows environments.");
    }
  };

  const handleReset = () => {
    const msg = "WARNING: This will permanently delete all stored credentials, identity profiles, folders, and settings.\n\nAre you sure you want to perform a factory reset?";
    
    const wipe = async () => {
      const py = (window as any).pywebview?.api;
      if (py) {
        await py.wipe_config();
      }
      localStorage.removeItem('netconnect_pro_master_config');
      window.location.reload();
    };

    if (showConfirm) {
      showConfirm("Factory Reset Vault", msg, wipe);
    } else if (confirm(msg)) {
      wipe();
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-12 animate-in fade-in duration-500">
      
      {/* Brand Header */}
      <div className="flex items-center gap-6">
        <div className="p-4.5 bg-indigo-600 rounded-[2rem] text-white shadow-xl">
          <SettingsIcon size={36} />
        </div>
        <div>
          <h1 className="text-4xl font-black text-slate-950 dark:text-white uppercase tracking-tighter">System settings</h1>
          <p className="text-slate-400 dark:text-slate-500 font-bold uppercase text-[9px] tracking-widest mt-1.5">
            Global Console Interface configuration
          </p>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-2 p-1.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-full w-fit shadow-sm">
        <button 
          onClick={() => setActiveSub('performance')} 
          className={`px-8 py-3 rounded-full text-[10px] font-black uppercase tracking-wider transition-all ${
            activeSub === 'performance' 
              ? 'bg-indigo-600 text-white shadow-md' 
              : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
          }`}
        >
          Performance & Sync
        </button>
        <button 
          onClick={() => setActiveSub('security')} 
          className={`px-8 py-3 rounded-full text-[10px] font-black uppercase tracking-wider transition-all ${
            activeSub === 'security' 
              ? 'bg-indigo-600 text-white shadow-md' 
              : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
          }`}
        >
          Data Portability
        </button>
      </div>

      {/* Panel Body */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-10 rounded-[2.5rem] shadow-sm space-y-10">
        
        {activeSub === 'performance' && (
          <div className="space-y-10">
            <Toggle 
              label="Native Workspace Sync" 
              sub="Encrypt and write configuration to user profile folder at ~/.netconnect_pro.json" 
              active={!!config.pythonSync} 
              onToggle={() => onUpdate({ pythonSync: !config.pythonSync })} 
              disabled={!isPython} 
            />
            
            <div className="h-px bg-slate-100 dark:bg-slate-850"></div>

            <Toggle 
              label="Inspection Mode (DevTools)" 
              sub="Enable Chromium inspect tool and developer console (requires application restart)" 
              active={!!config.showDevTools} 
              onToggle={() => onUpdate({ showDevTools: !config.showDevTools })} 
            />

            <div className="h-px bg-slate-100 dark:bg-slate-850"></div>

            <Toggle 
              label="Group RDP Connections" 
              sub="Group RDP connection cards dynamically inside folder categories (default: ON)" 
              active={config.settings?.showRdpGroups !== false} 
              onToggle={() => onUpdate({ settings: { ...config.settings, showRdpGroups: !(config.settings?.showRdpGroups !== false) } } as any)} 
            />

            <div className="h-px bg-slate-100 dark:bg-slate-850"></div>

            <Toggle 
              label="Group VPN Connections" 
              sub="Group VPN connection cards dynamically inside folder categories (default: OFF)" 
              active={!!config.settings?.showVpnGroups} 
              onToggle={() => onUpdate({ settings: { ...config.settings, showVpnGroups: !config.settings?.showVpnGroups } } as any)} 
            />

            <div className="h-px bg-slate-100 dark:bg-slate-850"></div>

            <Toggle 
              label="Add Connection Placeholders" 
              sub="Display an empty '+' card at the end of grids to add new nodes to that folder (default: ON)" 
              active={config.settings?.showPlaceholderCards !== false} 
              onToggle={() => onUpdate({ settings: { ...config.settings, showPlaceholderCards: !(config.settings?.showPlaceholderCards !== false) } } as any)} 
            />
            
            <div className="p-6 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-850 rounded-2xl flex items-start gap-4">
              <Info className="text-indigo-600 dark:text-indigo-400 shrink-0 mt-0.5" size={18} />
              <div>
                <p className="text-[10px] font-black uppercase text-indigo-600 dark:text-indigo-400 tracking-wider">Local Config Path</p>
                <code className="text-xs font-mono break-all opacity-85 block mt-2 text-slate-800 dark:text-slate-350">
                  C:\Users\%USERNAME%\.netconnect_pro.json
                </code>
              </div>
            </div>
          </div>
        )}

        {activeSub === 'security' && (
          <div className="space-y-10">
            <div className="space-y-4">
              <h4 className="text-lg font-black uppercase tracking-tight text-slate-900 dark:text-white">Profile Data handling</h4>
              <p className="text-slate-500 dark:text-slate-400 text-xs font-medium leading-relaxed max-w-xl">
                Backup and restore your endpoints and credentials configuration vault. Stored values will remain portable.
              </p>
              
              <div className="flex flex-wrap gap-4 pt-2">
                <button 
                  onClick={handleExport} 
                  className="px-6 py-3.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-2xl font-black text-xs uppercase tracking-widest flex items-center gap-2 shadow-lg shadow-indigo-600/10 hover:scale-[1.02] active:scale-[0.98] transition-all"
                >
                  <Download size={15} /> Export Profile JSON
                </button>
                <button 
                  onClick={handleImport} 
                  className="px-6 py-3.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-350 hover:bg-slate-100 dark:hover:bg-slate-750 rounded-2xl font-black text-xs uppercase tracking-widest flex items-center gap-2 transition-colors"
                >
                  <Upload size={15} /> Import Profile JSON
                </button>
              </div>
            </div>
            
            <div className="h-px bg-slate-100 dark:bg-slate-850"></div>

            <div className="space-y-4">
              <h4 className="text-lg font-black uppercase tracking-tight text-slate-900 dark:text-white text-red-500">Destructive Actions</h4>
              <p className="text-slate-500 dark:text-slate-400 text-xs font-medium leading-relaxed max-w-xl">
                Permanently wipe the configuration store and delete all local registry keys.
              </p>
              
              <button 
                onClick={handleReset} 
                className="px-6 py-3.5 bg-red-50 dark:bg-red-950/20 text-red-750 dark:text-red-550 border border-red-200 dark:border-red-950/50 hover:bg-red-100/60 dark:hover:bg-red-950/40 rounded-2xl font-black text-xs uppercase tracking-widest flex items-center gap-2 transition-colors"
              >
                <Trash2 size={15} /> Factory Reset Vault
              </button>
            </div>
          </div>
        )}

      </div>
    </div>
  );
};

interface ToggleProps {
  label: string;
  sub: string;
  active: boolean;
  onToggle: () => void;
  disabled?: boolean;
}

const Toggle: React.FC<ToggleProps> = ({ label, sub, active, onToggle, disabled }) => (
  <div className={`flex justify-between items-center ${disabled ? 'opacity-35 pointer-events-none' : ''}`}>
    <div className="space-y-1 pr-4">
      <p className="text-base font-extrabold text-slate-950 dark:text-white uppercase tracking-tight">{label}</p>
      <p className="text-xs text-slate-500 dark:text-slate-400 font-medium leading-normal">{sub}</p>
    </div>
    <button 
      onClick={onToggle}
      disabled={disabled}
      className={`w-14 h-8 rounded-full relative shrink-0 transition-all ${
        active 
          ? 'bg-indigo-600 shadow-inner' 
          : 'bg-slate-200 dark:bg-slate-800 border border-slate-300 dark:border-slate-700/60'
      }`}
    >
      <div className={`absolute top-1 w-5 h-5 bg-white rounded-full shadow-md transition-all ${
        active ? 'right-1.5' : 'left-1.5'
      }`}></div>
    </button>
  </div>
);
