import React, { useState, useEffect } from 'react';
import { Connection, ConnectionType, CredentialProfile, VPNProtocol } from '../types.ts';
import { X, Save, Shield, Monitor } from 'lucide-react';

interface ConnectionModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (connection: Connection, saveToVault?: boolean) => void;
  connectionToEdit?: Connection | null;
  defaultType?: ConnectionType;
  credentials: CredentialProfile[];
}

export const ConnectionModal: React.FC<ConnectionModalProps> = ({
  isOpen,
  onClose,
  onSave,
  connectionToEdit,
  defaultType = ConnectionType.RDP,
  credentials
}) => {
  const [formData, setFormData] = useState<Partial<Connection>>({
    type: defaultType,
    icon: 'server',
    port: defaultType === ConnectionType.RDP ? '3389' : '443',
    protocol: VPNProtocol.OpenVPN,
    group: '',
    gateway: '',
    domain: '',
    username: '',
    password: '',
    sso: false,
    notes: []
  });
  const [saveToVault, setSaveToVault] = useState(false);
  const [customCredentialName, setCustomCredentialName] = useState('');

  useEffect(() => {
    setSaveToVault(false);
    setCustomCredentialName('');
    if (connectionToEdit) {
      setFormData({ ...connectionToEdit });
    } else {
      setFormData({
        type: defaultType,
        icon: defaultType === ConnectionType.RDP ? 'server' : 'shield',
        port: defaultType === ConnectionType.RDP ? '3389' : '443',
        protocol: VPNProtocol.OpenVPN,
        group: '',
        gateway: '',
        domain: '',
        username: '',
        password: '',
        sso: false,
        notes: []
      });
    }
  }, [connectionToEdit, defaultType, isOpen]);

  if (!isOpen) return null;

  const handleFormSave = () => {
    if (!formData.name || !formData.host) return;
    const finalConn: Connection = {
      ...formData as Connection,
      id: formData.id || Date.now().toString(),
      type: formData.type || defaultType,
      lastConnected: formData.lastConnected || 0,
      createdAt: formData.createdAt || Date.now(),
      updatedAt: Date.now()
    };
    onSave(finalConn, saveToVault, customCredentialName);
    onClose();
  };

  const currentType = formData.type || defaultType;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-6 bg-slate-950/80 backdrop-blur-md animate-in fade-in duration-200">
      <div className="bg-white dark:bg-slate-900 w-full max-w-2xl rounded-3xl border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden animate-in zoom-in-95 duration-200">
        
        {/* Header */}
        <div className="px-8 py-6 border-b border-slate-200 dark:border-slate-800 flex justify-between items-center bg-slate-50 dark:bg-slate-900/60">
          <div className="flex items-center gap-3">
            <div className={`p-2.5 rounded-xl ${
              currentType === ConnectionType.RDP ? 'bg-indigo-600 text-white' : 'bg-emerald-600 text-white'
            }`}>
              {currentType === ConnectionType.RDP ? <Monitor size={18} /> : <Shield size={18} />}
            </div>
            <h3 className="text-xl font-black uppercase tracking-tight text-slate-900 dark:text-white">
              {formData.id ? 'Edit' : 'Create'} {currentType} Profile
            </h3>
          </div>
          <button 
            onClick={onClose} 
            className="p-2 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-full text-slate-500 hover:text-slate-700 dark:hover:text-slate-300 transition-colors"
          >
            <X size={20} />
          </button>
        </div>
        
        {/* Scrollable Form Body */}
        <div className="p-8 grid grid-cols-2 gap-6 max-h-[60vh] overflow-y-auto">
          
          {/* Connection Type selector (if creating new) */}
          {!formData.id && (
            <div className="col-span-2">
              <label className="text-[10px] font-black uppercase tracking-widest block mb-2 text-slate-400 dark:text-slate-500">Connection Mode</label>
              <div className="grid grid-cols-2 gap-4">
                <button
                  type="button"
                  onClick={() => setFormData({ ...formData, type: ConnectionType.RDP, port: '3389', icon: 'server' })}
                  className={`py-3.5 rounded-2xl font-bold text-xs uppercase tracking-wider border transition-all ${
                    currentType === ConnectionType.RDP 
                      ? 'bg-indigo-600 text-white border-indigo-600 shadow-md shadow-indigo-600/10' 
                      : 'bg-slate-50 dark:bg-slate-800/40 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-800'
                  }`}
                >
                  Remote RDP
                </button>
                <button
                  type="button"
                  onClick={() => setFormData({ ...formData, type: ConnectionType.VPN, port: '443', icon: 'shield' })}
                  className={`py-3.5 rounded-2xl font-bold text-xs uppercase tracking-wider border transition-all ${
                    currentType === ConnectionType.VPN 
                      ? 'bg-emerald-600 text-white border-emerald-600 shadow-md shadow-emerald-600/10' 
                      : 'bg-slate-50 dark:bg-slate-800/40 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-800'
                  }`}
                >
                  VPN client
                </button>
              </div>
            </div>
          )}

          {/* Display Label */}
          <div className="col-span-1">
            <label className="text-[10px] font-black uppercase tracking-widest block mb-2 text-slate-400 dark:text-slate-500">Display Label</label>
            <input 
              required
              className="w-full p-4 rounded-2xl outline-none border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 font-bold focus:ring-2 focus:ring-indigo-500/20 text-slate-900 dark:text-white"
              placeholder="e.g. Primary Work Server"
              value={formData.name || ''}
              onChange={e => setFormData({ ...formData, name: e.target.value })}
            />
          </div>
          
          {/* Folder / Group */}
          <div className="col-span-1">
            <label className="text-[10px] font-black uppercase tracking-widest block mb-2 text-slate-400 dark:text-slate-500">Group / Folder</label>
            <input 
              className="w-full p-4 rounded-2xl outline-none border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 font-bold focus:ring-2 focus:ring-indigo-500/20 text-slate-900 dark:text-white"
              placeholder="Office"
              value={formData.group || ''}
              onChange={e => setFormData({ ...formData, group: e.target.value })}
            />
          </div>

          {/* Host / Remote Gateway */}
          <div className="col-span-1">
            <label className="text-[10px] font-black uppercase tracking-widest block mb-2 text-slate-400 dark:text-slate-500">
              {currentType === ConnectionType.VPN ? 'Remote Gateway' : 'Host / IP Address'}
            </label>
            <input 
              required
              className="w-full p-4 rounded-2xl outline-none border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 font-bold font-mono focus:ring-2 focus:ring-indigo-500/20 text-slate-900 dark:text-white"
              placeholder={currentType === ConnectionType.VPN ? 'vpn.company.com' : '192.168.1.100'}
              value={formData.host || ''}
              onChange={e => setFormData({ ...formData, host: e.target.value })}
            />
          </div>

          {/* Port */}
          <div className="col-span-1">
            <label className="text-[10px] font-black uppercase tracking-widest block mb-2 text-slate-400 dark:text-slate-500">Port</label>
            <input 
              className="w-full p-4 rounded-2xl outline-none border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 font-bold font-mono focus:ring-2 focus:ring-indigo-500/20 text-slate-900 dark:text-white"
              placeholder={currentType === ConnectionType.VPN ? '443' : '3389'}
              value={formData.port || ''}
              onChange={e => setFormData({ ...formData, port: e.target.value })}
            />
          </div>

          {/* VPN Protocol (VPN only) */}
          {currentType === ConnectionType.VPN && (
            <div className="col-span-2">
              <label className="text-[10px] font-black uppercase tracking-widest block mb-2 text-slate-400 dark:text-slate-500">VPN Protocol</label>
              <select 
                className="w-full p-4 rounded-2xl outline-none border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 font-bold focus:ring-2 focus:ring-indigo-500/20 text-slate-900 dark:text-white"
                value={formData.protocol || VPNProtocol.OpenVPN}
                onChange={e => setFormData({ ...formData, protocol: e.target.value as VPNProtocol })}
              >
                {Object.values(VPNProtocol).map(p => <option key={p} value={p}>{p}</option>)}
              </select>
            </div>
          )}

          {/* Credential Links */}
          <div className="col-span-2">
            <label className="text-[10px] font-black uppercase tracking-widest block mb-2 text-slate-400 dark:text-slate-500">Linked Identity Profile</label>
            <select 
              className="w-full p-4 rounded-2xl outline-none border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 font-bold focus:ring-2 focus:ring-indigo-500/20 text-slate-900 dark:text-white"
              value={formData.identityId || formData.credentialId || ''}
              onChange={e => setFormData({ ...formData, identityId: e.target.value, credentialId: e.target.value })}
            >
              <option value="">-- Use Custom Credentials Below --</option>
              {credentials.map(c => <option key={c.id} value={c.id}>{c.name} ({c.username})</option>)}
            </select>
          </div>

          {/* Manual Username / Password fields if no identity linked */}
          {!(formData.identityId || formData.credentialId) && (
            <>
              <div className="col-span-1">
                <label className="text-[10px] font-black uppercase tracking-widest block mb-2 text-slate-400 dark:text-slate-500">Username</label>
                <input 
                  className="w-full p-4 rounded-2xl outline-none border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 font-bold focus:ring-2 focus:ring-indigo-500/20 text-slate-900 dark:text-white"
                  placeholder="Administrator"
                  value={formData.username || ''}
                  onChange={e => setFormData({ ...formData, username: e.target.value })}
                />
              </div>
              <div className="col-span-1">
                <label className="text-[10px] font-black uppercase tracking-widest block mb-2 text-slate-400 dark:text-slate-500">Password</label>
                <input 
                  type="password"
                  autoComplete="off"
                  className="w-full p-4 rounded-2xl outline-none border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 font-bold focus:ring-2 focus:ring-indigo-500/20 text-slate-900 dark:text-white"
                  placeholder="••••••••"
                  value={formData.password || ''}
                  onChange={e => setFormData({ ...formData, password: e.target.value })}
                />
              </div>
              
              {/* Save credentials to Vault checkbox */}
              {!formData.id && formData.username && formData.password && (
                <div className="col-span-2 space-y-4 p-4 bg-indigo-50/50 dark:bg-indigo-950/20 border border-indigo-100/60 dark:border-indigo-900/30 rounded-2xl animate-in fade-in slide-in-from-top-1 duration-200">
                  <div className="flex items-center gap-3">
                    <input 
                      type="checkbox" 
                      id="save-to-vault-toggle" 
                      className="w-5 h-5 accent-indigo-600 rounded cursor-pointer"
                      checked={saveToVault} 
                      onChange={e => setSaveToVault(e.target.checked)} 
                    />
                    <label htmlFor="save-to-vault-toggle" className="text-xs font-black uppercase tracking-wider text-indigo-600 dark:text-indigo-400 cursor-pointer select-none">
                      Save these credentials to the Vault for future connections
                    </label>
                  </div>
                  {saveToVault && (
                    <div className="animate-in fade-in slide-in-from-top-1 duration-200">
                      <label className="text-[9px] font-black uppercase tracking-widest block mb-1.5 text-indigo-650 dark:text-indigo-455">Vault Profile Name (Optional)</label>
                      <input 
                        type="text"
                        placeholder="e.g. Workstation Admin Credentials (default: profile name)"
                        className="w-full p-4 rounded-xl outline-none border border-indigo-150 dark:border-indigo-900 bg-white dark:bg-slate-950 font-bold text-xs text-slate-900 dark:text-white focus:ring-2 focus:ring-indigo-500/20 transition-all"
                        value={customCredentialName}
                        onChange={e => setCustomCredentialName(e.target.value)}
                      />
                    </div>
                  )}
                </div>
              )}
            </>
          )}

          {/* Domain (RDP only) */}
          {currentType === ConnectionType.RDP && !(formData.identityId || formData.credentialId) && (
            <div className="col-span-2">
              <label className="text-[10px] font-black uppercase tracking-widest block mb-2 text-slate-400 dark:text-slate-500">Active Directory Domain (Optional)</label>
              <input 
                className="w-full p-4 rounded-2xl outline-none border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 font-bold focus:ring-2 focus:ring-indigo-500/20 text-slate-900 dark:text-white"
                placeholder="CORP"
                value={formData.domain || ''}
                onChange={e => setFormData({ ...formData, domain: e.target.value })}
              />
            </div>
          )}

          {/* SSO toggle (VPN only) */}
          {currentType === ConnectionType.VPN && (
            <div className="col-span-2 flex items-center gap-3 p-4 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-850 rounded-2xl">
              <input 
                type="checkbox" 
                id="sso-toggle" 
                className="w-5 h-5 accent-indigo-600 rounded cursor-pointer"
                checked={!!formData.sso} 
                onChange={e => setFormData({ ...formData, sso: e.target.checked })} 
              />
              <label htmlFor="sso-toggle" className="text-xs font-black uppercase tracking-wider text-slate-700 dark:text-slate-350 cursor-pointer select-none">
                Enable Single-Sign On / Spawn GUI Launcher Only
              </label>
            </div>
          )}
        </div>

        {/* Action Buttons */}
        <div className="px-8 py-6 bg-slate-50 dark:bg-slate-900/60 border-t border-slate-200 dark:border-slate-800 flex justify-end gap-4">
          <button 
            type="button"
            onClick={onClose} 
            className="px-6 py-2.5 font-bold uppercase text-xs text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 transition-colors"
          >
            Cancel
          </button>
          <button 
            type="button"
            onClick={handleFormSave} 
            disabled={!formData.name || !formData.host}
            className={`px-8 py-3.5 rounded-2xl font-black uppercase tracking-widest text-xs flex items-center gap-2 shadow-lg transition-all active:scale-[0.98] ${
              !formData.name || !formData.host
                ? 'bg-slate-300 dark:bg-slate-800 text-slate-500 dark:text-slate-600 cursor-not-allowed shadow-none'
                : currentType === ConnectionType.RDP
                  ? 'bg-indigo-600 text-white hover:bg-indigo-700 shadow-indigo-600/10'
                  : 'bg-emerald-600 text-white hover:bg-emerald-700 shadow-emerald-600/10'
            }`}
          >
            <Save size={14} />
            <span>{formData.id ? 'Save Updates' : 'Save Connection'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
