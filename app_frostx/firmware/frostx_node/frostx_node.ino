/*
 * FrostX node firmware — ESP32
 * ------------------------------------------------------------------
 * Derived from the original single-file prototype (prj.ino). Wiring and
 * thresholds are unchanged, so the board does not need to be rewired:
 *
 *   DS18B20  data .......... GPIO 4      (OneWire, 4.7k pull-up to 3V3)
 *   LED green ............. GPIO 16
 *   LED amber ............. GPIO 17
 *   LED red ............... GPIO 18
 *   Buzzer ................ GPIO 21
 *   Relay: pump ........... GPIO 22      (active LOW)
 *   Relay: fan ............ GPIO 23      (active LOW)
 *
 * What changed and why:
 *   - Non-blocking millis() schedule instead of delay(1000), so a browser
 *     request never waits for the loop to come round.
 *   - Hysteresis on the frost band: engage below 3.0 °C, release above
 *     4.0 °C. A bare threshold makes the relay chatter when the air sits
 *     exactly on it.
 *   - A moving average over 5 samples kills single-sample spikes.
 *   - The pump is never switched off while a frost event is active.
 *     Stopping water mid-frost cools the tissue faster than it protects it.
 *   - Sensor failure (DEVICE_DISCONNECTED_C) raises a fault instead of
 *     silently reading -127 °C and firing the alarm.
 *   - JSON on Serial and over HTTP + SSE, so the website can read the node
 *     over USB, over the local network, or through a gateway.
 *   - Auto / manual control. Auto is the protection logic below: the pump and
 *     fan switch on at the critical band by themselves. Manual hands the two
 *     relays to the operator, from the website over USB or HTTP. The pump lock
 *     (never stop water during a frost event) applies in both modes.
 *   - /api/control needs a shared key (CONTROL_KEY) and no longer advertises
 *     CORS. The board is read-only until that key is set, so a forgotten
 *     configuration cannot leave mains relays open to the local network.
 *
 * Libraries: OneWire, DallasTemperature, and Adafruit SHT31 (all in the
 * Library Manager). SHT31 is enabled by default for the forecast; see
 * USE_SHT31 below.
 */

#include <WiFi.h>
#include <WebServer.h>
#include <ESPmDNS.h>
#include <time.h>
#include <OneWire.h>
#include <DallasTemperature.h>

/* ── Configuration ─────────────────────────────────────────── */

// Local credentials, never committed: create secrets.h next to this sketch
// with WIFI_SSID, WIFI_PASSWORD and CONTROL_KEY. Without that file the node
// keeps the placeholders below, joins no network and stays read-only.
#if defined(__has_include)
#if __has_include("secrets.h")
#include "secrets.h"
#endif
#endif

// Set these to your own network. Leave the placeholders as they are —
// they are not secret, but they are also not real credentials.
#ifndef WIFI_SSID
#define WIFI_SSID     "<your-ssid>"
#endif
#ifndef WIFI_PASSWORD
#define WIFI_PASSWORD "<your-password>"
#endif
#ifndef MDNS_NAME
#define MDNS_NAME     "frostx"       // reachable at http://frostx.local
#endif
#ifndef HTTP_PORT
#define HTTP_PORT     80
#endif

// Shared key for the control route. Leave the placeholder and the node is
// read-only: /api/control answers 503 instead of switching mains equipment for
// anyone who can reach the board. Set the same value in your own copy only.
#ifndef CONTROL_KEY
#define CONTROL_KEY   "<your-control-key>"
#endif

// Enabled by default because the forecast needs a measured dew point. Wire the
// SHT31 on I²C GPIO 25/26 (the buzzer keeps GPIO 21). Set to 0 only if the
// sensor is absent; the node then publishes no dew point and no forecast.
#ifndef USE_SHT31
#define USE_SHT31 1
#endif

// Until a humidity sensor is connected, the dew point is a fixed assumption.
// It is used only by the forecast, and it is never published as a measurement.
#define MANUAL_DEW_POINT_C (-2.0f)

