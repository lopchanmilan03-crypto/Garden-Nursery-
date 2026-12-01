/**
 * Bill printer helpers — Web Bluetooth / Web Serial ESC/POS + capability notes.
 * iPhone Safari/PWA: no Web Bluetooth; use system Print or Share.
 */

import {
  kathmanduDate,
  kathmanduTime,
  restaurant,
  type BillBreakdown,
  type PayMethod,
  type PreferredBillPrinter,
} from "@/lib/demo-data";
import { formatNpr } from "@/lib/utils";

export type { PreferredBillPrinter };

export type PrinterCapability = {
  bluetooth: boolean;
  serial: boolean;
  share: boolean;
  /** Honest one-liner for the cashier phone UI */
  platformNote: string;
};

type ReceiptLike = {
  orderId: string;
  table: string | null;
  guest?: string;
  bill: BillBreakdown;
  payMethod?: PayMethod;
  paid: boolean;
  date?: string;
  time?: string;
};

const BLE_SERVICE_UUIDS = [
  "000018f0-0000-1000-8000-00805f9b34fb",
  "0000ff00-0000-1000-8000-00805f9b34fb",
  "0000ffe0-0000-1000-8000-00805f9b34fb",
  "0000fff0-0000-1000-8000-00805f9b34fb",
  "0000ff10-0000-1000-8000-00805f9b34fb",
  "49535343-fe7d-4ae5-8fa9-9fafd205e455",
  "e7810a71-73ae-499d-8c15-faa9aef0c3f2",
];

type BluetoothRemoteGATTCharacteristicLike = {
  properties: {
    write?: boolean;
    writeWithoutResponse?: boolean;
  };
  writeValue: (value: BufferSource) => Promise<void>;
  writeValueWithoutResponse?: (value: BufferSource) => Promise<void>;
};

type BluetoothRemoteGATTServiceLike = {
  getCharacteristics: () => Promise<BluetoothRemoteGATTCharacteristicLike[]>;
};

type BluetoothRemoteGATTServerLike = {
  connected: boolean;
  connect: () => Promise<BluetoothRemoteGATTServerLike>;
  getPrimaryServices: () => Promise<BluetoothRemoteGATTServiceLike[]>;
  disconnect: () => void;
};

type BluetoothDeviceLike = {
  id: string;
  name?: string;
  gatt?: BluetoothRemoteGATTServerLike;
  addEventListener: (type: string, listener: () => void) => void;
};

type BluetoothLike = {
  requestDevice: (options: {
    acceptAllDevices?: boolean;
    filters?: { namePrefix?: string; services?: string[] }[];
    optionalServices?: string[];
  }) => Promise<BluetoothDeviceLike>;
  getDevices?: () => Promise<BluetoothDeviceLike[]>;
};

type SerialPortLike = {
  open: (options: { baudRate: number }) => Promise<void>;
  close: () => Promise<void>;
  readable: ReadableStream<Uint8Array> | null;
  writable: WritableStream<Uint8Array> | null;
};

type SerialLike = {
  requestPort: () => Promise<SerialPortLike>;
  getPorts?: () => Promise<SerialPortLike[]>;
};

let activeBleDevice: BluetoothDeviceLike | null = null;
let activeSerialPort: SerialPortLike | null = null;

function payLabel(method?: PayMethod): string {
  if (!method) return "";
  if (method === "upi") return "UPI";
  return method.charAt(0).toUpperCase() + method.slice(1);
}

function isIos(): boolean {
  if (typeof navigator === "undefined") return false;
  return /iPad|iPhone|iPod/.test(navigator.userAgent);
}

function bluetoothApi(): BluetoothLike | null {
  if (typeof navigator === "undefined") return null;
  const bt = (navigator as Navigator & { bluetooth?: BluetoothLike }).bluetooth;
  return bt ?? null;
}

function serialApi(): SerialLike | null {
  if (typeof navigator === "undefined") return null;
  const serial = (navigator as Navigator & { serial?: SerialLike }).serial;
  return serial ?? null;
}

