# FrostX firmware

`frostx_node/frostx_node.ino` is an ESP32 sketch derived from the original
prototype `prj.ino`. **The original file is untouched** — it stays as the
record of the first working version.

## Wiring (unchanged from the prototype)

| Part | ESP32 pin | Note |
| --- | --- | --- |
| DS18B20 data | GPIO 4 | 4.7 kΩ pull-up from data to 3V3 |
| LED green | GPIO 16 | clear band, above 7 °C |
| LED amber | GPIO 17 | warning band, 3–7 °C |
| LED red | GPIO 18 | frost band, below 3 °C |
| Buzzer | GPIO 21 | sounds only during a frost event |
| Relay — pump | GPIO 22 | active LOW (LOW = on) |
| Relay — fan | GPIO 23 | active LOW (LOW = on) |

Humidity sensor (needed for a real dew point, and therefore for the forecast):
SHT31 on I²C. `USE_SHT31` is `1` by default; use GPIO 25/26 for SDA/SCL — the
buzzer keeps GPIO 21. Set it to `0` only if the sensor is absent, in which case
the node publishes no dew point and no forecast rather than an assumed one.

## Libraries

Arduino Library Manager: **OneWire**, **DallasTemperature**. Add
**Adafruit SHT31 Library** for the default build (`USE_SHT31 1`).

## Configure and flash

1. Create `secrets.h` next to the sketch (git-ignored) with your own
   `WIFI_SSID`, `WIFI_PASSWORD` and `CONTROL_KEY`. Without the file the sketch
   still compiles, but it joins no network and refuses every command.
2. Board: *ESP32 Dev Module*. Upload.
3. Open the Serial Monitor at **115200**. You should see one JSON object per
   second.

The node sets its clock from `pool.ntp.org` over the same Wi-Fi. Without
internet it still protects locally, but `ts` is `0` (the app then uses receipt
time) and the sunset forecast stays `null` until a clock and a measured dew
point are available.

## Endpoints

| Route | Purpose |
| --- | --- |
| `GET /api/state` | one JSON telemetry object (this is what the app polls) |
| `GET /api/stream` | the same object as a single SSE frame, then closes |
| `POST /api/control?cmd=fan&on=1` | switch the fan relay |
| `POST /api/control?cmd=pump&on=0` | switch the pump relay |
| `POST /api/control?cmd=mode&auto=1` | back to automatic protection |
| `POST /api/control?cmd=mode&auto=0` | hand the relays to the operator |
| `GET /` | a small status page for a phone on the same network |

`/api/control?cmd=pump&on=0` answers **409** while a frost event is active.
That rule is deliberate: stopping the sprinkler mid-frost cools the tissue
faster than it protects it, so the node refuses.

### Controlling the node needs the key

`/api/control` drives mains equipment, so it is authorised with `CONTROL_KEY`
from the sketch. Send it as the `X-FrostX-Key` header on a **POST**: the key is
never accepted from the URL, so it cannot end up in a log or a `Referer`, and a
bare `GET` from another page can no longer toggle a relay.

```bash
curl -X POST -H "X-FrostX-Key: $KEY" "http://frostx.local/api/control?cmd=pump&on=1"
curl -X POST -H "X-FrostX-Key: $KEY" "http://frostx.local/api/control?cmd=mode&auto=0"
```

| Situation | Answer |
| --- | --- |
| `CONTROL_KEY` still `<your-control-key>` | **503** `control-disabled` — the node stays read-only |
| missing or wrong key | **401** `unauthorized` |
| anything other than POST | **405** `method-not-allowed` |

Control answers carry no `Access-Control-Allow-Origin`, so another origin
cannot drive the board even if it learned the key. Reads (`/api/state`,
`/api/stream`) still allow `*` so a phone on the same network can watch the
node; they expose sensor readings only. Keep the key out of a public
repository — put it in a `secrets.h` that is git-ignored once you flash a real
board.

## Auto and manual mode

`autoMode` is **on by default**: the node reads the probe and switches both
relays itself — pump and fan on below 3.0 °C, off again above 4.0 °C (the same
hysteresis as before). That is the protection mode; nothing outside the board
is required for it to work.

Switching to manual (`cmd=mode&auto=0`) gives the two relays to the operator,
who can start and stop the pump and fan from the device page over USB, or with
a keyed HTTP request (the hosted page treats the LAN as read-only). The pump
lock survives the switch: in both modes refusing to stop the pump during a
frost event answers 409. Switching back to auto re-asserts the protection state
immediately rather than at the next sample.

Telemetry reports the active mode as `"mode":"auto"|"manual"`.

## Commands over USB

The Serial port is bidirectional: the sketch reads one JSON object per line and
answers with a fresh telemetry frame on success, or `{"error":"…"}` when it
refuses.

```json
{"cmd":"pump","on":true}
{"cmd":"fan","on":true}
{"cmd":"mode","auto":false}
```

This is the same payload the website's Web Socket channel sends, so the device
page can switch the relays over USB with no server and no network.

Telemetry shape:

```json
{"t":12.62,"ts":1763000000,"up":412,"state":"warn","pump":0,"fan":0,"pumpLimit":false,"sensor":true,"rssi":-67,"dew":-2.00,"dewMeasured":true,"forecast":null}
```

`t` is `null` when the probe read fails — never `-127`. `ts` is Unix time in
seconds once NTP has answered, and `0` before that; the app then uses its own
receipt time instead of pretending the reading is from 1970. `dew` is present
only when an SHT31 actually measured humidity. `forecast` is present only when
the node has a clock, a measured dew point, and captured the two-hour-after-
sunset temperature; otherwise it is `null`, never an assumed number.

## How the website reaches the node

1. **USB — Web Serial.** The site reads the Serial stream directly in Chrome or
   Edge, with no server involved. This is the channel used for a demonstration.
2. **Local network — HTTP polling.** Point the device page at
   `http://frostx.local/api/state`. The app polls it once per second. Works
   without internet. A browser on an `https://` page cannot reach an `http://`
   address (mixed content) and cannot reach a LAN address from outside it, so
   on-site use needs either the page served from the same network, or a small
   local bridge that re-publishes the endpoint. The hosted app treats this
   channel as read-only; `/api/control` over the LAN needs the key and a page
   on the same origin (or a local bridge).
3. **WebSocket.** A gateway or broker subscribes to the node and forwards the
   same JSON over `wss://`. Use this for remote monitoring.

The site accepts both the JSON above and the plain `Temperature: 12.50 C` line
that `prj.ino` prints, so the existing board works before it is reflashed.
