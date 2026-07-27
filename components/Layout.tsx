import React, { useState } from 'react';
import { 
  LayoutDashboard, 
  Monitor, 
  ShieldAlert, 
  KeyRound, 
  Settings, 
  Moon, 
  Sun,
  ChevronRight,
  ChevronLeft,
  ShieldCheck,
  Activity,
  Terminal,
  FileText
} from 'lucide-react';

interface LayoutProps {
  children: React.ReactNode;
  activeTab: 'dashboard' | 'rdp' | 'vpn' | 'vault' | 'settings';
  setActiveTab: (tab: any) => void;
  theme: 'light' | 'dark';
  toggleTheme: () => void;
}

export const Layout: React.FC<LayoutProps> = ({ children, activeTab, setActiveTab, theme, toggleTheme }) => {
  const [collapsed, setCollapsed] = useState(false);

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-slate-50 dark:bg-[#020617] text-slate-900 dark:text-slate-100 transition-colors duration-300">
      
      {/* Sidebar */}
      <aside 
        className={`relative flex flex-col border-r border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 transition-all duration-300 z-10 ${
          collapsed ? 'w-20' : 'w-72'
        }`}
      >
        {/* Toggle Collapse Button */}
        <button 
          onClick={() => setCollapsed(!collapsed)}
          className="absolute -right-3.5 top-8 flex h-7 w-7 items-center justify-center rounded-full border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-500 hover:text-indigo-600 dark:text-slate-400 dark:hover:text-indigo-400 shadow-md transition-all hover:scale-105"
        >
          {collapsed ? <ChevronRight size={14} /> : <ChevronLeft size={14} />}
        </button>

        {/* Logo Brand Header */}
        <div className="flex items-center gap-3 px-6 py-8">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-tr from-indigo-600 to-indigo-500 text-white shadow-lg shadow-indigo-600/20">
            <ShieldCheck size={22} className="animate-pulse" />
          </div>
          {!collapsed && (
            <div className="flex flex-col animate-in fade-in duration-300">
              <span className="text-sm font-black uppercase tracking-[0.25em] text-slate-950 dark:text-white leading-none">NetConnect</span>
              <span className="text-[9px] font-black uppercase tracking-[0.4em] text-indigo-600 dark:text-indigo-400 mt-1.5 leading-none">Pro Console</span>
            </div>
          )}
        </div>

        {/* Sidebar Nav */}
        <nav className="flex-1 space-y-1.5 px-4 py-4">
          <SidebarNavItem 
            icon={<LayoutDashboard size={20} />} 
            label="Dashboard" 
            active={activeTab === 'dashboard'} 
            collapsed={collapsed}
            onClick={() => setActiveTab('dashboard')} 
          />
          <SidebarNavItem 
            icon={<Monitor size={20} />} 
            label="Remote RDP" 
            active={activeTab === 'rdp'} 
            collapsed={collapsed}
            onClick={() => setActiveTab('rdp')} 
          />
          <SidebarNavItem 
            icon={<ShieldCheck size={20} />} 
            label="VPN Gateways" 
            active={activeTab === 'vpn'} 
            collapsed={collapsed}
            onClick={() => setActiveTab('vpn')} 
          />
          <SidebarNavItem 
            icon={<KeyRound size={20} />} 
            label="Identity Vault" 
            active={activeTab === 'vault'} 
            collapsed={collapsed}
            onClick={() => setActiveTab('vault')} 
          />
        </nav>

        {/* Footer Area */}
        <div className="mt-auto border-t border-slate-200 dark:border-slate-800 p-4 space-y-3">
          <SidebarNavItem 
            icon={<Settings size={20} />} 
            label="System Settings" 
            active={activeTab === 'settings'} 
            collapsed={collapsed}
            onClick={() => setActiveTab('settings')} 
          />

          <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-slate-900">
            <button 
              onClick={toggleTheme}
              className={`flex h-10 w-10 items-center justify-center rounded-xl text-slate-500 hover:text-indigo-600 dark:text-slate-400 dark:hover:text-indigo-400 hover:bg-slate-100 dark:hover:bg-slate-900 transition-colors ${
                collapsed ? 'mx-auto' : ''
              }`}
              title={theme === 'light' ? 'Switch to Dark Mode' : 'Switch to Light Mode'}
            >
              {theme === 'light' ? <Moon size={18} /> : <Sun size={18} className="text-amber-400" />}
            </button>
            
            {!collapsed && (
              <span className="text-[9px] font-bold font-mono tracking-widest text-slate-400 dark:text-slate-500 uppercase">
                v2.4.0 Engine
              </span>
            )}
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <main className="flex-1 flex flex-col overflow-hidden bg-slate-50 dark:bg-[#020617] scroll-smooth">
        
        {/* Subtle top indicator bar */}
        <header className="h-16 shrink-0 border-b border-slate-200 dark:border-slate-900 bg-white/40 dark:bg-slate-950/20 backdrop-blur-md flex items-center justify-between px-8 lg:px-12 z-20">
          <div>
            <h2 className="text-sm font-black uppercase tracking-[0.2em] text-slate-800 dark:text-slate-200">
              {activeTab === 'dashboard' ? 'Overview' : activeTab} Panel
            </h2>
          </div>
          
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-2 px-3 py-1.5 bg-emerald-500/10 dark:bg-emerald-500/5 text-emerald-600 dark:text-emerald-400 rounded-full border border-emerald-500/20 text-[10px] font-black uppercase tracking-wider">
              <Activity size={10} className="animate-pulse" /> Engine Connected
            </div>
          </div>
        </header>

        {/* Scrollable Container */}
        <div className="flex-1 overflow-y-auto px-8 lg:px-12 py-10">
          {children}
        </div>
      </main>
    </div>
  );
};

interface SidebarNavItemProps {
  icon: React.ReactNode;
  label: string;
  active: boolean;
  collapsed: boolean;
  onClick: () => void;
}

const SidebarNavItem: React.FC<SidebarNavItemProps> = ({ icon, label, active, collapsed, onClick }) => {
  return (
    <button 
      onClick={onClick}
      className={`w-full flex items-center p-3.5 rounded-xl transition-all duration-200 group text-left ${
        active 
          ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/10 font-bold' 
          : 'text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-900/60 hover:text-slate-950 dark:hover:text-white'
      } ${collapsed ? 'justify-center' : 'gap-4'}`}
      title={collapsed ? label : undefined}
    >
      <div className={`transition-transform duration-200 ${active ? 'scale-110' : 'group-hover:scale-110'}`}>
        {icon}
      </div>
      {!collapsed && (
        <span className="text-xs font-bold tracking-wider uppercase flex-1 truncate">
          {label}
        </span>
      )}
      {active && !collapsed && <ChevronRight size={14} className="opacity-60 ml-auto" />}
    </button>
  );
};