export function detectPrinterCapability(): PrinterCapability {
  const secure =
    typeof window !== "undefined" &&
    (window.isSecureContext || location.hostname === "localhost");
  const bluetooth = Boolean(secure && bluetoothApi());
  const serial = Boolean(secure && serialApi());
  const share = typeof navigator !== "undefined" && typeof navigator.share === "function";
  const ios = isIos();

  let platformNote: string;
  if (ios) {
    platformNote =
      "iPhone can’t use Web Bluetooth. Use Print (AirPrint / nearby) or Share.";
  } else if (bluetooth && serial) {
    platformNote =
      "Connect a Bluetooth thermal or USB/serial printer, or use system Print.";
  } else if (bluetooth) {
    platformNote =
      "Connect a nearby Bluetooth thermal printer, or use system Print.";
  } else if (serial) {
    platformNote =
      "Connect a USB/serial ESC/POS printer, or use system Print.";
  } else {
    platformNote =
      "This browser can’t talk to Bluetooth printers. Use Print or Share.";
  }

  return { bluetooth, serial, share, platformNote };
}

/** Plain-text receipt (share / clipboard) — no VAT line. */
export function receiptPlainText(data: ReceiptLike): string {
  const date = data.date ?? kathmanduDate();
  const time = data.time ?? kathmanduTime();
  const seat = data.table ?? data.guest ?? "Walk-in";
  const lines = [
    restaurant.name,
    restaurant.address,
    "————————",
    `Table ${seat}`,
    `${date} · ${time}`,
    `Bill ${data.orderId}`,
    "————————",
    ...data.bill.lines.map(
      (l) => `${l.name} ×${l.qty}  ${formatNpr(l.lineTotal)}`,
    ),
    "————————",
  ];
  if (data.bill.discountAmount > 0) {
    lines.push(
      `Discount ${data.bill.discountPct}%  −${formatNpr(data.bill.discountAmount)}`,
    );
  }
  if (data.bill.tip > 0) {
    lines.push(`Tip  ${formatNpr(data.bill.tip)}`);
  }
  lines.push(`TOTAL  ${formatNpr(data.bill.total)}`);
  if (data.paid && data.payMethod) {
    lines.push(`Paid · ${payLabel(data.payMethod)}`);
  } else {
    lines.push("Amount due");
  }
  lines.push("————————", "Thank you · Garden Restaurant");
  return lines.join("\n");
}

function encodeEscPos(text: string): Uint8Array {
  // ESC/POS often expects CP437/ASCII; strip unsupported chars lightly.
  const cleaned = text.replace(/[^\x09\x0a\x0d\x20-\x7e\u20a8]/g, "?");
  const out = new Uint8Array(cleaned.length);
  for (let i = 0; i < cleaned.length; i++) {
    const code = cleaned.charCodeAt(i);
    out[i] = code <= 0x7e ? code : 0x3f;
  }
  return out;
}

function padLine(left: string, right: string, width = 32): string {
  const gap = Math.max(1, width - left.length - right.length);
  return left.slice(0, width - right.length - 1) + " ".repeat(gap) + right;
}

