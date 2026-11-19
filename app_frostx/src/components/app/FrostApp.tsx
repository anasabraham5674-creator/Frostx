'use client';

import { Droplets, Fan, Moon, SlidersHorizontal, Snowflake, Sprout, Sun, TrendingUp, Wifi } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import {
  addReading,
  coverage,
  createBucket,
  dayKey,
  gddFor,
  gddTotal,
  isProvisional,
  linearTrend,
  minutesTo,
  protectionStats,
  thermalProfile,
  weekSeries,
} from '@/lib/frost/analytics';
import type { DayBucket, Sample } from '@/lib/frost/analytics';
import { checkEndpoint } from '@/lib/device/endpoint';
import { isNativeApp } from '@/lib/device/runtime';
import { SerialTransport } from '@/lib/device/transports';
import type { DeviceCommand, DeviceMode, DeviceSignal, TransportKind } from '@/lib/device/types';
import { emptyTelemetry } from '@/lib/device/types';
import { useDevice } from '@/lib/device/useDevice';
import type { LogEntry } from '@/lib/device/useDevice';
import { BAND_OK, BAND_WARN, pumpStopAllowed } from '@/lib/frost/protection';
import { CROP_IDS, CROPS } from '@/lib/frost/gdd';
import type { CropId } from '@/lib/frost/gdd';
import { PESTS } from '@/lib/frost/advice';
import { dewPoint, frostPoint, relativeHumidity, saturationVapourPressure } from '@/lib/frost/psychro';

type Lang = 'ar' | 'en' | 'fr';
type Tab = 'status' | 'control' | 'log' | 'advice' | 'link';
type Theme = 'dark' | 'light';
type UrlNote = 'blocked' | 'invalid' | 'external' | 'mixed' | null;

const COPY = {
  ar: {
    app: 'FrostX',
    status: 'الحالة',
    control: 'التحكم',
    log: 'التحليل',
    link: 'الاتصال',
    online: 'متصل',
    connecting: 'جارٍ الاتصال',
    offline: 'غير متصل',
    noReading: 'لا قراءة',
    reading: 'قراءة العقدة',
    sensor: 'المستشعر',
    sensorOk: 'سليم',
    sensorFail: 'فشل',
    age: 'العمر',
    signal: 'الإشارة',
    ago: 'قبل {n} ث',
    now: 'الآن',
    ok: 'آمن',
    warn: 'تحذير',
    frost: 'صقيع',
    unknown: 'غير معروف',
    bandNote: 'حدود العقدة: {ok} / {warn} °C',
    frostBody: 'العقدة تحت الحد. الحماية تعمل تلقائيًا.',
    warnBody: 'داخل نطاق التحذير. راقب القراءة.',
    okBody: 'فوق حد التحذير.',
    unknownBody: 'وصّل العقدة لعرض القراءات.',
    fan: 'المروحة',
    pump: 'الرشّ',
    on: 'يعمل',
    off: 'متوقف',
    mode: 'الوضع',
    auto: 'تلقائي',
    manual: 'يدوي',
    autoNote: 'العقدة تشغّل الحماية وحدها عند {t} °C.',
    manualNote: 'المرحّلات بيدك، والحماية التلقائية متوقفة.',
    modeUnknown: 'العقدة لا تبلّغ عن الوضع بعد.',
    pumpLock: 'لا يمكن إيقاف الرشّ أثناء الصقيع.',
    sendFail: 'لم يُنفَّذ الأمر.',
    readOnlyLan: 'شبكة القراءة فقط — التحكم من تطبيق الهاتف أو USB.',
    controlKey: 'مفتاح التحكم',
    controlKeyHint: 'قيمة CONTROL_KEY في البرنامج الثابت',
    controlKeyMissing: 'أدخل مفتاح التحكم للتحكم عبر الشبكة المحلية.',
    rememberKey: 'تذكّر المفتاح على هذا الجهاز',
    keyRemembered: 'المفتاح محفوظ — اضغط للحذف',
    browserReadOnly: 'المتصفح لا يقدر على إرسال مفتاح التحكم إلى شبكتك — التحكم من تطبيق الهاتف أو USB.',
    wsReadOnly: 'قناة خارج شبكتك المحلية: قراءة فقط.',
    usbDesktopOnly: 'يتطلب Chrome أو Edge على سطح المكتب',
    errUnauthorized: 'المفتاح غير صحيح — رفضت العقدة الأمر (401).',
    errDisabled: 'التحكم معطّل في اللوحة: اضبط CONTROL_KEY (503).',
    offlineControl: 'اتصل بالعقدة أولًا للتحكم.',
    channel: 'القناة',
    virtual: 'عقدة افتراضية',
    virtualDesc: 'مستشعر محاكى داخل التطبيق',
    virtualNote: 'محاكاة: الأرقام لا تأتي من حقل حقيقي.',
    usb: 'USB',
    usbDesc: 'Web Serial مباشرة من اللوحة',
    lan: 'شبكة محلية',
    lanDesc: 'قراءة HTTP دورية من العقدة',
    ws: 'WebSocket',
    wsDesc: 'بوابة أو وسيط',
    serialUnsupported: 'غير مدعوم على هذا المتصفح',
    urlLabel: 'عنوان العقدة',
    urlHint: 'http://frostx.local/api/stream',
    connect: 'اتصال',
    disconnect: 'قطع',
    urlInvalid: 'عنوان غير صالح لهذه القناة.',
    urlBlocked: 'رابط مرفوض: يجب أن يبقى على شبكتك المحلية.',
    urlExternal: 'عنوان خارج شبكتك — القراءات غير متحقَّق منها.',
    urlMixed: 'صفحة https لا تقرأ http. افتح الصفحة من الشبكة أو استخدم wss.',
    diagnostics: 'تشخيص',
    lastFrame: 'آخر إطار',
    samples: 'قراءات الجلسة',
    minimum: 'الأدنى',
    maximum: 'الأعلى',
    minutes: 'المدة',
    minute: 'د',
    series: 'منحنى الجلسة',
    seriesEmpty: 'لم تصل قراءات بعد.',
    events: 'الأحداث',
    eventsEmpty: 'لا أحداث.',
    source: 'كل رقم هنا يصل من العقدة.',
    analysis: 'التحليل',
    gdd: 'وحدات الحرارة',
    gddToday: 'GDD اليوم',
    gddAccum: 'التراكم',
    daysUnit: 'يوم',
    provisional: 'مؤقّت',
    final: 'نهائي',
    baseCap: 'الأساس {base}° · السقف {cap}°',
    coverageNote: 'التغطية {h} من 24 س',
    cropLabel: 'المحصول',
    crops: { potato: 'بطاطا', tomato: 'طماطم' },
    minToday: 'أدنى اليوم',
    maxToday: 'أعلى اليوم',
    atTime: 'عند {t}',
    coldHours: 'الوقت تحت 3°',
    frostHours: 'الوقت تحت 0°',
    coldDose: 'دقائق-درجات تحت الصفر',
    heatHours: 'الوقت فوق 30°',
    trendBlock: 'الإنذار المبكر',
    rate: 'الميل الآن',
    perHour: '°/س',
    until3: 'حتى 3°',
    until0: 'حتى 0°',
    minutesShort: '{n} د',
    trendNote: 'استقراء خطي لآخر 30 دقيقة — ليس توقعًا للفجر.',
    warming: 'الحرارة ترتفع الآن.',
    needData: 'تحتاج بضع دقائق من القراءات.',
    protectionBlock: 'الحماية',
    pumpCold: 'ساعات الرشّ في الصقيع',
    fanCold: 'ساعات المروحة في الصقيع',
    humidityBlock: 'الرطوبة',
    rh: 'الرطوبة النسبية',
    dew: 'نقطة الندى',
    frostPoint: 'نقطة الصقيع',
    vpd: 'VPD',
    noHumidity: 'العقدة لا ترسل رطوبة — أضف SHT31.',
    hoursShort: '{n} س',
    language: 'اللغة',
    theme: 'المظهر',
    openLink: 'افتح الاتصال',
    logConnected: 'تم الاتصال',
    logDisconnected: 'انقطع الاتصال',
    logError: 'خطأ',
    logSignal: 'الحالة',
    logPump: 'الرشّ',
    logFan: 'المروحة',
    logMode: 'الوضع',
    advice: 'استشارات',
    adviceNote: 'الإرشاد الزراعي متوفر بالعربية حاليًا.',
    report: 'تحميل تقرير PDF',
    noRisk: 'ليس هناك خطر على نباتاتك',
    forecastLabel: 'توقع الفجر',
    enableAlerts: 'فعّل تنبيهات الصقيع',
    alertsOn: 'تنبيهات الصقيع مفعّلة',
    alertsBlocked: 'الإشعارات غير مدعومة على هذا الجهاز',
    sensorFault: 'تعذّر قراءة المستشعر — الحماية في وضع احتياطي',
    pumpLimit: 'المضخة تعمل منذ أكثر من ثلاث ساعات — افحصها',
    notifyTitle: 'تحذير من الصقيع',
    notifyBody: 'توقع الفجر {t}° — جهّز الحماية قبل الغروب.',
    why: 'الحماية: ٣ °C تشغيل · ٤ °C إيقاف.',
  },
  en: {
    app: 'FrostX',
    status: 'Status',
    control: 'Control',
    log: 'Analysis',
    link: 'Link',
    online: 'Connected',
    connecting: 'Connecting',
    offline: 'Offline',
    noReading: 'No reading',
    reading: 'Node reading',
    sensor: 'Sensor',
    sensorOk: 'OK',
    sensorFail: 'Failed',
    age: 'Age',
    signal: 'Signal',
    ago: '{n}s ago',
    now: 'now',
    ok: 'Safe',
    warn: 'Warning',
    frost: 'Frost',
    unknown: 'Unknown',
    bandNote: 'Node bands: {ok} / {warn} °C',
    frostBody: 'Below the frost band. Protection is running.',
    warnBody: 'Inside the warning band. Keep watching.',
    okBody: 'Above the warning band.',
    unknownBody: 'Connect the node to see readings.',
    fan: 'Fan',
    pump: 'Sprinkler',
    on: 'On',
    off: 'Off',
    mode: 'Mode',
    auto: 'Auto',
    manual: 'Manual',
    autoNote: 'The node protects itself at {t} °C.',
    manualNote: 'Relays are yours; automatic protection is off.',
    modeUnknown: 'The node does not report a mode yet.',
    pumpLock: 'The sprinkler cannot be stopped during a frost.',
    sendFail: 'Command not applied.',
    readOnlyLan: 'Read-only channel — control from the phone app or over USB.',
    controlKey: 'Control key',
    controlKeyHint: 'CONTROL_KEY from the firmware',
    controlKeyMissing: 'Enter the control key to command over the local network.',
    rememberKey: 'Remember the key on this device',
    keyRemembered: 'Key stored — tap to remove',
    browserReadOnly: 'A browser cannot send the control key to your network — use the phone app or USB.',
    wsReadOnly: 'Outside your local network: read-only.',
    usbDesktopOnly: 'Needs Chrome or Edge on desktop',
    errUnauthorized: 'Wrong key — the node refused the command (401).',
    errDisabled: 'Control is disabled on the board: set CONTROL_KEY (503).',
    offlineControl: 'Connect the node first to control it.',
    channel: 'Channel',
    virtual: 'Virtual node',
    virtualDesc: 'Simulated sensor inside the app',
    virtualNote: 'Simulation: these readings do not come from a real field.',
    usb: 'USB',
    usbDesc: 'Web Serial straight from the board',
    lan: 'Local network',
    lanDesc: 'Periodic HTTP read from the node',
    ws: 'WebSocket',
    wsDesc: 'Gateway or broker',
    serialUnsupported: 'Not supported in this browser',
    urlLabel: 'Node address',
    urlHint: 'http://frostx.local/api/stream',
    connect: 'Connect',
    disconnect: 'Disconnect',
    urlInvalid: 'Address is not valid for this channel.',
    urlBlocked: 'Rejected link: it must stay on your local network.',
    urlExternal: 'Outside your network — readings are unverified.',
    urlMixed: 'An https page cannot read http. Serve it locally or use wss.',
    diagnostics: 'Diagnostics',
    lastFrame: 'Last frame',
    samples: 'Session samples',
    minimum: 'Min',
    maximum: 'Max',
    minutes: 'Span',
    minute: 'm',
    series: 'Session curve',
    seriesEmpty: 'No samples yet.',
    events: 'Events',
    eventsEmpty: 'No events.',
    source: 'Every number here arrives from the node.',
    analysis: 'Analysis',
    gdd: 'Heat units',
    gddToday: 'GDD today',
    gddAccum: 'Accumulated',
    daysUnit: 'd',
    provisional: 'Provisional',
    final: 'Final',
    baseCap: 'Base {base}° · Cap {cap}°',
    coverageNote: 'Coverage {h} of 24 h',
    cropLabel: 'Crop',
    crops: { potato: 'Potato', tomato: 'Tomato' },
    minToday: 'Day min',
    maxToday: 'Day max',
    atTime: 'at {t}',
    coldHours: 'Time under 3°',
    frostHours: 'Time under 0°',
    coldDose: 'Degree-minutes below zero',
    heatHours: 'Time above 30°',
    trendBlock: 'Early warning',
    rate: 'Current slope',
    perHour: '°/h',
    until3: 'To 3°',
    until0: 'To 0°',
    minutesShort: '{n} min',
    trendNote: 'Linear fit over the last 30 minutes — not a dawn forecast.',
    warming: 'Warming right now.',
    needData: 'Needs a few minutes of readings.',
    protectionBlock: 'Protection',
    pumpCold: 'Sprinkler hours in frost band',
    fanCold: 'Fan hours in frost band',
    humidityBlock: 'Humidity',
    rh: 'Relative humidity',
    dew: 'Dew point',
    frostPoint: 'Frost point',
    vpd: 'VPD',
    noHumidity: 'The node sends no humidity — add SHT31.',
    hoursShort: '{n} h',
    language: 'Language',
    theme: 'Theme',
    openLink: 'Open link',
    logConnected: 'Connected',
    logDisconnected: 'Disconnected',
    logError: 'Error',
    logSignal: 'State',
    logPump: 'Sprinkler',
    logFan: 'Fan',
    logMode: 'Mode',
    advice: 'Advice',
    adviceNote: 'Agronomic guidance is currently Arabic-only.',
    report: 'Download PDF report',
    noRisk: 'There is no risk to your plants',
    forecastLabel: 'Dawn forecast',
    enableAlerts: 'Enable frost alerts',
    alertsOn: 'Frost alerts are on',
    alertsBlocked: 'Notifications are not supported on this device',
    sensorFault: 'Sensor read failed — protection is in fallback mode',
    pumpLimit: 'The sprinkler has run for over three hours — inspect it',
    notifyTitle: 'Frost warning',
    notifyBody: 'Dawn forecast {t}° — prepare protection before sunset.',
    why: 'Protection: on at 3 °C · off at 4 °C.',
  },
  fr: {
    app: 'FrostX',
    status: 'État',
    control: 'Contrôle',
    log: 'Analyse',
    link: 'Liaison',
    online: 'Connecté',
    connecting: 'Connexion',
    offline: 'Hors ligne',
    noReading: 'Aucune lecture',
    reading: 'Lecture du nœud',
    sensor: 'Capteur',
    sensorOk: 'OK',
    sensorFail: 'Défaut',
    age: 'Âge',
    signal: 'Signal',
    ago: 'il y a {n} s',
    now: "à l'instant",
    ok: 'Sûr',
    warn: 'Alerte',
    frost: 'Gel',
    unknown: 'Inconnu',
    bandNote: 'Seuils du nœud : {ok} / {warn} °C',
    frostBody: 'Sous le seuil. La protection tourne.',
    warnBody: 'Dans la bande d’alerte. Surveillez.',
    okBody: 'Au-dessus de la bande d’alerte.',
    unknownBody: 'Connectez le nœud pour voir les lectures.',
    fan: 'Ventilateur',
    pump: 'Aspersion',
    on: 'Marche',
    off: 'Arrêt',
    mode: 'Mode',
    auto: 'Auto',
    manual: 'Manuel',
    autoNote: 'Le nœud protège seul à {t} °C.',
    manualNote: 'Relais manuels ; protection auto coupée.',
    modeUnknown: 'Le nœud ne signale pas encore de mode.',
    pumpLock: 'Impossible d’arrêter l’aspersion pendant le gel.',
    sendFail: 'Commande non appliquée.',
    readOnlyLan: 'Canal en lecture seule — contrôle depuis l’app mobile ou USB.',
    controlKey: 'Clé de contrôle',
    controlKeyHint: 'CONTROL_KEY du micrologiciel',
    controlKeyMissing: 'Saisissez la clé pour commander sur le réseau local.',
    rememberKey: 'Mémoriser la clé sur cet appareil',
    keyRemembered: 'Clé enregistrée — appuyez pour supprimer',
    browserReadOnly: 'Un navigateur ne peut pas envoyer la clé sur votre réseau — utilisez l’app mobile ou USB.',
    wsReadOnly: 'Hors de votre réseau local : lecture seule.',
    usbDesktopOnly: 'Nécessite Chrome ou Edge sur ordinateur',
    errUnauthorized: 'Clé incorrecte — le nœud a refusé la commande (401).',
    errDisabled: 'Contrôle désactivé sur la carte : définissez CONTROL_KEY (503).',
    offlineControl: 'Connectez le nœud pour le contrôler.',
    channel: 'Canal',
    virtual: 'Nœud virtuel',
    virtualDesc: 'Capteur simulé dans l’app',
    virtualNote: 'Simulation : ces valeurs ne viennent pas d’un champ réel.',
    usb: 'USB',
    usbDesc: 'Web Serial depuis la carte',
    lan: 'Réseau local',
    lanDesc: 'Lecture HTTP périodique du nœud',
    ws: 'WebSocket',
    wsDesc: 'Passerelle ou broker',
    serialUnsupported: 'Non pris en charge par ce navigateur',
    urlLabel: 'Adresse du nœud',
    urlHint: 'http://frostx.local/api/stream',
    connect: 'Connecter',
    disconnect: 'Déconnecter',
    urlInvalid: 'Adresse invalide pour ce canal.',
    urlBlocked: 'Lien refusé : il doit rester sur votre réseau local.',
    urlExternal: 'Hors de votre réseau — lectures non vérifiées.',
    urlMixed: 'Une page https ne lit pas http. Servez-la localement ou utilisez wss.',
    diagnostics: 'Diagnostic',
    lastFrame: 'Dernière trame',
    samples: 'Échantillons',
    minimum: 'Min',
    maximum: 'Max',
    minutes: 'Durée',
    minute: 'm',
    series: 'Courbe de session',
    seriesEmpty: 'Aucun échantillon.',
    events: 'Événements',
    eventsEmpty: 'Aucun événement.',
    source: 'Chaque chiffre vient du nœud.',
    analysis: 'Analyse',
    gdd: 'Degrés-jours',
    gddToday: 'GDD du jour',
    gddAccum: 'Cumul',
    daysUnit: 'j',
    provisional: 'Provisoire',
    final: 'Final',
    baseCap: 'Base {base}° · Plafond {cap}°',
    coverageNote: 'Couverture {h} sur 24 h',
    cropLabel: 'Culture',
    crops: { potato: 'Pomme de terre', tomato: 'Tomate' },
    minToday: 'Min du jour',
    maxToday: 'Max du jour',
    atTime: 'à {t}',
    coldHours: 'Temps sous 3°',
    frostHours: 'Temps sous 0°',
    coldDose: 'Degrés-minutes sous zéro',
    heatHours: 'Temps au-dessus de 30°',
    trendBlock: 'Alerte précoce',
    rate: 'Pente actuelle',
    perHour: '°/h',
    until3: 'Vers 3°',
    until0: 'Vers 0°',
    minutesShort: '{n} min',
    trendNote: 'Régression linéaire des 30 dernières minutes — pas une prévision.',
    warming: 'La température monte.',
    needData: 'Il faut quelques minutes de lectures.',
    protectionBlock: 'Protection',
    pumpCold: 'Heures d’aspersion dans le gel',
    fanCold: 'Heures de ventilation dans le gel',
    humidityBlock: 'Humidité',
    rh: 'Humidité relative',
    dew: 'Point de rosée',
    frostPoint: 'Point de givre',
    vpd: 'VPD',
    noHumidity: 'Le nœud n’envoie pas d’humidité — ajoutez un SHT31.',
    hoursShort: '{n} h',
    language: 'Langue',
    theme: 'Thème',
    openLink: 'Ouvrir la liaison',
    logConnected: 'Connecté',
    logDisconnected: 'Déconnecté',
    logError: 'Erreur',
    logSignal: 'État',
    logPump: 'Aspersion',
    logFan: 'Ventilateur',
    logMode: 'Mode',
    advice: 'Conseils',
    adviceNote: 'Les conseils agronomiques sont actuellement en arabe.',
    report: 'Télécharger le rapport PDF',
    noRisk: 'Il n’y a aucun risque pour vos plantes',
    forecastLabel: 'Prévision de l’aube',
    enableAlerts: 'Activer les alertes de gel',
    alertsOn: 'Alertes de gel activées',
    alertsBlocked: 'Notifications non prises en charge sur cet appareil',
    sensorFault: 'Lecture du capteur impossible — protection en mode de secours',
    pumpLimit: 'L’aspersion tourne depuis plus de trois heures — vérifiez-la',
    notifyTitle: 'Alerte de gel',
    notifyBody: 'Prévision de l’aube {t}° — préparez la protection avant le coucher du soleil.',
    why: 'Protection : marche à 3 °C · arrêt à 4 °C.',
  },
} as const;

