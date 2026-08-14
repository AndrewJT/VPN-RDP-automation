import React, { useState, useEffect } from 'react';
import { Layout } from './components/Layout.tsx';
import { Dashboard } from './components/Dashboard.tsx';
import { ConnectionList } from './components/ConnectionList.tsx';
import { VaultManager } from './components/VaultManager.tsx';
import { SettingsView } from './components/SettingsView.tsx';
import { ConnectionModal } from './components/ConnectionModal.tsx';
import { AppConfig, Connection, CredentialProfile, ConnectionNote, ConnectionFolder, ConnectionType, VPNProtocol } from './types.ts';

const CONFIG_SCHEMA_VERSION = 1;
const CONFIG_STORAGE_KEY = 'netconnect_pro_master_config';

const asObject = (value: any) => value && typeof value === 'object' && !Array.isArray(value) ? value : {};
const asArray = (value: any) => Array.isArray(value) ? value : [];
const asString = (value: any, fallback = '') => typeof value === 'string' ? value : fallback;
const asBoolean = (value: any, fallback: boolean) => typeof value === 'boolean' ? value : fallback;
const asNumber = (value: any, fallback: number) => Number.isFinite(Number(value)) ? Number(value) : fallback;
const slugify = (value: string) => asString(value).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'folder';

const uniqueId = (base: string, usedIds: Set<string>) => {
  const fallback = base || `id-${Date.now()}-${Math.random().toString(16).slice(2)}`;
  let next = fallback;
  let index = 2;
  while (usedIds.has(next)) {
    next = `${fallback}-${index}`;
    index += 1;
  }
  usedIds.add(next);
  return next;
};

const normalizeCredentialProfile = (rawProfile: any, index: number, usedIds: Set<string>): CredentialProfile => {
  const profile = asObject(rawProfile);
  const id = uniqueId(asString(profile.id, `identity-${index + 1}`), usedIds);
  return {
    ...profile,
    id,
    name: asString(profile.name, profile.username || `Identity ${index + 1}`),
    username: asString(profile.username, ''),
    password: asString(profile.password, ''),
    domain: asString(profile.domain, ''),
    createdAt: asNumber(profile.createdAt, Date.now()),
    updatedAt: asNumber(profile.updatedAt, Date.now())
  };
};

const normalizeFolder = (rawFolder: any, index: number, usedIds: Set<string>): ConnectionFolder => {
  const folder = asObject(rawFolder);
  const name = asString(folder.name, `Folder ${index + 1}`);
  const id = uniqueId(asString(folder.id, `folder:${slugify(name)}`), usedIds);
  return {
    ...folder,
    id,
    name,
    createdAt: asNumber(folder.createdAt, Date.now()),
    updatedAt: asNumber(folder.updatedAt, Date.now())
  };
};

const normalizeConnectionNote = (rawNote: any, index: number, connectionId: string, folderId: string, usedIds: Set<string>): ConnectionNote | null => {
  const note = asObject(rawNote);
  const body = asString(note.body || note.text || note.content || note.note, '');
  if (!body) return null;
  const id = uniqueId(asString(note.id, `note-${connectionId || 'global'}-${index + 1}`), usedIds);
  return {
    ...note,
    id,
    body,
    connectionId: asString(note.connectionId, connectionId || ''),
    folderId: asString(note.folderId, folderId || ''),
    createdAt: asNumber(note.createdAt, Date.now()),
    updatedAt: asNumber(note.updatedAt, Date.now())
  };
};

const normalizeConnectionNotes = (rawConnection: any, connectionId: string, folderId: string, usedNoteIds: Set<string>): ConnectionNote[] => {
  const notes: ConnectionNote[] = [];
  asArray(rawConnection.notes).forEach((note, index) => {
    const normalized = normalizeConnectionNote(note, index, connectionId, folderId, usedNoteIds);
    if (normalized) notes.push(normalized);
  });

  const legacyNote = asString(rawConnection.note || rawConnection.notesText, '');
  if (legacyNote && !notes.some(note => note.body === legacyNote)) {
    const normalized = normalizeConnectionNote({ body: legacyNote }, notes.length, connectionId, folderId, usedNoteIds);
    if (normalized) notes.push(normalized);
  }

  return notes;
};