/** Build thermal ESC/POS bytes — 58mm-friendly 32 cols, no VAT. */
export function buildEscPosReceipt(data: ReceiptLike): Uint8Array {
  const date = data.date ?? kathmanduDate();
  const time = data.time ?? kathmanduTime();
  const seat = data.table ?? data.guest ?? "Walk-in";
  const chunks: number[] = [];

  const push = (bytes: number[] | Uint8Array) => {
    for (const b of bytes) chunks.push(b);
  };
  const text = (s: string) => push(encodeEscPos(s));

  // Init + code page
  push([0x1b, 0x40]);
  // Center
  push([0x1b, 0x61, 0x01]);
  push([0x1b, 0x21, 0x08]); // emphasized
  text(`${restaurant.name}\n`);
  push([0x1b, 0x21, 0x00]);
  text(`${restaurant.address}\n`);
  text(`${restaurant.phone}\n`);
  text("--------------------------------\n");
  // Left
  push([0x1b, 0x61, 0x00]);
  text(`Table ${seat}\n`);
  text(`${date} ${time}\n`);
  text(`Bill ${data.orderId}\n`);
  text("--------------------------------\n");
  for (const line of data.bill.lines) {
    text(
      `${padLine(line.name, formatNpr(line.lineTotal))}\n`,
    );
    text(`  ${formatNpr(line.unitPrice)} x ${line.qty}\n`);
  }
  text("--------------------------------\n");
  if (data.bill.discountAmount > 0) {
    text(
      `${padLine(`Disc ${data.bill.discountPct}%`, `-${formatNpr(data.bill.discountAmount)}`)}\n`,
    );
  }
  if (data.bill.tip > 0) {
    text(`${padLine("Tip", formatNpr(data.bill.tip))}\n`);
  }
  push([0x1b, 0x21, 0x08]);
  text(`${padLine("TOTAL", formatNpr(data.bill.total))}\n`);
  push([0x1b, 0x21, 0x00]);
  if (data.paid && data.payMethod) {
    text(`Paid · ${payLabel(data.payMethod)}\n`);
  } else {
    text("Amount due\n");
  }
  push([0x1b, 0x61, 0x01]);
  text("\nThank you for visiting\n\n");
  // Feed + partial cut
  push([0x0a, 0x0a, 0x0a]);
  push([0x1d, 0x56, 0x01]);

  return new Uint8Array(chunks);
}

async function writeChunks(
  write: (chunk: Uint8Array) => Promise<void>,
  data: Uint8Array,
  chunkSize = 180,
) {
  for (let i = 0; i < data.length; i += chunkSize) {
    await write(data.subarray(i, i + chunkSize));
    // Small pause helps flaky BLE printers.
    await new Promise((r) => setTimeout(r, 20));
  }
}

async function findWritableCharacteristic(
  server: BluetoothRemoteGATTServerLike,
): Promise<BluetoothRemoteGATTCharacteristicLike | null> {
  const services = await server.getPrimaryServices();
  for (const service of services) {
    let chars: BluetoothRemoteGATTCharacteristicLike[] = [];
    try {
      chars = await service.getCharacteristics();
    } catch {
      continue;
    }
    const writable = chars.find(
      (c) => c.properties.writeWithoutResponse || c.properties.write,
    );
    if (writable) return writable;
  }
  return null;
}

async function ensureBleConnected(
  device: BluetoothDeviceLike,
): Promise<BluetoothRemoteGATTServerLike> {
  if (!device.gatt) throw new Error("Printer has no Bluetooth GATT.");
  if (device.gatt.connected) return device.gatt;
  return device.gatt.connect();
}

async function sendEscPosOverBle(
  device: BluetoothDeviceLike,
  payload: Uint8Array,
) {
  const server = await ensureBleConnected(device);
  const characteristic = await findWritableCharacteristic(server);
  if (!characteristic) {
    throw new Error("Connected, but no writable printer channel found.");
  }
  await writeChunks(async (chunk) => {
    // Copy into a fresh ArrayBuffer — TS BufferSource / SharedArrayBuffer nuance.
    const copy = new Uint8Array(chunk);
    if (
      characteristic.properties.writeWithoutResponse &&
      characteristic.writeValueWithoutResponse
    ) {
      await characteristic.writeValueWithoutResponse(copy);
    } else {
      await characteristic.writeValue(copy);
    }
  }, payload);
}

async function sendEscPosOverSerial(
  port: SerialPortLike,
  payload: Uint8Array,
) {
  // Re-open if needed
  if (!port.writable) {
    await port.open({ baudRate: 9600 });
  }
  if (!port.writable) throw new Error("Serial port is not writable.");
  const writer = port.writable.getWriter();
  try {
    await writeChunks(async (chunk) => {
      await writer.write(chunk);
    }, payload, 512);
  } finally {
    writer.releaseLock();
  }
}