// Local clock: Algeria is UTC+1 all year. The forecast starts two hours after
// sunset, so the node needs a real clock, not millis().
#define TZ_OFFSET_SECONDS (1 * 3600)
#define SUNSET_HOUR   18
#define SUNSET_MINUTE 30
#define SUNRISE_HOUR   6
#define SUNRISE_MINUTE 45

// How long the last protection state may survive a failed probe before the
// relays are forced off and the local alarm stays on.
#define FAULT_HOLD_MS (30UL * 60UL * 1000UL)

// A sprinkler running for three hours is either a real frost night or a
// problem. The node cannot tell, so it alarms instead of silently running on.
#define PUMP_LIMIT_MS (3UL * 60UL * 60UL * 1000UL)

// Thresholds, unchanged from the prototype.
#define BAND_OK      7.0f
#define BAND_WARN    3.0f
#define RELEASE_AT   4.0f

// FAO / Allen minimum-temperature model (see the website's forecast page).
#define MODEL_B1     0.494f
#define MODEL_B2     0.027f
#define MODEL_A3    (-5.783f)

/* ── Sensor library (needs USE_SHT31, defined above) ────────── */

#if USE_SHT31
#include <Wire.h>
#include <Adafruit_SHT31.h>
Adafruit_SHT31 sht31 = Adafruit_SHT31();
#endif

/* ── Wiring ────────────────────────────────────────────────── */

#define ONE_WIRE_BUS 4
#define GREEN_LED   16
#define YELLOW_LED  17
#define RED_LED     18
#define BUZZER      21
#define RELAY_PUMP  22
#define RELAY_FAN   23

// Active-LOW relays: LOW energises the coil.
#define RELAY_ON  LOW
#define RELAY_OFF HIGH

OneWire oneWire(ONE_WIRE_BUS);
DallasTemperature sensors(&oneWire);
WebServer server(HTTP_PORT);

/* ── State ─────────────────────────────────────────────────── */

const int   SAMPLE_MS = 1000;
const int   AVERAGE_N = 5;

float   averageWindow[AVERAGE_N];
int     averageIndex = 0;
bool    averageFilled = false;

float   temperature = NAN;      // moving average, °C
float   lastRaw = NAN;
float   dewPoint = MANUAL_DEW_POINT_C;
bool    dewMeasured = false;    // a real SHT31 reading, never an assumption
float   forecastMin = NAN;
float   forecastT0 = NAN;       // air temperature two hours after sunset
float   forecastTd = NAN;       // dew point at the same moment
bool    forecastValid = false;
bool    sensorFault = true;
bool    frostActive = false;    // hysteretic state
bool    pumpOn = false;
bool    fanOn = false;
bool    autoMode = true;        // true: node protects itself, false: operator
bool    pumpLimit = false;      // continuous run alarm, not an automatic stop

unsigned long lastSample = 0;
unsigned long faultSince = 0;
unsigned long pumpStarted = 0;
bool    lastPumpLimit = false;

/* ── Helpers ───────────────────────────────────────────────── */

const char* stateName() {
  if (sensorFault) return "unknown";
  if (frostActive) return "frost";
  if (temperature <= BAND_OK) return "warn";
  return "ok";
}

void applyOutputs() {
  // LEDs — one band lit at a time, as on the prototype.
  digitalWrite(GREEN_LED,  stateName()[0] == 'o' ? HIGH : LOW);
  digitalWrite(YELLOW_LED, stateName()[0] == 'w' ? HIGH : LOW);
  // A failed probe or a pump that will not stop is an alarm too, even when the
  // last known temperature was safe.
  digitalWrite(RED_LED, (frostActive || sensorFault || pumpLimit) ? HIGH : LOW);

  digitalWrite(BUZZER, (frostActive || sensorFault || pumpLimit) ? HIGH : LOW);

  digitalWrite(RELAY_FAN,  fanOn  ? RELAY_ON : RELAY_OFF);
  digitalWrite(RELAY_PUMP, pumpOn ? RELAY_ON : RELAY_OFF);
}