const addFolder = (folders: ConnectionFolder[], byId: Map<string, ConnectionFolder>, byName: Map<string, ConnectionFolder>, usedIds: Set<string>, rawFolder: any) => {
  const folder = normalizeFolder(rawFolder, folders.length, usedIds);
  if (byId.has(folder.id)) return byId.get(folder.id)!;
  if (byName.has(folder.name.toLowerCase())) return byName.get(folder.name.toLowerCase())!;
  folders.push(folder);
  byId.set(folder.id, folder);
  byName.set(folder.name.toLowerCase(), folder);
  return folder;
};

const normalizeFolders = (rawFolders: any, rawConnections: any[], usedFolderIds: Set<string>): ConnectionFolder[] => {
  const folders: ConnectionFolder[] = [];
  const byId = new Map<string, ConnectionFolder>();
  const byName = new Map<string, ConnectionFolder>();

  asArray(rawFolders).forEach(rawFolder => addFolder(folders, byId, byName, usedFolderIds, rawFolder));

  rawConnections.forEach(rawConnection => {
    const group = asString(rawConnection.group, '');
    const folderId = asString(rawConnection.folderId, '');

    if (folderId && !byId.has(folderId)) {
      const folder = addFolder(folders, byId, byName, usedFolderIds, { id: folderId, name: folderId });
      rawConnection.group = group || folder.name;
      return;
    }

    if (group) {
      const existing = byName.get(group.toLowerCase());
      if (existing) {
        rawConnection.folderId = rawConnection.folderId || existing.id;
      } else {
        const folder = addFolder(folders, byId, byName, usedFolderIds, { id: `folder:${slugify(group)}`, name: group });
        rawConnection.folderId = rawConnection.folderId || folder.id;
      }
    } else if (folderId) {
      const folder = byId.get(folderId);
      if (folder) rawConnection.group = folder.name;
    }
  });

  return folders;
};

const normalizeConnection = (rawConnection: any, index: number, folderById: Map<string, ConnectionFolder>, usedConnectionIds: Set<string>, usedNoteIds: Set<string>): Connection => {
  const connection = asObject(rawConnection);
  const id = uniqueId(asString(connection.id, `connection-${index + 1}`), usedConnectionIds);
  const type = connection.type === 'VPN' ? ConnectionType.VPN : ConnectionType.RDP;
  const folderId = asString(connection.folderId, '');
  const folder = folderId ? folderById.get(folderId) : null;
  const group = asString(connection.group, folder ? folder.name : '');
  const notes = normalizeConnectionNotes(connection, id, folder ? folder.id : '', usedNoteIds);

  return {
    ...connection,
    id,
    name: asString(connection.name, connection.host || `Connection ${index + 1}`),
    type,
    host: asString(connection.host, ''),
    port: asString(connection.port, type === ConnectionType.RDP ? '3389' : '443'),
    group,
    folderId,
    username: asString(connection.username, ''),
    password: asString(connection.password, ''),
    sso: asBoolean(connection.sso, false),
    lastConnected: asNumber(connection.lastConnected, 0),
    protocol: asString(connection.protocol, type === ConnectionType.VPN ? 'FortiClient' : '') as VPNProtocol,
    domain: asString(connection.domain, ''),
    icon: asString(connection.icon, type === ConnectionType.RDP ? 'server' : 'shield'),
    identityId: asString(connection.identityId || connection.credentialId, ''),
    credentialId: asString(connection.credentialId || connection.identityId, ''),
    gateway: asString(connection.gateway, ''),
    notes,
    createdAt: asNumber(connection.createdAt, Date.now()),
    updatedAt: asNumber(connection.updatedAt, Date.now()),
    minutesConnected: asNumber(connection.minutesConnected, 0),
    connectionCount: asNumber(connection.connectionCount, 0),
    isActive: asBoolean(connection.isActive, false),
    activeSessionStart: asNumber(connection.activeSessionStart, 0)
  };
};

