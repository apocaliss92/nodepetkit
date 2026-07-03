import type { PetkitHttp } from '../transport/http.js';
import { yyyymmdd } from '../transport/crypto.js';
import type { PetkitDeviceInfo } from './types.js';

interface RawDevice {
  deviceId?: number | string;
  deviceName?: string;
  deviceType?: string;
  groupId?: number | string;
  [k: string]: unknown;
}
interface AccountData {
  deviceList?: RawDevice[];
  groupId?: number | string;
}

function toInfo(d: RawDevice, groupId: string): PetkitDeviceInfo {
  return {
    id: String(d.deviceId ?? ''),
    deviceType: String(d.deviceType ?? '').toLowerCase(),
    model: String(d.deviceType ?? '').toLowerCase(),
    name: String(d.deviceName ?? ''),
    groupId: String(d.groupId ?? groupId ?? ''),
    online: true,
    raw: d,
  };
}

/**
 * List devices registered to the account via `GET group/family/list`. Groups whose
 * `deviceList` is empty are re-checked against `POST discovery/device_roster_v2`
 * (shared-with-you devices are absent from `family/list`).
 */
export async function listDevices(http: PetkitHttp): Promise<PetkitDeviceInfo[]> {
  const res = (await http.call('GET', 'group/family/list')) as AccountData[] | undefined;
  const families = Array.isArray(res) ? res : [];
  const out: PetkitDeviceInfo[] = [];

  for (const fam of families) {
    const groupId = String(fam.groupId ?? '');
    const owned = fam.deviceList ?? [];
    if (owned.length > 0) {
      for (const d of owned) if (d.deviceId != null) out.push(toInfo(d, groupId));
    } else if (groupId) {
      out.push(...(await listSharedDevices(http, groupId)));
    }
  }
  return out;
}

interface RosterDevice {
  id?: number | string;
  type?: string;
  deviceTypeAndId?: string;
  [k: string]: unknown;
}

/** Shared devices for a group via `POST discovery/device_roster_v2`. */
export async function listSharedDevices(
  http: PetkitHttp,
  groupId: string,
): Promise<PetkitDeviceInfo[]> {
  const res = (await http.call('POST', 'discovery/device_roster_v2', {
    form: { day: yyyymmdd(), groupId },
  })) as { devices?: RosterDevice[] } | undefined;
  const devices = res?.devices ?? [];
  return devices
    .filter((d) => d.id != null)
    .map((d) => ({
      id: String(d.id),
      deviceType: String(d.type ?? '').toLowerCase(),
      model: String(d.type ?? '').toLowerCase(),
      name: String(d.deviceTypeAndId ?? d.type ?? ''),
      groupId,
      online: true,
      raw: d,
    }));
}