export async function connectBluetoothPrinter(): Promise<PreferredBillPrinter> {
  const bt = bluetoothApi();
  if (!bt) {
    throw new Error(
      isIos()
        ? "iPhone Safari/PWA can’t connect Bluetooth printers. Use Print or Share."
        : "Web Bluetooth isn’t available in this browser. Try Chrome on Android or desktop.",
    );
  }
  const device = await bt.requestDevice({
    acceptAllDevices: true,
    optionalServices: BLE_SERVICE_UUIDS,
  });
  await ensureBleConnected(device);
  device.addEventListener("gattserverdisconnected", () => {
    if (activeBleDevice?.id === device.id) {
      /* keep preferred; reconnect on next print */
    }
  });
  activeBleDevice = device;
  return {
    id: device.id,
    name: device.name?.trim() || "Bluetooth printer",
    kind: "bluetooth",
  };
}

export async function connectSerialPrinter(): Promise<PreferredBillPrinter> {
  const serial = serialApi();
  if (!serial) {
    throw new Error(
      "Web Serial isn’t available here. Use Chrome/Edge on desktop, or Bluetooth / Print.",
    );
  }
  if (activeSerialPort) {
    try {
      await activeSerialPort.close();
    } catch {
      /* already closed */
    }
    activeSerialPort = null;
  }
  const port = await serial.requestPort();
  await port.open({ baudRate: 9600 });
  activeSerialPort = port;
  return {
    id: "serial-port",
    name: "USB / serial printer",
    kind: "serial",
  };
}

async function reconnectPreferredBluetooth(
  preferred: PreferredBillPrinter,
): Promise<BluetoothDeviceLike | null> {
  if (activeBleDevice?.id === preferred.id) {
    try {
      await ensureBleConnected(activeBleDevice);
      return activeBleDevice;
    } catch {
      activeBleDevice = null;
    }
  }
  const bt = bluetoothApi();
  if (!bt?.getDevices) return null;
  try {
    const devices = await bt.getDevices();
    // Only the saved id — never fall back to an unrelated granted device.
    const hit = devices.find((d) => d.id === preferred.id);
    if (!hit) return null;
    await ensureBleConnected(hit);
    activeBleDevice = hit;
    return hit;
  } catch {
    return null;
  }
}

export type PrintBillResult =
  | { mode: "bluetooth" | "serial"; printerName: string }
  | { mode: "system" };

/**
 * Prefer connected ESC/POS printer; otherwise caller should fall back to window.print.
 */
export async function printBillToPreferred(
  data: ReceiptLike,
  preferred: PreferredBillPrinter | null | undefined,
): Promise<PrintBillResult> {
  const payload = buildEscPosReceipt(data);

  if (preferred?.kind === "bluetooth") {
    let device = activeBleDevice;
    if (!device || device.id !== preferred.id) {
      device = await reconnectPreferredBluetooth(preferred);
    }
    if (!device) {
      throw new Error(
        `Reconnect “${preferred.name}” first (Connect printer), or use Print.`,
      );
    }
    await sendEscPosOverBle(device, payload);
    return { mode: "bluetooth", printerName: preferred.name };
  }

  if (preferred?.kind === "serial") {
    const serial = serialApi();
    let port = activeSerialPort;
    if (!port && serial?.getPorts) {
      const ports = await serial.getPorts();
      // Prefer the single previously granted port only when exactly one exists.
      port = ports.length === 1 ? ports[0] : null;
      if (port && !port.writable) {
        try {
          await port.open({ baudRate: 9600 });
        } catch {
          port = null;
        }
      }
      activeSerialPort = port;
    }
    if (!port) {
      throw new Error(
        "Reconnect the USB printer (Connect printer), or use Print.",
      );
    }
    await sendEscPosOverSerial(port, payload);
    return { mode: "serial", printerName: preferred.name };
  }

  return { mode: "system" };
}

export function clearPrinterPreference(): PreferredBillPrinter | null {
  activeBleDevice = null;
  if (activeSerialPort) {
    void activeSerialPort.close().catch(() => undefined);
    activeSerialPort = null;
  }
  return null;
}
