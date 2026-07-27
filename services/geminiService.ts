import { GoogleGenAI } from "@google/genai";
import { Connection } from "../types.ts";

// Initialize lazily to prevent crashing the entire application at startup if API key is missing
let aiInstance: GoogleGenAI | null = null;

const getAIInstance = (): GoogleGenAI | null => {
  if (aiInstance) return aiInstance;
  
  // Try to read from process.env (Vite compile-time replacement) or window global override
  const apiKey = process.env.API_KEY || (window as any).GEMINI_API_KEY || "";
  
  if (!apiKey) {
    console.warn("[Gemini] API Key is missing. AI Troubleshooting is disabled.");
    return null;
  }
  
  try {
    aiInstance = new GoogleGenAI({ apiKey });
    return aiInstance;
  } catch (error) {
    console.error("[Gemini] Failed to initialize GoogleGenAI client:", error);
    return null;
  }
};

export const getSmartConfigHelp = async (connection: Connection) => {
  const client = getAIInstance();
  if (!client) {
    return "AI Troubleshoot is currently unavailable because no Gemini API Key is configured.\n\nTo enable this feature, set the GEMINI_API_KEY environment variable when building the application.";
  }

  const prompt = `Provide a professional connection advice or troubleshooting checklist for a ${connection.type} connection. 
  Target: ${connection.host}
  Protocol/Details: ${connection.protocol || 'Default RDP'}
  Return the advice as a structured list of 3-4 key points.`;

  try {
    const response = await client.models.generateContent({
      model: 'gemini-3-flash-preview',
      contents: prompt,
      config: {
        thinkingConfig: { thinkingBudget: 0 }
      }
    });
    return response.text;
  } catch (error) {
    console.error("Gemini Error:", error);
    return "Error retrieving AI assistance from Gemini.";
  }
};

// Generates RDP file configuration
export const generateRdpFile = (connection: Connection) => {
  const port = connection.port || '3389';
  const fullAddress = port !== '3389' ? `${connection.host}:${port}` : connection.host;
  const username = connection.username || '';
  const domain = connection.domain || '';
  const promptForCreds = (!username).toString().toLowerCase();

  const content = `
screen mode id:i:2
use multimon:i:0
desktopwidth:i:1920
desktopheight:i:1080
session bpp:i:32
winposstr:s:0,3,0,0,800,600
full address:s:${fullAddress}
compression:i:1
keyboardhook:i:2
audiocapturemode:i:0
videoplaybackmode:i:1
connection type:i:7
displayconnectionbar:i:1
username:s:${domain ? `${domain}\\${username}` : username}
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
prompt for credentials:i:${promptForCreds}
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
  `.trim();
  
  const blob = new Blob([content], { type: 'application/rdp' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${connection.name || 'connection'}.rdp`;
  a.click();
  URL.revokeObjectURL(url);
};
