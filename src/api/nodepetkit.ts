import { PetkitHttp, createFetchHttp, type HttpLike } from '../transport/http.js';
import { PASSPORT_URL, CHINA_GATEWAY, resolveRegion, login } from '../auth/login.js';
import type { PetkitSession } from '../auth/session.js';
import { listDevices } from '../cloud/discovery.js';
import type { PetkitDeviceInfo } from '../cloud/types.js';
import { CloudDeviceGateway } from '../device/gateway.js';
import { BaseDevice } from '../device/base-device.js';
import { deviceTypeForRoster } from '../device/capability.js';
import { FeederDevice } from '../models/feeder/feeder-device.js';
import { LitterDevice } from '../models/litter/litter-device.js';
import { PurifierDevice } from '../models/purifier/purifier-device.js';
import { FountainDevice } from '../models/fountain/fountain-device.js';
import { UnknownDevice } from '../models/unknown/unknown-device.js';
import type { NodepetkitOptions, PetkitCredentials } from './types.js';

export type { NodepetkitOptions, PetkitCredentials } from './types.js';

export interface NodepetkitDeps {
  http?: HttpLike;
}

const DEFAULT_REGION = 'de';
const DEFAULT_TZ = 'Europe/Berlin';

/**
 * Entry point for the PetKit cloud. Authenticate with {@link login}, list devices with
 * {@link discoverDevices}, then materialise typed handles with {@link createDevice}.
 */
export class Nodepetkit {
  private readonly httpLike: HttpLike;
  private readonly timezone: string;
  private gateway: CloudDeviceGateway | null = null;
  private session: PetkitSession | null = null;
  private readonly deviceRegistry = new Map<string, BaseDevice>();

  constructor(
    private readonly creds: PetkitCredentials,
    private readonly opts: NodepetkitOptions = {},
    deps: NodepetkitDeps = {},
  ) {
    this.httpLike = deps.http ?? createFetchHttp();
    this.timezone = opts.timezone ?? DEFAULT_TZ;
  }

  /** Authenticate (or accept a pre-issued token) and bind to the region gateway. */
  async login(): Promise<void> {
    if ('token' in this.creds) {
      const gateway = this.creds.gateway ?? (await this.resolveGatewayForToken());
      this.session = {
        id: this.creds.token,
        userId: '',
        expiresIn: Number.MAX_SAFE_INTEGER,
        createdAt: '',
        region: this.creds.region.toLowerCase(),
        gateway,
      };
    } else {
      const region = this.opts.region ?? DEFAULT_REGION;
      const passport = new PetkitHttp(this.httpLike, {
        baseUrl: PASSPORT_URL,
        timezone: this.timezone,
      });
      const resolved = await resolveRegion(passport, region);
      const gatewayHttp = new PetkitHttp(this.httpLike, {
        baseUrl: resolved.gateway,
        timezone: this.timezone,
      });
      this.session = await login(
        gatewayHttp,
        { username: this.creds.email, password: this.creds.password },
        { region: resolved.region, timezone: this.timezone },
      );
    }
    this.gateway = new CloudDeviceGateway(this.authedHttp());
  }

  /** List devices registered to the account. */
  async discoverDevices(): Promise<PetkitDeviceInfo[]> {
    if (!this.session) throw new Error('call login() first');
    return listDevices(this.authedHttp());
  }

  /** Create a typed device handle and populate it with an initial state poll. */
  async createDevice(info: PetkitDeviceInfo): Promise<BaseDevice> {
    if (!this.gateway) throw new Error('call login() first');
    const dev = this.instantiate(info, this.gateway);
    await dev.refresh();
    this.deviceRegistry.set(info.id, dev);
    return dev;
  }

  /** The active session (token + resolved gateway), or `null` before login. */
  getSession(): Readonly<PetkitSession> | null {
    return this.session;
  }

  private instantiate(info: PetkitDeviceInfo, gateway: CloudDeviceGateway): BaseDevice {
    switch (deviceTypeForRoster(info.deviceType, info.model)) {
      case 'feeder':
        return new FeederDevice(info, gateway);
      case 'litter':
        return new LitterDevice(info, gateway);
      case 'purifier':
        return new PurifierDevice(info, gateway);
      case 'fountain':
        return new FountainDevice(info, gateway);
      default:
        return new UnknownDevice(info, gateway);
    }
  }

  private authedHttp(): PetkitHttp {
    if (!this.session) throw new Error('not authenticated');
    return new PetkitHttp(this.httpLike, {
      baseUrl: this.session.gateway,
      session: this.session.id,
      timezone: this.timezone,
    });
  }

  private async resolveGatewayForToken(): Promise<string> {
    const region = (this.creds as { region: string }).region;
    if (region.toLowerCase() === 'cn' || region.toLowerCase() === 'china') return CHINA_GATEWAY;
    const passport = new PetkitHttp(this.httpLike, {
      baseUrl: PASSPORT_URL,
      timezone: this.timezone,
    });
    return (await resolveRegion(passport, region)).gateway;
  }
}
