import type { Dictionary } from './ar';

export const en: Dictionary = {
  meta: {
    title: 'FrostX — desert frost warning and protection',
    description:
      'Early frost warning for Saharan farms: canopy-level sensing, an FAO-based minimum temperature forecast, and protection that runs locally — offline.',
  },
  view: {
    label:
      'Interactive 3D model: drag to rotate, arrow keys to tilt, and Ctrl with the mouse wheel to zoom',
    hint: 'Drag to rotate · Ctrl + scroll to zoom',
  },
  nav: {
    how: 'How it works',
    node: 'The node',
    forecast: 'Forecast',
    gdd: 'Heat units',
    impact: 'Impact',
    connect: 'Connect a node',
    contact: 'Contact',
  },
  hero: {
    titleA: 'The field freezes at',
    titleEm: '0°',
    titleB: ', the forecast says 4°.',
    lede:
      'Frost does not begin on a weather station. It begins on the leaf surface, while the air two metres up is still warm. FrostX measures there, forecasts the drop, and warns you ninety minutes ahead — offline.',
    ctaConnect: 'Contact us',
    ctaHow: 'See how it works',
    statAir: 'Air at 2 m',
    statLeaf: 'Leaf surface',
    statGap: 'The gap',
    modelNote: 'Model curve, not a device reading.',
    stageCaption: 'Field section — clear night',
    sliderHint: 'Scrub the night',
  },
  gap: {
    eyebrow: 'The problem',
    title: 'The gap between two thermometers is the whole problem.',
    p1:
      'On a clear, still night the surface radiates heat to the sky faster than the air above it, so the leaf surface falls three to five degrees below the air at two metres. The forecast says 4°, the plant is at zero.',
    p2:
      'This is why single-temperature alarms fail: they reassure you on the wrong night, and stay silent on the night your seedlings burn.',
    points: [
      {
        title: 'Measured in the wrong place',
        body: 'A sensor at two metres measures weather, not the plant. The decision is made at canopy height.',
      },
      {
        title: 'Warning without time to act',
        body: '“Frost now” is not a warning. Covering a row or starting a pump is measured in hours.',
      },
      {
        title: 'Imported systems need the internet',
        body: 'A field in the desert is not a fixed network. Protection cannot stop because the link dropped.',
      },
    ],
    source: 'Met Office rule of thumb: air between 0 and 4 °C, clear sky, light wind ⇒ surface frost.',
  },
  how: {
    eyebrow: 'The system',
    title: 'Four steps, from reading to protection.',
    lede:
      'Every step runs on the node itself. The phone displays and confirms, but it is not in the safety loop — if the link drops, the alarm keeps going.',
    steps: [
      {
        n: '01',
        title: 'Sense',
        body:
          'A DS18B20 at canopy height rather than at two metres, at 0.0625° resolution, with a moving average that stops the reading from flapping.',
        meta: ['GPIO 4', 'OneWire', '12-bit'],
      },
      {
        n: '02',
        title: 'Forecast',
        body:
          'The node derives dew point from humidity, estimates the minimum until sunrise with a radiation-frost model, and states its uncertainty instead of a single confident number.',
        meta: ['FAO · Allen', '±1.4°', 'SHT31'],
      },
      {
        n: '03',
        title: 'Warn',
        body:
          'Amber between 7 and 3°, red plus buzzer below 3°, and a push ninety minutes ahead — enough time to cover rows or start the pump.',
        meta: ['LED 16 · 17 · 18', 'Buzzer 21'],
      },
      {
        n: '04',
        title: 'Protect',
        body:
          'The fan relay runs only under a temperature inversion, and the sprinkler is locked on during an event: stopping water mid-frost is worse than never starting.',
        meta: ['Relay 22 · 23', 'Active LOW'],
      },
    ],
    note:
      'Both relays are active-low (LOW = on), and the pump never starts when the sensor read fails.',
  },
  node: {
    eyebrow: 'Hardware',
    title: 'One node, parts you can buy locally.',
    lede: 'Seven parts on one board: the brain, two relays, a temperature probe, a fan and the wires.',
    tableHead: { part: 'Part', pin: 'Pin', role: 'Role' },
    modelCaption: 'The board from above.',
    diagram: {
      fanOn: 'Stop the fan',
      fanOff: 'Start the fan',
      tempLabel: 'Night temperature',
      frost: 'Frost',
    },
    modelParts: ['Plywood base', 'ESP32', 'Breadboard', 'Relays', 'Temperature probe', 'Fan', 'Wires'],
    parts: [
      { part: 'ESP32', pin: '—', role: 'Control and link' },
      { part: 'DS18B20', pin: 'GPIO 4', role: 'Leaf temperature' },
      { part: 'SHT31', pin: 'I²C', role: 'Humidity for the forecast' },
      { part: 'LEDs', pin: '16 / 17 / 18', role: 'Visible state' },
      { part: 'Buzzer', pin: 'GPIO 21', role: 'Audible alarm' },
      { part: 'Relay — pump', pin: 'GPIO 22', role: 'Runs the sprinkler' },
      { part: 'Relay — fan', pin: 'GPIO 23', role: 'Mixes the air' },
    ],
    note: 'Both relays are active-low (LOW = on), and the sprinkler cannot be stopped mid-frost.',
  },
  forecast: {
    eyebrow: 'The model',
    title: 'Know your number before the night.',
    lede:
      'Enter conditions at ten in the evening. The model returns the expected minimum until sunrise, and the margin you have before zero.',
    t0: 'Air temperature T₀ (two hours after sunset)',
    td: 'Dew point Td',
    hours: 'Hours until sunrise',
    resultLabel: 'Expected minimum',
    marginLabel: 'Margin above zero',
    riskLabel: 'Risk',
    levels: { low: 'Low', moderate: 'Moderate', high: 'High', critical: 'Critical' },
    caveat:
      'Calibrated for radiation frost nights: clear sky and wind under 2 m/s. Outside those conditions the number is indicative, not a decision.',
    modelTag: 'Model',
  },
  gdd: {
    eyebrow: 'Growth',
    title: 'Heat accumulation, not the calendar.',
    lede:
      'Crop development is the sum of degrees above a base threshold, not a count of days. This is where you actually are in the season.',
    cropLabel: 'Crop',
    crops: { potato: 'Potato', tomato: 'Tomato' },
    tmax: 'Daily maximum',
    tmin: 'Daily minimum',
    days: 'Number of days',
    resultLabel: 'Total',
    avgLabel: 'Daily average',
    unit: 'degree·day',
    note:
      'Each crop’s base temperature is editable in code. Totals accumulate and reset at the start of the season.',
  },
  impact: {
    eyebrow: 'Impact',
    title: 'What changes in the field.',
    lede: 'Frost protection is not a technology luxury; it is the difference between a season and a lost one.',
    items: [
      { title: 'Less loss', body: 'Acting three degrees before zero keeps sensitive tissue from freezing.' },
      { title: 'Higher income', body: 'A saved season is produce that gets sold, not seedlings burned overnight.' },
      { title: 'A local alternative', body: 'Parts available locally and priced in dinars, against imported systems priced in hard currency.' },
      { title: 'Smarter farming', body: 'Real field data behind next season’s irrigation and covering decisions.' },
    ],
  },
  roadmap: {
    eyebrow: 'The path',
    title: 'From one node to a field network.',
    steps: [
      { title: 'Current prototype', body: 'One node, local alarm, radiation-frost model with manual calibration.' },
      { title: 'Field network', body: 'Several nodes across rows and greenhouses, comparing temperature gaps between them.' },
      { title: 'The platform', body: 'Season history, automatic model calibration from logged nights, and crop reports.' },
    ],
  },
  team: {
    eyebrow: 'The team',
    title: 'Built in El Oued, for the fields of El Oued.',
    names: ['Kennaz Abdeljalil', 'Karrrache Mohamed Ikbal', 'Ameur Brahim'],
    school: 'Higher School of Saharan Agriculture — El Oued',
    project: 'Graduation project · frost warning and protection system',
  },
  cta: {
    title: 'The node is ready to connect.',
    body: 'Plug the board into a computer and open the node page. The readings there come from the device itself, never from sample values.',
    button: 'Contact us',
  },
  footer: {
    tagline: 'Early frost warning, built on measuring the place that actually freezes.',
    note: 'Every value on this site is either a reading from a connected device or the output of the model, and labelled as such.',
    linksTitle: 'Site',
    contactTitle: 'Project',
    rights: 'All rights reserved',
    devBy: 'Built by',
  },
  contact: {
    eyebrow: 'Contact',
    title: 'Contact us',
    sideTitle: 'How we reply',
    sideBody: 'Send your request or question in detail, and we will reply to the email address you enter.',
    tagline: 'The warmth of technology at the heart of your farm',
    limitNote: 'You can send up to two messages.',
    lede: 'Write your request or question and we will get back to you directly.',
    name: 'Name',
    email: 'Email',
    phone: 'Phone number (optional)',
    phoneHint: 'International format, e.g. +212…',
    message: 'Message',
    submit: 'Send',
    sending: 'Sending…',
    success: 'Sent. We will reply to you soon.',
    stored: 'Your request was saved, but email delivery is not configured on the server yet. We will review it in the request queue.',
    error: 'Sending failed. Please try again.',
    invalid: 'Check the required fields.',
    limit: 'You have reached the maximum number of submissions (2).',
  },
  device: {
    title: 'Node page',
    lede:
      'One channel at a time. No number appears on this page unless it arrived from a real device connected right now.',
    channels: {
      usb: { name: 'USB — Web Serial', desc: 'Direct from the browser, no server and no network.' },
      lan: { name: 'Local network — HTTP', desc: 'On the field network via frostx.local, without internet.' },
      ws: { name: 'WebSocket', desc: 'Through a gateway or cloud broker, for remote monitoring.' },
    },
    usbSteps: [
      'Connect the ESP32 with a data cable, not a charge-only cable.',
      'Pick the port in the browser dialog that appears.',
      'Readings start arriving once per second.',
    ],
    connect: 'Connect',
    disconnect: 'Disconnect',
    connecting: 'Connecting…',
    connected: 'Connected',
    disconnected: 'Not connected',
    errorLabel: 'Connection error',
    unsupported: 'This browser does not support Web Serial',
    unsupportedBody:
      'Open this page in Chrome or Edge on a computer, or use the local network channel from a phone.',
    readouts: { temp: 'Node temperature', state: 'State', pump: 'Sprinkler', fan: 'Fan' },
    states: { ok: 'Safe', warn: 'Warning', frost: 'Frost', unknown: 'Unknown' },
    controls: { pump: 'Pump', fan: 'Fan', on: 'On', off: 'Off' },
    modeTitle: 'Control mode',
    mode: { auto: 'Automatic', manual: 'Manual' },
    modeAutoNote:
      'Automatic: the node switches the pump and fan on at the critical band ({t} °C) and off again after recovery, so the manual buttons are disabled. Choose Manual to take the relays yourself.',
    modeManualNote:
      'Manual: you switch the pump and fan from here. The frost lock still applies, so the sprinkler cannot be stopped during a frost event.',
    modeUnknown: 'The connected node does not report a control mode. Update its firmware to use this switch.',
    readOnlyLan: 'The local network is read-only: the node can be watched over it; control uses USB or keyed HTTP.',
    controlOffline: 'Connect the node first to switch the pump and fan.',
    enclosureNote:
      'The model above is the future enclosure design for the node. Its screen and ring show the reading from your connected device right now, not sample data.',
    lockTitle: 'Safety lock',
    lockBody: 'The sprinkler cannot be stopped during a frost event. Cutting water mid-night cools tissue faster than it protects it.',
    logTitle: 'Event log',
    logEmpty: 'No events yet. Every state or relay change will be logged here.',
    diagTitle: 'Diagnostics',
    diag: { last: 'Last reading', signal: 'Signal', sensor: 'Sensor', ok: 'OK', fail: 'Failed' },
    wsUrlLabel: 'WebSocket URL',
    lanUrlLabel: 'Node address on the network',
    urlHint: 'The address the node or gateway gives you. Nothing is invented here.',
    urlInvalid: 'Invalid address: use ws:// or wss:// for the WebSocket channel, and http:// or https:// for the local network channel.',
    urlRejected: 'This link carries an address outside your local network, so it was ignored. Enter the node address by hand if you trust it.',
    urlExternal: 'This address is outside your local network: the readings come from a third party and are not verified as your node.',
    noData: '—',
    hint: 'With no device connected every value stays empty. That is deliberate.',
  },
};