const normalizeNotes = (rawNotes: any, connections: Connection[], usedNoteIds: Set<string>): ConnectionNote[] => {
  const notes: ConnectionNote[] = [];
  const byId = new Map<string, ConnectionNote>();
  const addNote = (note: ConnectionNote) => {
    if (!note || !note.body) return;
    if (byId.has(note.id)) {
      byId.set(note.id, note);
    } else {
      byId.set(note.id, note);
      notes.push(note);
    }
  };

  asArray(rawNotes).forEach((rawNote, index) => {
    const normalized = normalizeConnectionNote(rawNote, index, '', '', usedNoteIds);
    if (normalized) addNote(normalized);
  });
  connections.forEach(connection => asArray(connection.notes).forEach(addNote));
  return notes;
};

export const normalizeConfig = (rawConfig: any): AppConfig => {
  const config = asObject(rawConfig);
  const rawConnections = asArray(config.connections).map(asObject);
  const usedConnectionIds = new Set<string>();
  const usedIdentityIds = new Set<string>();
  const usedFolderIds = new Set<string>();
  const usedNoteIds = new Set<string>();
  const folders = normalizeFolders(config.folders, rawConnections, usedFolderIds);
  const folderById = new Map(folders.map(folder => [folder.id, folder]));
  const connections = rawConnections.map((connection, index) => normalizeConnection(connection, index, folderById, usedConnectionIds, usedNoteIds));
  const identities = asArray(config.identities).map((identity, index) => normalizeCredentialProfile(identity, index, usedIdentityIds));
  const notes = normalizeNotes(config.notes, connections, usedNoteIds);

  const rawSettings = asObject(config.settings);
  const settings = {
    showRdpGroups: asBoolean(rawSettings.showRdpGroups, true),
    showVpnGroups: asBoolean(rawSettings.showVpnGroups, false),
    showPlaceholderCards: asBoolean(rawSettings.showPlaceholderCards, true)
  };

  return {
    version: CONFIG_SCHEMA_VERSION,
    theme: config.theme === 'light' ? 'light' : 'dark',
    connections,
    identities,
    folders,
    notes,
    pythonSync: config.pythonSync !== false,
    showDevTools: !!config.showDevTools,
    settings
  };
};

