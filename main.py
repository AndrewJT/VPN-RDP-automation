import webview
import json
import os
import subprocess
import sys
import mimetypes
import base64
import ctypes
from ctypes import wintypes
from pathlib import Path

# Fix MIME types for ES6 modules
mimetypes.add_type('application/javascript', '.js')
mimetypes.add_type('application/javascript', '.ts')
mimetypes.add_type('application/javascript', '.tsx')

CONFIG_FILE = Path.home() / ".netconnect_pro.json"

# Windows DPAPI implementation
class DATA_BLOB(ctypes.Structure):
    _fields_ = [("cbData", wintypes.DWORD), ("pbData", ctypes.POINTER(ctypes.c_char))]

def encrypt_password(password: str) -> str:
    """Encrypts a string using Windows DPAPI and base64 encodes it."""
    if not password:
        return ""
    try:
        data = password.encode('utf-8')
        in_blob = DATA_BLOB(len(data), ctypes.cast(ctypes.create_string_buffer(data), ctypes.POINTER(ctypes.c_char)))
        out_blob = DATA_BLOB()
        if ctypes.windll.crypt32.CryptProtectData(ctypes.byref(in_blob), None, None, None, None, 0, ctypes.byref(out_blob)):
            encrypted_data = ctypes.string_at(out_blob.pbData, out_blob.cbData)
            ctypes.windll.kernel32.LocalFree(out_blob.pbData)
            return base64.b64encode(encrypted_data).decode('utf-8')
    except Exception as e:
        print(f"[DPAPI] Encryption failed: {e}")
    return password

def decrypt_password(encrypted_base64: str) -> str:
    """Decrypts a base64 encoded DPAPI encrypted string."""
    if not encrypted_base64:
        return ""
    try:
        encrypted_data = base64.b64decode(encrypted_base64)
        in_blob = DATA_BLOB(len(encrypted_data), ctypes.cast(ctypes.create_string_buffer(encrypted_data), ctypes.POINTER(ctypes.c_char)))
        out_blob = DATA_BLOB()
        if ctypes.windll.crypt32.CryptUnprotectData(ctypes.byref(in_blob), None, None, None, None, 0, ctypes.byref(out_blob)):
            decrypted_data = ctypes.string_at(out_blob.pbData, out_blob.cbData)
            ctypes.windll.kernel32.LocalFree(out_blob.pbData)
            return decrypted_data.decode('utf-8')
    except Exception:
        # Fallback to returning input if decryption fails (e.g. legacy plain text)
        pass
    return encrypted_base64

def encrypt_rdp_password(password: str) -> str:
    """Encrypts a password using DPAPI for use in an .rdp file (password 51:b: format)."""
    if not password:
        return ""
    try:
        # RDP expects the string in UTF-16LE, including a trailing null terminator
        data = (password + "\x00").encode('utf-16-le')
        in_blob = DATA_BLOB(len(data), ctypes.cast(ctypes.create_string_buffer(data), ctypes.POINTER(ctypes.c_char)))
        out_blob = DATA_BLOB()
        if ctypes.windll.crypt32.CryptProtectData(ctypes.byref(in_blob), None, None, None, None, 0, ctypes.byref(out_blob)):
            encrypted_data = ctypes.string_at(out_blob.pbData, out_blob.cbData)
            ctypes.windll.kernel32.LocalFree(out_blob.pbData)
            # Return as uppercase hexadecimal string
            return encrypted_data.hex().upper()
    except Exception as e:
        print(f"[RDP Encrypt] DPAPI failed: {e}")
    return ""


def set_clipboard_text(text):
    """Copies text to the Windows Clipboard safely."""
    try:
        import win32clipboard
        win32clipboard.OpenClipboard()
        win32clipboard.EmptyClipboard()
        win32clipboard.SetClipboardText(text)
        win32clipboard.CloseClipboard()
        print(f"[Clipboard] Successfully copied host: {text}")
    except Exception:
        try:
            # Fallback to powershell clip command
            subprocess.run(["powershell", "-Command", f"Set-Clipboard -Value '{text}'"], capture_output=True, creationflags=0x08000000)
            print(f"[Clipboard] Powershell fallback copied: {text}")
        except Exception as ex:
            print(f"[Clipboard] Copy failed: {ex}")