void setAutoMode(bool value) {
  autoMode = value;
  if (autoMode && frostActive) {
    // Re-assert protection now instead of waiting for the next sample.
    fanOn = true;
    pumpOn = true;
  }
  applyOutputs();
}

bool isTruthy(const String& value) {
  return value == "1" || value == "true" || value == "on" || value == "yes";
}

/**
 * One place where a command becomes a relay state, shared by HTTP and Serial so
 * both paths obey the same rules. Returns "" on success, or an error code.
 * For cmd == "mode" the value is the requested auto flag.
 */
String applyCommand(const String& cmd, bool value) {
  if (cmd == "fan") {
    fanOn = value;
  } else if (cmd == "pump") {
    // Safety rule: never stop the sprinkler during an active frost event.
    if (!value && frostActive) return "pump-locked";
    pumpOn = value;
  } else if (cmd == "mode") {
    setAutoMode(value);
    return "";
  } else {
    return "unknown-command";
  }

  applyOutputs();
  return "";
}

void pushSample(float value) {
  averageWindow[averageIndex] = value;
  averageIndex = (averageIndex + 1) % AVERAGE_N;
  if (averageIndex == 0) averageFilled = true;

  int count = averageFilled ? AVERAGE_N : averageIndex;
  float sum = 0;
  for (int i = 0; i < count; i++) sum += averageWindow[i];
  temperature = sum / (float)count;
}

void updateForecast() {
  // The FAO/Allen model is defined from a reading two hours after sunset.
  // Without a clock, a measured dew point and that evening's t0, any number
  // would be an invention, so the field stays null instead.
  forecastValid = false;
  if (sensorFault || isnan(temperature) || !dewMeasured) return;

  time_t epoch = time(nullptr);
  if (epoch < 1700000000) return;  // NTP has not answered yet

  struct tm local;
  localtime_r(&epoch, &local);
  int minutes = local.tm_hour * 60 + local.tm_min;
  int start = SUNSET_HOUR * 60 + SUNSET_MINUTE + 120;
  int sunrise = SUNRISE_HOUR * 60 + SUNRISE_MINUTE;
  bool night = minutes >= start || minutes < sunrise;

  if (!night) {
    forecastT0 = NAN;
    return;
  }

  // Capture t0 once, in the first 90 minutes after the model's start time.
  if (isnan(forecastT0) && minutes <= start + 90) {
    forecastT0 = temperature;
    forecastTd = dewPoint;
  }
  if (isnan(forecastT0)) return;

  forecastMin = MODEL_B1 * forecastT0 + MODEL_B2 * forecastTd + MODEL_A3;
  forecastValid = true;
}

// Tracks continuous pump runtime. It raises an alarm; it does not decide on
// its own that water should stop during a frost.
void updatePumpRuntime() {
  if (!pumpOn) {
    pumpStarted = 0;
    pumpLimit = false;
    return;
  }
  if (pumpStarted == 0) pumpStarted = millis();
  pumpLimit = (millis() - pumpStarted >= PUMP_LIMIT_MS);
}

