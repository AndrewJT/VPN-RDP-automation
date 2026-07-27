<div align="center">
  <img src="https://raw.githubusercontent.com/lucide-icons/lucide/main/icons/shield-check.svg" width="80" height="80" alt="NetConnect Pro logo" />
  
  # NetConnect Pro Console
  
  [![React](https://img.shields.io/badge/React-20232A?style=for-the-badge&logo=react&logoColor=61DAFB)](https://react.dev)
  [![Vite](https://img.shields.io/badge/Vite-646CFF?style=for-the-badge&logo=vite&logoColor=FFD62B)](https://vite.dev)
  [![Python](https://img.shields.io/badge/Python-3776AB?style=for-the-badge&logo=python&logoColor=white)](https://python.org)
  [![License](https://img.shields.io/badge/License-MIT-green.svg?style=for-the-badge)](LICENSE)

  ### A Premium Unified Client Console for Secure RDP & VPN Gateways Orchestration
</div>

---

**NetConnect Pro** is a modern, high-fidelity operations console designed to consolidate, launch, and monitor secure Remote Desktop (RDP) sessions and VPN tunnels (Cisco Secure Client/AnyConnect, FortiClient, and OpenConnect). 

Built on a robust **Python-JS Bridge** powered by `pywebview`, it combines the security and automation capabilities of a native Windows backend with a stunning, glassmorphic React frontend dashboard.

---

## 🚀 Key Features

* **Unified Operations Dashboard**:
  * **Live Connection Monitors**: Ticking timers displaying real-time session runtimes.
  * **Grafana-style Time Series**: A gorgeous SVG area graph plotting your past 7 days usage split by protocol (RDP vs VPN).
  * **Live Gateway Telemetry**: A real-time ping latency (ms) and bandwidth load (KB/s) line/area graph that pulses live when sessions are active.
  * **Interactive Donut & Bar Charts**: Easily view protocol shares and destination launch frequencies.

* **Advanced Remote Desktop Integration**:
  * **Credentials Vault Integration**: Safely links credentials to RDP files using native Windows DPAPI (`password 51:b`) encryption.
  * **Manual Close Detection**: Spawns RDP connections as monitored processes. Closing the Remote Desktop window instantly dispatches a `session-closed` event to toggle the dashboard state off and log duration statistics.
  * **Active Termination**: Terminating a session in the dashboard triggers a targeted Powershell process filter to close the exact RDP window by title (matching host/profile names).

* **Multi-Protocol VPN Client Orchestration**:
  * Seamlessly automates toggling **Cisco AnyConnect**, **FortiClient SSL VPN**, and **OpenConnect** tunnels.
  * Native search fallbacks (e.g. automatically runs through **OpenConnect CLI** if Cisco Client is missing).
  * Rich validation alerts for missing client software.

* **Identity Vault**:
  * Centralized credentials storage with Fernet encryption.
  * Optionally links custom credential profiles directly to connection profiles when creating cards.

* **Deep System Customization**:
  * Flat/Grouped connection folder modes toggled separately for VPN/RDP.
  * "Inspection Mode" setting to enable Chromium Developer Tools inside the compiled app window.
  * Full export/import utility for configurations.

---

## 🛠️ Architecture

NetConnect Pro uses a dual-runtime architecture. Python manages secure OS processes, encryption APIs, and file-system operations, while React delivers an interactive dashboard overlay:

```mermaid
graph TD
    subgraph Frontend (React & TypeScript)
        UI[Glassmorphic Dashboard] -->|API Hooks| BridgeJS[pywebview JS Bridge]
        Events[Custom Window Listeners] <--|Events Dispatch| BridgeJS
    end

    subgraph Backend (Python API & Daemon)
        BridgePY[pywebview Python API] -->|Spawns| ProcM[MSTSC / VPN Clients]
        Thread[Monitor Daemon Thread] -->|Detects Exit| BridgePY
        Vault[Credential vault Fernet/DPAPI] <--> BridgePY
        Config[JSON Config File] <--> BridgePY
    end

    BridgeJS <===>|Inter-process Communication| BridgePY
    Thread -->|Dispatches Events| Events
```

---

## 📦 Installation & Setup

### Prerequisites
* **Windows OS** (Required for native DPAPI RDP password parsing & Powershell termination)
* **Node.js** (v18+)
* **Python** (v3.10+)

### 1. Frontend Build
First, restore dependencies and compile the production assets using Vite:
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
Install the necessary python modules using pip:
```bash
pip install pywebview cryptography
```

---

## 💻 Running the Application

To launch NetConnect Pro Console in production mode:
```bash
python main.py
```
This loads the built frontend from `dist/index.html` and boots the Python `pywebview` window.

### Debug & Developer Mode
To run with hot-module reloading (Vite Dev Server):
1. Start the Vite server:
   ```bash
   npm run dev
   ```
2. Toggle **Inspection Mode (DevTools)** inside the System Settings panel in the app, or change configuration settings. (The Python engine will automatically map to your local dev server address `http://localhost:5173`).

---

## ⚙️ Configuration File Structure
Configurations are stored in the user's home directory as `~/.netconnect_pro.json`. Sensitive parameters (such as vault and connection passwords) are automatically encrypted on save.

```json
{
  "connections": [
    {
      "id": "reinova",
      "name": "Reinova VPN",
      "host": "vpn.reinova.tech",
      "port": "10443",
      "type": "VPN",
      "protocol": "forticlient",
      "gateway": "vpn.reinova.tech",
      "sso": false,
      "folder": "reinova",
      "connectionCount": 12,
      "minutesConnected": 180
    }
  ],
  "identities": [
    {
      "id": "id-reinova-admin",
      "name": "Reinova Admin Credentials",
      "username": "admin",
      "password": "gAAAAABm..."
    }
  ],
  "settings": {
    "showRdpGroups": true,
    "showVpnGroups": false,
    "showDevTools": false
  }
}
```

---

## 📄 License
This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.
