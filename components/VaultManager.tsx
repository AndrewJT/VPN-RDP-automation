import React, { useState } from 'react';
import { CredentialProfile } from '../types.ts';
import { Plus, Trash2, ShieldCheck, Lock, X, Save, User, KeyRound } from 'lucide-react';

interface VaultManagerProps {
  credentials: CredentialProfile[];
  onUpdate: (creds: CredentialProfile[]) => void;
  showConfirm?: (title: string, message: string, onConfirm: () => void) => void;
}

export const VaultManager: React.FC<VaultManagerProps> = ({ credentials, onUpdate, showConfirm }) => {
  const [showAdd, setShowAdd] = useState(false);
  const [newCred, setNewCred] = useState<Partial<CredentialProfile>>({
    name: '',
    username: '',
    password: '',
    domain: ''
  });

  const handleAdd = () => {
    if (!newCred.name || !newCred.username) return;
    const finalCred: CredentialProfile = {
      ...newCred as CredentialProfile,
      id: `identity-${Date.now()}`,
      createdAt: Date.now(),
      updatedAt: Date.now()
    };
    onUpdate([...credentials, finalCred]);
    setShowAdd(false);
    setNewCred({ name: '', username: '', password: '', domain: '' });
  };

  const remove = (id: string) => {
    const msg = "Are you sure you want to permanently delete this identity from your secure vault?";
    const performDelete = () => {
      onUpdate(credentials.filter(c => c.id !== id));
    };

    if (showConfirm) {
      showConfirm("Delete Identity Profile", msg, performDelete);
    } else if (confirm(msg)) {
      performDelete();
    }
  };

  return (
    <div className="space-y-10 animate-in fade-in duration-500">
      
      {/* Brand Header */}
      <div className="flex flex-col md:flex-row md:items-center gap-6 p-8 bg-slate-900 border border-slate-800 text-white rounded-[2rem] shadow-xl relative overflow-hidden">
        <div className="absolute top-0 right-0 w-64 h-64 bg-indigo-500/10 rounded-full blur-3xl pointer-events-none"></div>
        
        <div className="p-4 bg-indigo-600 rounded-2xl text-white shadow-lg relative z-10 shrink-0">
          <Lock className="w-8 h-8" />
        </div>
        
        <div className="flex-1 relative z-10">
          <h2 className="text-3xl font-black uppercase tracking-tighter">Identity Vault</h2>
          <p className="text-indigo-300 font-bold uppercase text-[9px] tracking-widest mt-1.5">
            Centralized Windows Credentials Manager
          </p>
        </div>
        
        <button 
          onClick={() => setShowAdd(true)}
          className="px-8 py-4 bg-white hover:bg-slate-100 text-slate-950 rounded-2xl font-black uppercase tracking-widest text-xs shadow-lg relative z-10 hover:scale-[1.02] active:scale-[0.98] transition-all flex items-center gap-2"
        >
          <Plus size={16} /> New Identity
        </button>
      </div>

      {/* Grid of Identities */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {credentials.map(c => (
          <div 
            key={c.id} 
            className="group bg-white dark:bg-slate-900 border border-slate-205 dark:border-slate-800/80 p-6 rounded-3xl shadow-sm hover:shadow-lg transition-all relative overflow-hidden"
          >
            <div className="flex justify-between items-start mb-6">
              <div className="flex items-center gap-3">
                <div className="p-3 bg-indigo-50 dark:bg-indigo-950/40 border border-indigo-100 dark:border-indigo-900/30 rounded-xl text-indigo-650 dark:text-indigo-400">
                  <ShieldCheck size={20} />
                </div>
                <h4 className="text-base font-extrabold text-slate-950 dark:text-white truncate" title={c.name}>
                  {c.name}
                </h4>
              </div>
              
              <button 
                onClick={() => remove(c.id)}
                className="p-2 text-slate-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-950/30 rounded-xl transition-all"
                title="Delete Identity"
              >
                <Trash2 size={16} />
              </button>
            </div>
            
            <div className="space-y-3.5">
              <div>
                <p className="text-[9px] font-black uppercase text-slate-400 dark:text-slate-500 tracking-wider">Username</p>
                <p className="font-extrabold font-mono text-xs text-slate-800 dark:text-slate-200 mt-1 flex items-center gap-1.5">
                  <User size={12} className="text-slate-400" /> {c.username}
                </p>
              </div>
              {c.domain && (
                <div>
                  <p className="text-[9px] font-black uppercase text-slate-400 dark:text-slate-500 tracking-wider">Domain</p>
                  <p className="font-extrabold font-mono text-xs text-slate-800 dark:text-slate-200 mt-1 uppercase">
                    {c.domain}
                  </p>
                </div>
              )}
            </div>
          </div>
        ))}
        
        {credentials.length === 0 && (
          <div className="col-span-full py-20 text-center bg-white dark:bg-slate-900 border-2 border-dashed border-slate-200 dark:border-slate-850 rounded-[3rem]">
            <p className="text-sm font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest">
              Vault is empty. Create your first global identity to link it with RDP or VPN servers.
            </p>
          </div>
        )}
      </div>

      {/* Creation Modal */}
      {showAdd && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md animate-in fade-in duration-200">
           <div className="bg-white dark:bg-slate-900 w-full max-w-md rounded-3xl border border-slate-200 dark:border-slate-850 shadow-2xl overflow-hidden animate-in zoom-in-95 duration-200">
             
             {/* Modal Header */}
             <div className="px-8 py-6 border-b border-slate-200 dark:border-slate-800 flex justify-between items-center bg-slate-50 dark:bg-slate-900/60">
               <div className="flex items-center gap-3">
                 <div className="p-2.5 bg-indigo-600 rounded-xl text-white shadow-md">
                   <KeyRound size={18} />
                 </div>
                 <h3 className="text-lg font-black uppercase tracking-tight text-slate-900 dark:text-white">
                   New Secure Identity
                 </h3>
               </div>
               <button 
                 onClick={() => setShowAdd(false)}
                 className="p-2 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-full text-slate-500 hover:text-slate-700 dark:hover:text-slate-350 transition-colors"
               >
                 <X size={18} />
               </button>
             </div>
             
             {/* Modal Body */}
             <div className="p-8 space-y-5">
               <div>
                 <label className="text-[10px] font-black uppercase tracking-widest block mb-2 text-slate-400 dark:text-slate-500">Identity Label</label>
                 <input 
                   required
                   placeholder="e.g. Domain Admin"
                   className="w-full p-4 rounded-2xl outline-none border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 font-bold focus:ring-2 focus:ring-indigo-500/20 text-slate-900 dark:text-white"
                   value={newCred.name || ''}
                   onChange={e => setNewCred({ ...newCred, name: e.target.value })}
                 />
               </div>
               
               <div>
                 <label className="text-[10px] font-black uppercase tracking-widest block mb-2 text-slate-400 dark:text-slate-500">Username</label>
                 <input 
                   required
                   placeholder="admin_user"
                   className="w-full p-4 rounded-2xl outline-none border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 font-bold focus:ring-2 focus:ring-indigo-500/20 text-slate-900 dark:text-white"
                   value={newCred.username || ''}
                   onChange={e => setNewCred({ ...newCred, username: e.target.value })}
                 />
               </div>
               
               <div>
                 <label className="text-[10px] font-black uppercase tracking-widest block mb-2 text-slate-400 dark:text-slate-500">Domain (Optional)</label>
                 <input 
                   placeholder="CORP"
                   className="w-full p-4 rounded-2xl outline-none border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 font-bold focus:ring-2 focus:ring-indigo-500/20 text-slate-900 dark:text-white"
                   value={newCred.domain || ''}
                   onChange={e => setNewCred({ ...newCred, domain: e.target.value })}
                 />
               </div>
               
               <div>
                 <label className="text-[10px] font-black uppercase tracking-widest block mb-2 text-slate-400 dark:text-slate-500">Secret Key / Password</label>
                 <input 
                   type="password"
                   autoComplete="off"
                   placeholder="••••••••••••"
                   className="w-full p-4 rounded-2xl outline-none border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 font-bold focus:ring-2 focus:ring-indigo-500/20 text-slate-900 dark:text-white"
                   value={newCred.password || ''}
                   onChange={e => setNewCred({ ...newCred, password: e.target.value })}
                 />
               </div>
             </div>
             
             {/* Modal Footer */}
             <div className="px-8 py-6 bg-slate-50 dark:bg-slate-900/60 border-t border-slate-200 dark:border-slate-800 flex justify-end gap-4">
               <button 
                 onClick={() => setShowAdd(false)} 
                 className="px-6 py-2.5 font-bold uppercase text-xs text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 transition-colors"
               >
                 Cancel
               </button>
               <button 
                 onClick={handleAdd} 
                 disabled={!newCred.name || !newCred.username}
                 className={`px-8 py-3.5 rounded-2xl font-black uppercase tracking-widest text-xs flex items-center gap-2 shadow-lg transition-all active:scale-[0.98] ${
                   !newCred.name || !newCred.username
                     ? 'bg-slate-300 dark:bg-slate-800 text-slate-500 dark:text-slate-650 cursor-not-allowed shadow-none'
                     : 'bg-indigo-600 hover:bg-indigo-700 text-white shadow-indigo-600/10'
                 }`}
               >
                 <Save size={14} />
                 <span>Save Entry</span>
               </button>
             </div>
           </div>
        </div>
      )}
    </div>
  );
};