void sample() {
  sensors.requestTemperatures();
  float raw = sensors.getTempCByIndex(0);
  lastRaw = raw;

  if (raw <= DEVICE_DISCONNECTED_C + 1 || isnan(raw)) {
    // A failed probe must not look like a very cold night, and it must not
    // leave a relay in an unknown state for ever. Hold the last protection
    // for a bounded time, then force both relays off and keep the alarm on.
    if (!sensorFault) {
      sensorFault = true;
      faultSince = millis();
    }
    if (!frostActive || (millis() - faultSince) >= FAULT_HOLD_MS) {
      pumpOn = false;
      fanOn = false;
    }
    forecastValid = false;
    applyOutputs();
    return;
  }

  sensorFault = false;
  faultSince = 0;
  pushSample(raw);

#if USE_SHT31
  float humidity = sht31.readHumidity();
  if (!isnan(humidity)) {
    // Magnus-form dew point from the node's own humidity reading.
    const float a = 17.625f, b = 243.04f;
    float gamma = logf(max(humidity, 0.5f) / 100.0f) + (a * temperature) / (b + temperature);
    dewPoint = (b * gamma) / (a - gamma);
    dewMeasured = true;
  } else {
    dewMeasured = false;
  }
#endif

  // Hysteresis: engage below 3.0 °C, release only above 4.0 °C. The state is
  // tracked in both modes so the pump lock and the website stay truthful.
  frostActive = frostActive ? (temperature <= RELEASE_AT) : (temperature < BAND_WARN);

  if (autoMode) {
    if (frostActive) {
      // Fan mixing only helps with an inversion; the pump is the reliable one.
      fanOn = true;
      pumpOn = true;
    } else {
      fanOn = false;
      // The sprinkler keeps running until the event releases, never mid-frost.
      if (temperature > RELEASE_AT) pumpOn = false;
    }
  }

  applyOutputs();
}

/* ── HTTP ──────────────────────────────────────────────────── */

String telemetryJson() {
  time_t epoch = time(nullptr);
  // Seconds since the Unix epoch. 0 means NTP has not answered yet; the app
  // then uses its own receipt time rather than pretending this is 1970.
  unsigned long epochSeconds = epoch > 1700000000 ? (unsigned long)epoch : 0;

  String json = "{";
  json += "\"t\":";
  json += (sensorFault || isnan(temperature)) ? "null" : String(temperature, 2);
  json += ",\"ts\":" + String(epochSeconds);
  json += ",\"up\":" + String((unsigned long)(millis() / 1000));
  json += ",\"state\":\"" + String(stateName()) + "\"";
  json += ",\"mode\":\"" + String(autoMode ? "auto" : "manual") + "\"";
  json += ",\"pump\":" + String(pumpOn ? 1 : 0);
  json += ",\"fan\":" + String(fanOn ? 1 : 0);
  json += ",\"pumpLimit\":" + String(pumpLimit ? "true" : "false");
  json += ",\"sensor\":" + String(sensorFault ? "false" : "true");
  json += ",\"rssi\":" + String(WiFi.RSSI());
  // Only a real SHT31 reading is published; an assumed dew point is not a
  // measurement and must not reach the humidity panel.
  if (dewMeasured) {
    json += ",\"dew\":" + String(dewPoint, 2);
    json += ",\"dewMeasured\":true";
  }
  json += ",\"forecast\":";
  json += forecastValid ? String(forecastMin, 2) : "null";
  json += "}";
  return json;
}

void sendCors() {
  server.sendHeader("Access-Control-Allow-Origin", "*");
  server.sendHeader("Cache-Control", "no-store");
}

// Control answers carry no CORS allowance: a page on another origin must not be
// able to read which relay it just switched.
void sendNoCors() {
  server.sendHeader("Cache-Control", "no-store");
}

// A placeholder is not a key. An unconfigured board refuses every command, so a
// forgotten CONTROL_KEY fails closed instead of leaving the relays open.
bool controlConfigured() {
  String expected = CONTROL_KEY;
  return expected.length() > 0 && expected[0] != '<';
}

// Compared byte by byte without an early exit, so a wrong key cannot be guessed
// by timing a reply.
bool controlKeyValid(const String& presented) {
  String expected = CONTROL_KEY;
  if (!controlConfigured()) return false;
  if (presented.length() != expected.length()) return false;
  uint8_t diff = 0;
  for (size_t i = 0; i < expected.length(); i++) {
    diff |= (uint8_t)(presented[i] ^ expected[i]);
  }
  return diff == 0;
}

void handleState() {
  sendCors();
  server.send(200, "application/json", telemetryJson());
}

void handleStream() {
  sendCors();
  server.sendHeader("Connection", "close");
  // A single SSE frame per request keeps this compatible with the ESP32
  // WebServer, which is not built for long-lived streaming connections.
  server.send(200, "text/event-stream", "data: " + telemetryJson() + "\n\n");
}

