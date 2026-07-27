import React, { useState, useMemo } from 'react';
import { Connection, ConnectionType, AppConfig, CredentialProfile } from '../types.ts';
import { Plus, Folder, ChevronRight, ChevronDown, Search, Edit3, Trash2 } from 'lucide-react';
import { ConnectionCard } from './ConnectionCard.tsx';

interface ConnectionListProps {
  type: ConnectionType;
  connections: Connection[];
  credentials: CredentialProfile[];
  onConfigUpdate: (config: Partial<AppConfig>) => void;
  fullConfig: AppConfig;
  onEdit: (conn: Connection) => void;
  onDelete: (id: string) => void;
  onCreate: (group?: string) => void;
  onUpdate: (id: string, updates: Partial<Connection>) => void;
  showConfirm?: (title: string, message: string, onConfirm: () => void) => void;
  showPrompt?: (title: string, message: string, defaultValue: string, onConfirm: (val: string) => void) => void;
}

export const ConnectionList: React.FC<ConnectionListProps> = ({ 
  type, 
  connections, 
  credentials, 
  onConfigUpdate, 
  fullConfig,
  onEdit,
  onDelete,
  onCreate,
  onUpdate,
  showConfirm,
  showPrompt
}) => {
  const [collapsedGroups, setCollapsedGroups] = useState<Record<string, boolean>>({});
  const [searchQuery, setSearchQuery] = useState('');

  // Toggle group collapse state
  const toggleGroup = (groupName: string) => {
    setCollapsedGroups(prev => ({
      ...prev,
      [groupName]: !prev[groupName]
    }));
  };

  // Filter connections based on search query
  const filteredConnections = useMemo(() => {
    if (!searchQuery.trim()) return connections;
    const q = searchQuery.toLowerCase().trim();
    return connections.filter(c => 
      (c.name || '').toLowerCase().includes(q) ||
      (c.host || '').toLowerCase().includes(q) ||
      (c.group || '').toLowerCase().includes(q) ||
      (c.protocol || '').toLowerCase().includes(q)
    );
  }, [connections, searchQuery]);
  // Group connections dynamically based on config settings
  const groups = useMemo(() => {
    const isGroupingEnabled = type === ConnectionType.RDP
      ? (fullConfig.settings?.showRdpGroups !== false)
      : (fullConfig.settings?.showVpnGroups === true); // Default VPN grouping is OFF

    const g: Record<string, Connection[]> = {};
    
    if (isGroupingEnabled) {
      filteredConnections.forEach(c => {
        const groupName = c.group || 'Ungrouped';
        if (!g[groupName]) g[groupName] = [];
        g[groupName].push(c);
      });
    } else {
      // Put everything in a flat group
      g['All Connections'] = filteredConnections;
    }
    return g;
  }, [filteredConnections, type, fullConfig.settings]);
  const handleRenameFolder = (e: React.MouseEvent, oldName: string) => {
    e.stopPropagation();
    if (oldName === 'Ungrouped') return;

    const rename = (newName: string) => {
      if (!newName || newName.trim() === oldName) return;
      const updatedConnections = fullConfig.connections.map(c => 
        c.group === oldName ? { ...c, group: newName.trim() } : c
      );
      onConfigUpdate({ connections: updatedConnections });
    };

    if (showPrompt) {
      showPrompt("Rename Folder", `Enter a new name for the folder "${oldName}":`, oldName, rename);
    } else {
      const val = prompt("Rename folder to:", oldName);
      if (val !== null) rename(val);
    }
  };

  const handleDeleteFolder = (e: React.MouseEvent, groupName: string) => {
    e.stopPropagation();
    if (groupName === 'Ungrouped') return;

    const performDelete = () => {
      const updatedConnections = fullConfig.connections.map(c => 
        c.group === groupName ? { ...c, group: '' } : c
      );
      onConfigUpdate({ connections: updatedConnections });
    };

    if (showConfirm) {
      showConfirm(
        "Delete Folder",
        `Are you sure you want to delete the folder "${groupName}"?\n\nThis will keep all connection profiles inside it but move them to "Ungrouped".`,
        performDelete
      );
    } else {
      const choice = confirm(`Delete folder "${groupName}"?\n\nClick OK to keep the connections but move them to Ungrouped.\nClick Cancel to abort.`);
      if (choice) {
        performDelete();
      }
    }
  };

  return (
    <div className="space-y-10 animate-in fade-in duration-500">
      
      {/* Title & Add Bar */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
        <div>
          <h2 className="text-4xl font-black uppercase tracking-tighter text-slate-900 dark:text-white">
            {type === ConnectionType.RDP ? 'Remote RDP Library' : 'VPN Gateways'}
          </h2>
          <p className="text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest mt-1.5">
            {type === ConnectionType.RDP ? 'Secure windows endpoint connections' : 'Gateway client endpoints'}
          </p>
        </div>
        
        <button 
          onClick={onCreate}
          className={`px-8 py-4 text-white rounded-2xl font-black uppercase tracking-widest text-xs shadow-lg hover:scale-[1.02] transition-all flex items-center gap-2 ${
            type === ConnectionType.RDP
              ? 'bg-indigo-600 hover:bg-indigo-700 shadow-indigo-600/10'
              : 'bg-emerald-600 hover:bg-emerald-700 shadow-emerald-600/10'
          }`}
        >
          <Plus size={16} /> Setup Profile
        </button>
      </div>

      {/* Filter and Search controls */}
      <div className="flex gap-4 p-2 bg-white dark:bg-slate-900/60 border border-slate-200 dark:border-slate-850 rounded-2xl max-w-md shadow-sm">
        <div className="flex items-center gap-3 px-3 text-slate-400 dark:text-slate-500">
          <Search size={18} />
        </div>
        <input 
          type="text"
          className="flex-1 bg-transparent border-none outline-none font-bold text-xs text-slate-900 dark:text-white placeholder-slate-400"
          placeholder={`Search ${type === ConnectionType.RDP ? 'RDP hosts' : 'VPN client gateways'}...`}
          value={searchQuery}
          onChange={e => setSearchQuery(e.target.value)}
        />
        {searchQuery && (
          <button 
            onClick={() => setSearchQuery('')}
            className="px-3 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 text-xs font-bold"
          >
            Clear
          </button>
        )}
      </div>

      {/* Groups & Folders List */}
      {Object.keys(groups).length === 0 ? (
        <div className="py-24 text-center bg-white dark:bg-slate-900 border-2 border-dashed border-slate-200 dark:border-slate-850 rounded-[3rem]">
          <h3 className="text-sm font-black opacity-40 uppercase tracking-widest text-slate-500">
            {searchQuery ? 'No match found' : 'No connection profiles saved'}
          </h3>
        </div>
      ) : (
        <div className="space-y-12">
          {Object.entries(groups).map(([groupName, groupConns]) => {
            const isCollapsed = !!collapsedGroups[groupName];
            return (
              <div key={groupName} className="space-y-6">
                
                {/* Folder Header with actions */}
                <div className="flex items-center justify-between group/folder hover:bg-slate-50 dark:hover:bg-slate-800/20 p-2 rounded-2xl transition-colors">
                  <button 
                    onClick={() => toggleGroup(groupName)} 
                    className="flex items-center gap-4 text-left flex-1"
                  >
                    <div className="p-3 bg-slate-100 dark:bg-slate-800/80 text-slate-500 dark:text-slate-400 rounded-xl border border-slate-200 dark:border-slate-700/60">
                      <Folder size={20} />
                    </div>
                    <h3 className="text-lg font-black uppercase tracking-tight text-slate-950 dark:text-white flex items-center gap-3">
                      {groupName} 
                      <span className="text-[10px] bg-slate-200/85 dark:bg-slate-800 px-2.5 py-0.5 rounded-full text-slate-500 dark:text-slate-400 font-black">
                        {groupConns.length}
                      </span>
                      <span className="text-slate-300 dark:text-slate-700">
                        {isCollapsed ? <ChevronRight size={16} /> : <ChevronDown size={16} />}
                      </span>
                    </h3>
                  </button>

                  {groupName !== 'Ungrouped' && groupName !== 'All Connections' && (
                    <div className="flex items-center gap-2 md:opacity-0 group-hover/folder:opacity-100 transition-opacity pr-2">
                      <button 
                        onClick={(e) => handleRenameFolder(e, groupName)}
                        className="p-2 text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                        title="Rename Folder"
                      >
                        <Edit3 size={15} />
                      </button>
                      <button 
                        onClick={(e) => handleDeleteFolder(e, groupName)}
                        className="p-2 text-slate-400 hover:text-red-500 dark:hover:text-red-400 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                        title="Delete Folder"
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  )}
                </div>

                {/* Connections Grid */}
                {!isCollapsed && (
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 animate-in slide-in-from-top-2 duration-200">
                    {groupConns.map(c => (
                      <ConnectionCard 
                        key={c.id} 
                        connection={c} 
                        onUpdate={onUpdate} 
                        onDelete={() => onDelete(c.id)} 
                        onEdit={() => onEdit(c)} 
                        identities={credentials} 
                        showConfirm={showConfirm}
                      />
                    ))}

                    {/* Add connection empty dashed-border placeholder card */}
                    {fullConfig.settings?.showPlaceholderCards !== false && (
                      <button
                        onClick={() => onCreate(groupName === 'Ungrouped' || groupName === 'All Connections' ? '' : groupName)}
                        className="group flex flex-col items-center justify-center min-h-[220px] border-2 border-dashed border-slate-200 dark:border-slate-800 hover:border-indigo-500/50 dark:hover:border-indigo-400/40 bg-slate-50/30 dark:bg-slate-900/10 hover:bg-white dark:hover:bg-slate-900 p-6 rounded-3xl transition-all duration-300 active:scale-[0.98] shadow-sm hover:shadow-md"
                      >
                        <div className="p-4 bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 rounded-2xl group-hover:bg-indigo-500/10 group-hover:text-indigo-600 dark:group-hover:text-indigo-400 border border-transparent group-hover:border-indigo-500/20 transition-all">
                          <Plus size={20} />
                        </div>
                        <span className="mt-3.5 text-xs font-black uppercase tracking-wider text-slate-400 group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors">
                          Add connection
                        </span>
                      </button>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};