const App = () => {
  const [isPython, setIsPython] = useState(false);
  const [activeTab, setActiveTab] = useState<'dashboard' | 'rdp' | 'vpn' | 'vault' | 'settings'>('dashboard');
  const [loaded, setLoaded] = useState(false);
  const [config, setConfig] = useState<AppConfig>(() => normalizeConfig({
    theme: 'dark',
    connections: [],
    identities: [],
    folders: [],
    notes: [],
    pythonSync: true,
    showDevTools: false,
    settings: {
      showRdpGroups: true,
      showVpnGroups: false,
      showPlaceholderCards: true
    }
  }));  // Connection modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [editingConnection, setEditingConnection] = useState<Connection | null>(null);
  const [modalDefaultType, setModalDefaultType] = useState<ConnectionType>(ConnectionType.RDP);

  const [focusedGroup, setFocusedGroup] = useState<string | null>(null);

  const handleFocusGroup = (groupName: string) => {
    setFocusedGroup(groupName);
    setActiveTab('rdp');
  };

  const handleLaunchConnectionById = async (id: string) => {
    const conn = config.connections.find(c => c.id === id);
    if (!conn) return;
    
    // Resolve identity
    const linkedIdentity = config.identities.find(i => i.id === conn.identityId || i.id === conn.credentialId);
    let user = conn.username || '';
    let pass = conn.password || '';
    let domain = conn.domain || '';
    if (linkedIdentity) {
      user = linkedIdentity.username;
      pass = linkedIdentity.password || '';
      domain = linkedIdentity.domain || '';
    }

    const py = (window as any).pywebview?.api;
    if (py) {
      try {
        if (conn.type === ConnectionType.RDP) {
          const res = await py.launch_rdp(
            conn.host, 
            user || 'Admin', 
            pass, 
            domain, 
            conn.port || '3389',
            conn.id,
            conn.name || ''
          );
          if (typeof res === 'object' ? !!res.success : !!res) {
            handleEditConnection(conn.id, {
              lastConnected: Date.now(),
              isActive: true,
              activeSessionStart: Date.now(),
              connectionCount: (conn.connectionCount || 0) + 1
            });
          }
        }
      } catch (e) {
        console.error("External connection launch failed:", e);
      }
    }
  };

  // Reusable custom dialog state
  const [dialog, setDialog] = useState<{
    isOpen: boolean;
    title: string;
    message: string;
    type: 'confirm' | 'prompt';
    defaultValue?: string;
    placeholder?: string;
    onConfirm: (value: string) => void;
  }>({
    isOpen: false,
    title: '',
    message: '',
    type: 'confirm',
    onConfirm: () => {}
  });

  const showConfirm = (title: string, message: string, onConfirm: () => void) => {
    setDialog({
      isOpen: true,
      title,
      message,
      type: 'confirm',
      onConfirm: () => {
        onConfirm();
        closeDialog();
      }
    });
  };

  const showPrompt = (title: string, message: string, defaultValue: string, onConfirm: (val: string) => void) => {
    setDialog({
      isOpen: true,
      title,
      message,
      type: 'prompt',
      defaultValue,
      onConfirm: (val) => {
        onConfirm(val);
        closeDialog();
      }
    });
  };

  const closeDialog = () => {
    setDialog(prev => ({ ...prev, isOpen: false }));
  };

  const handleOpenCreateModal = (type: ConnectionType, prefilledGroup?: string) => {
    if (prefilledGroup) {
      setEditingConnection({
        type,
        group: prefilledGroup,
        icon: type === ConnectionType.RDP ? 'server' : 'shield',
        port: type === ConnectionType.RDP ? '3389' : '443',
        protocol: VPNProtocol.OpenVPN,
        gateway: '',
        domain: '',
        username: '',
        password: '',
        sso: false,
        notes: []
      } as any);
    } else {
      setEditingConnection(null);
    }
    setModalDefaultType(type);
    setModalOpen(true);
  };

  const handleOpenEditModal = (conn: Connection) => {
    setEditingConnection(conn);
    setModalDefaultType(conn.type);
    setModalOpen(true);
  };

  const handleSaveConnection = (savedConn: Connection, saveToVault?: boolean, customCredentialName?: string) => {
    let updatedIdentities = [...config.identities];
    let connToSave = { ...savedConn };

    if (saveToVault && savedConn.username && savedConn.password) {
      const profileName = customCredentialName ? customCredentialName.trim() : `${savedConn.name} Credentials`;
      const existingProfile = config.identities.find(i => i.name === profileName);
      
      let profileId;
      if (existingProfile) {
        profileId = existingProfile.id;
        updatedIdentities = updatedIdentities.map(i => i.id === profileId ? {
          ...i,
          name: profileName,
          username: savedConn.username || '',
          password: savedConn.password || '',
          domain: savedConn.domain || ''
        } : i);
      } else {
        profileId = `identity-${Date.now()}`;
        const newProfile: CredentialProfile = {
          id: profileId,
          name: profileName,
          username: savedConn.username || '',
          password: savedConn.password || '',
          domain: savedConn.domain || '',
          description: `Auto-saved credentials from connection ${savedConn.name}`,
          createdAt: Date.now(),
          updatedAt: Date.now()
        };
        updatedIdentities.push(newProfile);
      }

      connToSave.identityId = profileId;
      connToSave.credentialId = profileId;
      connToSave.username = '';
      connToSave.password = '';
      connToSave.domain = '';
    }

    const exists = config.connections.some(c => c.id === connToSave.id);
    const newConnections = exists
      ? config.connections.map(c => c.id === connToSave.id ? connToSave : c)
      : [...config.connections, connToSave];

    updateConfig({
      connections: newConnections,
      identities: updatedIdentities
    });
  };
  // Initial load
  useEffect(() => {
    const init = async () => {
      let initialData: AppConfig | null = null;
      
      const local = localStorage.getItem(CONFIG_STORAGE_KEY);
      if (local) {
        try {
          initialData = normalizeConfig(JSON.parse(local));
        } catch (e) {
          console.error("[Storage] Local Cache Corrupted:", e);
        }
      }

      const py = (window as any).pywebview?.api;
      if (py) {
        setIsPython(true);
        try {
          const res = await py.load_config();
          if (res) {
            initialData = normalizeConfig(JSON.parse(res));
          }
        } catch (e) {
          console.error("[Engine] Initial load from Python backend failed:", e);
        }
      }

      if (initialData) {
        setConfig(initialData);
      }
      setLoaded(true);
    };
    
    const timer = setTimeout(init, 300);
    return () => clearTimeout(timer);
  }, []);

  // Listen for native session closed events from Python backend
  useEffect(() => {
    const handleSessionClosed = (e: Event) => {
      const connId = (e as CustomEvent).detail?.id;
      if (connId) {
        console.log(`[App] Native session closed event for connection: ${connId}`);
        setConfig(prev => ({
          ...prev,
          connections: prev.connections.map(c => 
            c.id === connId ? { ...c, isActive: false } : c
          )
        }));
      }
    };
    window.addEventListener('session-closed', handleSessionClosed);
    return () => window.removeEventListener('session-closed', handleSessionClosed);
  }, [loaded]);

  // Sync state updates with local storage and Python backend
  useEffect(() => {
    if (!loaded) return; 

    const persistedConfig = normalizeConfig(config);
    localStorage.setItem(CONFIG_STORAGE_KEY, JSON.stringify(persistedConfig));
    
    // Set theme class on document element
    if (persistedConfig.theme === 'dark') {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
    
    const py = (window as any).pywebview?.api;
    if (isPython && persistedConfig.pythonSync && py) {
      py.save_config(JSON.stringify(persistedConfig));
    }
  }, [config, isPython, loaded]);

  const updateConfig = (up: Partial<AppConfig>) => {
    setConfig(prev => normalizeConfig({ ...prev, ...up }));
  };

  const handleEditConnection = (id: string, updates: Partial<Connection>) => {
    updateConfig({
      connections: config.connections.map(c => c.id === id ? { ...c, ...updates } : c)
    });
  };

  const handleDeleteConnection = (id: string) => {
    updateConfig({
      connections: config.connections.filter(c => c.id !== id)
    });
  };

  const handleUpdateIdentities = (ids: CredentialProfile[]) => {
    updateConfig({
      identities: ids
    });
  };

  if (!loaded) {
    return (
      <div className="flex flex-col items-center justify-center h-screen bg-slate-950 text-white select-none">
        <div className="w-12 h-12 border-4 border-slate-800 border-l-indigo-500 rounded-full animate-spin"></div>
        <p className="mt-6 text-[10px] font-black uppercase tracking-[0.4em] text-slate-400">Initializing Secure Vault...</p>
      </div>
    );
  }  return (
    <>
      <Layout 
        activeTab={activeTab} 
        setActiveTab={setActiveTab} 
        theme={config.theme} 
        toggleTheme={() => updateConfig({ theme: config.theme === 'dark' ? 'light' : 'dark' })}
      >
        {activeTab === 'dashboard' && (
          <Dashboard 
            connections={config.connections} 
            credentials={config.identities}
            onUpdate={handleEditConnection}
            onDelete={handleDeleteConnection}
            onEdit={handleOpenEditModal}
            onCreate={handleOpenCreateModal}
            showConfirm={showConfirm}
            onLaunchConnection={handleLaunchConnectionById}
            onFocusGroup={handleFocusGroup}
          />
        )}
        
        {activeTab === 'rdp' && (
          <ConnectionList 
            type={ConnectionType.RDP} 
            connections={config.connections.filter(c => c.type === ConnectionType.RDP)} 
            credentials={config.identities}
            onConfigUpdate={updateConfig}
            fullConfig={config}
            onEdit={handleOpenEditModal}
            onDelete={handleDeleteConnection}
            onCreate={(group) => handleOpenCreateModal(ConnectionType.RDP, group)}
            onUpdate={handleEditConnection}
            showConfirm={showConfirm}
            showPrompt={showPrompt}
            focusedGroup={focusedGroup}
            setFocusedGroup={handleFocusGroup}
            onLaunchConnection={handleLaunchConnectionById}
          />
        )}

        {activeTab === 'vpn' && (
          <ConnectionList 
            type={ConnectionType.VPN} 
            connections={config.connections.filter(c => c.type === ConnectionType.VPN)} 
            credentials={config.identities}
            onConfigUpdate={updateConfig}
            fullConfig={config}
            onEdit={handleOpenEditModal}
            onDelete={handleDeleteConnection}
            onCreate={(group) => handleOpenCreateModal(ConnectionType.VPN, group)}
            onUpdate={handleEditConnection}
            showConfirm={showConfirm}
            showPrompt={showPrompt}
            focusedGroup={focusedGroup}
            setFocusedGroup={handleFocusGroup}
            onLaunchConnection={handleLaunchConnectionById}
          />
        )}

        {activeTab === 'vault' && (
          <VaultManager 
            credentials={config.identities} 
            onUpdate={handleUpdateIdentities} 
            showConfirm={showConfirm}
          />
        )}

        {activeTab === 'settings' && (
          <SettingsView 
            config={config} 
            onUpdate={updateConfig} 
            isPython={isPython} 
            showConfirm={showConfirm}
          />
        )}
      </Layout>

      <ConnectionModal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        onSave={handleSaveConnection}
        connectionToEdit={editingConnection}
        defaultType={modalDefaultType}
        credentials={config.identities}
      />

      {dialog.isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-6 bg-slate-950/80 backdrop-blur-md animate-in fade-in duration-200">
          <div className="bg-white dark:bg-slate-900 w-full max-w-md rounded-3xl border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden animate-in zoom-in-95 duration-200">
            <div className="p-8 space-y-6">
              <h3 className="text-lg font-black uppercase tracking-tight text-slate-950 dark:text-white">
                {dialog.title}
              </h3>
              <p className="text-sm font-medium text-slate-500 dark:text-slate-400 leading-relaxed whitespace-pre-line">
                {dialog.message}
              </p>
              
              {dialog.type === 'prompt' && (
                <input 
                  id="custom-dialog-input"
                  type="text"
                  autoFocus
                  defaultValue={dialog.defaultValue || ''}
                  placeholder={dialog.placeholder || ''}
                  className="w-full p-4 rounded-2xl outline-none border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 font-bold focus:ring-2 focus:ring-indigo-500/20 text-slate-900 dark:text-white"
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      const val = (document.getElementById('custom-dialog-input') as HTMLInputElement)?.value;
                      dialog.onConfirm(val || '');
                    }
                  }}
                />
              )}

              <div className="flex justify-end gap-3 pt-2">
                <button 
                  onClick={closeDialog}
                  className="px-6 py-3 font-bold uppercase text-xs text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 transition-colors"
                >
                  Cancel
                </button>
                <button 
                  onClick={() => {
                    if (dialog.type === 'prompt') {
                      const val = (document.getElementById('custom-dialog-input') as HTMLInputElement)?.value;
                      dialog.onConfirm(val || '');
                    } else {
                      dialog.onConfirm('');
                    }
                  }}
                  className="px-6 py-3 bg-indigo-600 hover:bg-indigo-700 text-white rounded-2xl font-black uppercase tracking-widest text-[10px] shadow-lg shadow-indigo-600/10 active:scale-[0.98] transition-all"
                >
                  Confirm
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export default App;