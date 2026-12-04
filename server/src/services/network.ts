import os from "node:os";

export interface LanInterface {
  ip: string;
  name: string;
  /** Adapters a phone on the home Wi-Fi cannot reach (VirtualBox, WSL/Hyper-V, VMware, Docker, VPN). */
  virtual: boolean;
}

const VIRTUAL_ADAPTER = /virtualbox|vmware|vethernet|hyper-v|wsl|docker|vbox|loopback|bluetooth|tailscale|zerotier|hamachi|radmin|vpn/i;

export function getLanInterfaces(): LanInterface[] {
  const interfaces = os.networkInterfaces();
  const result: LanInterface[] = [];

  for (const [name, list] of Object.entries(interfaces)) {
    if (!list) continue;
    for (const iface of list) {
      if (iface.family === "IPv4" && !iface.internal) {
        result.push({ ip: iface.address, name, virtual: VIRTUAL_ADAPTER.test(name) });
      }
    }
  }
  // Real Wi-Fi / Ethernet adapters first so the first QR code is the one a phone can open.
  return result.sort((a, b) => Number(a.virtual) - Number(b.virtual));
}

export function getLanAddresses(): string[] {
  return getLanInterfaces().map((i) => i.ip);
}