def launch_gui_clean(exe_path, args=None, cwd=None):
    """Launches a GUI application with clean environment variables (excluding PyInstaller's sys._MEIPASS) and correct CWD."""
    orig_env = dict(os.environ)
    orig_cwd = os.getcwd()
    target_dir = cwd or os.path.dirname(exe_path)
    try:
        # Clean current environment temporarily
        meipass = getattr(sys, '_MEIPASS', None)
        if meipass and 'PATH' in os.environ:
            paths = os.environ['PATH'].split(os.pathsep)
            paths = [p for p in paths if meipass not in p]
            os.environ['PATH'] = os.pathsep.join(paths)
        for var in ['PYTHONPATH', 'PYTHONHOME', 'PYTHONNOUSERSITE', '_MEIPASS2']:
            os.environ.pop(var, None)
        
        # Temporarily change working directory so Windows looks in the app's install directory for its DLL dependencies
        if os.path.exists(target_dir):
            os.chdir(target_dir)

        # Spawn application
        if args:
            # For args, subprocess.Popen with correct CWD and env is more reliable on Windows than startfile
            env = os.environ.copy()
            cmd = [exe_path] + args
            subprocess.Popen(cmd, cwd=target_dir, env=env)
            print(f"[Launcher] Successfully clean-spawned with args: {cmd}")
        else:
            # Spawn via startfile to launch as standard Windows shell process
            os.startfile(exe_path)
            print(f"[Launcher] Successfully clean-startfiled (CWD={target_dir}): {exe_path}")
        return True
    except Exception as e:
        print(f"[Launcher] Clean launch failed: {e}. Trying Popen fallback...")
        try:
            env = os.environ.copy()
            cmd = [exe_path] + (args or [])
            subprocess.Popen(cmd, cwd=target_dir, env=env)
            return True
        except Exception as ex:
            print(f"[Launcher] Fallback failed: {ex}")
    finally:
        # Restore original environment and working directory
        os.environ.clear()
        os.environ.update(orig_env)
        os.chdir(orig_cwd)
    return False