const STATE_OF: Record<DeviceSignal, 'ok' | 'warn' | 'frost' | 'unknown'> = {
  ok: 'ok',
  warn: 'warn',
  frost: 'frost',
  unknown: 'unknown',
};

const LINK_KEY = 'frostx-app-link';
const KEY_STORE = 'frostx-app-control-key';
const DAYS_KEY = 'frostx-app-days';
const CROP_KEY = 'frostx-app-crop';
const DAY_MS = 86_400_000;

type ReportItem = {
  nameAr: string;
  cropAr: string;
  danger: string;
  confidence: number;
  pestGdd: number;
  baseC: number;
  ddNeeded: number | null;
  symptomsAr: string[];
  causesAr: string[];
  whyOnPlantAr: string;
  treatmentAr: string[];
  preventionAr: string[];
  sourceUrl: string;
};

/** The field the readings came from: node, crop and the stored day buckets. */
type ReportField = {
  cropAr: string;
  baseC: number;
  capC: number;
  days: DayBucket[];
  channelName: string;
  link: string;
  statusText: string;
  lastT: number | null;
  lastAt: number | null;
};

type ReportRow = {
  date: string;
  min: number;
  max: number;
  mean: number;
  gdd: number | null;
  cumulative: number | null;
  cold: number;
  frost: number;
  heat: number;
  hours: number;
};

const n1 = (value: number) => value.toFixed(1);
const n0 = (value: number) => value.toFixed(0);
const stampText = (ts: number) =>
  new Date(ts).toLocaleString('ar', { dateStyle: 'short', timeStyle: 'short' });

/** One row per stored day, oldest first, with the crop GDD running total. */
function reportRows(field: ReportField): ReportRow[] {
  let running = 0;
  return field.days.map((bucket) => {
    const gdd = gddFor(bucket, { base: field.baseC, cap: field.capC });
    if (gdd !== null) running += gdd;
    return {
      date: bucket.date,
      min: bucket.min,
      max: bucket.max,
      mean: bucket.count > 0 ? bucket.sum / bucket.count : 0,
      gdd,
      cumulative: gdd === null ? null : running,
      cold: bucket.coldMinutes,
      frost: bucket.frostMinutes,
      heat: bucket.heatMinutes,
      hours: bucket.minutes / 60,
    };
  });
}

/** The advice attached to each result quotes the readings it was built from. */
function readingAdvice(item: ReportItem, field: ReportField, row: ReportRow | undefined): string[] {
  const parts: string[] = [];

  if (field.lastT !== null) {
    parts.push(
      `آخر قراءة للحساس: ${n1(field.lastT)}°م${field.lastAt ? ` عند ${new Date(field.lastAt).toLocaleTimeString('ar', { hour: '2-digit', minute: '2-digit', hour12: false })}` : ''}.`,
    );
  }
  if (row) {
    parts.push(
      `آخر يوم مسجل (${row.date}): أدنى ${n1(row.min)}°م، أعلى ${n1(row.max)}°م، متوسط ${n1(row.mean)}°م، وتغطية ${n1(row.hours)} ساعة قراءة.`,
    );
  }

  if (item.ddNeeded && item.ddNeeded > 0) {
    const pct = Math.min(100, (item.pestGdd / item.ddNeeded) * 100);
    parts.push(
      `الحرارة المتراكمة فوق ${n1(item.baseC)}°م بلغت ${n1(item.pestGdd)} يوم-درجة، أي ${n0(pct)}% من ${n0(item.ddNeeded)} يوم-درجة تقديرية لظهور الجيل الأول.`,
    );
    if (pct >= 75) {
      parts.push(
        'القراءة تقول إن الحرارة كافية لظهور الجيل: افحص النباتات اليوم، وابدأ المكافحة عند أول أعراض بدل الانتظار.',
      );
    } else if (pct >= 40) {
      parts.push(
        'القراءة تقترب من عتبة الجيل: افحص كل نبات على حواف الحقل كل ثلاثة أيام، وجهّز العلاج قبل أن تصل النسبة إلى 75%.',
      );
    } else {
      parts.push(
        'الحرارة المقروءة لم تمنح الآفة ما يكفي بعد: لا ترشّ الآن، ويكفي فحص أسبوعي حتى ترتفع النسبة فوق 40%.',
      );
    }
  } else {
    parts.push('لا توجد عتبة حرارية منشورة لهذه الآفة، فالقرار يعتمد على الفحص الميداني لا على الحرارة وحدها.');
  }

  if (row && row.max >= field.capC) {
    parts.push(
      `أعلى حرارة مسجلة (${n1(row.max)}°م) تجاوزت سقف نمو ${field.cropAr} (${n1(field.capC)}°م)، وهذا يسرّع دورة الآفة ويجهد النبات، فافحص أولاً الجانب الأكثر حرارة من الحقل.`,
    );
  }
  if (row && row.min < 3) {
    parts.push(
      `أدنى حرارة مسجلة (${n1(row.min)}°م) داخل نطاق التحذير، والبرد يبطئ نمو النبات ويقلل تحمله للإصابة، فأعطِ الأولوية للنباتات الضعيفة.`,
    );
  }
  if (row && row.hours < 6) {
    parts.push(`تغطية آخر يوم ${n1(row.hours)} ساعة فقط، فالأرقام جزئية ولا تعتمد عليها وحدها في قرار الرش.`);
  }

  return parts;
}