void handleControl() {
  // POST only. A GET can be fired from any web page with a bare <img>, and a
  // key in the query string ends up in logs, history and Referer headers, so
  // the key travels in X-FrostX-Key and never in the URL.
  if (server.method() != HTTP_POST) {
    sendNoCors();
    server.send(405, "application/json",
                "{\"error\":\"method-not-allowed\",\"reason\":\"use-post\"}");
    return;
  }

  String presented = server.hasHeader("X-FrostX-Key") ? server.header("X-FrostX-Key") : "";

  if (!controlConfigured()) {
    sendNoCors();
    server.send(503, "application/json",
                "{\"error\":\"control-disabled\",\"reason\":\"set-control-key\"}");
    return;
  }
  if (!controlKeyValid(presented)) {
    sendNoCors();
    server.send(401, "application/json", "{\"error\":\"unauthorized\"}");
    return;
  }

  // A command without an explicit value is ambiguous. Refuse it instead of
  // silently reading a missing `on` as "off" and stopping the pump. The
  // command itself stays in the query string (/api/control?cmd=fan&on=1);
  // only the key is kept out of the URL.
  if (!server.hasArg("auto") && !server.hasArg("on")) {
    sendNoCors();
    server.send(400, "application/json", "{\"error\":\"missing-value\"}");
    return;
  }

  String cmd = server.arg("cmd");
  bool value = server.hasArg("auto") ? isTruthy(server.arg("auto"))
                                     : isTruthy(server.arg("on"));

  String error = applyCommand(cmd, value);
  sendNoCors();

  if (error == "pump-locked") {
    server.send(409, "application/json",
                "{\"error\":\"pump-locked\",\"reason\":\"frost-active\"}");
    return;
  }
  if (error.length() > 0) {
    server.send(400, "application/json", "{\"error\":\"" + error + "\"}");
    return;
  }

  server.send(200, "application/json", telemetryJson());
}

void handleRoot() {
  String page = "<!doctype html><html><head><meta charset=\"utf-8\">";
  page += "<meta name=\"viewport\" content=\"width=device-width,initial-scale=1\">";
  page += "<title>FrostX node</title></head><body style=\"font-family:system-ui;padding:1.5rem\">";
  page += "<h1>FrostX node</h1><pre id=\"out\">" + telemetryJson() + "</pre>";
  page += "<p><a href=\"/api/state\">/api/state</a> · <a href=\"/api/stream\">/api/stream</a></p>";
  page += "<script>setInterval(function(){fetch('/api/state').then(function(r){return r.text()})";
  page += ".then(function(t){document.getElementById('out').textContent=t})},1000)</script>";
  page += "</body></html>";
  server.send(200, "text/html; charset=utf-8", page);
}

/* ── Serial commands ───────────────────────────────────────────
 * The website writes one JSON object per line over Web Serial, the same
 * format it uses for the WebSocket channel:
 *   {"cmd":"pump","on":true}
 *   {"cmd":"fan","on":false}
 *   {"cmd":"mode","auto":false}
 * A tiny field reader keeps this dependency-free; the sketch only ever sees
 * flat objects with a well-known shape.
 */

String serialBuffer = "";

String jsonString(const String& src, const char* key) {
  String needle = String("\"") + key + "\":\"";
  int start = src.indexOf(needle);
  if (start < 0) return "";
  start += needle.length();
  int end = src.indexOf('"', start);
  if (end < 0) return "";
  return src.substring(start, end);
}

bool jsonBool(const String& src, const char* key, bool fallback) {
  String needle = String("\"") + key + "\":";
  int start = src.indexOf(needle);
  if (start < 0) return fallback;
  String rest = src.substring(start + needle.length());
  rest.trim();
  if (rest.startsWith("true") || rest.startsWith("1") || rest.startsWith("on")) return true;
  if (rest.startsWith("false") || rest.startsWith("0") || rest.startsWith("off")) return false;
  return fallback;
}

