import os
import subprocess
import sys

def run_cmd(cmd, shell=False):
    print(f"[Build] Running: {' '.join(cmd) if isinstance(cmd, list) else cmd}")
    res = subprocess.run(cmd, shell=shell)
    if res.returncode != 0:
        print(f"[Build] Error: Command failed with exit code {res.returncode}")
        sys.exit(res.returncode)

def main():
    # 1. Compile React Frontend
    print("[Build] Compiling React frontend via Vite...")
    run_cmd(["npm", "run", "build"], shell=True)

    # 2. Check/Create Python Virtual Environment
    venv_dir = "venv_build"
    if not os.path.exists(venv_dir):
        print(f"[Build] Creating fresh virtual environment in '{venv_dir}' to minimize executable size...")
        run_cmd([sys.executable, "-m", "venv", venv_dir])
    
    # 3. Resolve Pip Executable path inside the venv
    if os.name == "nt":
        pip_exe = os.path.join(venv_dir, "Scripts", "pip")
        pyinstaller_exe = os.path.join(venv_dir, "Scripts", "pyinstaller")
    else:
        pip_exe = os.path.join(venv_dir, "bin", "pip")
        pyinstaller_exe = os.path.join(venv_dir, "bin", "pyinstaller")

    # 4. Install only required packages inside the clean venv
    print("[Build] Installing required packaging libraries inside the virtual environment...")
    run_cmd([pip_exe, "install", "--upgrade", "pip"])
    run_cmd([pip_exe, "install", "pywebview", "cryptography", "pyinstaller"])

    # 5. Run PyInstaller
    # IMPORTANT: We include --add-data "dist;dist" to pack compiled HTML/CSS/JS assets inside the binary.
    print("[Build] Packaging application with PyInstaller...")
    pyinstaller_args = [
        pyinstaller_exe,
        "--onefile",
        "--noconsole",
        "--add-data", "dist;dist",
        "--name", "NetConnectPro",
        "main.py"
    ]
    run_cmd(pyinstaller_args)

    print("\n[Build] PACKAGING SUCCESSFUL!")
    print(f"[Build] Your self-contained executable is located at: {os.path.abspath('dist/NetConnectPro.exe')}")
    print("[Build] Size is lightweight because it was packaged in an isolated venv environment.")

if __name__ == "__main__":
    main()