/** Text-only report: no screen capture. The browser prints it to PDF. */
function openPestReport(items: ReportItem[], field: ReportField) {
  const win = window.open('', '_blank');
  if (!win) return;
  const stamp = new Date().toLocaleString('ar', { dateStyle: 'full', timeStyle: 'short' });
  const logo = `${window.location.origin}/app-icon.svg`;
  const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c] ?? c);
  const list = (xs: string[]) => `<ul>${xs.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>`;
  const rows = reportRows(field);
  const lastRow = rows[rows.length - 1];
  const totalHours = rows.reduce((sum, row) => sum + row.hours, 0);
  const avgHours = rows.length ? totalHours / rows.length : 0;
  const totalGdd = rows.reduce((sum, row) => sum + (row.gdd ?? 0), 0);
  const coldest = rows.length ? rows.reduce((a, b) => (b.min < a.min ? b : a)) : null;
  const hottest = rows.length ? rows.reduce((a, b) => (b.max > a.max ? b : a)) : null;
  const coldNights = rows.filter((row) => row.cold > 0).length;
  const frostNights = rows.filter((row) => row.frost > 0).length;
  const frostMinutes = rows.reduce((sum, row) => sum + row.frost, 0);
  const heatDays = rows.filter((row) => row.heat > 0).length;
  const heatMinutes = rows.reduce((sum, row) => sum + row.heat, 0);
  const partialDays = rows.filter((row) => row.hours < 6).length;
  const avgMax = rows.length ? rows.reduce((sum, row) => sum + row.max, 0) / rows.length : 0;
  const early = rows.slice(0, 3);
  const late = rows.slice(-3);
  const shift = early.length && late.length
    ? late.reduce((sum, row) => sum + row.max, 0) / late.length -
      early.reduce((sum, row) => sum + row.max, 0) / early.length
    : 0;
  const trendWord =
    rows.length < 6
      ? 'غير محدد بعد لأن السجل أقصر من ستة أيام'
      : shift > 1
        ? 'صاعد: أعلى حرارة يرتفع في الأيام الأخيرة'
        : shift < -1
          ? 'هابط: أعلى حرارة ينخفض في الأيام الأخيرة'
          : 'شبه ثابت في الأيام الأخيرة';

  const brief = `
    <table class="kv">
      <tr><th>اسم الحقل</th><td>حقل ${esc(field.cropAr)}</td><th>المحصول</th><td>${esc(field.cropAr)}</td></tr>
      <tr><th>العقدة / الرابط</th><td colspan="3">${esc(field.link)} · ${esc(field.channelName)}</td></tr>
      <tr><th>حالة الاتصال</th><td>${esc(field.statusText)}</td><th>آخر قراءة</th><td>${field.lastT === null ? '—' : `${n1(field.lastT)}°م`}${field.lastAt ? ` — ${esc(stampText(field.lastAt))}` : ''}</td></tr>
      <tr><th>فترة السجل</th><td>${rows.length ? `${rows[0].date} ← ${lastRow.date}` : '—'}</td><th>الأيام / ساعات القراءة</th><td>${rows.length} يوم · ${n1(totalHours)} ساعة</td></tr>
    </table>`;

  const analysis: string[] = [];
  if (rows.length === 0) {
    analysis.push('لا توجد أي قراءة محفوظة بعد، فلا يمكن تحليل الحرارة ولا بناء استشارة عليها.');
  } else {
    analysis.push(
      `فترة السجل من ${rows[0].date} إلى ${lastRow.date}: ${rows.length} يوماً مسجلاً، و${n1(totalHours)} ساعة قراءة فعلية بمعدل ${n1(avgHours)} ساعة لليوم.`,
    );
    analysis.push(
      `متوسط أعلى حرارة ${n1(avgMax)}°م، والاتجاه ${trendWord}.`,
    );
    if (coldest && hottest) {
      analysis.push(
        `أبرد قراءة ${n1(coldest.min)}°م في ${coldest.date}، وأعلى قراءة ${n1(hottest.max)}°م في ${hottest.date}.`,
      );
    }
    analysis.push(
      `مجموع الحرارة المتراكمة لنمو ${esc(field.cropAr)} فوق ${n1(field.baseC)}°م: ${n1(totalGdd)} يوم-درجة على مدى السجل.`,
    );
    analysis.push(
      `ليالٍ نزلت تحت 3°م: ${coldNights}، منها ${frostNights} ليلة تحت الصفر بمجموع ${n0(frostMinutes)} دقيقة صقيع مسجلة.`,
    );
    analysis.push(
      `أيام تجاوزت فيها الحرارة سقف نمو المحصول (${n1(field.capC)}°م): ${heatDays}، بمجموع ${n0(heatMinutes)} دقيقة حرارة زائدة.`,
    );
    analysis.push(
      partialDays > 0
        ? `تنبيه: ${partialDays} يوماً تغطيته أقل من ست ساعات (موسومة بـ *)، وأرقامها لا تمثل اليوم كاملاً.`
        : 'كل الأيام المسجلة تغطيتها ست ساعات أو أكثر، فالأرقام صالحة للمقارنة.',
    );
  }

  const tableHtml = `
    <table class="grid">
      <thead><tr>
        <th>التاريخ</th><th>أدنى<br>°م</th><th>أعلى<br>°م</th><th>المتوسط<br>°م</th>
        <th>GDD اليومي</th><th>GDD التراكمي</th>
        <th>دقائق برد<br>(تحت 3°م)</th><th>دقائق صقيع<br>(تحت 0°م)</th><th>دقائق حرارة<br>(فوق السقف)</th><th>ساعات<br>القراءة</th>
      </tr></thead>
      <tbody>${rows.length === 0
        ? '<tr><td colspan="10">لا توجد قراءات محفوظة بعد — وصّل العقدة واترك التطبيق يعمل حتى تُسجَّل الأيام.</td></tr>'
        : rows
            .map(
              (row) => `<tr>
          <td>${row.date}</td><td>${n1(row.min)}</td><td>${n1(row.max)}</td><td>${n1(row.mean)}</td>
          <td>${row.gdd === null ? '—' : n1(row.gdd)}</td><td>${row.cumulative === null ? '—' : n1(row.cumulative)}</td>
          <td>${n0(row.cold)}</td><td>${n0(row.frost)}</td><td>${n0(row.heat)}</td>
          <td>${n1(row.hours)}${row.hours < 6 ? ' *' : ''}</td>
        </tr>`,
            )
            .join('')}</tbody>
    </table>
    <p class="note">كل رقم هنا مأخوذ من قراءة حقيقية أرسلها الحساس. الأيام التي لم تُقرأ لا تُقدَّر ولا تُملأ: تظهر بشرطة. GDD يُحسب من أعلى وأدنى حرارة مسجلة في اليوم فوق أساس المحصول ${n1(field.baseC)}°م حتى سقف ${n1(field.capC)}°م.</p>`;

  const body = `
    <section>
      <h2>بطاقة الحقل</h2>
      ${brief}
    </section>

    <section>
      <h2>جدول قراءات الحساس</h2>
      ${tableHtml}
      <h3>تحليل الجدول</h3>${list(analysis)}
    </section>

    ${items.length === 0
      ? `<section><h2>نتيجة الفحص</h2><p class="ok">ليس هناك خطر على نباتاتك</p><p>لم تُسجَّل حرارة متراكمة كافية لظهور أي آفة على ${esc(field.cropAr)} خلال هذه الفترة.</p></section>`
      : items
          .map(
            (item) => `
      <section>
        <h2>${esc(item.nameAr)}</h2>
        <p class="crop">النبات المصاب: ${esc(item.cropAr)}</p>
        <p><strong>درجة الخطورة:</strong> ${esc(item.danger)}</p>
        <p><strong>درجة الثقة (تقديرية):</strong> ${n0(item.confidence)}%</p>
        <p><strong>الحرارة المتراكمة فوق ${n1(item.baseC)}°م:</strong> ${n1(item.pestGdd)} يوم-درجة</p>
        <div class="call">
          <h3>الاستشارة بحسب القراءة</h3>
          ${list(readingAdvice(item, field, lastRow))}
        </div>
        <h3>الأعراض التي تراها على النبات</h3>${list(item.symptomsAr)}
        <h3>أسباب المرض</h3>${list(item.causesAr)}
        <h3>لماذا يظهر في هذا النبات بالذات</h3><p>${esc(item.whyOnPlantAr)}</p>
        <h3>العلاج بعد ظهور الإصابة</h3>${list(item.treatmentAr)}
        <h3>الوقاية قبل الإصابة</h3>${list(item.preventionAr)}
        <p class="src"><strong>المصدر:</strong> ${esc(item.sourceUrl)}</p>
      </section>`,
          )
          .join('')}`;
  win.document.write(`<!doctype html><html dir="rtl" lang="ar"><head><meta charset="utf-8"><title>FrostX — تقرير الحقل والاستشارة</title><style>body{font-family:sans-serif;padding:28px;line-height:1.9;font-size:20px}header{display:flex;align-items:center;gap:16px;border-bottom:2px solid #333;padding-bottom:12px;margin-bottom:20px}header img{width:64px;height:64px}header h1{margin:0;font-size:30px}header p{margin:4px 0 0;font-size:18px;color:#444}section{border:1px solid #999;border-radius:14px;padding:14px 18px;margin-bottom:18px}h2{margin:0 0 8px;font-size:26px}h3{margin:14px 0 4px;font-size:22px}li{font-size:20px;margin-bottom:6px}p.crop{margin:0 0 6px;font-size:18px;color:#555}p.src{font-size:16px;color:#555;word-break:break-all}header button{margin-inline-start:auto;font-size:18px;padding:10px 18px;border-radius:10px;border:1px solid #333;background:#111;color:#fff;cursor:pointer}h2{page-break-after:avoid}h3{page-break-after:avoid}.kv{width:100%;border-collapse:collapse;margin-bottom:6px}.kv th,.kv td{border:1px solid #bbb;padding:8px 10px;font-size:17px;text-align:right}.kv th{background:#f2f2f2;width:16%}.grid{width:100%;border-collapse:collapse;font-size:15px}.grid th,.grid td{border:1px solid #999;padding:6px 7px;text-align:center}.grid th{background:#eee;font-size:14px}.grid tbody tr:nth-child(even){background:#fafafa}.note{font-size:15px;color:#444}.call{border:2px solid #333;border-radius:12px;padding:10px 14px;margin:12px 0;background:#f7f7f7}.call h3{margin-top:0}.ok{font-size:24px;font-weight:bold;border:2px solid #333;border-radius:12px;padding:12px 16px;text-align:center}@media print{table{page-break-inside:auto}tr{page-break-inside:avoid}section{page-break-inside:auto}header button{display:none}}</style></head><body><header><img src="${esc(logo)}" alt="FrostX"><div><h1>FrostX — تقرير الحقل والاستشارة</h1><p>${esc(field.cropAr)} — تقرير الحقل وقراءات الحساس · ${esc(stamp)}</p></div><button onclick="window.print()">طباعة / حفظ PDF</button></header>${body}</body></html>`);
  win.document.close();
  win.focus();
}

/** Real samples only: the curve is drawn from frames the node actually sent. */
function seriesPath(points: Sample[]) {
  if (points.length < 2) return null;

  const values = points.map((point) => point.t);
  const min = Math.min(...values);
  const max = Math.max(...values);
  const pad = Math.max(0.6, (max - min) * 0.18);
  const lo = min - pad;
  const hi = max + pad;

  const width = 320;
  const height = 122;
  const step = width / (points.length - 1);
  const coords = points.map((point, index) => {
    const x = index * step;
    const y = height - ((point.t - lo) / (hi - lo)) * height;
    return `${index === 0 ? 'M' : 'L'}${x.toFixed(1)} ${y.toFixed(1)}`;
  });

  return {
    line: coords.join(' '),
    area: `${coords.join(' ')} L${width} ${height} L0 ${height} Z`,
    min,
    max,
  };
}

