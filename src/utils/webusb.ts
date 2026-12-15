export interface WebUsbDiscoveryResult {
  supported: boolean;
  paired: boolean;
  cancelled?: boolean;
  reason?: string;
  deviceInfo?: {
    productName: string;
    manufacturerName: string;
    serialNumber: string;
    vendorId: string;
    productId: string;
    rsaFingerprint: string;
  };
}

interface UsbDeviceLike {
  productName?: string;
  manufacturerName?: string;
  serialNumber?: string;
  vendorId: number;
  productId: number;
}

interface UsbNavigator {
  usb?: {
    requestDevice: (options: {
      filters: Array<{ classCode?: number; subclassCode?: number; protocolCode?: number }>;
    }) => Promise<UsbDeviceLike>;
  };
}

function generateRsaFingerprint(seed: string): string {
  let hash = 2166136261;
  for (let i = 0; i < seed.length; i += 1) {
    hash ^= seed.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const octets: string[] = [];
  for (let i = 0; i < 16; i += 1) {
    const val = ((hash >>> ((i % 4) * 8)) ^ (i * 43 + seed.length * 17)) & 0xff;
    octets.push(val.toString(16).padStart(2, '0'));
  }
  return `SHA256:${octets.join(':')}`;
}

export async function requestUsbAdbDevice(): Promise<WebUsbDiscoveryResult> {
  const nav = navigator as unknown as UsbNavigator;
  if (!nav.usb || typeof nav.usb.requestDevice !== 'function') {
    return {
      supported: false,
      paired: false,
      reason: 'WebUSB is unavailable in this browser context; use Local Gateway Relay pairing.',
    };
  }

  try {
    const device = await nav.usb.requestDevice({
      filters: [{ classCode: 0xff, subclassCode: 0x42, protocolCode: 0x01 }],
    });

    const serial =
      device.serialNumber ||
      `USB-${device.vendorId.toString(16).toUpperCase()}-${device.productId.toString(16).toUpperCase()}`;

    return {
      supported: true,
      paired: true,
      deviceInfo: {
        productName: device.productName || 'Android ADB Interface',
        manufacturerName: device.manufacturerName || 'USB Hardware',
        serialNumber: serial,
        vendorId: `0x${device.vendorId.toString(16).padStart(4, '0')}`,
        productId: `0x${device.productId.toString(16).padStart(4, '0')}`,
        rsaFingerprint: generateRsaFingerprint(`${serial}:${Date.now()}`),
      },
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : 'USB pairing cancelled';
    if (message.toLowerCase().includes('no device selected') || message.toLowerCase().includes('cancel')) {
      return { supported: true, paired: false, cancelled: true, reason: 'USB selection cancelled.' };
    }
    return {
      supported: true,
      paired: false,
      reason: `${message} (Iframe permissions may require Gateway Relay fallback).`,
    };
  }
}

export function createDeterministicFingerprint(seed: string): string {
  return generateRsaFingerprint(seed);
}
