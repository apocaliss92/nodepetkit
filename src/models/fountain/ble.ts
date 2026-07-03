// BLE frame encoding for water fountains, from pypetkitapi bluetooth.py + const.py (§10.2).
// Fountains have no direct cloud control: command frames are relayed over BLE through a
// nearby PetKit device. Frames carry NO CRC / checksum / encryption.

const BLE_START_TRAME = [250, 252, 253]; // 0xFA 0xFC 0xFD
const BLE_END_TRAME = [251]; // 0xFB

/** Fountain command byte tables, keyed by action (command.py:142 FOUNTAIN_COMMAND). */
export const FOUNTAIN_COMMAND = {
  PAUSE: [220, 1, 3, 0, 1, 0, 2],
  CONTINUE: [220, 1, 3, 0, 1, 1, 2],
  POWER_OFF: [220, 1, 3, 0, 0, 1, 1],
  POWER_ON: [220, 1, 3, 0, 1, 1, 1],
  MODE_NORMAL: [220, 1, 3, 0, 1, 1, 1],
  MODE_SMART: [220, 1, 3, 0, 1, 2, 1],
  RESET_FILTER: [222, 1, 0, 0],
} as const;

export type FountainAction = keyof typeof FOUNTAIN_COMMAND;

/**
 * Build the `{ cmd, data }` pair for a `ble/controlDevice` call.
 *
 * `cmd` is the command opcode (`command[0]`). `data` is the full frame — start trame,
 * the command bytes with the rolling `counter` inserted at index 2, then the end trame —
 * base64-encoded and URL-encoded.
 */
export function buildBleCommand(
  action: FountainAction,
  counter: number,
): { cmd: number; data: string } {
  const command = FOUNTAIN_COMMAND[action];
  const cmd = command[0];
  const modified = [command[0], command[1], counter, ...command.slice(2)];
  const frame = [...BLE_START_TRAME, ...modified, ...BLE_END_TRAME];
  const b64 = Buffer.from(Uint8Array.from(frame)).toString('base64');
  return { cmd, data: encodeURIComponent(b64) };
}