class NetConnectAPI:
    def __init__(self):
        self._window = None
        self.active_processes = {}

    def set_window(self, window):
        self._window = window

    def load_config(self):
        """Loads configuration from user's home directory and decrypts passwords."""
        if os.path.exists(CONFIG_FILE):
            try:
                with open(CONFIG_FILE, 'r', encoding='utf-8') as f:
                    content = f.read()
                    config = json.loads(content)
                    
                    # Decrypt identity vault credentials
                    if "identities" in config:
                        for iden in config["identities"]:
                            if "password" in iden:
                                iden["password"] = decrypt_password(iden["password"])
                                
                    # Decrypt connection profiles credentials
                    if "connections" in config:
                        for conn in config["connections"]:
                            if "password" in conn:
                                conn["password"] = decrypt_password(conn["password"])
                                
                    print(f"[Engine] Config loaded from {CONFIG_FILE}")
                    return json.dumps(config)
            except Exception as e:
                print(f"[Engine] Error loading config: {e}")
                return None
        print(f"[Engine] No config file found at {CONFIG_FILE}")
        return None

    def save_config(self, config_json):
        """Saves current configuration and encrypts password fields."""
        if not config_json or len(config_json) < 10:
            return False
        try:
            config = json.loads(config_json)
            
            # Encrypt identity vault credentials
            if "identities" in config:
                for iden in config["identities"]:
                    if "password" in iden:
                        iden["password"] = encrypt_password(iden["password"])
                        
            # Encrypt connection profiles credentials
            if "connections" in config:
                for conn in config["connections"]:
                    if "password" in conn:
                        conn["password"] = encrypt_password(conn["password"])
                        
            with open(CONFIG_FILE, 'w', encoding='utf-8') as f:
                f.write(json.dumps(config, indent=2))
            return True
        except Exception as e:
            print(f"[Engine] Error saving config: {e}")
            return False

    def export_config_dialog(self, config_json):
        """Native save file dialog for export using non-deprecated API."""
        if not self._window: return False
        try:
            result = self._window.create_file_dialog(webview.FileDialog.SAVE, file_types=('JSON Files (*.json)',), save_filename='netconnect_backup.json')
            if result:
                save_path = result[0] if isinstance(result, (list, tuple)) else result
                with open(save_path, 'w', encoding='utf-8') as f:
                    f.write(config_json)
                print(f"[Engine] Exported successfully to {save_path}")
                return True
        except Exception as e:
            print(f"[Engine] Export failed: {e}")
            return False
        return False

    def import_config_dialog(self):
        """Native open file dialog for import using non-deprecated API."""
        if not self._window: return None
        try:
            result = self._window.create_file_dialog(webview.FileDialog.OPEN, file_types=('JSON Files (*.json)',))
            if result and len(result) > 0:
                with open(result[0], 'r', encoding='utf-8') as f:
                    content = f.read()
                    print(f"[Engine] Imported successfully from {result[0]}")
                    return content
        except Exception as e:
            print(f"[Engine] Import failed: {e}")
            return None
        return None

    def wipe_config(self):
        """Native factory reset - deletes the config file."""
        if os.path.exists(CONFIG_FILE):
            try:
                os.remove(CONFIG_FILE)
                print("[Engine] Config file deleted (Factory Reset)")
                return True
            except Exception as e:
                print(f"[Engine] Wipe failed: {e}")
                return False
        return True

    def check_host_status(self, host, port=None):
        """Checks if a host/port is reachable via TCP or ping."""
        import socket
        if port:
            try:
                port = int(port)
                with socket.create_connection((host, port), timeout=1.0) as s:
                    return True
            except Exception:
                return False
        else:
            try:
                res = subprocess.run(['ping', '-n', '1', '-w', '1000', host], capture_output=True, text=True, check=False)
                return res.returncode == 0
            except Exception:
                return False

    def launch_rdp(self, host, username, password, domain='', port='3389', connection_id='', name=''):
        """Launches Windows MSTSC by generating a temporary RDP file with encrypted credentials."""
        try:
            import tempfile
            import threading
            
            # Clear cached credentials in Windows Credential Manager to prevent username/password conflicts
            try:
                subprocess.run(["cmdkey", f"/delete:TERMSRV/{host}"], capture_output=True, creationflags=0x08000000)
                subprocess.run(["cmdkey", f"/delete:{host}"], capture_output=True, creationflags=0x08000000)
            except Exception as e:
                print(f"[RDP Launcher] Stored credential purge failed: {e}")

            full_address = f"{host}:{port}" if port and port != '3389' else host
            prompt_for_creds = "0" if username else "1"
            
            content = f"""screen mode id:i:2
use multimon:i:0
desktopwidth:i:1920
desktopheight:i:1080
session bpp:i:32
winposstr:s:0,3,0,0,800,600
compression:i:1
keyboardhook:i:2
audiocapturemode:i:0
videoplaybackmode:i:1
connection type:i:7
networkautodetect:i:1
bandwidthautodetect:i:1
displayconnectionbar:i:1
enableworkspacereconnect:i:0
disable wallpaper:i:0
allow font smoothing:i:1
allow desktop composition:i:1
disable full window drag:i:0
disable menu anims:i:0
disable themes:i:0
disable cursor setting:i:0
bitmapcachepersistenable:i:1
full address:s:{full_address}
audiomode:i:0
redirectprinters:i:1
redirectcomports:i:0
redirectsmartcards:i:1
redirectclipboard:i:1
redirectposdevices:i:0
autoreconnection enabled:i:1
authentication level:i:2
negotiate security layer:i:1
remoteapplicationmode:i:0
alternate shell:s:
shell working directory:s:
gatewayhostname:s:
gatewayusagemethod:i:4
gatewaycredentialssource:i:4
gatewayprofileusagemethod:i:0
promptcredentialonce:i:1
use redirection server name:i:0
rdgiskdcproxy:i:0
kdcproxyname:s:
"""
            if username:
                content += f"username:s:{username}\n"
            if domain:
                content += f"domain:s:{domain}\n"
            
            # Encrypted RDP Password (if provided)
            if password:
                enc_hex = encrypt_rdp_password(password)
                if enc_hex:
                    content += f"password 51:b:{enc_hex}\n"

            # Create a temporary file
            with tempfile.NamedTemporaryFile(suffix=".rdp", delete=False, mode="w", encoding="utf-8") as temp_f:
                temp_f.write(content)
                temp_path = temp_f.name

            # Spawn MSTSC with the temporary file
            proc = subprocess.Popen(['mstsc', temp_path])
            if connection_id:
                self.active_processes[connection_id] = proc
            
            # Delete the temp file (runs after wrapper exits)
            def monitor_rdp_and_cleanup(p):
                try:
                    p.wait()
                except Exception as ex:
                    print(f"[RDP Launcher] Process monitor failed: {ex}")
                
                # Cleanup temp file
                try:
                    import time
                    time.sleep(5)
                    if os.path.exists(temp_path):
                        os.remove(temp_path)
                except Exception as ex:
                    print(f"[RDP Launcher] Temp cleanup failed: {ex}")

            # Monitor actual RDP window existence by title in background to handle detached processes
            def monitor_rdp_window(cid, target_host, target_name, win):
                import time
                
                # 1. Wait for window to appear (up to 60 seconds)
                window_detected = False
                for _ in range(30):  # 30 * 2s = 60s
                    time.sleep(2)
                    ps_cmd = f'@(Get-Process mstsc -ErrorAction SilentlyContinue | Where-Object {{ $_.MainWindowTitle -like "*{target_host}*" -or $_.MainWindowTitle -like "*{target_name}*" -or $_.MainWindowTitle -like "*Remote Desktop Connection*" }}).Count'
                    try:
                        res = subprocess.run(["powershell", "-Command", ps_cmd], capture_output=True, text=True, creationflags=0x08000000)
                        count = int(res.stdout.strip() or "0")
                        if count > 0:
                            window_detected = True
                            print(f"[RDP Monitor] RDP Window detected for connection {cid}.")
                            break
                    except Exception as ex:
                        print(f"[RDP Monitor] Appearance check error: {ex}")
                
                if not window_detected:
                    print(f"[RDP Monitor] RDP window for connection {cid} did not appear within 60 seconds. Exiting monitor.")
                    # Fallback reset in case it failed
                    if win:
                        js_code = f"window.dispatchEvent(new CustomEvent('session-closed', {{ detail: {{ id: '{cid}' }} }}));"
                        win.evaluate_js(js_code)
                    return

                # 2. Once appeared, monitor for closure
                while True:
                    time.sleep(6)  # Check every 6 seconds
                    ps_cmd = f'@(Get-Process mstsc -ErrorAction SilentlyContinue | Where-Object {{ $_.MainWindowTitle -like "*{target_host}*" -or $_.MainWindowTitle -like "*{target_name}*" -or $_.MainWindowTitle -like "*Remote Desktop Connection*" }}).Count'
                    try:
                        res = subprocess.run(["powershell", "-Command", ps_cmd], capture_output=True, text=True, creationflags=0x08000000)
                        count = int(res.stdout.strip() or "0")
                        if count == 0:
                            print(f"[RDP Monitor] RDP Window closed for connection {cid}.")
                            if win:
                                js_code = f"window.dispatchEvent(new CustomEvent('session-closed', {{ detail: {{ id: '{cid}' }} }}));"
                                win.evaluate_js(js_code)
                            break
                    except Exception as ex:
                        print(f"[RDP Monitor] Window check error: {ex}")

            threading.Thread(target=monitor_rdp_and_cleanup, args=(proc,), daemon=True).start()
            threading.Thread(target=monitor_rdp_window, args=(connection_id, host, name, self._window), daemon=True).start()
            return True
            
        except Exception as e:
            print(f"[Engine] Native RDP Error: {e}")
            try:
                subprocess.Popen(['mstsc', f'/v:{host}'])
            except:
                pass
            return False

    def close_rdp(self, connection_id, host='', name=''):
        """Terminates the MSTSC process corresponding to this connection by window title or process tracking."""
        try:
            # 1. Try stopping the tracked process object
            if connection_id in self.active_processes:
                proc = self.active_processes.get(connection_id)
                if proc:
                    try:
                        proc.terminate()
                        proc.kill()
                    except:
                        pass
                    del self.active_processes[connection_id]

            # 2. Kill by window title (using host or name) to handle detached mstsc processes
            targets = []
            if host:
                targets.append(host)
            if name:
                targets.append(name)

            for target in targets:
                # Build powershell command to find and kill mstsc by window title
                ps_cmd = f'Get-Process mstsc -ErrorAction SilentlyContinue | Where-Object {{ $_.MainWindowTitle -like "*{target}*" }} | Stop-Process -Force'
                subprocess.run(["powershell", "-Command", ps_cmd], capture_output=True)
                
            return True
        except Exception as e:
            print(f"[Engine] Close RDP failed: {e}")
        return False

    def export_rdp_file(self, host, username, password, domain='', port='3389', name='connection'):
        """Generates an RDP file with encrypted credentials and prompts user to save it."""
        if not self._window: return False
        try:
            result = self._window.create_file_dialog(
                webview.FileDialog.SAVE, 
                file_types=('Remote Desktop Files (*.rdp)',), 
                save_filename=f'{name}.rdp'
            )
            if result:
                save_path = result[0] if isinstance(result, (list, tuple)) else result
                
                full_address = f"{host}:{port}" if port and port != '3389' else host
                prompt_for_creds = "0" if username else "1"
                
                content = f"""screen mode id:i:2
use multimon:i:0
desktopwidth:i:1920
desktopheight:i:1080
session bpp:i:32
winposstr:s:0,3,0,0,800,600
full address:s:{full_address}
compression:i:1
keyboardhook:i:2
audiocapturemode:i:0
videoplaybackmode:i:1
connection type:i:7
displayconnectionbar:i:1
username:s:{domain + '\\' + username if domain else username}
shell working directory:s:
disable wallpaper:i:1
disable full window drag:i:1
disable menu anims:i:1
disable themes:i:0
disable cursor setting:i:0
bitmapcachepersistenable:i:1
audiomode:i:0
redirectprinters:i:1
redirectcomports:i:0
redirectsmartcards:i:1
redirectclipboard:i:1
redirectposdevices:i:0
autoreconnection enabled:i:1
authentication level:i:2
prompt for credentials:i:{prompt_for_creds}
negotiate security layer:i:1
remoteapplicationmode:i:0
alternate shell:s:
shell working directory:s:
gatewayhostname:s:
gatewayusagemethod:i:4
gatewaycredentialssource:i:4
gatewayprofileusagemethod:i:0
promptcredentialonce:i:1
use redirection server name:i:0
rdgiskdcproxy:i:0
kdcproxyname:s:
"""
                if password:
                    enc_hex = encrypt_rdp_password(password)
                    if enc_hex:
                        content += f"password 51:b:{enc_hex}\n"
                
                with open(save_path, 'w', encoding='utf-8') as f:
                    f.write(content)
                
                print(f"[Engine] Exported RDP file to {save_path}")
                return True
        except Exception as e:
            print(f"[Engine] Export RDP failed: {e}")
        return False


    def toggle_vpn(self, protocol, host, username='', password='', disconnect=False, sso=False, gateway='', port='', name=''):
        """Orchestrates different VPN client binaries based on protocol."""
        try:
            action = "disconnect" if disconnect else "connect"
            print(f"[Engine] Toggling {protocol} for {host} (Action: {action}, SSO: {sso}, Gateway: {gateway}, Port: {port}, Name: {name})")
            
            if protocol == "FortiClient":
                # 1. Check for FortiVPN.exe first (modern command-line client)
                vpn_paths = [
                    r"C:\Program Files\Fortinet\FortiClient\FortiVPN.exe",
                    r"C:\Program Files (x86)\Fortinet\FortiClient\FortiVPN.exe"
                ]
                forti_vpn = next((p for p in vpn_paths if os.path.exists(p)), None)
                
                # Verify if this version of FortiVPN actually supports command-line mode
                supports_cli = False
                if forti_vpn:
                    try:
                        res = subprocess.run([forti_vpn, "--cli", "--list"], capture_output=True, text=True, timeout=1.0)
                        # If option 'cli' is not recognized, it will print an error containing the text
                        supports_cli = "Option 'cli' does not exist" not in res.stderr and "Option 'cli' does not exist" not in res.stdout
                    except Exception:
                        pass

                if forti_vpn and supports_cli and not sso:
                    tunnel_name = name or host
                    if disconnect:
                        cmd = [forti_vpn, "--cli", "--disconnect", "--tunnel", tunnel_name]
                        subprocess.Popen(cmd, cwd=os.path.dirname(forti_vpn))
                    else:
                        cmd = [forti_vpn, "--cli", "--connect", "--tunnel", tunnel_name]
                        if username:
                            cmd.extend(["--username", username])
                        if password:
                            cmd.extend(["--password", password])
                        subprocess.Popen(cmd, cwd=os.path.dirname(forti_vpn))
                    return {"success": True}
                
                # 2. Fall back to FortiSSLVPNcli.exe (legacy/tools standalone command-line client)
                cli_paths = [
                    r"C:\Program Files\Fortinet\FortiClient\FortiSSLVPNcli.exe",
                    r"C:\Program Files (x86)\Fortinet\FortiClient\FortiSSLVPNcli.exe",
                    r"C:\Program Files (x86)\Fortinet\FortiSSLVPN Client\FortiSSLVPNcli.exe",
                    r"C:\Program Files\Fortinet\FortiSSLVPN Client\FortiSSLVPNcli.exe",
                    r"C:\Program Files\Fortinet\FortiClient\VPNClient\FortiSSLVPNcli.exe",
                    r"C:\Program Files (x86)\Fortinet\FortiClient\VPNClient\FortiSSLVPNcli.exe"
                ]
                exe = next((p for p in cli_paths if os.path.exists(p)), None)
                target = gateway or host
                if port:
                    target = f"{target}:{port}"
                if exe and not sso:
                    if disconnect:
                        subprocess.Popen([exe, "disconnect"], cwd=os.path.dirname(exe))
                    else:
                        cmd = [exe, "connect", "-h", target]
                        if username:
                            user_pass = f"{username}:{password}" if password else username
                            cmd.extend(["-u", user_pass])
                        subprocess.Popen(cmd, cwd=os.path.dirname(exe), creationflags=0x08000000)
                    return {"success": True}
                
                # 3. Fall back to opening the full GUI Client (using launch_gui_clean to bypass PyInstaller DLL environment hijack crashes)
                gui = r"C:\Program Files\Fortinet\FortiClient\FortiClient.exe"
                if os.path.exists(gui):
                    if launch_gui_clean(gui):
                        return {"success": True}

                return {"success": False, "error": "FortiClient application not found. Please install FortiClient or FortiClient SSL VPN Client to connect."}

            elif protocol == "OpenVPN":
                exe = r"C:\Program Files\OpenVPN\bin\openvpn-gui.exe"
                if os.path.exists(exe):
                    cmd_action = "disconnect_all" if disconnect else "connect"
                    if launch_gui_clean(exe):
                        return {"success": True}
                return {"success": False, "error": "OpenVPN GUI client not found. Please install OpenVPN to connect."}

            elif protocol == "GlobalProtect":
                cli_paths = [
                    r"C:\Program Files\Palo Alto Networks\GlobalProtect\GlobalProtect.exe",
                    r"C:\Program Files\Palo Alto Networks\GlobalProtect\PanGPA.exe"
                ]
                cli_exe = next((p for p in cli_paths if os.path.exists(p)), None)
                target = gateway or host
                if cli_exe and not sso:
                    if disconnect:
                        subprocess.Popen([cli_exe, "--disconnect"], creationflags=0x08000000)
                    else:
                        subprocess.Popen([cli_exe, "--connect", "--portal", target], creationflags=0x08000000)
                    return {"success": True}
                gui_paths = [
                    r"C:\Program Files\Palo Alto Networks\GlobalProtect\GlobalProtect.exe",
                    r"C:\Program Files\Palo Alto Networks\GlobalProtect\PanGPA.exe"
                ]
                gui = next((p for p in gui_paths if os.path.exists(p)), None)
                if gui:
                    if launch_gui_clean(gui):
                        return {"success": True}
                return {"success": False, "error": "Palo Alto Networks GlobalProtect client not found. Please install GlobalProtect to connect."}

            elif protocol == "AnyConnect":
                cli_paths = [
                    r"C:\Program Files\Cisco\Cisco Secure Client\vpncli.exe",
                    r"C:\Program Files\Cisco\Cisco Secure Client\vpn.exe",
                    r"C:\Program Files (x86)\Cisco\Cisco Secure Client\vpncli.exe",
                    r"C:\Program Files (x86)\Cisco\Cisco Secure Client\vpn.exe",
                    r"C:\Program Files\Cisco\Cisco AnyConnect Secure Mobility Client\vpncli.exe",
                    r"C:\Program Files\Cisco\Cisco AnyConnect Secure Mobility Client\vpn.exe",
                    r"C:\Program Files (x86)\Cisco\Cisco AnyConnect Secure Mobility Client\vpn.exe"
                ]
                cli_exe = next((p for p in cli_paths if os.path.exists(p)), None)
                
                if disconnect:
                    if cli_exe:
                        subprocess.Popen([cli_exe, "disconnect"], creationflags=0x08000000)
                    try:
                        subprocess.run(["taskkill", "/f", "/im", "openconnect.exe"], capture_output=True, creationflags=0x08000000)
                    except:
                        pass
                    return {"success": True}
                else:
                    # Copy host to clipboard to make manual entry inside GUI extremely fast & easy
                    set_clipboard_text(host)
                    
                    exe_paths = [
                        r"C:\Program Files\Cisco\Cisco Secure Client\UI\csc_ui.exe",
                        r"C:\Program Files\Cisco\Cisco Secure Client\vpnui.exe",
                        r"C:\Program Files (x86)\Cisco\Cisco AnyConnect Secure Mobility Client\vpnui.exe",
                        r"C:\Program Files (x86)\Cisco\Cisco Secure Client\UI\csc_ui.exe",
                        r"C:\Program Files (x86)\Cisco\Cisco Secure Client\vpnui.exe",
                        r"C:\Program Files\OpenConnect-GUI\openconnect-gui.exe",
                        r"C:\Program Files (x86)\OpenConnect-GUI\openconnect-gui.exe"
                    ]
                    exe = next((p for p in exe_paths if os.path.exists(p)), None)
                    if exe:
                        if launch_gui_clean(exe):
                            return {"success": True}
                    return {"success": False, "error": "Cisco AnyConnect / Secure Client not found. Please install the Cisco Secure Client to connect."}

            elif protocol == "Citrix":
                exe = r"C:\Program Files (x86)\Citrix\ICA Client\SelfServicePlugin\SelfService.exe"
                if os.path.exists(exe):
                    args = ["-init", "-createprovider", name or "CitrixStore", host]
                    if launch_gui_clean(exe, args=args):
                        return {"success": True}
                return {"success": False, "error": "Citrix Workspace app not found. Please install Citrix Receiver / Workspace to connect."}

            elif protocol == "Parallels":
                exe = r"C:\Program Files (x86)\Parallels\Parallels Access\prl_client_app.exe"
                if os.path.exists(exe):
                    if launch_gui_clean(exe):
                        return {"success": True}
                return {"success": False, "error": "Parallels Access client not found. Please install Parallels to connect."}

            elif protocol == "ZyXEL":
                exe_paths = [
                    r"C:\Program Files (x86)\ZyXEL\ZyWALL SecuExtender\SecuExtender.exe",
                    r"C:\Program Files\ZyXEL\ZyWALL SecuExtender\SecuExtender.exe",
                    r"C:\Program Files (x86)\ZyWALL SecuExtender\SecuExtender.exe",
                    r"C:\Program Files\ZyWALL SecuExtender\SecuExtender.exe",
                    r"C:\Program Files (x86)\ZyXEL\SecuExtender\SecuExtender.exe",
                    r"C:\Program Files\ZyXEL\SecuExtender\SecuExtender.exe",
                    r"C:\Program Files\ZyXEL\SecuExtender\SecuExtenderHelper.exe",
                    r"C:\Program Files (x86)\ZyXEL\SecuExtender\SecuExtenderHelper.exe"
                ]
                
                # Dynamic filesystem lookup to scan for ZyXEL / ZyWALL installations recursively
                possible_dirs = [r"C:\Program Files", r"C:\Program Files (x86)"]
                for p_dir in possible_dirs:
                    if os.path.exists(p_dir):
                        try:
                            for sub in os.listdir(p_dir):
                                sub_lower = sub.lower()
                                if "zyxel" in sub_lower or "zywall" in sub_lower or "secuextender" in sub_lower:
                                    full_sub = os.path.join(p_dir, sub)
                                    if os.path.isdir(full_sub):
                                        for root, dirs, files in os.walk(full_sub):
                                            for f in files:
                                                if f.lower() in ["secuextender.exe", "secuextenderhelper.exe"]:
                                                    exe_paths.append(os.path.join(root, f))
                        except Exception:
                            pass

                # De-duplicate paths and preserve order
                unique_paths = []
                for p in exe_paths:
                    if p not in unique_paths and os.path.exists(p):
                        unique_paths.append(p)

                exe = unique_paths[0] if unique_paths else None
                if exe:
                    if launch_gui_clean(exe):
                        return {"success": True}
                return {"success": False, "error": "ZyWALL / ZyXEL SecuExtender client not found. Please verify your SecuExtender installation paths."}

            return {"success": False, "error": f"Unsupported or unconfigured protocol: {protocol}."}
        except Exception as e:
            print(f"[Engine] VPN Native Error: {e}")
            return {"success": False, "error": f"Internal system error during connection attempt: {str(e)}"}

