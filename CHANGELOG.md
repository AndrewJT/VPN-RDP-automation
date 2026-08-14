# 📋 NetConnect Pro - Changelog & Release Updates

All notable changes, fixes, enhancements, and new feature additions to **NetConnect Pro** are documented in this file.

---

## 🚀 Release v1.1.0 — Major Enhancements, Workflow Automations & Stability Fixes

### 🌟 Key Highlights
* **Active VPN-to-RDP Sibling Shortcuts**: Instant workflow bridging from active VPN tunnels to matching RDP targets.
* **Multi-Criteria Connection Sorting**: Dynamic filtering by Creation Date, Popularity/Recent Usage, and Alphabetical order.
* **24/7 System Resource Telemetry**: Continuous local CPU & Memory telemetry graph running independently of active tunnels.
* **Expanded VPN Ecosystem Support**: Full native support for ZyXEL/ZyWALL SecuExtender, Citrix Workspace Stores, Cisco Secure Client 64-bit, Parallels Client, and FortiClient.
* **Credential Vault Profile Editing**: In-place modification of stored identity profiles and dark mode input fixes.
* **Windows Credential Conflict Auto-Purging**: Silent `cmdkey` cache purging preventing old password overrides in RDP.

---

## 🛠️ Detailed Breakdown of Changes

### 1. 🛡️ VPN Protocol Integrations & Launch Orchestration

* **ZyXEL / ZyWALL SecuExtender Integration**:
  * Implemented recursive filesystem scanning across `Program Files` and `Program Files (x86)` to dynamically locate nested ZyWALL / SecuExtender binaries (`secuextender.exe`, `secuextenderhelper.exe`).
* **Citrix Workspace Store Integration**:
  * Programmed `SelfService.exe` launcher with dynamic argument injection (`-init -createprovider <name> <host>`), automatically directing users to their designated Citrix Store gateway.
* **Cisco Secure Client / AnyConnect 2FA Workaround**:
  * Added 64-bit installation directories (`C:\Program Files\Cisco\Cisco Secure Client\UI\csc_ui.exe` / `vpnui.exe`).
  * Addressed interactive 2FA/Duo prompt failures by switching to direct GUI launching with automated clipboard synchronization (target gateway host is automatically copied to clipboard for instant `Ctrl + V` entry).
  * Cleared stale GUI lockups before connection attempts.
* **FortiClient Startup Crash & DLL Dependency Fix**:
  * Sanitized `os.environ` before spawning Electron-based VPN clients to strip PyInstaller variables (`_MEIPASS`, `PYTHONPATH`) preventing module loading crashes (`guimessenger64.node`).
  * Implemented dynamic working directory swapping (`os.chdir`) to ensure native DLLs resolve correctly.
* **Visible Window Behavior**:
  * Removed `CREATE_NO_WINDOW` (0x08000000) execution flags from all GUI client launchers so third-party VPN client windows display visibly and interactively.

---

### 2. 🖥️ Remote Desktop (RDP) Automation & Process Monitoring

* **Cached Credentials Override Purging (`cmdkey`)**:
  * Integrated automated pre-connection credential clearing via `cmdkey /delete:TERMSRV/<host>` and `cmdkey /delete:<host>`.
  * Prevents Windows Security and Credential Manager from prioritizing previous accounts when switching users.
* **RDP Double-Launch Fix & Appearance Polling**:
  * Resolved a `NameError` typo on `launch_rdp` parameters that previously caused silent fallback double-spawning.
  * Implemented a 60-second polling loop in `monitor_rdp_window` before entering exit detection.
* **RDP Security Warning & Connecting Dialog Matching**:
  * Expanded PowerShell window detection queries to match `"Remote Desktop Connection*"` and `"Remote Desktop Connection security warning"`.
  * Ensures active status tracking remains alive while users interact with initial security alerts or credential prompts.
* **Targeted Process Termination**:
  * Terminating an RDP session from the dashboard executes a targeted PowerShell command matching the MSTSC window title, closing the exact target window without affecting other remote sessions.

---

### 3. 📊 Dashboard, Visual Analytics & Telemetry

* **24/7 System Resource Telemetry Chart**:
  * Added a third Grafana-style area/line chart plotting continuous local **CPU Utilization (%)** and **Memory Load (%)** at 5-second intervals.
  * Operates 24/7 independently of connection states.
* **Time-Range Selectors**:
  * Added a pill selector bar at the top-left of the Dashboard (`Today | Month | Year | All Time`) for real-time historical filtering.
* **Fullscreen Chart Zoom Modals**:
  * Added modal zoom viewers for all 3 charts (**Connection Duration Analytics**, **Live Gateway Telemetry**, and **System Performance Telemetry**).
* **CSV Export Cleanup**:
  * Deprecated and removed legacy CSV export buttons.

---

### 4. 🗂️ Connection Library & Card UX

* **Multi-Criteria Card Sorting**:
  * Added sort controllers on **Remote RDP Library** and **VPN Gateways** views:
    * **Creation**: Sorts by creation date (newest profiles first).
    * **Popularity**: Sorts by total launch count (`connectionCount`), with fallback to most recently connected (`lastConnected`).
    * **Alphabetical**: Sorts alphabetically (A-Z) by profile name.
* **Active VPN Sibling RDP Shortcuts**:
  * When a VPN tunnel goes active, the card inspects all configured endpoints in the same group/folder:
    * **Single RDP Target**: Displays a direct **"Connect RDP"** action button right on the active VPN card.
    * **Multiple RDP Targets**: Displays an **"Open Folder"** button that automatically navigates to the RDP tab, un-collapses the matching group folder, and focuses on the target cards.
    * Uses dual-layer matching on both `folderId` and case-insensitive group names.

---

### 5. 🔐 Identity Vault & UI Enhancements

* **Identity Profile Editing**:
  * Added dedicated pencil edit buttons on Identity Vault cards.
  * Added an **"Edit Secure Identity"** modal to modify labels, usernames, domains, and passwords in place.
* **Dark Mode Input Contrast Fix**:
  * Corrected CSS styling classes on edit modals (`bg-slate-50 dark:bg-slate-950` and `border-slate-200 dark:border-slate-800`), eliminating white-on-white text issues in dark mode.

---

### 6. 📦 Packaging & Standalone Build

* **Optimized Executable Bundling (`build_app.py`)**:
  * Created automated build scripts using PyInstaller to package Python runtime, Vite production assets (`dist/`), and dependencies into a clean Windows executable.
