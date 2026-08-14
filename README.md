<div align="center">
  <img src="https://raw.githubusercontent.com/lucide-icons/lucide/main/icons/shield-check.svg" width="80" height="80" alt="NetConnect Pro logo" />
  
  # NetConnect Pro Console
  
  [![React](https://img.shields.io/badge/React-20232A?style=for-the-badge&logo=react&logoColor=61DAFB)](https://react.dev)
  [![Vite](https://img.shields.io/badge/Vite-646CFF?style=for-the-badge&logo=vite&logoColor=FFD62B)](https://vite.dev)
  [![Python](https://img.shields.io/badge/Python-3776AB?style=for-the-badge&logo=python&logoColor=white)](https://python.org)
  [![Release](https://img.shields.io/badge/Version-v2.1.0-blue.svg?style=for-the-badge)](CHANGELOG.md)
  [![License](https://img.shields.io/badge/License-MIT-green.svg?style=for-the-badge)](LICENSE)

  ### A Premium Unified Client Console for Secure RDP & Multi-Protocol VPN Orchestration
</div>

---

**NetConnect Pro** is a modern, high-fidelity operations console designed to consolidate, launch, and monitor secure Remote Desktop (RDP) sessions and multi-vendor VPN tunnels (Cisco Secure Client/AnyConnect, FortiClient, Citrix Workspace, ZyXEL SecuExtender, Parallels RAS, Palo Alto GlobalProtect, and OpenConnect).

Built on a high-performance **Python-JS Bridge** powered by `pywebview`, it combines the security, process management, and DPAPI automation of a native Windows backend with a stunning, responsive glassmorphic React dashboard.

---

## 🚀 Key Features

* **Unified Operations Dashboard & Real-Time Telemetry**:
  * **Live Connection Monitors**: Ticking timers displaying real-time session runtimes.
  * **Grafana-Style Time Series**: Interactive SVG area chart plotting historical usage split by protocol (RDP vs VPN).
  * **Live Gateway Telemetry**: Real-time ping latency (ms) and bandwidth throughput (KB/s) graphs.
  * **24/7 System Resource Telemetry**: Continuous background monitoring of local CPU (%) and Memory (%) loads.
  * **Time-Range Selectors & Zoom Viewers**: Filter statistics by *Today*, *Month*, *Year*, or *All Time*, and expand any graph into fullscreen modal view.

* **Multi-Protocol VPN Orchestration**:
  * Seamlessly automates toggling across multiple enterprise VPN clients:
    * **Cisco Secure Client / AnyConnect**: Native 64-bit detection with automated clipboard gateway synchronization for effortless 2FA/Duo logins.
    * **FortiClient SSL VPN**: Safe environment sanitization and working directory isolation preventing native Electron module crashes.
    * **Citrix Workspace**: Direct gateway store injection (`-init -createprovider`) opening designated provider pages.
    * **ZyXEL / ZyWALL SecuExtender**: Dynamic recursive scanning locating nested client executables.
    * **Parallels RAS / Client**: Clean shell launching for remote application servers.
    * **Palo Alto GlobalProtect**: Automated client path discovery and activation.
    * **OpenConnect CLI / GUI**: Native fallback support when proprietary clients are unavailable.

* **Smart Workflow Automation**:
  * **Active VPN Sibling RDP Shortcuts**: When a VPN tunnel goes active, the card detects RDP endpoints in the same group/folder, providing a direct **"Connect RDP"** action button or an **"Open Folder"** shortcut that switches views and expands the folder.
  * **Multi-Criteria Card Sorting**: Sort connection cards dynamically by **Creation Date**, **Popularity / Recent Usage**, or **Alphabetical (A-Z)** order.

* **Advanced Remote Desktop Integration**:
  * **Credential Cache Purging (`cmdkey`)**: Automatically cleans up conflicting Windows Credential Manager entries before connection, ensuring seamless username/password swaps.
  * **DPAPI Encryption**: Directly encrypts stored credentials into `.rdp` session files using native Windows DPAPI (`password 51:b`).
  * **Smart Process Monitoring**: Monitors window titles across connecting, security warning dialogs, and active sessions, automatically logging runtimes and syncing status across devices.

* **Identity Vault**:
  * Centralized credentials storage with Fernet encryption.
  * In-place profile modification with the **Edit Secure Identity** modal.
  * Seamless link between credentials and connection profiles.

---

## 🛠️ Architecture

NetConnect Pro uses a dual-runtime architecture. Python manages secure OS processes, encryption APIs, and file-system operations, while React delivers an interactive dashboard overlay:

```mermaid
graph TD
    subgraph Frontend (React & TypeScript)
        UI[Glassmorphic Dashboard] -->|API Hooks| BridgeJS[pywebview JS Bridge]
        Events[Custom Window Listeners] <--|Events Dispatch| BridgeJS
        Sort[Multi-Criteria Sorting] --> UI
        Shortcuts[Sibling RDP Shortcuts] --> UI
    end

    subgraph Backend (Python API & Daemon)
        BridgePY[pywebview Python API] -->|Spawns| ProcM[MSTSC / VPN Clients]
        Thread[Monitor Daemon Thread] -->|Detects Exit / Title| BridgePY
        CmdKey[cmdkey Purge Utility] --> ProcM
        Vault[Credential Vault DPAPI / Fernet] <--> BridgePY
        Config[JSON Config File] <--> BridgePY
    end

    BridgeJS <===>|Inter-process Communication| BridgePY
    Thread -->|Dispatches Events| Events
```

---

## 📦 Installation & Setup

### Prerequisites
* **Windows OS** (Required for native DPAPI RDP encryption, `cmdkey` cache purging, and PowerShell window monitoring)
* **Node.js** (v18+)
* **Python** (v3.10+)

### 1. Frontend Build
First, install dependencies and compile the production assets using Vite:
```bash
# Clone the repository
git clone https://github.com/your-username/netconnect-pro.git
cd netconnect-pro

# Install dependencies
npm install

# Compile assets to dist/
npm run build
```

### 2. Python Environment Setup
Install required Python modules:
```bash
pip install pywebview cryptography
```

---

## 💻 Running the Application

### Production Mode
Launch NetConnect Pro Console directly:
```bash
python main.py
```

### Standalone Executable Packaging
To build a single-file, lightweight standalone Windows executable:
```bash
python build_app.py
```
The compiled `.exe` will be generated inside the `dist/` directory.

### Development Mode
To run with hot-module reloading:
1. Start the Vite server:
   ```bash
   npm run dev
   ```
2. Enable **Inspection Mode (DevTools)** in the app settings to inspect frontend components in real-time.

---

## 📋 Changelog & Release Notes
For a detailed list of all historical updates, bug fixes, and protocol additions, see [CHANGELOG.md](CHANGELOG.md).

---

## 📄 License
This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.