def start_app():
    api = NetConnectAPI()
    template_dir = getattr(sys, '_MEIPASS', os.path.dirname(os.path.abspath(__file__)))
    
    # Check if running in development mode (e.g. main.py --dev)
    dev_mode = "--dev" in sys.argv
    
    if dev_mode:
        index_path = "http://localhost:3000"
        print("[Engine] Running in dev mode, pointing to Vite dev server: http://localhost:3000")
    else:
        # Change working directory to template_dir so relative paths resolve correctly
        os.chdir(template_dir)
        # Check if dist/index.html exists (Vite build output)
        if os.path.exists(os.path.join(template_dir, 'dist', 'index.html')):
            index_path = 'dist/index.html'
            print("[Engine] Running in production mode, loading built files from local server: dist/index.html")
        else:
            index_path = 'index.html'
            print("[Engine] Running in fallback mode, loading raw: index.html")

    # Load initial config to check for devtools flag
    show_debug = False
    if os.path.exists(CONFIG_FILE):
        try:
            with open(CONFIG_FILE, 'r', encoding='utf-8') as f:
                cfg = json.loads(f.read())
                show_debug = cfg.get('showDevTools', False)
        except:
            pass

    window = webview.create_window(
        'NetConnect Pro Console',
        url=index_path,
        js_api=api,
        width=1280,
        height=900,
        background_color='#020617',
        resizable=True
    )
    
    api.set_window(window)
    webview.start(debug=show_debug, gui='edgechromium', http_server=True)

if __name__ == '__main__':
    start_app()