export function FrostApp() {
  const device = useDevice();

  const [lang, setLang] = useState<Lang>('ar');
  const [theme, setTheme] = useState<Theme>('dark');
  const [tab, setTab] = useState<Tab>('status');
  const [channel, setChannel] = useState<TransportKind>('lan');
  const [url, setUrl] = useState('');
  const [urlNote, setUrlNote] = useState<UrlNote>(null);
  const [serialOk, setSerialOk] = useState(false);
  const [samples, setSamples] = useState<Sample[]>([]);
  const [days, setDays] = useState<DayBucket[]>([]);
  const [crop, setCrop] = useState<CropId>('potato');
  const daysRef = useRef<DayBucket[]>([]);
  const dirtyRef = useRef(false);
  const [pending, setPending] = useState<'pump' | 'fan' | 'mode' | null>(null);
  const [notificationPermission, setNotificationPermission] = useState<
    NotificationPermission | 'unsupported'
  >('default');
  // The board's shared key. Session-only unless the operator asks for it to be
  // remembered, and read through a ref by the transport so typing it needs no
  // reconnect.
  const [controlKey, setControlKey] = useState('');
  const [rememberKey, setRememberKey] = useState(false);
  const [commandError, setCommandError] = useState<string | null>(null);
  const controlKeyRef = useRef('');
  const lastFrostAlert = useRef<string | null>(null);
  // Nothing is written back to storage until the saved choices are restored,
  // otherwise the defaults overwrite them on the first render.
  const [ready, setReady] = useState(false);

  const t = COPY[lang];
  const dir = lang === 'ar' ? 'rtl' : 'ltr';

  useEffect(() => {
    const storedTheme = window.localStorage.getItem('frostx-app-theme');
    const storedLang = window.localStorage.getItem('frostx-app-lang');
    if (storedTheme === 'light' || storedTheme === 'dark') setTheme(storedTheme);
    if (storedLang === 'ar' || storedLang === 'en' || storedLang === 'fr') setLang(storedLang);

    const storedKey = window.localStorage.getItem(KEY_STORE);
    if (storedKey) {
      controlKeyRef.current = storedKey;
      setControlKey(storedKey);
      setRememberKey(true);
    }
    setReady(true);
  }, []);

  useEffect(() => {
    controlKeyRef.current = controlKey;
    if (!ready) return;
    if (rememberKey && controlKey.trim()) window.localStorage.setItem(KEY_STORE, controlKey);
    else window.localStorage.removeItem(KEY_STORE);
  }, [ready, rememberKey, controlKey]);

  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = dir;
    if (!ready) return;
    window.localStorage.setItem('frostx-app-theme', theme);
    window.localStorage.setItem('frostx-app-lang', lang);
  }, [ready, theme, lang, dir]);

  // Installable in a browser. The packaged app skips it on purpose: its assets
  // ship inside the APK, and a service worker left over from a previous version
  // would keep serving the old bundle after an update.
  useEffect(() => {
    if (process.env.NODE_ENV !== 'production' || !('serviceWorker' in navigator)) return;
    if (isNativeApp()) {
      void navigator.serviceWorker
        .getRegistrations()
        .then((registrations) => Promise.all(registrations.map((r) => r.unregister())))
        .catch(() => undefined);
      return;
    }
    const register = () => {
      void navigator.serviceWorker.register('/sw.js').catch(() => undefined);
    };
    if (document.readyState === 'complete') register();
    else window.addEventListener('load', register, { once: true });
  }, []);

  useEffect(() => {
    setSerialOk(SerialTransport.isSupported());
  }, []);

  // Same link the site accepts (?channel=lan&url=...), kept on the phone.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const queryChannel = params.get('channel');
    const queryUrl = params.get('url');

    let nextChannel: TransportKind = 'lan';
    let nextUrl = '';

    const stored = window.localStorage.getItem(LINK_KEY);
    if (stored) {
      try {
        const parsed = JSON.parse(stored) as { channel?: TransportKind; url?: string };
        if (
          parsed.channel === 'lan' ||
          parsed.channel === 'ws' ||
          parsed.channel === 'serial' ||
          parsed.channel === 'virtual'
        ) {
          nextChannel = parsed.channel;
        }
        if (typeof parsed.url === 'string') nextUrl = parsed.url;
      } catch {
        /* a corrupt entry simply means no saved link */
      }
    }

    if (
      queryChannel === 'lan' ||
      queryChannel === 'ws' ||
      queryChannel === 'serial' ||
      queryChannel === 'virtual'
    ) {
      nextChannel = queryChannel;
    }
    if (queryUrl && (queryChannel === 'lan' || queryChannel === 'ws')) {
      const check = checkEndpoint(queryUrl, queryChannel);
      if (check.ok && check.local) nextUrl = queryUrl;
      else setUrlNote('blocked');
    }

    setChannel(nextChannel);
    setUrl(nextUrl);

    let timer = 0;
    if (nextChannel === 'virtual' || (nextChannel !== 'serial' && nextUrl)) {
      const check = nextChannel === 'virtual' ? { ok: true } : checkEndpoint(nextUrl, nextChannel);
      // A frame later, so a development remount cannot tear the socket down
      // before it opens. Nothing is invented when the node is absent: the app
      // simply stays offline until it answers.
      if (check.ok)
        timer = window.setTimeout(
          () => void device.connect(nextChannel, nextUrl, () => controlKeyRef.current),
          450,
        );
    }
    return () => window.clearTimeout(timer);
    // Restored once; later connects are explicit taps.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!ready) return;
    window.localStorage.setItem(LINK_KEY, JSON.stringify({ channel, url }));
  }, [ready, channel, url]);

  // Saved day buckets and the chosen crop survive a reload; nothing else does.
  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(DAYS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as { version?: number; days?: DayBucket[] };
        if (parsed.version === 1 && Array.isArray(parsed.days)) {
          const clean = parsed.days
            .filter(
              (bucket) =>
                bucket &&
                typeof bucket.date === 'string' &&
                // Drop buckets written by the old uptime timestamp (1970).
                bucket.date >= '2000-01-01' &&
                Number.isFinite(bucket.min) &&
                Number.isFinite(bucket.max) &&
                Number.isFinite(bucket.count),
            )
            .slice(-31);
          setDays(clean);
          daysRef.current = clean;
        }
      }

      const storedCrop = window.localStorage.getItem(CROP_KEY);
      if (storedCrop && (CROP_IDS as string[]).includes(storedCrop)) setCrop(storedCrop as CropId);
    } catch {
      /* an unreadable store starts from zero, it does not stop the app */
    }
  }, []);

  useEffect(() => {
    daysRef.current = days;
  }, [days]);

  useEffect(() => {
    if (ready) window.localStorage.setItem(CROP_KEY, crop);
  }, [ready, crop]);

  // Mark the store dirty on each change; a timer writes it every few seconds,
  // so a reading every second never postpones the write forever.
  useEffect(() => {
    if (!ready || days.length === 0) return;
    dirtyRef.current = true;
  }, [ready, days]);

  useEffect(() => {
    const flush = () => {
      if (daysRef.current.length === 0) return;
      dirtyRef.current = false;
      try {
        window.localStorage.setItem(DAYS_KEY, JSON.stringify({ version: 1, days: daysRef.current }));
      } catch {
        /* storage full or blocked: readings still work for this session */
      }
    };
    const tick = () => {
      if (dirtyRef.current) flush();
    };
    const onHidden = () => {
      if (document.visibilityState === 'hidden') flush();
    };

    const timer = window.setInterval(tick, 5000);
    document.addEventListener('visibilitychange', onHidden);
    window.addEventListener('pagehide', flush);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', onHidden);
      window.removeEventListener('pagehide', flush);
      flush();
    };
  }, []);

  // Keep a real session record and roll it into the day bucket as it arrives.
  // Nothing is synthesised when frames stop.
  useEffect(() => {
    const reading = device.telemetry;
    if (!reading || reading.t === null) return;
    const value = reading.t;
    const stamp = reading.ts || Date.now();
    const pump = reading.pump;
    const fan = reading.fan;

    setSamples((prev) => {
      const last = prev[prev.length - 1];
      if (last && last.ts === stamp && last.t === value) return prev;
      return [...prev, { ts: stamp, t: value, pump, fan }].slice(-2400);
    });

    setDays((prev) => {
      const key = dayKey(stamp);
      const sample = { ts: stamp, t: value, pump, fan };
      const existing = prev.some((bucket) => bucket.date === key);
      const next = existing
        ? prev.map((bucket) => (bucket.date === key ? addReading(bucket, sample) : bucket))
        : [...prev, addReading(createBucket(key, stamp), sample)];
      return next.sort((a, b) => (a.date < b.date ? -1 : 1)).slice(-31);
    });
  }, [device.telemetry]);

  useEffect(() => {
    if (device.status === 'idle') setSamples([]);
  }, [device.status]);

  const telemetry = device.telemetry ?? emptyTelemetry();
  const connected = device.status === 'connected';
  const state = STATE_OF[telemetry.signal];
  // The channel may refuse commands (external gateway, browser on the LAN); a
  // LAN command also needs the board's key before the relays unlock.
  const keyReady = controlKey.trim().length > 0;
  const canCommand = connected && !device.readOnly && (device.kind !== 'lan' || keyReady);
  const mode = telemetry.mode;
  const autoMode = (mode ?? 'auto') === 'auto';
  const pumpStopBlocked = telemetry.pump && !pumpStopAllowed(telemetry.signal);
  const forecast = telemetry.forecast;
  // "Any slight doubt": the node's dawn air forecast at or below the warning
  // band (7 °C), or a reading already inside that band. The canopy runs a few
  // degrees colder, so a 8 °C air forecast can still mean a 3 °C leaf.
  const frostWatch =
    connected &&
    (state === 'frost' || state === 'warn' || (forecast !== null && forecast <= BAND_OK));
  const alertState =
    connected && !telemetry.sensorOk ? 'unknown' : frostWatch && state === 'ok' ? 'warn' : state;
  const noRisk = connected && state === 'ok' && !frostWatch;

  useEffect(() => {
    if (typeof Notification === 'undefined') {
      setNotificationPermission('unsupported');
      return;
    }
    setNotificationPermission(Notification.permission);
  }, []);

  // One phone warning per risk band. Permission is requested by the visible
  // button below, never on load: browsers reject a permission prompt that has
  // no user gesture behind it.
  useEffect(() => {
    if (!frostWatch) {
      lastFrostAlert.current = null;
      return;
    }
    if (typeof Notification === 'undefined' || Notification.permission !== 'granted') return;
    const key = forecast !== null ? `f${Math.ceil(forecast)}` : state;
    if (lastFrostAlert.current === key) return;
    lastFrostAlert.current = key;
    try {
      new Notification(t.notifyTitle, {
        body:
          forecast !== null
            ? t.notifyBody.replace('{t}', forecast.toFixed(1))
            : t.frostBody,
        tag: 'frostx-frost',
      });
    } catch {
      // Some browsers expose Notification but refuse it outside a secure
      // context. The in-app warning above remains the source of truth.
    }
  }, [frostWatch, forecast, state, t, notificationPermission]);

  const enableAlerts = async () => {
    if (typeof Notification === 'undefined') return;
    const permission = await Notification.requestPermission();
    setNotificationPermission(permission);
  };

  const gauge = useMemo(() => {
    const ratio =
      telemetry.t === null ? 0 : Math.min(1, Math.max(0, (telemetry.t + 8) / 22));
    return { ratio, dash: 2 * Math.PI * 78 };
  }, [telemetry.t]);

  const tone =
    state === 'frost' ? '#ff6b6b' : state === 'warn' ? '#ffb45c' : state === 'ok' ? '#7ee0b8' : '#8fa3bb';

  const chart = useMemo(() => seriesPath(samples), [samples]);

  const stats = useMemo(() => {
    if (samples.length === 0) return null;
    const values = samples.map((sample) => sample.t);
    const span = samples[samples.length - 1].ts - samples[0].ts;
    return {
      min: Math.min(...values),
      max: Math.max(...values),
      count: samples.length,
      minutes: Math.max(0, Math.round(span / 60000)),
    };
  }, [samples]);

  const nowStamp = Date.now();
  const todayBucket = days.find((bucket) => bucket.date === dayKey(nowStamp));
  const yesterdayBucket = days.find((bucket) => bucket.date === dayKey(nowStamp - DAY_MS));
  const cropSpec = CROPS[crop];
  const gddToday = gddFor(todayBucket, cropSpec);
  const gddYesterday = gddFor(yesterdayBucket, cropSpec);
  const gddDelta = gddToday !== null && gddYesterday !== null ? gddToday - gddYesterday : null;
  const gddSum = gddTotal(days, cropSpec);
  const provisional = todayBucket ? isProvisional(todayBucket, nowStamp) : true;
  const todayCoverage = coverage(todayBucket);
  const week = useMemo(() => weekSeries(days, cropSpec, Date.now()), [days, cropSpec]);
  const weekMax = Math.max(1, ...week.map((point) => point.gdd ?? 0));
  const profile = useMemo(() => thermalProfile(samples), [samples]);
  const trend = useMemo(() => linearTrend(samples), [samples]);
  const protection = useMemo(() => protectionStats(samples), [samples]);
  const to3 = trend && telemetry.t !== null ? minutesTo(trend.rate, telemetry.t, BAND_WARN) : null;
  const to0 = trend && telemetry.t !== null ? minutesTo(trend.rate, telemetry.t, 0) : null;

  const rhValue =
    telemetry.rh ??
    (telemetry.dew !== undefined && telemetry.t !== null
      ? relativeHumidity(telemetry.t, telemetry.dew)
      : undefined);
  const dewValue =
    telemetry.dew ??
    (telemetry.rh !== undefined && telemetry.t !== null
      ? dewPoint(telemetry.t, telemetry.rh)
      : undefined);
  const frostValue = dewValue !== undefined ? frostPoint(dewValue) : undefined;
  const vpdValue =
    telemetry.t !== null && dewValue !== undefined
      ? (saturationVapourPressure(telemetry.t) - saturationVapourPressure(dewValue)) / 10
      : undefined;
  const hasHumidity = rhValue !== undefined || dewValue !== undefined;

  const clock = (ts: number) =>
    new Date(ts).toLocaleTimeString(lang, { hour: '2-digit', minute: '2-digit', hour12: false });
  const eta = (value: number | null) =>
    value === null ? '—' : value <= 0.5 ? t.now : t.minutesShort.replace('{n}', String(Math.round(value)));
  const duration = (minutes: number) =>
    !Number.isFinite(minutes) || minutes <= 0
      ? t.hoursShort.replace('{n}', '0.0')
      : minutes < 60
        ? t.minutesShort.replace('{n}', String(Math.round(minutes)))
        : t.hoursShort.replace('{n}', (minutes / 60).toFixed(1));

  const age = telemetry.ts ? Math.max(0, Math.round((Date.now() - telemetry.ts) / 1000)) : null;
  const [, setClock] = useState(0);

  // Ticks the age label only; no values are produced here.
  useEffect(() => {
    const id = window.setInterval(() => setClock((value) => value + 1), 1000);
    return () => window.clearInterval(id);
  }, []);

  const statusText =
    device.status === 'connecting' ? t.connecting : connected ? t.online : t.offline;

  const channelName =
    channel === 'virtual' ? t.virtual : channel === 'serial' ? t.usb : channel === 'ws' ? t.ws : t.lan;
  const channelDesc =
    channel === 'virtual'
      ? t.virtualDesc
      : channel === 'serial'
        ? t.usbDesc
        : channel === 'ws'
          ? t.wsDesc
          : t.lanDesc;
  const needsUrl = channel === 'lan' || channel === 'ws';

  const logText = useCallback(
    (entry: LogEntry): string => {
      switch (entry.code) {
        case 'connected':
          return t.logConnected;
        case 'disconnected':
          return t.logDisconnected;
        case 'error':
          return `${t.logError}${entry.value ? ` · ${entry.value}` : ''}`;
        case 'signal':
          return `${t.logSignal} → ${t[(entry.value as 'ok' | 'warn' | 'frost' | 'unknown') ?? 'unknown']}`;
        case 'pump':
          return `${t.logPump} → ${entry.value ? t.on : t.off}`;
        case 'fan':
          return `${t.logFan} → ${entry.value ? t.on : t.off}`;
        case 'mode':
          return `${t.logMode} → ${t[(entry.value as 'auto' | 'manual') ?? 'auto']}`;
        default:
          return '';
      }
    },
    [t],
  );

  /** Turns the board's refusal into the sentence the operator needs. */
  const commandErrorText = (message: string): string => {
    if (message.includes('pump-locked')) return t.pumpLock;
    if (message.includes('unauthorized')) return t.errUnauthorized;
    if (message.includes('control-disabled')) return t.errDisabled;
    if (message.includes('control-key-missing')) return t.controlKeyMissing;
    if (message.includes('ws-external-read-only')) return t.wsReadOnly;
    if (message.includes('lan-is-read-only')) return t.browserReadOnly;
    return t.sendFail;
  };

  const send = async (command: DeviceCommand) => {
    setPending(command.cmd);
    setCommandError(null);
    try {
      await device.send(command);
    } catch (error) {
      setCommandError(commandErrorText(error instanceof Error ? error.message : String(error)));
    } finally {
      window.setTimeout(() => setPending(null), 900);
    }
  };

  const toggle = (cmd: 'pump' | 'fan') => {
    if (cmd === 'pump' && telemetry.pump && pumpStopBlocked) return;
    void send({ cmd, on: cmd === 'pump' ? !telemetry.pump : !telemetry.fan });
  };

  const setMode = (next: DeviceMode) => {
    if ((mode ?? 'auto') === next) return;
    void send({ cmd: 'mode', auto: next === 'auto' });
  };

  const connect = () => {
    if (channel === 'serial' || channel === 'virtual') {
      setUrlNote(null);
      void device.connect(channel, url, () => controlKeyRef.current);
      return;
    }

    const check = checkEndpoint(url, channel);
    if (!check.ok) {
      setUrlNote('invalid');
      return;
    }

    // In the packaged app http:// is fine: the native bridge is not a web page
    // and does not apply mixed-content rules.
    if (
      !isNativeApp() &&
      window.location.protocol === 'https:' &&
      url.trim().startsWith('http://')
    ) {
      setUrlNote('mixed');
      return;
    }

    setUrlNote(check.local ? null : 'external');
    setCommandError(null);
    void device.connect(channel, url, () => controlKeyRef.current);
  };

  const filteredUrlNote = urlNote;

  return (
    <div className="fx" dir={dir} data-theme={theme} data-lang={lang}>
      <style>{CSS}</style>

      <svg width="0" height="0" aria-hidden="true" style={{ position: 'absolute' }}>
        <defs>
          <linearGradient id="fx-arc" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#6fd3ff" />
            <stop offset="60%" stopColor="#7ee0b8" />
            <stop offset="100%" stopColor="#9b8cff" />
          </linearGradient>
          <linearGradient id="fx-area" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="rgba(111,211,255,0.42)" />
            <stop offset="100%" stopColor="rgba(111,211,255,0)" />
          </linearGradient>
        </defs>
      </svg>

      <header className="fx-top">
        <div className="fx-brand">
          <span className="fx-mark" aria-hidden="true">
            <Snowflake size={17} strokeWidth={2.4} />
          </span>
          <div>
            <p className="fx-name">{t.app}</p>
            <p className="fx-place">
              <span className={`fx-dot fx-dot--${connected ? state : 'unknown'}`} aria-hidden="true" />
              {statusText}
              {connected ? ` · ${channelName}` : ''}
            </p>
          </div>
        </div>

        <div className="fx-tools">
          <button
            type="button"
            className="fx-icon"
            aria-label={t.theme}
            onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
          >
            {theme === 'dark' ? <Sun size={17} /> : <Moon size={17} />}
          </button>
          <button
            type="button"
            className="fx-icon fx-lang"
            aria-label={t.language}
            onClick={() => setLang(lang === 'ar' ? 'en' : lang === 'en' ? 'fr' : 'ar')}
          >
            {lang.toUpperCase()}
          </button>
        </div>
      </header>

      <main className="fx-scroll" key={tab}>
        {tab === 'status' && (
          <section className="fx-page">
            <button
              type="button"
              className="fx-chip-btn is-active"
              onClick={() => setCrop((current) => (current === 'potato' ? 'tomato' : 'potato'))}
            >
              {t.crops[crop === 'potato' ? 'tomato' : 'potato']}
            </button>
            <div className="fx-hero">
              <div className="fx-gauge">
                <svg viewBox="0 0 190 190" aria-hidden="true">
                  <circle cx="95" cy="95" r="78" className="fx-track" />
                  <circle
                    cx="95"
                    cy="95"
                    r="78"
                    fill="none"
                    stroke={tone}
                    strokeWidth={18}
                    strokeLinecap="round"
                    opacity={0.16}
                    strokeDasharray={`${gauge.dash}`}
                    strokeDashoffset={gauge.dash * (1 - gauge.ratio)}
                  />
                  <circle
                    cx="95"
                    cy="95"
                    r="78"
                    className="fx-arc"
                    stroke="url(#fx-arc)"
                    strokeDasharray={`${gauge.dash}`}
                    strokeDashoffset={gauge.dash * (1 - gauge.ratio)}
                  />
                </svg>

                <div className="fx-gauge-text">
                  <span className="fx-temp" data-state={state} aria-live="polite">
                    {telemetry.t === null ? '—' : telemetry.t.toFixed(1)}
                    {telemetry.t !== null && <sup>°C</sup>}
                  </span>
                  <span className="fx-gauge-label">{t.reading}</span>
                  <span className={`fx-state fx-state--${state}`}>{t[state]}</span>
                </div>
              </div>

              <div className="fx-pairs">
                <div className="fx-pair">
                  <span>{t.age}</span>
                  <strong>
                    {age === null ? '—' : age < 3 ? t.now : t.ago.replace('{n}', String(age))}
                  </strong>
                </div>
                <div className="fx-pair">
                  <span>{t.signal}</span>
                  <strong>{telemetry.rssi !== undefined ? `${telemetry.rssi} dBm` : '—'}</strong>
                </div>
              </div>

              <div className="fx-strip">
                <button type="button" className="fx-tile" onClick={() => setTab('log')}>
                  <span>{t.gddToday}</span>
                  <strong>{gddToday === null ? '—' : gddToday.toFixed(1)}</strong>
                  <em>
                    {gddToday === null ? t.noReading : provisional ? t.provisional : t.final}
                    {gddDelta !== null
                      ? ` · ${gddDelta >= 0 ? '+' : '−'}${Math.abs(gddDelta).toFixed(1)}`
                      : ''}
                  </em>
                </button>
                <div
                  className={`fx-tile ${
                    todayBucket && todayBucket.count > 0 && todayBucket.min < BAND_WARN ? 'fx-tile--cold' : ''
                  }`}
                >
                  <span>{t.minToday}</span>
                  <strong>
                    {todayBucket && todayBucket.count > 0 ? `${todayBucket.min.toFixed(1)}°` : '—'}
                  </strong>
                  <em>{todayBucket && todayBucket.count > 0 ? clock(todayBucket.minAt) : t.noReading}</em>
                </div>
              </div>

              <div className={`fx-alert fx-alert--${connected ? alertState : 'unknown'}`}>
                <span className="fx-alert-dot" aria-hidden="true" />
                <div>
                  <p className="fx-alert-title">
                    {connected
                      ? telemetry.sensorOk
                        ? t[alertState]
                        : t.sensorFault
                      : t.offline}
                  </p>
                  <p className="fx-alert-meta">
                    {connected
                      ? !telemetry.sensorOk
                        ? t.sensorFault
                        : noRisk
                          ? t.noRisk
                          : state === 'frost'
                            ? t.frostBody
                            : state === 'warn'
                              ? t.warnBody
                              : frostWatch && forecast !== null
                                ? t.notifyBody.replace('{t}', forecast.toFixed(1))
                                : t.bandNote
                                    .replace('{ok}', String(BAND_OK))
                                    .replace('{warn}', String(BAND_WARN))
                      : t.unknownBody}
                    {connected &&
                    telemetry.sensorOk &&
                    forecast !== null &&
                    !(state === 'ok' && frostWatch)
                      ? ` · ${t.forecastLabel}: ${forecast.toFixed(1)}°`
                      : ''}
                  </p>
                  {connected && telemetry.sensorOk && notificationPermission === 'default' && (
                    <button type="button" className="fx-alert-action" onClick={() => void enableAlerts()}>
                      {t.enableAlerts}
                    </button>
                  )}
                  {connected &&
                    (notificationPermission === 'unsupported' || notificationPermission === 'denied') && (
                      <p className="fx-alert-meta">{t.alertsBlocked}</p>
                    )}
                  {connected && telemetry.pumpLimit && (
                    <p className="fx-alert-meta fx-strong-warn">{t.pumpLimit}</p>
                  )}
                </div>
              </div>

              <div className="fx-quick">
                <button
                  type="button"
                  className={`fx-quick-btn ${telemetry.pump ? 'is-on' : ''}`}
                  aria-pressed={telemetry.pump}
                  disabled={!canCommand || autoMode}
                  onClick={() => toggle('pump')}
                >
                  <span className="fx-quick-icon" aria-hidden="true">
                    <Droplets size={19} />
                  </span>
                  <span className="fx-quick-text">
                    <span>{t.pump}</span>
                    <strong>{telemetry.pump ? t.on : t.off}</strong>
                  </span>
                </button>
                <button
                  type="button"
                  className={`fx-quick-btn ${telemetry.fan ? 'is-on' : ''}`}
                  aria-pressed={telemetry.fan}
                  disabled={!canCommand || autoMode}
                  onClick={() => toggle('fan')}
                >
                  <span className="fx-quick-icon" aria-hidden="true">
                    <Fan size={19} className={telemetry.fan ? 'spin' : ''} />
                  </span>
                  <span className="fx-quick-text">
                    <span>{t.fan}</span>
                    <strong>{telemetry.fan ? t.on : t.off}</strong>
                  </span>
                </button>
              </div>

              <p className="fx-fine">
                <Wifi size={12} aria-hidden="true" /> {connected ? t.source : t.offlineControl}
              </p>
            </div>
          </section>
        )}

        {tab === 'control' && (
          <section className="fx-page">
            <div className="fx-row-head">
              <h2 className="fx-h2">{t.control}</h2>
              <button type="button" className="fx-ghost" onClick={() => void device.disconnect()}>
                {t.disconnect}
              </button>
            </div>

            <div className="fx-card fx-mode">
              <div>
                <p className="fx-farm-name">{t.mode}</p>
                <p className="fx-farm-meta">
                  {!connected
                    ? t.offlineControl
                    : mode === null
                      ? t.modeUnknown
                      : autoMode
                        ? t.autoNote.replace('{t}', String(BAND_WARN))
                        : t.manualNote}
                </p>
              </div>
              <div className="fx-seg" role="group" aria-label={t.mode}>
                <span className="fx-seg-pill" data-pos={autoMode ? 0 : 1} />
                {(['auto', 'manual'] as DeviceMode[]).map((option) => (
                  <button
                    key={option}
                    type="button"
                    className={autoMode === (option === 'auto') ? 'is-active' : ''}
                    aria-pressed={autoMode === (option === 'auto')}
                    disabled={!canCommand || pending === 'mode'}
                    onClick={() => setMode(option)}
                  >
                    {t[option]}
                  </button>
                ))}
              </div>
            </div>

            {connected && device.readOnly && (
              <p className="fx-note fx-note--warn" role="status">
                {device.kind === 'ws' ? t.wsReadOnly : t.browserReadOnly}
              </p>
            )}

            {commandError && (
              <p className="fx-note fx-note--warn" role="status">
                {commandError}
              </p>
            )}

            <div className="fx-list">
              {([
                { id: 'pump' as const, icon: Droplets, label: t.pump, active: telemetry.pump },
                { id: 'fan' as const, icon: Fan, label: t.fan, active: telemetry.fan },
              ]).map((row) => {
                const Icon = row.icon;
                const locked = row.id === 'pump' && telemetry.pump && pumpStopBlocked;
                return (
                  <div key={row.id} className="fx-card fx-device">
                    <div className="fx-device-main">
                      <span className="fx-device-icon" aria-hidden="true">
                        <Icon size={18} className={row.id === 'fan' && row.active ? 'spin' : ''} />
                      </span>
                      <div>
                        <p className="fx-device-name">{row.label}</p>
                        <p className="fx-device-meta">{row.active ? t.on : t.off}</p>
                      </div>
                    </div>

                    <button
                      type="button"
                      className={`fx-switch ${row.active ? 'is-on' : ''}`}
                      role="switch"
                      aria-checked={row.active}
                      aria-label={row.label}
                      disabled={!canCommand || autoMode || locked || pending === row.id}
                      onClick={() => toggle(row.id)}
                    >
                      <span className="fx-knob" />
                    </button>
                  </div>
                );
              })}
            </div>

            {pumpStopBlocked && <p className="fx-note fx-note--warn">{t.pumpLock}</p>}
            {connected && telemetry.pumpLimit && (
              <p className="fx-note fx-note--warn">{t.pumpLimit}</p>
            )}
            {connected && device.kind === 'lan' && <p className="fx-note">{t.readOnlyLan}</p>}
            {!connected && (
              <button type="button" className="fx-btn" onClick={() => setTab('link')}>
                {t.openLink}
              </button>
            )}
            <p className="fx-note">{t.why}</p>
          </section>
        )}

        {tab === 'log' && (
          <section className="fx-page">
            <h2 className="fx-h2">{t.analysis}</h2>

            <div className="fx-card fx-gdd-card">
              <div className="fx-gdd-head">
                <div>
                  <p className="fx-farm-name">{t.gdd}</p>
                  <p className="fx-farm-meta">
                    {t.baseCap
                      .replace('{base}', String(cropSpec.base))
                      .replace('{cap}', String(cropSpec.cap))}
                  </p>
                </div>
                <span className="fx-chip">
                  {gddToday === null ? t.noReading : provisional ? t.provisional : t.final}
                </span>
              </div>

              <div className="fx-gdd-figures">
                <div>
                  <strong>{gddToday === null ? '—' : gddToday.toFixed(1)}</strong>
                  <span>{t.gddToday}</span>
                </div>
                <div>
                  <strong>{gddSum.days ? gddSum.total.toFixed(1) : '—'}</strong>
                  <span>
                    {t.gddAccum} · {gddSum.days} {t.daysUnit}
                  </span>
                </div>
              </div>

              <div className="fx-chips" role="group" aria-label={t.cropLabel}>
                {CROP_IDS.map((id) => (
                  <button
                    key={id}
                    type="button"
                    className={`fx-chip-btn ${crop === id ? 'is-active' : ''}`}
                    aria-pressed={crop === id}
                    onClick={() => setCrop(id)}
                  >
                    {t.crops[id]}
                  </button>
                ))}
              </div>

              <div className="fx-bars fx-bars--small">
                {week.map((point) => (
                  <div key={point.date} className={`fx-bar ${point.today ? 'fx-bar--today' : ''}`}>
                    <span
                      className="fx-bar-fill"
                      style={{
                        height: `${
                          point.gdd === null ? 0 : Math.max(6, (point.gdd / weekMax) * 100)
                        }%`,
                      }}
                    />
                    <span className="fx-bar-label">{point.label}</span>
                  </div>
                ))}
              </div>

              <p className="fx-note">{t.coverageNote.replace('{h}', duration(todayCoverage * 60))}</p>
            </div>

            <div className="fx-card fx-rows">
              <div className="fx-line">
                <span>{t.minToday}</span>
                <strong>
                  {todayBucket && todayBucket.count > 0
                    ? `${todayBucket.min.toFixed(1)}° · ${t.atTime.replace('{t}', clock(todayBucket.minAt))}`
                    : '—'}
                </strong>
              </div>
              <div className="fx-line">
                <span>{t.maxToday}</span>
                <strong>
                  {todayBucket && todayBucket.count > 0
                    ? `${todayBucket.max.toFixed(1)}° · ${t.atTime.replace('{t}', clock(todayBucket.maxAt))}`
                    : '—'}
                </strong>
              </div>
              <div className="fx-line">
                <span>{t.samples}</span>
                <strong>{duration(todayCoverage * 60)}</strong>
              </div>
            </div>

            <div className="fx-card fx-rows">
              <div className="fx-line">
                <span>{t.coldHours}</span>
                <strong className={profile.coldHours > 0 ? 'fx-strong-warn' : ''}>
                  {duration(profile.coldHours * 60)}
                </strong>
              </div>
              <div className="fx-line">
                <span>{t.frostHours}</span>
                <strong className={profile.frostHours > 0 ? 'fx-strong-frost' : ''}>
                  {duration(profile.frostHours * 60)}
                </strong>
              </div>
              <div className="fx-line">
                <span>{t.coldDose}</span>
                <strong>{Math.round(profile.coldDose)}</strong>
              </div>
              <div className="fx-line">
                <span>{t.heatHours}</span>
                <strong>{duration(profile.heatHours * 60)}</strong>
              </div>
            </div>

            <h3 className="fx-h3">{t.trendBlock}</h3>
            <div className="fx-card fx-rows">
              <div className="fx-line">
                <span>{t.rate}</span>
                <strong className="fx-mono">
                  {trend
                    ? `${trend.rate >= 0 ? '+' : '−'}${Math.abs(trend.rate).toFixed(2)} ${t.perHour}`
                    : '—'}
                </strong>
              </div>
              <div className="fx-line">
                <span>{t.until3}</span>
                <strong>{eta(to3)}</strong>
              </div>
              <div className="fx-line">
                <span>{t.until0}</span>
                <strong>{eta(to0)}</strong>
              </div>
              <p className="fx-note">
                {trend ? (trend.rate > 0.05 ? t.warming : t.trendNote) : t.needData}
              </p>
            </div>

            <h3 className="fx-h3">{t.protectionBlock}</h3>
            <div className="fx-card fx-rows">
              <div className="fx-line">
                <span>{t.pumpCold}</span>
                <strong>{duration(protection.pumpHours * 60)}</strong>
              </div>
              <div className="fx-line">
                <span>{t.fanCold}</span>
                <strong>{duration(protection.fanHours * 60)}</strong>
              </div>
            </div>

            {hasHumidity ? (
              <>
                <h3 className="fx-h3">{t.humidityBlock}</h3>
                <div className="fx-card fx-rows">
                  {rhValue !== undefined && (
                    <div className="fx-line">
                      <span>{t.rh}</span>
                      <strong>{rhValue.toFixed(0)} %</strong>
                    </div>
                  )}
                  {dewValue !== undefined && (
                    <div className="fx-line">
                      <span>{t.dew}</span>
                      <strong>{dewValue.toFixed(1)}°</strong>
                    </div>
                  )}
                  {frostValue !== undefined && (
                    <div className="fx-line">
                      <span>{t.frostPoint}</span>
                      <strong>{frostValue.toFixed(1)}°</strong>
                    </div>
                  )}
                  {vpdValue !== undefined && (
                    <div className="fx-line">
                      <span>{t.vpd}</span>
                      <strong>{vpdValue.toFixed(2)} kPa</strong>
                    </div>
                  )}
                </div>
              </>
            ) : (
              <p className="fx-note">{t.noHumidity}</p>
            )}

            <h3 className="fx-h3">
              <TrendingUp size={14} aria-hidden="true" /> {t.series}
            </h3>

            <div className="fx-card fx-chart">
              {chart ? (
                <svg viewBox="0 0 320 122" preserveAspectRatio="none" aria-hidden="true">
                  <path d={chart.area} fill="url(#fx-area)" />
                  <path
                    d={chart.line}
                    fill="none"
                    stroke="#6fd3ff"
                    strokeWidth={2}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    vectorEffect="non-scaling-stroke"
                  />
                </svg>
              ) : (
                <p className="fx-empty">{t.seriesEmpty}</p>
              )}
              {chart && (
                <div className="fx-chart-axis">
                  <span>{chart.min.toFixed(1)}°</span>
                  <span>
                    {new Date(samples[0].ts).toLocaleTimeString(lang, { hour12: false })} →{' '}
                    {new Date(samples[samples.length - 1].ts).toLocaleTimeString(lang, { hour12: false })}
                  </span>
                  <span>{chart.max.toFixed(1)}°</span>
                </div>
              )}
            </div>

            <div className="fx-stats">
              <div className="fx-stat">
                <span>{t.minimum}</span>
                <strong>{stats ? `${stats.min.toFixed(1)}°` : '—'}</strong>
              </div>
              <div className="fx-stat">
                <span>{t.maximum}</span>
                <strong>{stats ? `${stats.max.toFixed(1)}°` : '—'}</strong>
              </div>
              <div className="fx-stat">
                <span>{t.samples}</span>
                <strong>{stats ? stats.count : 0}</strong>
              </div>
              <div className="fx-stat">
                <span>{t.minutes}</span>
                <strong>{stats ? `${stats.minutes} ${t.minute}` : '—'}</strong>
              </div>
            </div>

            <h3 className="fx-h3">
              <TrendingUp size={14} aria-hidden="true" /> {t.events}
            </h3>
            <div className="fx-card fx-log">
              {device.log.length === 0 ? (
                <p className="fx-empty">{t.eventsEmpty}</p>
              ) : (
                <ol>
                  {device.log.map((entry) => (
                    <li key={entry.id}>
                      <time dateTime={new Date(entry.at).toISOString()}>
                        {new Date(entry.at).toLocaleTimeString(lang, { hour12: false })}
                      </time>
                      <span>{logText(entry)}</span>
                    </li>
                  ))}
                </ol>
              )}
            </div>
          </section>
        )}

        {tab === 'advice' && (
          <section className="fx-page">
            {lang !== 'ar' && <p className="fx-note">{t.adviceNote}</p>}
            <div className="fx-card fx-rows">
              <button
                type="button"
                onClick={() => {
                  const spec = CROPS[crop];
                  openPestReport(
                    PESTS.filter((pest) => pest.crop === crop)
                      .map((pest) => {
                        const pestGdd = gddTotal(days, { base: pest.baseC, cap: spec.cap }).total;
                        const ddNeeded = pest.ddToStage?.dd ?? null;
                        const confidence = ddNeeded ? Math.min(100, (pestGdd / ddNeeded) * 100) : 0;
                        const danger = confidence >= 75 ? 'عالية' : confidence >= 40 ? 'متوسطة' : 'منخفضة';
                        return { nameAr: pest.nameAr, cropAr: t.crops[crop], danger, confidence, pestGdd, baseC: pest.baseC, ddNeeded, symptomsAr: pest.symptomsAr, causesAr: pest.causesAr, whyOnPlantAr: pest.whyOnPlantAr, treatmentAr: pest.treatmentAr, preventionAr: pest.preventionAr, sourceUrl: pest.sourceUrl };
                      })
                      .filter((item) => item.pestGdd > 0),
                    {
                      cropAr: t.crops[crop],
                      baseC: spec.base,
                      capC: spec.cap,
                      days,
                      channelName,
                      link: url || '—',
                      statusText,
                      lastT: telemetry.t,
                      lastAt: telemetry.ts ?? null,
                    },
                  );
                }}
              >
                {t.report}
              </button>
              {(() => {
                const warnings = PESTS.filter((pest) => pest.crop === crop)
                  .map((pest) => {
                    const pestGdd = gddTotal(days, { base: pest.baseC, cap: CROPS[crop].cap }).total;
                    const confidence = pest.ddToStage ? Math.min(100, (pestGdd / pest.ddToStage.dd) * 100) : null;
                    const danger = confidence === null ? null : confidence >= 75 ? 'عالية' : confidence >= 40 ? 'متوسطة' : 'منخفضة';
                    return { pest, pestGdd, confidence, danger };
                  })
                  .filter((item) => item.pestGdd > 0);
                if (warnings.length === 0) {
                  return <p className="fx-bubble">ليس هناك خطر على نباتاتك</p>;
                }
                return warnings.map(({ pest, pestGdd, confidence, danger }) => (
                  <div key={pest.id} className="fx-bubble">
                    <strong>{pest.nameAr}</strong>
                    <span>درجة الخطورة: {danger}</span>
                    <span>درجة الثقة: {confidence?.toFixed(0)}%</span>
                    <span>الحرارة المتراكمة فوق {pest.baseC}°م: {pestGdd.toFixed(0)} يوم-درجة</span>
                    <ul>
                      {pest.symptomsAr.map((line) => (
                        <li key={line}>{line}</li>
                      ))}
                    </ul>
                    <ul>
                      {pest.preventionAr.map((line) => (
                        <li key={line}>{line}</li>
                      ))}
                    </ul>
                    <a href={pest.sourceUrl} target="_blank" rel="noopener noreferrer">
                      المصدر
                    </a>
                  </div>
                ));
              })()}
            </div>
          </section>
        )}

        {tab === 'link' && (
          <section className="fx-page">
            <h2 className="fx-h2">{t.channel}</h2>

            <div className="fx-list">
              {(['virtual', 'serial', 'lan', 'ws'] as TransportKind[]).map((option) => {
                const label =
                  option === 'virtual'
                    ? t.virtual
                    : option === 'serial'
                      ? t.usb
                      : option === 'ws'
                        ? t.ws
                        : t.lan;
                const desc =
                  option === 'virtual'
                    ? t.virtualDesc
                    : option === 'serial'
                      ? t.usbDesc
                      : option === 'ws'
                        ? t.wsDesc
                        : t.lanDesc;
                const disabled = option === 'serial' && !serialOk;
                const disabledText = isNativeApp() ? t.usbDesktopOnly : t.serialUnsupported;
                return (
                  <button
                    key={option}
                    type="button"
                    className={`fx-card fx-opt ${channel === option ? 'is-active' : ''}`}
                    aria-pressed={channel === option}
                    disabled={disabled}
                    onClick={() => {
                      setChannel(option);
                      setUrlNote(null);
                    }}
                  >
                    <span className="fx-opt-dot" aria-hidden="true" />
                    <span className="fx-opt-text">
                      <span className="fx-device-name">{label}</span>
                      <span className="fx-device-meta">{disabled ? disabledText : desc}</span>
                    </span>
                  </button>
                );
              })}
            </div>

            {channel === 'virtual' && <p className="fx-note">{t.virtualNote}</p>}

            {needsUrl && (
              <div className="fx-card fx-form">
                <label htmlFor="fx-endpoint">{t.urlLabel}</label>
                <input
                  id="fx-endpoint"
                  name="endpoint"
                  type="url"
                  inputMode="url"
                  autoComplete="off"
                  spellCheck={false}
                  dir="ltr"
                  placeholder={channel === 'ws' ? 'wss://gateway/stream' : t.urlHint}
                  value={url}
                  onChange={(event) => {
                    setUrl(event.target.value);
                    setUrlNote(null);
                  }}
                />
              </div>
            )}

            {channel === 'lan' && (
              <div className="fx-card fx-form">
                <label htmlFor="fx-control-key">{t.controlKey}</label>
                <input
                  id="fx-control-key"
                  name="control-key"
                  type="password"
                  autoComplete="off"
                  spellCheck={false}
                  dir="ltr"
                  placeholder={t.controlKeyHint}
                  value={controlKey}
                  onChange={(event) => {
                    setControlKey(event.target.value);
                    setCommandError(null);
                  }}
                />
                <button
                  type="button"
                  className="fx-ghost"
                  aria-pressed={rememberKey}
                  onClick={() => setRememberKey(!rememberKey)}
                >
                  {rememberKey ? t.keyRemembered : t.rememberKey}
                </button>
              </div>
            )}

            {channel === 'lan' && !isNativeApp() && (
              <p className="fx-note fx-note--warn">{t.browserReadOnly}</p>
            )}

            <div className="fx-actions">
              {connected ? (
                <button type="button" className="fx-btn" onClick={() => void device.disconnect()}>
                  {t.disconnect}
                </button>
              ) : (
                <button
                  type="button"
                  className="fx-btn fx-btn--primary"
                  onClick={connect}
                  disabled={device.status === 'connecting' || (needsUrl && !url.trim())}
                >
                  {device.status === 'connecting' ? t.connecting : t.connect}
                </button>
              )}
            </div>

            {device.detail && <p className="fx-note fx-note--warn fx-mono">{device.detail}</p>}

            {filteredUrlNote && (
              <p className="fx-note fx-note--warn" role="status">
                {filteredUrlNote === 'blocked'
                  ? t.urlBlocked
                  : filteredUrlNote === 'invalid'
                    ? t.urlInvalid
                    : filteredUrlNote === 'mixed'
                      ? t.urlMixed
                      : t.urlExternal}
              </p>
            )}

            <h3 className="fx-h3">
              <SlidersHorizontal size={14} aria-hidden="true" /> {t.diagnostics}
            </h3>
            <div className="fx-card fx-rows">
              <div className="fx-line">
                <span>{t.lastFrame}</span>
                <strong className="fx-mono">
                  {telemetry.ts ? new Date(telemetry.ts).toLocaleTimeString(lang, { hour12: false }) : '—'}
                </strong>
              </div>
              <div className="fx-line">
                <span>{t.sensor}</span>
                <strong>
                  {telemetry.t === null ? '—' : telemetry.sensorOk ? t.sensorOk : t.sensorFail}
                </strong>
              </div>
              <div className="fx-line">
                <span>{t.mode}</span>
                <strong>{mode === null ? '—' : t[mode]}</strong>
              </div>
              <div className="fx-line">
                <span>{t.signal}</span>
                <strong className="fx-mono">
                  {telemetry.rssi !== undefined ? `${telemetry.rssi} dBm` : '—'}
                </strong>
              </div>
            </div>

            <p className="fx-note">{t.source}</p>
          </section>
        )}
      </main>

      <nav className="fx-tabs" aria-label={t.app}>
        {(
          [
            { id: 'status' as Tab, icon: Snowflake, label: t.status },
            { id: 'control' as Tab, icon: SlidersHorizontal, label: t.control },
            { id: 'log' as Tab, icon: TrendingUp, label: t.log },
            { id: 'advice' as Tab, icon: Sprout, label: t.advice },
            { id: 'link' as Tab, icon: Wifi, label: t.link },
          ] as const
        ).map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              className={`fx-tab ${active ? 'is-active' : ''}`}
              aria-current={active ? 'page' : undefined}
              onClick={() => setTab(item.id)}
            >
              <span className="fx-tab-icon">
                <Icon size={20} strokeWidth={active ? 2.4 : 1.8} />
              </span>
              <span className="fx-tab-label">{item.label}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}

const CSS = `
.fx {
  --bg: #070d16;
  --bg-2: #0c1624;
  --card: rgba(255,255,255,0.045);
  --card-2: rgba(255,255,255,0.075);
  --line: rgba(255,255,255,0.09);
  --ink: #f2f7fd;
  --muted: #8fa3bb;
  --frost: #6fd3ff;
  --mint: #7ee0b8;
  --amber: #ffb45c;
  --red: #ff6b6b;
  --shadow: 0 18px 40px rgba(0,0,0,0.45);
  position: relative;
  display: grid;
  grid-template-rows: auto 1fr auto;
  height: 100dvh;
  overflow: hidden;
  background:
    radial-gradient(120% 60% at 80% -10%, rgba(111,211,255,0.16), transparent 60%),
    radial-gradient(90% 50% at 0% 100%, rgba(155,140,255,0.14), transparent 60%),
    var(--bg);
  color: var(--ink);
  font-family: var(--font-plex), system-ui, sans-serif;
  transition: background 400ms ease, color 300ms ease;
}
.fx[data-theme='light'] {
  --bg: #f3f6fb;
  --bg-2: #ffffff;
  --card: rgba(15,23,36,0.045);
  --card-2: rgba(15,23,36,0.07);
  --line: rgba(15,23,36,0.1);
  --ink: #0d1a2b;
  --muted: #5b6d84;
  --shadow: 0 16px 34px rgba(20,40,70,0.12);
  background:
    radial-gradient(120% 60% at 80% -10%, rgba(111,211,255,0.3), transparent 60%),
    radial-gradient(90% 50% at 0% 100%, rgba(155,140,255,0.22), transparent 60%),
    var(--bg);
}
.fx * { box-sizing: border-box; }
.fx button { font: inherit; color: inherit; border: 0; background: none; cursor: pointer; }
.fx button:disabled { cursor: default; }
.fx input { font: inherit; }

.fx-top {
  display: flex; align-items: center; justify-content: space-between; gap: 0.75rem;
  padding: calc(0.85rem + env(safe-area-inset-top)) 1.1rem 0.7rem;
  backdrop-filter: blur(14px);
}
.fx-brand { display: flex; align-items: center; gap: 0.6rem; }
.fx-mark {
  display: grid; place-items: center; width: 2.15rem; height: 2.15rem; border-radius: 0.8rem;
  color: #06121f;
  background: linear-gradient(140deg, #a6ecff, #6fd3ff 45%, #9b8cff);
  box-shadow: 0 8px 20px rgba(111,211,255,0.35);
}
.fx-name { margin: 0; font-family: var(--font-reem), system-ui; font-size: 1.05rem; font-weight: 600; letter-spacing: 0.01em; }
.fx-place { display: flex; align-items: center; gap: 0.35rem; margin: 0; font-size: 0.72rem; color: var(--muted); }
.fx-dot { width: 0.42rem; height: 0.42rem; border-radius: 999px; background: var(--muted); }
.fx-dot--ok { background: var(--mint); box-shadow: 0 0 0 3px rgba(126,224,184,0.16); }
.fx-dot--warn { background: var(--amber); box-shadow: 0 0 0 3px rgba(255,180,92,0.16); }
.fx-dot--frost { background: var(--red); box-shadow: 0 0 0 3px rgba(255,107,107,0.18); animation: fx-blink 1.6s ease-in-out infinite; }
@keyframes fx-blink { 50% { opacity: 0.35; } }
.fx-tools { display: flex; gap: 0.45rem; }
.fx-icon {
  display: grid; place-items: center; width: 2.3rem; height: 2.3rem; border-radius: 0.85rem;
  background: var(--card); border: 1px solid var(--line); color: var(--ink);
  transition: transform 180ms ease, background 200ms ease;
}
.fx-icon:active { transform: scale(0.93); }
.fx-lang { font-size: 0.72rem; font-weight: 600; letter-spacing: 0.04em; }

.fx-scroll { overflow-y: auto; overscroll-behavior: contain; padding: 0 1.1rem 1rem; }
.fx-page { display: grid; gap: 0.85rem; animation: fx-in 300ms cubic-bezier(0.22,1,0.36,1); }
@keyframes fx-in { from { opacity: 0; transform: translateY(10px) scale(0.995); } to { opacity: 1; transform: none; } }

.fx-hero { display: grid; gap: 0.85rem; }
.fx-gauge { position: relative; display: grid; place-items: center; padding: 0.6rem 0 0.2rem; }
.fx-gauge svg { width: min(74vw, 17rem); height: auto; transform: rotate(-90deg); }
.fx-track { fill: none; stroke: var(--line); stroke-width: 12; }
.fx-arc {
  fill: none; stroke-width: 12; stroke-linecap: round;
  transition: stroke-dashoffset 800ms cubic-bezier(0.22,1,0.36,1);
}
.fx-gauge-text { position: absolute; inset: 0; display: grid; place-content: center; gap: 0.1rem; text-align: center; }
.fx-temp {
  font-family: var(--font-reem), system-ui; font-size: 3.1rem; font-weight: 600; line-height: 1;
  letter-spacing: -0.02em; direction: ltr; unicode-bidi: isolate; transition: color 300ms ease;
}
.fx-temp sup { font-size: 1.1rem; color: var(--muted); margin-inline-start: 0.15rem; }
.fx-temp[data-state='frost'] { color: var(--red); }
.fx-temp[data-state='warn'] { color: var(--amber); }
.fx-temp[data-state='unknown'] { color: var(--muted); }
.fx-gauge-label { font-size: 0.78rem; color: var(--muted); }
.fx-state {
  justify-self: center; margin-top: 0.3rem; padding: 0.22rem 0.6rem; border-radius: 999px;
  font-size: 0.66rem; font-weight: 600; border: 1px solid transparent;
}
.fx[data-theme='light'] .fx-state--warn { color: #8a5500; background: rgba(255,180,92,0.28); border-color: rgba(214,140,40,0.4); }
.fx[data-theme='light'] .fx-state--ok { color: #1c6b4c; background: rgba(126,224,184,0.3); border-color: rgba(28,107,76,0.28); }
.fx[data-theme='light'] .fx-state--frost { color: #a11d1d; background: rgba(255,107,107,0.24); border-color: rgba(161,29,29,0.32); }
.fx-state--ok { color: var(--mint); background: rgba(126,224,184,0.12); border-color: rgba(126,224,184,0.32); }
.fx-state--warn { color: var(--amber); background: rgba(255,180,92,0.12); border-color: rgba(255,180,92,0.32); }
.fx-state--frost { color: var(--red); background: rgba(255,107,107,0.14); border-color: rgba(255,107,107,0.36); }
.fx-state--unknown { color: var(--muted); background: var(--card); border-color: var(--line); }

.fx-pairs { display: grid; grid-template-columns: 1fr 1fr; gap: 0.6rem; }
.fx-pair {
  display: grid; gap: 0.2rem; padding: 0.7rem 0.85rem; border-radius: 1rem;
  background: var(--card); border: 1px solid var(--line);
}
.fx-pair span { font-size: 0.72rem; color: var(--muted); }
.fx-pair strong { font-size: 1.05rem; font-weight: 600; direction: ltr; unicode-bidi: isolate; }

.fx-alert {
  display: flex; align-items: center; gap: 0.7rem; padding: 0.8rem 0.9rem; border-radius: 1.05rem;
  background: var(--card); border: 1px solid var(--line);
  transition: background 300ms ease, border-color 300ms ease;
}
.fx-alert--frost { background: linear-gradient(120deg, rgba(255,107,107,0.16), rgba(255,180,92,0.1)); border-color: rgba(255,107,107,0.3); }
.fx-alert--warn { background: linear-gradient(120deg, rgba(255,180,92,0.14), rgba(255,180,92,0.05)); border-color: rgba(255,180,92,0.3); }
.fx-alert--ok { background: linear-gradient(120deg, rgba(126,224,184,0.12), rgba(126,224,184,0.04)); border-color: rgba(126,224,184,0.3); }
.fx-alert-dot {
  width: 0.55rem; height: 0.55rem; border-radius: 999px; flex: 0 0 auto; background: var(--muted);
  box-shadow: 0 0 0 0 rgba(255,107,107,0.5);
}
.fx-alert--frost .fx-alert-dot { background: var(--red); animation: fx-pulse 1.9s ease-out infinite; }
.fx-alert--warn .fx-alert-dot { background: var(--amber); }
.fx-alert--ok .fx-alert-dot { background: var(--mint); }
@keyframes fx-pulse { 70% { box-shadow: 0 0 0 0.6rem rgba(255,107,107,0); } 100% { box-shadow: 0 0 0 0 rgba(255,107,107,0); } }
.fx-alert-title { margin: 0; font-size: 0.92rem; font-weight: 600; }
.fx-alert-meta { margin: 0; font-size: 0.72rem; color: var(--muted); }
.fx-alert-action {
  margin-top: 0.45rem; padding: 0.35rem 0.6rem; border-radius: 0.55rem;
  border: 1px solid var(--line); background: var(--card-2);
  font-size: 0.7rem; font-weight: 600;
}

.fx-quick { display: grid; grid-template-columns: 1fr 1fr; gap: 0.6rem; }
.fx-quick-btn {
  display: flex; align-items: center; gap: 0.6rem; padding: 0.75rem 0.85rem; border-radius: 1.05rem;
  background: var(--card); border: 1px solid var(--line);
  transition: transform 160ms ease, border-color 240ms ease, background 240ms ease, opacity 200ms ease;
}
.fx-quick-btn:active { transform: scale(0.97); }
.fx-quick-btn:disabled { opacity: 0.55; }
.fx-quick-btn.is-on {
  background: linear-gradient(135deg, rgba(111,211,255,0.18), rgba(155,140,255,0.14));
  border-color: rgba(111,211,255,0.42);
}
.fx-quick-icon {
  display: grid; place-items: center; width: 2.2rem; height: 2.2rem; border-radius: 0.8rem;
  background: var(--card-2); color: var(--muted); transition: color 200ms ease, background 200ms ease;
}
.fx-quick-btn.is-on .fx-quick-icon { color: #07131f; background: linear-gradient(140deg, #a6ecff, #6fd3ff); }
.fx-quick-text { display: grid; gap: 0.05rem; text-align: start; }
.fx-quick-text span { font-size: 0.72rem; color: var(--muted); }
.fx-quick-text strong { font-size: 0.9rem; font-weight: 600; }
.fx-fine { display: flex; align-items: center; gap: 0.35rem; margin: 0.2rem 0 0; font-size: 0.68rem; color: var(--muted); }

.fx-h2 { margin: 0.2rem 0 0; font-family: var(--font-reem), system-ui; font-size: 1.25rem; font-weight: 600; }
.fx-h3 { display: flex; align-items: center; gap: 0.4rem; margin: 0.5rem 0 0; font-size: 0.8rem; color: var(--muted); font-weight: 600; }
.fx-row-head { display: flex; align-items: center; justify-content: space-between; gap: 0.6rem; }
.fx-ghost {
  padding: 0.42rem 0.7rem; border-radius: 0.75rem; font-size: 0.72rem;
  border: 1px solid var(--line); background: var(--card); color: var(--ink);
}
.fx-card {
  padding: 0.9rem; border-radius: 1.15rem; background: var(--card); border: 1px solid var(--line);
  box-shadow: var(--shadow); backdrop-filter: blur(8px);
}

.fx-mode { display: flex; align-items: center; justify-content: space-between; gap: 0.7rem; }
.fx-farm-name { margin: 0; font-size: 0.95rem; font-weight: 600; }
.fx-farm-meta { margin: 0.2rem 0 0; font-size: 0.7rem; color: var(--muted); max-width: 30ch; }

.fx-list { display: grid; gap: 0.6rem; }
.fx-device { display: flex; align-items: center; justify-content: space-between; gap: 0.6rem; padding: 0.75rem 0.85rem; }
.fx-device-main { display: flex; align-items: center; gap: 0.6rem; min-width: 0; }
.fx-device-icon {
  display: grid; place-items: center; width: 2.1rem; height: 2.1rem; border-radius: 0.75rem;
  background: var(--card-2); color: var(--frost); flex: 0 0 auto;
}
.fx-device-name { margin: 0; font-size: 0.86rem; font-weight: 600; display: block; }
.fx-device-meta { margin: 0.1rem 0 0; font-size: 0.68rem; color: var(--muted); display: block; }
.spin { animation: fx-spin 1.6s linear infinite; }
@keyframes fx-spin { to { transform: rotate(360deg); } }

.fx-seg { position: relative; display: grid; grid-template-columns: 1fr 1fr; padding: 0.18rem; border-radius: 0.75rem; background: var(--card-2); flex: 0 0 auto; }
.fx-seg-pill {
  position: absolute; inset-block: 0.18rem; inset-inline-start: 0.18rem; width: calc(50% - 0.18rem);
  border-radius: 0.6rem; background: var(--bg-2); border: 1px solid var(--line);
  transition: transform 260ms cubic-bezier(0.22,1,0.36,1);
}
.fx-seg-pill[data-pos='1'] { transform: translateX(calc(100% - 0.02rem)); }
.fx[dir='rtl'] .fx-seg-pill[data-pos='1'] { transform: translateX(calc(-100% + 0.02rem)); }
.fx-seg button { position: relative; z-index: 1; padding: 0.32rem 0.6rem; font-size: 0.68rem; color: var(--muted); font-weight: 600; }
.fx-seg button.is-active { color: var(--ink); }
.fx-seg button:disabled { opacity: 0.5; }

.fx-switch {
  position: relative; width: 2.7rem; height: 1.55rem; border-radius: 999px; background: var(--card-2);
  border: 1px solid var(--line); transition: background 260ms ease, border-color 260ms ease, opacity 200ms ease;
}
.fx-switch.is-on { background: linear-gradient(135deg, #6fd3ff, #9b8cff); border-color: transparent; }
.fx-switch:disabled { opacity: 0.45; }
.fx-knob {
  position: absolute; inset-block-start: 0.14rem; inset-inline-start: 0.14rem; width: 1.15rem; height: 1.15rem;
  border-radius: 999px; background: #fff; box-shadow: 0 2px 6px rgba(0,0,0,0.3);
  transition: transform 280ms cubic-bezier(0.34,1.56,0.64,1);
}
.fx-switch.is-on .fx-knob { transform: translateX(1.1rem); }
.fx[dir='rtl'] .fx-switch.is-on .fx-knob { transform: translateX(-1.1rem); }

.fx-note { margin: 0; font-size: 0.7rem; color: var(--muted); max-width: 42ch; }
.fx-note--warn { color: var(--amber); }
.fx-mono { direction: ltr; unicode-bidi: isolate; font-variant-numeric: tabular-nums; }
.fx-empty { margin: 0; font-size: 0.74rem; color: var(--muted); }

.fx-btn {
  justify-self: start; padding: 0.6rem 1.1rem; border-radius: 0.9rem; font-size: 0.82rem; font-weight: 600;
  border: 1px solid var(--line); background: var(--card); color: var(--ink);
  transition: transform 160ms ease, opacity 200ms ease;
}
.fx-btn:active { transform: scale(0.97); }
.fx-btn:disabled { opacity: 0.5; }
.fx-btn--primary {
  border-color: transparent; color: #06121f;
  background: linear-gradient(135deg, #a6ecff, #6fd3ff 55%, #9b8cff);
  box-shadow: 0 10px 24px rgba(111,211,255,0.28);
}

.fx-opt { display: flex; align-items: center; gap: 0.6rem; padding: 0.8rem 0.9rem; text-align: start; }
.fx-opt[disabled] { opacity: 0.55; }
.fx-opt-dot { width: 0.5rem; height: 0.5rem; border-radius: 999px; background: var(--line); flex: 0 0 auto; }
.fx-opt.is-active { border-color: rgba(111,211,255,0.45); background: linear-gradient(135deg, rgba(111,211,255,0.14), rgba(155,140,255,0.1)); }
.fx-opt.is-active .fx-opt-dot { background: var(--frost); box-shadow: 0 0 0 3px rgba(111,211,255,0.18); }
.fx-opt-text { display: grid; gap: 0.12rem; }

.fx-form { display: grid; gap: 0.45rem; }
.fx-form label { font-size: 0.72rem; color: var(--muted); }
.fx-form input {
  min-height: 2.5rem; padding-inline: 0.65rem; border-radius: 0.7rem;
  background: var(--bg); border: 1px solid var(--line); color: var(--ink);
}
.fx-form input:focus-visible { outline: 2px solid rgba(111,211,255,0.5); outline-offset: 1px; }

.fx-actions { display: flex; gap: 0.5rem; flex-wrap: wrap; }

.fx-chart { padding: 0.9rem; display: grid; gap: 0.55rem; min-height: 8.6rem; align-content: center; }
.fx-chart svg { width: 100%; height: 7.4rem; }
.fx-chart-axis {
  display: flex; align-items: center; justify-content: space-between; gap: 0.5rem;
  font-size: 0.62rem; color: var(--muted); direction: ltr; unicode-bidi: isolate;
}

.fx-stats { display: grid; grid-template-columns: repeat(4, 1fr); gap: 0.5rem; }
.fx-stat {
  display: grid; gap: 0.15rem; padding: 0.6rem 0.5rem; border-radius: 0.9rem; text-align: center;
  background: var(--card); border: 1px solid var(--line);
}
.fx-stat span { font-size: 0.58rem; color: var(--muted); }
.fx-stat strong { font-size: 0.86rem; font-weight: 600; direction: ltr; unicode-bidi: isolate; }

.fx-log { padding: 0.7rem 0.9rem; }
.fx-log ol { list-style: none; margin: 0; padding: 0; display: grid; gap: 0.3rem; max-height: 14rem; overflow-y: auto; }
.fx-log li { display: flex; gap: 0.55rem; font-size: 0.7rem; }
.fx-log time { color: var(--muted); font-variant-numeric: tabular-nums; direction: ltr; }
.fx-log span { color: var(--ink); }

.fx-rows { display: grid; gap: 0.55rem; }
.fx-bubble { display: grid; gap: 0.35rem; padding: 0.9rem 1.1rem; border-radius: 1.25rem; border: 1px solid rgba(255,255,255,0.12); background: rgba(255,255,255,0.06); }
.fx-bubble ul { margin: 0; padding-inline-start: 1.1rem; }
.fx-line { display: flex; align-items: center; justify-content: space-between; font-size: 0.8rem; gap: 0.6rem; }
.fx-line span { color: var(--muted); }

.fx-tabs {
  display: grid; grid-template-columns: repeat(5, 1fr); gap: 0.25rem;
  padding: 0.4rem 0.6rem calc(0.5rem + env(safe-area-inset-bottom));
  background: color-mix(in srgb, var(--bg) 82%, transparent);
  border-top: 1px solid var(--line); backdrop-filter: blur(16px);
}
.fx-tab { display: grid; justify-items: center; gap: 0.2rem; padding: 0.35rem 0.2rem; border-radius: 0.85rem; color: var(--muted); transition: color 200ms ease, background 220ms ease; }
.fx-tab-icon { display: grid; place-items: center; width: 2.1rem; height: 1.7rem; border-radius: 0.6rem; transition: background 220ms ease, transform 220ms ease; }
.fx-tab.is-active { color: var(--ink); }
.fx-tab.is-active .fx-tab-icon { background: var(--card-2); transform: translateY(-1px); }
.fx-tab-label { font-size: 0.62rem; font-weight: 600; }

.fx-strip { display: grid; grid-template-columns: 1fr 1fr; gap: 0.6rem; }
.fx-tile {
  display: grid; gap: 0.12rem; padding: 0.65rem 0.8rem; border-radius: 1rem;
  background: var(--card); border: 1px solid var(--line); text-align: start;
}
.fx-tile span { font-size: 0.68rem; color: var(--muted); }
.fx-tile strong { font-size: 1.05rem; font-weight: 600; direction: ltr; unicode-bidi: isolate; }
.fx-tile em { font-style: normal; font-size: 0.6rem; color: var(--muted); }
.fx[dir='rtl'] .fx-tile strong, .fx[dir='rtl'] .fx-tile em { text-align: right; }
.fx[dir='ltr'] .fx-tile strong, .fx[dir='ltr'] .fx-tile em { text-align: left; }
.fx-tile--cold strong { color: var(--red); }

.fx-gdd-card { display: grid; gap: 0.7rem; }
.fx-gdd-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 0.6rem; }
.fx-gdd-figures { display: flex; gap: 1.4rem; }
.fx-gdd-figures div { display: grid; gap: 0.05rem; }
.fx-gdd-figures strong {
  font-family: var(--font-reem), system-ui; font-size: 1.8rem; font-weight: 600;
  direction: ltr; unicode-bidi: isolate;
}
.fx-gdd-figures span { font-size: 0.62rem; color: var(--muted); }
.fx-chips { display: flex; flex-wrap: wrap; gap: 0.35rem; }
.fx-chip-btn {
  padding: 0.3rem 0.6rem; border-radius: 999px; font-size: 0.64rem; font-weight: 600;
  color: var(--muted); background: var(--card-2); border: 1px solid transparent;
  transition: color 160ms ease, border-color 160ms ease;
}
.fx-chip-btn.is-active {
  color: var(--ink); border-color: rgba(111,211,255,0.45);
  background: linear-gradient(135deg, rgba(111,211,255,0.16), rgba(155,140,255,0.12));
}
.fx-bars { display: flex; align-items: flex-end; gap: 0.5rem; padding: 0.4rem 0; direction: ltr; }
.fx-bar { display: flex; flex-direction: column; justify-content: flex-end; gap: 0.3rem; flex: 1; height: 100%; min-width: 0; }
.fx-bar-fill {
  display: block; border-radius: 0.45rem 0.45rem 0.2rem 0.2rem;
  background: linear-gradient(180deg, rgba(111,211,255,0.9), rgba(155,140,255,0.35));
  transition: height 500ms cubic-bezier(0.22,1,0.36,1);
}
.fx-bar-label { font-size: 0.55rem; color: var(--muted); text-align: center; direction: ltr; }
.fx-bars--small { height: 6rem; padding: 0.2rem 0; gap: 0.35rem; }
.fx-bars--small .fx-bar-label { font-size: 0.55rem; }
.fx-bar--today .fx-bar-fill { background: linear-gradient(180deg, #6fd3ff, #9b8cff); }
.fx-strong-warn { color: var(--amber); }

@media (prefers-reduced-motion: reduce) {
  .fx-page, .spin, .fx-alert-dot, .fx-dot--frost { animation: none !important; }
  .fx-arc, .fx-seg-pill, .fx-knob, .fx-temp { transition: none !important; }
}
`;
