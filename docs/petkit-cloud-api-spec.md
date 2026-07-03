# PetKit Cloud API — Technical Spec

Reverse-engineered from **`pypetkitapi` v1.27.0** (repo `Jezza34000/py-petkit-api`, PyPI `pypetkitapi`, tag `1.27.0`) and its consumer HA integration **`Jezza34000/homeassistant_petkit`** (which pins `pypetkitapi==1.27.0`). Every endpoint string, header name, hash, and payload key below is quoted verbatim from source; file:line references point at the cloned tag.

> **Which library?** There are two HA PetKit integrations. `RobertD502/home-assistant-petkit` (v0.1.x) uses the older `petkitaio`. The **current, full-featured** one is `Jezza34000/homeassistant_petkit`, backed by `pypetkitapi`. This spec documents `pypetkitapi` (the modern one). `pypetkitapi` targets the **classic PetKit REST API** (regional `api.*.com/latest/` gateways, MD5 password, `X-Session` headers). It does **not** use a `/bff/` signed gateway — see [§11](#11-on-the-bff-gateway).

---

## 1. Base URLs & Region Handling

### Passport (account) server — `const.py:71`
```
PetkitDomain.PASSPORT_PETKIT = "https://passport.petkt.com/"   # note: petkt, no "i"
PetkitDomain.CHINA_SRV       = "https://api.petkit.cn/6/"
```

### Regional device gateways — returned by `v1/regionservers` (`const.py:82`)
```
"https://api.eu-pet.com/latest/"      → Europe
"https://api.petkt.com/latest/"       → International (Americas, global)   # petkt
"https://api.petktasia.com/latest/"   → Asia
"https://api-ru.petkit.cn/latest/"    → Russia
"https://api.petkit.cn/6/"            → China   (NOT listed by regionservers; added manually)
```

### Region resolution flow — `client.py:203 _get_base_url()`
1. Base URL starts at `passport.petkt.com`.
2. If `region ∈ {"china","cn"}` → base URL = `api.petkit.cn/6/`, done (China is never in the regionservers list).
3. Otherwise `GET {passport}/v1/regionservers`, iterate `response["list"]`, match a `RegionInfo` where `server.name.lower()==region` **or** `server.id.lower()==region`; set `base_url = server.gateway`, `region = server.id.lower()`.
4. No match → `PetkitRegionalServerNotFoundError`.

`RegionInfo` shape (`containers.py:11`): `{ "accountType": str, "gateway": str, "id": str (ISO country), "name": str }`. The `v1/regionservers` response is `{"list": [RegionInfo, ...]}`.

Onboarding helper `PetKitClient.fetch_region_servers()` groups countries by gateway into ~5 `RegionServerGroup`s with a `representative_country` you pass back as `region`.

**URL join** (`client.py:1337`): `full_url` bypasses join; otherwise `"/".join(s.strip("/") for s in [base_url, url])`. All endpoint constants are path fragments appended to the (region) base URL.

Defaults (`const.py:5`): `DEFAULT_COUNTRY = "DE"`, `DEFAULT_TZ = "Europe/Berlin"`.

---

## 2. HTTP Headers

Base headers generated once per session (`client.py:1286 _generate_header`, values from `const.py:101 Header`):

| Header | Value |
|---|---|
| `Accept` | `*/*` |
| `Accept-Language` | `en-US;q=1, it-US;q=0.9` |
| `Accept-Encoding` | `gzip, deflate` |
| `Content-Type` | `application/x-www-form-urlencoded` |
| `User-Agent` | `okhttp/3.14.9` |
| `X-Img-Version` | `1` |
| `X-Locale` | `en-US` |
| `X-Client` | `android(16.1;23127PN0CG)`  ← `PLATFORM_TYPE(OS_VERSION;MODEL_NAME)` |
| `X-Hour` | `24` |
| `X-TimezoneId` | the IANA tz string, e.g. `Europe/Berlin` |
| `X-Api-Version` | `13.2.1` |
| `X-Timezone` | UTC offset in **hours as a decimal string**, e.g. `"1.0"` / `"2.0"` / `"-5.0"` |

`X-Timezone` computation (`utils.py:12`): `ZoneInfo(tz).utcoffset().total_seconds()/3600` → `str(...)`. Missing tz → `"0.0"`.

**Per-request auth headers** are merged on top (`client.py:342 get_session_id`):
```
{ "F-Session": <session.id>, "X-Session": <session.id> }
```
(Both carry the same session token.)

Client identity constants (`const.py:91`): `PLATFORM_TYPE="android"`, `OS_VERSION="16.1"`, `MODEL_NAME="23127PN0CG"` (Xiaomi), `SOURCE="app.petkit-android"`, `PHONE_BRAND="Xiaomi"`.

---

## 3. Authentication

### 3.1 Password login — `POST user/login` (`client.py:273`)
Sent to the **resolved region gateway** (after `_get_base_url`), form-urlencoded body:

| key | value |
|---|---|
| `client` | `str(client_nfo)` — a Python-`str(dict)` of the client info (see below) |
| `encrypt` | `"1"` |
| `region` | the region id (lowercased ISO), e.g. `"de"` |
| `username` | email / account |
| `password` | **`md5(password).hexdigest()`** (lowercase hex MD5) — `hashlib.md5(pwd.encode()).hexdigest()` |
| `oldVersion` | `"13.2.1"` (from `LOGIN_DATA`, = `X-Api-Version`) |

`client_nfo` (`const.py:116 CLIENT_NFO` + two injected keys) — serialized with Python `str()` (single quotes!):
```python
{
  "locale": "en-US", "name": "23127PN0CG", "osVersion": "16.1",
  "phoneBrand": "Xiaomi", "platform": "android",
  "source": "app.petkit-android", "version": "13.2.1",
  "timezoneId": "<IANA tz>",        # injected client.py:285
  "timezone":   "<offset hours>",   # injected client.py:286
}
```
> Reimplementation note: the app literally sends `str(dict)` (single-quoted, Python repr), not JSON. Replicate that string form for `client`.

### 3.2 Email-code login (passwordless)
- `GET user/sendcodeforquicklogin?username=<email>` (`client.py:260 request_login_code`, endpoint `GET_LOGIN_CODE`).
- Then `POST user/login` with `validCode=<code>` instead of `password` (`client.py:294`).

### 3.3 Session object — `SessionInfo` (`containers.py:54`)
Login/refresh responses contain a `session` object:
```
{ "id": str, "userId": str, "expiresIn": int, "region": str|null, "createdAt": str }
```
- `session.id` → the `X-Session` / `F-Session` token.
- Expiry check (`client.py:333 validate_session`): parse `createdAt` (`"%Y-%m-%dT%H:%M:%S.%f%z"`); expired when `now - createdAt >= expiresIn` seconds → re-`login()`.

### 3.4 Refresh — `POST user/refreshsession` (`client.py:312`)
Body = `{ "oldVersion": "13.2.1" }`, headers include the current session. Returns a new `session`. (The library mostly re-logins rather than refreshes; both endpoints exist.)

### 3.5 Error decoding — `client.py:1358 _handle_response`
Success envelope: response JSON has a top-level `result` key → returned. Error envelope: top-level `error` key `{ "code": int, "msg": str }`:

| code | meaning |
|---|---|
| `1` | server busy (retried w/ backoff) |
| `5` | **session expired** (msg warns not to reuse your main app account) |
| `122` | authentication failed |
| `125` | unregistered email |
| other | generic `PypetkitError` |

HTTP 502/503/504 → `PetkitServerBusyError` (retried). Non-JSON responses (e.g. m3u8, AES key) are wrapped as `{ "result": <text> }`.

Retry (`client.py:1303`): 5 attempts, exponential backoff 1→16s, on server-busy / connector / OS / disconnect / response / timeout errors.

There is **no nonce, HMAC request signing, or timestamp signature** anywhere. Auth = MD5 password + session token in headers.

---

## 4. Device & Account Discovery

Called by `_get_account_data()` (`client.py:567`).

### 4.1 Families / owned devices — `GET group/family/list` (`FAMILY_LIST`)
Returns a **list** of `AccountData` (`containers.py:242`):
```
{
  "deviceList": [Device...],   // owned devices
  "petList":    [Pet...],
  "userList":   [User...],
  "groupId": int, "name": str, "owner": int, "expired": bool
}
```
`Device` (`containers.py:118`):
```
{ "createdAt": int, "deviceId": int, "deviceName": str, "deviceType": str,  // e.g. "d4", "t4", "ctw3"
  "groupId": int, "type": int, "typeCode": int, "uniqueId": str }
```
`deviceType` (lowercased) is the **routing key** for every device endpoint (`{deviceType}/{endpoint}`).

### 4.2 Shared devices — `POST discovery/device_roster_v2` (`DEVICE_ROSTER`) (`client.py:509`)
Only fetched for groups whose `deviceList` is empty (shared-with-you devices are absent from `family/list`). Body (raw form string):
```
day=<YYYYMMDD>&groupId=<groupId>
```
Response `{ "devices": [ { "type", "id", "deviceTypeAndId", "createdAt", "deviceTypeId", "typeCode" } ] }` → mapped to `Device` (`client.py:544 _parse_shared_device`).

### 4.3 Device model catalog — `GET device/getPetkitDevices` (`GET_DEVICE_INFO`) (`client.py:471`)
Returns groups each `{ "devices": [DeviceModelInfo] }`. `DeviceModelInfo` (`containers.py:104`): `{ "deviceTypeId": int, "typeId": int, "category": str, "labelName": str, "labelUrl": str, "seqId": int, "typeCode": int }`. Matched to a `Device` by `(deviceTypeId==device.type) AND (typeCode==device.type_code)` to fill a human label.

### 4.4 Pets — `GET user/details2` (`DETAILS`) (`client.py:497`)
`response["user"]["dogs"]` → `PetDetails` (both cats & dogs live under `dogs`).

### 4.5 IoT / MQTT (near-real-time push) — optional
- `GET user/iotDeviceInfo_v2` (`IOT_DEVICE_INFO_V2`), fallback `GET user/iotDeviceInfo` (`client.py:349,367`).
- `IotInfo` (`containers.py:70`): `deviceName, deviceSecret, mqttHost, mqttIp, productKey, iotInstanceId, iotPlatform, regionId, standbyMqttHost, standbyMqttIp, ...`.
- v2 may be nested `{ "ali": IotInfo, "petkit": IotInfo }` (`NewIotInfo`) or flat. Preference: `petkit > ali > flat`. Used to subscribe to an MQTT broker for live device events (the HA integration has `iot_mqtt.py`).

Other endpoints defined: `user/unreadStatus` (`UNREAD_STATUS`), `refreshHomeV2` (`REFRESH_HOME_V2`).

---

## 5. Polling Model

`get_devices_data()` (`client.py:646`) builds three task waves per device, then stats:

- **main** (device detail): `POST {deviceType}/{endpoint}` where endpoint = `data_class.get_endpoint(deviceType)` and body = `data_class.query_param(device, entity)`. Auth headers attached. (`client.py:771 _fetch_device_data`).
- **records**: per-type record endpoints (see below).
- **media**: cloud video/highlights for camera models.
- **stats**: litter per-pet stats.

Response unwrapping (`client.py:1410`): the transport strips the `result` envelope, so containers receive the inner object/list. Special cases handled: bare-list feeder records (old Fresh Element), `{"list":[...]}` wrap for T6 `LitterRecord`.

Device→class dispatch (`client.py:678 _prepare_tasks`) keys off the `DEVICES_*` sets in §6.

---

## 6. Device Type Constants (`const.py:27`)

```
FEEDER      = "feeder"      # Fresh Element (original)
FEEDER_MINI = "feedermini" # Fresh Element Mini
D3          = "d3"         # Fresh Element Infinity (weighing, sounds, call pet)
D4          = "d4"         # Fresh Element Solo
D4S         = "d4s"        # Gemini dual-hopper
D4H         = "d4h"        # Solo w/ camera
D4SH        = "d4sh"       # Gemini dual-hopper w/ camera
T3="t3" T4="t4" T5="t5" T6="t6" T7="t7"   # litter boxes (Pura X / Pura MAX / newer)
W4="w4" W5="w5" CTW2="ctw2" CTW3="ctw3"   # water fountains (Eversweet)
K2="k2" K3="k3"                            # purifiers / air (spray/deodorizer)
COZY="cozy"  PET="pet"
```
Grouping sets:
```
DEVICES_LITTER_BOX     = [t3,t4,t5,t6,t7]
LITTER_WITH_CAMERA     = [t5,t6,t7]      LITTER_NO_CAMERA = [t3,t4]
FEEDER_WITH_CAMERA     = [d4h,d4sh]
TEMP_CAMERA_TYPES      = [d4h,d4sh,t5,t6]   # 5-min live open
DEVICES_FEEDER         = [feeder,feedermini,d3,d4,d4s,d4h,d4sh]
DEVICES_WATER_FOUNTAIN = [w4,w5,ctw2,ctw3]
DEVICES_PURIFIER       = [k2,k3]
DUAL_HOPPER_DEVICES    = [d4s,d4sh]      SINGLE_HOPPER_DEVICES = [feeder,feedermini,d3,d4,d4h]
```

---

## 7. Common Command Transport

All control goes through `PetKitClient.send_api_request(device_id, action, setting)` (`client.py:1202`) → looks up `ACTIONS_MAP[action]` (`command.py:264`), computes `url = "{deviceType}/{endpoint}"`, builds a form body via the action's `params(device[, setting])`, `POST`s with auth headers.

Two universal actions (`command.py`):

### 7.1 `DeviceCommand.UPDATE_SETTING` — change a persistent setting
- endpoint: `updateSettings` (`UPDATE_SETTING`); **old** models (`feedermini`, `k3`) use `update` (`UPDATE_SETTING_OLD`) — `command.py:178`.
- body: `{ "id": <deviceId>, "kv": json.dumps(setting) }`.
- `setting` is a dict of setting-key → value, e.g. `{"lightMode": 1}`, `{"manualLock": 0}`, `{"sandType": 2}`, `{"surplusControl":1,"surplusStandard":3}`. Nested keys use dot-paths e.g. `{"settings.lightMode": 1}` (old feeders). Full key catalog in §12.

### 7.2 `DeviceCommand.CONTROL_DEVICE` — transient actions (litter/purifier)
- endpoint: `controlDevice` (`CONTROL_DEVICE`), supported `[k2,k3,t3,t4,t5,t6,t7,cozy]`.
- body: `{ "id": <deviceId>, "kv": json.dumps(command), "type": <first key before "_"> }`.
- `command` is a single-entry dict whose **key is a `DeviceAction`** (`command.py:107`) and **value is an `LBCommand`/mode int**. The key is split on `_` to derive `type`.
  - `DeviceAction`: `START="start_action"`, `STOP="stop_action"`, `CONTINUE="continue_action"`, `END="end_action"`, `MODE="mode_action"`, `POWER="power_action"`.
  - So `{DeviceAction.START: LBCommand.CLEANING}` serializes to `kv='{"start_action": 0}'`, `type="start"`.

### 7.3 `DeviceCommand.OPEN_CAMERA` — `temporary/open/camera` (`TEMP_OPEN_CAMERA`), body `{"deviceId": id}`, types `[d4h,d4sh,t5,t6]` (5-minute live stream open).

---

## 8. Litter Boxes (T3 / T4 / T5 / T6 / T7)

### 8.1 State fetch
| data | endpoint (`get_endpoint`) | body (`query_param`) |
|---|---|---|
| `Litter` detail | `device_detail` (`DEVICE_DETAIL`) | `{"id": deviceId}` |
| `LitterRecord` | T3/T4/T7 → `getDeviceRecord`; T5/T6 → `getDeviceRecordRelease` | NO_CAMERA: `{("day" if T3 else "date"): YYYYMMDD, "deviceId": id}`; WITH_CAMERA: `{"timestamp": epoch, "deviceId": id, "type": typeCode}` |
| `LitterStats` (T3/T4) | `statistic` (`STATISTIC`) | `{"endDate": YYYYMMDD, "startDate": YYYYMMDD, "deviceId": id, "type": "0"}` |
| `PetOutGraph` (T5/T6/T7) | `getPetOutGraph` (`GET_PET_OUT_GRAPH`) | `{"timestamp": epoch, "deviceId": id}` |
| `PackageInfoResult` (**T6 only**) | `packageInfo` (`T6_PACKAGE_INFO`) | `{"deviceId": id}` |
| `PackageListResult` (**T6 only**) | `packageList` (`T6_PACKAGE_LIST`) | `{"deviceId": id, "timestamp": str(epoch), "type": "0"}` |

### 8.2 Key `Litter` state fields (from `StateLitter` unless noted; attr → JSON alias)
- **Box**: `box`, `box_full`→`boxFull`, `box_state`→`boxState`, `box_store_state`→`boxStoreState`.
- **Sand/litter**: `sand_percent`→`sandPercent`, `sand_lack`→`sandLack`, `sand_status`→`sandStatus`, `sand_type`→`sandType`, `sand_weight`→`sandWeight`, `sand_correct`→`sandCorrect`.
- **Liquid/deodorant** (N-series deodorizer): `liquid`, `liquid_empty`→`liquidEmpty`, `liquid_lack`→`liquidLack`, `deodorant_left_days`→`deodorantLeftDays`, `spray_state`→`sprayState`, `spray_left_days`→`sprayLeftDays`, `purification_left_days`→`purificationLeftDays`.
- **Work states** (each a `WorkState` sub-obj `{workMode, workProcess, workReason, safeWarn, stopTime, petInTime}`): `work_state`→`workState`, `light_state`→`lightState`, `refresh_state`→`refreshState`; plus `dump_state`→`dumpState`, `pack_state`→`packState`, `bagging_state`→`baggingState`, `seal_door_state`→`sealDoorState`, `weight_state`→`weightState`.
- **Errors**: `error_code`→`errorCode`, `error_msg`→`errorMsg`, `error_level`→`errorLevel`, `pet_error`→`petError`.
- **Power/wifi**: `battery`, `power`, `low_power`→`lowPower`, `wifi` (`Wifi{ssid,bssid,rsq}`), `ota`, `offline_time`→`offlineTime`, `camera_status`→`cameraStatus`.
- **Usage**: `used_times`→`usedTimes`, `pet_in_time`→`petInTime`, `wander_time`→`wanderTime`, `frequent_restroom`→`frequentRestroom`.
- **T7-only** (`# T7 only`): `sand_tray_*` family (`sandTraySn/Secret/UseCount/StandardCount/StandardDay/InstallTime/LeftDay/State/Tip`), `ph_sand`→`phSand`, `soft_state`→`softState`, `rotate_angle`→`rotateAngle`, `camera_state`→`cameraState`.
- **Top-level consumable counters on `Litter`**: `deodorant_tip`→`deodorantTip`, `purification_tip`→`purificationTip`, `package_total_count`→`packageTotalCount`, `package_used_count`→`packageUsedCount`, `maintenance_time`→`maintenanceTime`, `in_times`→`inTimes`, `last_out_time`→`lastOutTime`, `pet_out_records`→`petOutRecords`. T5/T6 companion: `cloud_product`→`cloudProduct` (Care+), `k3_device`→`k3Device`, `with_k3`→`withK3`.

### 8.3 Litter commands (via `CONTROL_DEVICE`, `kv={<action>: <LBCommand>}`)
`LBCommand` (`command.py:82`): `CLEANING=0`, `DUMPING=1`, `ODOR_REMOVAL=2`, `RESETTING=3`, `LEVELING=4`, `CALIBRATING=5`, `RESET_DEODOR=6`, `LIGHT=7`, `RESET_N50_DEODOR=8`, `MAINTENANCE=9`, `RESET_N60_DEODOR=10`.

Real usage (from HA `button.py`/`light.py`):
| Action | payload `kv` |
|---|---|
| Start clean | `{"start_action": 0}` (`{START: CLEANING}`) |
| Dump litter | `{"start_action": 1}` (`{START: DUMPING}`) |
| Deodorize (T4 spray / T5-T7 fan) | `{"start_action": 2}` (`{START: ODOR_REMOVAL}`) |
| Level litter | `{"start_action": 4}` (`{START: LEVELING}`) |
| Light on / off (T4-K3, T5/T6) | `{"start_action": 7}` / `{"end_action": 7}` |
| Reset N60 deodorizer | `{"start_action": 10}` |
| Start / end maintenance | `{"start_action": 9}` / `{"end_action": 9}` |
| Stop / Continue / Reset current op | `{"stop_action": <current LBCommand>}` / `{"continue_action": <...>}` / `{"end_action": <...>}` (value read from the device's live work state) |
| Power on / off | `{"power_action": 1}` / `{"power_action": 0}` |

**N50 deodorizer reset** is a separate dedicated endpoint (not controlDevice): `LitterCommand.RESET_N50_DEODORIZER` → `POST {deviceType}/deodorantReset` (`DEODORANT_RESET`), body `{"deviceId": id}`, types `[t4,t5,t6]` (`command.py:397`).

### 8.4 Litter settings (via `updateSettings`, `kv={<key>:<val>}`) — highlights
Booleans 0/1 unless noted. `sandType`: 1=Bentonite,2=Tofu,3=Mixed. `autoIntervalMin`: seconds (0,300,600,900,1800,2700,3600,...). Key set incl.: `autoWork, autoSpray, avoidRepeat, autoIntervalMin, fixedTimeClear, deepClean, deepRefresh, deepSpray, sandSaving, kitten, manualLock, lightMode, toiletLight, cameraInward, cameraLight, cameraOff, phDetection, petDetection, disturbMode, garbageNotify, litterFullNotify, lackSandNotify, lackLiquidNotify, deodorantNotify, sandType, ...` (full list §12).

---

## 9. Feeders (Fresh Element / Mini / D3 / D4 / D4S / D4H / D4SH)

### 9.1 State fetch
| data | endpoint | body |
|---|---|---|
| `Feeder` detail | `device_detail` (`DEVICE_DETAIL`) | `{"id": deviceId}` |
| `FeederRecord` | D3→`dailyFeedAndEat`; D4→`feedStatistic`; D4S→`dailyFeeds`; feedermini→`dailyfeeds` (lowercased); else→`getDeviceRecord` | D4: `{"date": YYYYMMDD, "type": typeCode, "deviceId": id}`; else `{"days": YYYYMMDD, "deviceId": id}` |
| `SoundList` (D3/D4H/D4SH) | `soundList` (`SOUND_LIST`) | — |
| `LiveFeed` (camera) | `start/live` (`LIVE`) | `{"definition": 2, "deviceId": id}` |

### 9.2 Key `Feeder` state fields
- Identity: `id, name, sn, mac, btMac, hardware, firmware, firmwareDetails, cloudProduct` (Care+).
- **`state` (`StateFeeder`)**: `food` (single hopper %), `food1`/`food2` (dual hopper, D4S/D4SH), `batteryPower`, `batteryStatus`, `charge`, `desiccantLeftDays`, `desiccantTime`, `cameraStatus`, `conservationStatus`, `errorCode/errorDetail/errorLevel/errorMsg`, `wifi`, and live flags `bowl, door, feeding, eating, ota, overall, pim, runtime, weight`.
- **`state.feed_state` (`FeedState`)**: feed/eat accounting `planAmountTotal(1/2)`, `realAmountTotal(1/2)`, `addAmountTotal(1/2)`, `eatAmountTotal` (D3), `eatCount, eatTimes, feedTimes, times, eatAvg`.
- `manual_feed` (`ManualFeed{amount, amount1, amount2, ...}`), `multi_feed_item` (schedules), `sound_list`, `live_feed`.

### 9.3 Feeder commands (`command.py:289+`)
| Command | endpoint | body |
|---|---|---|
| **Manual feed** (single hopper) | feeder/mini → `save_dailyfeed`; else `saveDailyFeed` | `{"day": YYYYMMDD, "deviceId": id, "name": "", "time": "-1", "amount": <g>}` |
| **Manual feed** (dual, D4S/D4SH) | `saveDailyFeed` | same but `"amount1"` and/or `"amount2"` (NOT `amount`) |
| Cancel manual feed | feeder → `cancel_realtime_feed`; else `cancelRealtimeFeed` | `{"day": YYYYMMDD, "deviceId": id [, "id": manual_feed_id for d4h/d4s/d4sh]}` |
| Food replenished (mark hopper refilled) | `added` (`REPLENISHED_FOOD`) | `{"deviceId": id, "noRemind": "3"}` — D4H/D4S/D4SH |
| Reset desiccant | feeder/mini → `desiccant_reset`; else `desiccantReset` | `{"deviceId": id}` |
| Calibrate (Fresh Element) | `food_reset` (`FRESH_ELEMENT_CALIBRATION`) | `{"deviceId": id, "action": <value>}` — `feeder` only |
| Call pet | `callPet` (`CALL_PET`) | `{"deviceId": id}` — D3 only |
| Play sound | `playSound` (`PLAY_SOUND`) | `{"soundId": <id>, "deviceId": id}` — D3/D4H/D4SH |
| Save feed plan | `saveFeed` (`SAVE_FEED`) | `{"deviceId": id, "feedDailyList": json.dumps(list)}` |
| Suspend / Restore feeding | feeder/mini use `suspend_feed`/`restore_feed`; else `suspendFeed`/`restoreFeed` | `{"deviceId": id}` |
| Remove / Restore a daily feed | `removeDailyFeed` / `restoreDailyFeed` | `{"deviceId": id, "day": YYYYMMDD, "id": <feedId>}` |
| Save repeats | feeder/mini `save_repeats`; else `saveRepeats` | `{"deviceId": id, ...setting}` |

**Valid manual-feed amounts** (`const.py:275`): `D4/D4H`: 10-50 step10; `feedermini`: 0-50 step5; `D3`: 5-200; default (feeder,d4s,d4sh): 1-10.

### 9.4 Feeder settings (`updateSettings`) — highlights
`camera, cameraLight, night` (night vision), `feedSound, feedTone, soundEnable, systemSoundEnable, volume, selectedSound, manualLock` (child lock), `lightMode` (indicator), `microphone, foodWarn, foodNotify, surplusControl(+surplusStandard), eatNotify, feedNotify, moveNotify, petNotify, lowBatteryNotify, desiccantNotify, highlight, timeDisplay, ...`. Detection sensitivity selects (D4H/D4SH): `eatSensitivity, petSensitivity, moveSensitivity` ∈ {1=Low,2=Mid,3=High}.

---

## 10. Water Fountains (Eversweet: W4/W5/CTW2/CTW3) & Purifiers (K2/K3)

### 10.1 Fountain state — `WaterFountain`
- endpoint `get_endpoint` → `deviceData` (`DEVICE_DATA`), body `{"id": deviceId}`. Records: `getWorkRecord` (`GET_WORK_RECORD`), body `{"day": YYYYMMDD, "deviceId": id, "userId": <userId>}` (CTW3).
- Fields: `mode` (top-level), `moduleStatus`, `status{powerStatus, runStatus, suspendStatus, detectStatus, electricStatus}`, water/filter `filterPercent, filterExpectedDays, filterWarning, lackWarning, breakdownWarning, todayCleanWater, expectedCleanWater, todayPumpRunTime`, `electricity{batteryPercent, batteryVoltage, supplyVoltage}`, `lowBattery`, `isNightNoDisturbing`. Settings `SettingsFountain`: `lampRingSwitch, lampRingBrightness, noDisturbingSwitch, disturbConfig, disturbMultiTime, smartWorkingTime, smartSleepTime, batteryWorkingTime, batterySleepTime, lightConfig, lightMultiTime`.

### 10.2 Fountain control = **BLE relay** (NOT direct cloud)
Fountains are controlled by relaying BLE frames through a nearby PetKit relay device. `BluetoothManager` (`bluetooth.py`):

1. **`ble/ownSupportBleDevices`** (`BLE_AS_RELAY`) — POST `params={"groupId": groupId}` → list of `BleRelay`. Empty ⇒ no relay.
2. **`ble/connect`** (`BLE_CONNECT`) — POST base payload; success **only if response == `{"state": 1}`**.
3. **`ble/poll`** (`BLE_POLL`) — POST; poll up to `BLE_CONNECT_ATTEMPT=32` times, sleeping `BLE_POLL_INTERVAL_SECS=4`s; response is a raw `BluetoothState` int (`CONNECTING=0, CONNECTED=1, ERROR=-1, NOT_CONNECTED=2`).
4. **`ble/controlDevice`** (`BLE_CONTROL_DEVICE`) — POST base payload + `{"cmd": <cmd_code>, "data": <encoded>}`; success **only if response == `1`**.
5. **`ble/cancel`** (`BLE_CANCEL`) — POST base payload to close.

**Base BLE payload** (every call): `{"bleId": fountain.id, "type": fountain.device_nfo.type, "mac": fountain.mac}` + session headers.

**Command framing** (`bluetooth.py get_ble_cmd_data` + `const.py`):
```
BLE_START_TRAME = [250, 252, 253]   # 0xFA 0xFC 0xFD
BLE_END_TRAME   = [251]             # 0xFB
cmd_code        = fountain_command[0]
modified        = [cmd[0], cmd[1], <counter>, cmd[2], cmd[3], ...]   # counter inserted at index 2
frame           = BLE_START_TRAME + modified + BLE_END_TRAME
data            = urllib.quote( base64( bytes(frame) ) )             # base64 then URL-encode
```
`<counter>` = `fountain.ble_counter` (sequence). **No CRC / encryption / checksum.**

**Fountain command byte tables** (`command.py:142 FOUNTAIN_COMMAND`, keyed by `FountainAction`):
```
PAUSE        [220,1,3,0,1,0,2]     CONTINUE     [220,1,3,0,1,1,2]
POWER_OFF    [220,1,3,0,0,1,1]     POWER_ON     [220,1,3,0,1,1,1]
MODE_NORMAL  [220,1,3,0,1,1,1]     MODE_SMART   [220,1,3,0,1,2,1]
MODE_STANDARD[220,1,3,0,1,1,1]     MODE_INTERMITTENT [220,1,3,0,1,2,1]
RESET_FILTER [222,1,0,0]
```
(220 = 0xDC control opcode, 222 = 0xDE filter-reset opcode.) `FountainAction` enum also defines Light Low/Medium/High/On/Off and Do-Not-Disturb toggles as string keys (byte tables for some are not populated in this version).

### 10.3 Purifier (K2/K3) — direct cloud control
- `Purifier` endpoint: K3 → `deviceData` (`DEVICE_DATA`); else `device_detail` (`DEVICE_DETAIL`); body `{"id": deviceId}`.
- State `state{mode, power, liquid, leftDay, humidity, temp, refresh, wifi, ota, overall, pim}`, top-level `liquid, liquidLack, lighting, battery, voltage, refreshing, sprayTimes, workTime`. Settings: `autoWork, fixedTimeRefresh, lightMode, lightRange, sound, tempUnit, manualLock, lackNotify, liquidLackSwitch, logNotify`.
- Commands (`CONTROL_DEVICE`, supported k2/k3):
  - Power on/off: `{"power_action": 1}` / `{"power_action": 0}`.
  - Mode: `{"mode_action": <PurMode>}` where `PurMode` (`command.py:98`) `AUTO=0, SILENT=1, STANDARD=2, STRONG=3`.
- `UPDATE_SETTING` for K3 uses `update` (old) not `updateSettings` (`command.py:180`).

---

## 11. On the `/bff/` gateway

`pypetkitapi` 1.27.0 uses the **classic REST API only** — regional `api.*.com/latest/` gateways, `passport.petkt.com`, MD5 password, and `X-Session`/`F-Session` header auth. There is **no** `/bff/` path, no per-request HMAC/nonce/timestamp signature, and no request-body signing anywhere in the source. The only "signing"-like value is the MD5 of the password at login. The `X-Timezone`/`X-TimezoneId`/`X-Api-Version=13.2.1` headers are static per session. If you need the newer bff-signed API, it is **not** what this library targets; reimplement against the classic API described here.

---

## 12. Full `updateSettings` key catalog (observed 0/1 unless noted)

From HA `switch.py`/`select.py`/`number.py` (real payloads). Nested dot-path keys (`settings.lightMode`, `settings.manualLock`, `settings.desiccantNotify`, `settings.feedNotify`, `settings.foodNotify`) are used by **old** feeders (feedermini).

`autoRefresh, autoSpray, autoWork, avoidRepeat, bury, camera, cameraInward, cameraLight, cameraOff, deepClean, deepRefresh, deepSpray, deodorantNotify, desiccantNotify, disturbMode, downpos, eatNotify, feedNotify, feedSound, feedTone, fixedTimeClear, fixedTimeRefresh, fixedTimeSpray, foodNotify, foodWarn, highlight, homeMode, kitten, lackLiquidNotify, lackSandNotify, lightAssist, lightMode, litterFullNotify, logNotify, lowBatteryNotify, manualLock, microphone, moveNotify, night, noSound, petInNotify, petNotify, phDetection, sandSaving, softMode, softModeClean, sound, soundEnable, sprayNotify, surplusControl, systemSoundEnable, timeDisplay, toiletLight, toiletNotify, underweight, voice, workNotify`

Value-typed keys: `shortest`, `stillTime` (minutes*60), `surplus`, `volume`, `weight` (int); `surplusStandard` (1-3), `sandType` (1-3), `eatSensitivity`/`petSensitivity`/`moveSensitivity` (1-3), `autoIntervalMin` (seconds).

Detection/level option maps (HA `const.py`): `SURPLUS_FOOD_LEVEL_OPT {0:Disabled,1:Less,2:Moderate,3:Full}`, `IA_DETECTION_SENSITIVITY_OPT {1:Low,2:Mid,3:High}`, `LITTER_TYPE_OPT {1:Bentonite,2:Tofu,3:Mixed}`, `CLEANING_INTERVAL_OPT {0:Disabled,300,600,900,1800,2700,3600,...}`.

---

## 13. Pet updates
`PetCommand.PET_UPDATE_SETTING` → `POST pet/updatepetprops` (`PET_UPDATE_SETTING`), body `{"petId": id, "kv": json.dumps(setting)}` (e.g. weight). Pet weight/details come from `user/details2`.

---

## 14. Media / live video (camera models)
Endpoints (`const.py:224`): `start/live` (`LIVE`), `getM3u8` (`GET_M3U8`), `cloud/video` (`CLOUD_VIDEO`), `getDownloadM3u8` (`GET_DOWNLOAD_M3U8`), `temporary/open/camera` (`TEMP_OPEN_CAMERA`). `LiveFeed` returns Agora RTC/RTM tokens (`channelId, rtcToken, rtmToken, appRtmUserId, devRtmUserId, uid`). HLS segments are AES-128 encrypted; the library fetches the m3u8, extracts key uri + IV, downloads the AES key, and decrypts (`media.py`, `DownloadDecryptMedia`). Cloud video requires a Care+ subscription (`CloudProduct`).
</content>
</invoke>