void handleSerialLine(String line) {
  line.trim();
  if (!line.startsWith("{")) return;

  String cmd = jsonString(line, "cmd");
  if (cmd.length() == 0) return;

  String valueKey = cmd == "mode" ? "auto" : "on";
  String needle = String("\"") + valueKey + "\":";
  if (line.indexOf(needle) < 0) {
    Serial.println("{\"error\":\"missing-value\"}");
    return;
  }

  bool value = jsonBool(line, valueKey.c_str(), false);
  String error = applyCommand(cmd, value);

  // Acknowledge on the same stream the website reads, so the log shows what
  // the node accepted. An error frame carries no reading and is ignored.
  if (error.length() == 0) {
    Serial.println(telemetryJson());
  } else {
    Serial.println("{\"error\":\"" + error + "\"}");
  }
}

void pollSerial() {
  while (Serial.available() > 0) {
    char c = (char)Serial.read();
    if (c == '\n') {
      handleSerialLine(serialBuffer);
      serialBuffer = "";
    } else if (c != '\r') {
      serialBuffer += c;
      if (serialBuffer.length() > 256) serialBuffer = "";  // junk guard
    }
  }
}

/* ── Setup ─────────────────────────────────────────────────── */

void setup() {
  Serial.begin(115200);

  // Set the output register before switching the pin to OUTPUT. On an
  // active-LOW relay this avoids the brief LOW pulse that pinMode() alone can
  // create while the pin is still floating.
  digitalWrite(GREEN_LED, LOW);
  digitalWrite(YELLOW_LED, LOW);
  digitalWrite(RED_LED, LOW);
  digitalWrite(BUZZER, LOW);
  digitalWrite(RELAY_PUMP, RELAY_OFF);
  digitalWrite(RELAY_FAN, RELAY_OFF);

  pinMode(GREEN_LED, OUTPUT);
  pinMode(YELLOW_LED, OUTPUT);
  pinMode(RED_LED, OUTPUT);
  pinMode(BUZZER, OUTPUT);
  pinMode(RELAY_PUMP, OUTPUT);
  pinMode(RELAY_FAN, OUTPUT);

  sensors.begin();
  sensors.setResolution(12);

#if USE_SHT31
  Wire.begin(25, 26);
  if (!sht31.begin(0x44)) dewPoint = MANUAL_DEW_POINT_C;
#endif

  for (int i = 0; i < AVERAGE_N; i++) averageWindow[i] = NAN;

  WiFi.mode(WIFI_STA);
  WiFi.begin(WIFI_SSID, WIFI_PASSWORD);

  // The node must report within a few seconds even if Wi-Fi never comes up:
  // local alarm and protection do not depend on the network.
  unsigned long started = millis();
  while (WiFi.status() != WL_CONNECTED && millis() - started < 8000) {}

  if (WiFi.status() == WL_CONNECTED) {
    // A real clock is required for the sunset-based forecast and for the
    // timestamps the app stores. Without it the app falls back to receipt time.
    configTime(TZ_OFFSET_SECONDS, 0, "pool.ntp.org", "time.nist.gov");
    if (MDNS.begin(MDNS_NAME)) {
      MDNS.addService("http", "tcp", HTTP_PORT);
    }
  }

  server.on("/", handleRoot);
  server.on("/api/state", handleState);
  server.on("/api/stream", handleStream);
  server.on("/api/control", handleControl);
  server.begin();
}

/* ── Loop ──────────────────────────────────────────────────── */

void loop() {
  server.handleClient();
  pollSerial();

  unsigned long now = millis();
  if (now - lastSample >= SAMPLE_MS) {
    lastSample = now;
    sample();
    updateForecast();
    updatePumpRuntime();
    if (pumpLimit != lastPumpLimit) {
      lastPumpLimit = pumpLimit;
      applyOutputs();
    }

    // One JSON object per line on Serial: the website reads exactly this
    // stream over Web Serial, so USB and network stay in one format.
    Serial.println(telemetryJson());
  }
}
