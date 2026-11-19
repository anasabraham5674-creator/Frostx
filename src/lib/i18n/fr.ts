import type { Dictionary } from './ar';

export const fr: Dictionary = {
  meta: {
    title: 'FrostX — alerte et protection contre le gel saharien',
    description:
      'Alerte précoce au gel pour les exploitations sahariennes : mesure au niveau du feuillage, prévision du minimum selon la FAO, et protection locale — hors ligne.',
  },
  view: {
    label:
      'Modèle 3D interactif : glissez pour pivoter, flèches du clavier pour incliner, et Ctrl avec la molette pour zoomer',
    hint: 'Glissez pour pivoter · Ctrl + molette pour zoomer',
  },
  nav: {
    how: 'Fonctionnement',
    node: 'Le nœud',
    forecast: 'Prévision',
    gdd: 'Degrés-jours',
    impact: 'Impact',
    connect: 'Connecter un nœud',
    contact: 'Contact',
  },
  hero: {
    titleA: 'Le champ gèle à',
    titleEm: '0 °C',
    titleB: ', la météo annonce 4 °C.',
    lede:
      'Le gel ne commence pas sur une station météo. Il commence à la surface de la feuille, alors que l’air à deux mètres est encore tiède. FrostX mesure là, prévoit la chute et vous alerte quatre-vingt-dix minutes avant — hors ligne.',
    ctaConnect: 'Nous contacter',
    ctaHow: 'Voir le fonctionnement',
    statAir: 'Air à 2 m',
    statLeaf: 'Surface de la feuille',
    statGap: 'L’écart',
    modelNote: 'Courbe du modèle, pas une mesure du capteur.',
    stageCaption: 'Coupe du champ — nuit claire',
    sliderHint: 'Faites glisser la nuit',
  },
  gap: {
    eyebrow: 'Le problème',
    title: 'L’écart entre deux thermomètres, c’est tout le problème.',
    p1:
      'Par nuit claire et sans vent, la surface rayonne vers le ciel plus vite que l’air au-dessus : la feuille descend de trois à cinq degrés sous l’air à deux mètres. La météo annonce 4 °C, la plante est à zéro.',
    p2:
      'C’est pourquoi une alarme fondée sur une seule température échoue : rassurante la mauvaise nuit, silencieuse la nuit où les plants brûlent.',
    points: [
      {
        title: 'Mesuré au mauvais endroit',
        body: 'Un capteur à deux mètres mesure la météo, pas la plante. La décision se prend à hauteur de feuillage.',
      },
      {
        title: 'Alerte sans temps d’agir',
        body: '« Gel maintenant » n’est pas une alerte. Couvrir un rang ou lancer une pompe se compte en heures.',
      },
      {
        title: 'Les systèmes importés exigent internet',
        body: 'Un champ au désert n’est pas un réseau fixe. La protection ne peut pas s’arrêter parce que la liaison a coupé.',
      },
    ],
    source: 'Règle du Met Office : air entre 0 et 4 °C, ciel clair, vent faible ⇒ gel au sol.',
  },
  how: {
    eyebrow: 'Le système',
    title: 'Quatre étapes, de la mesure à la protection.',
    lede:
      'Chaque étape s’exécute sur le nœud. Le téléphone affiche et confirme, mais ne fait pas partie de la boucle de sécurité : si la liaison tombe, l’alarme continue.',
    steps: [
      {
        n: '01',
        title: 'Mesurer',
        body:
          'Un DS18B20 à hauteur de feuillage plutôt qu’à deux mètres, à 0,0625° de résolution, avec une moyenne glissante qui empêche la lecture de vibrer.',
        meta: ['GPIO 4', 'OneWire', '12 bits'],
      },
      {
        n: '02',
        title: 'Prévoir',
        body:
          'Le nœud calcule le point de rosée à partir de l’humidité, estime le minimum jusqu’à l’aube par un modèle de gel radiatif, et annonce son incertitude au lieu d’un chiffre péremptoire.',
        meta: ['FAO · Allen', '±1,4°', 'SHT31'],
      },
      {
        n: '03',
        title: 'Alerter',
        body:
          'Ambre entre 7 et 3 °C, rouge et buzzer sous 3 °C, et une notification quatre-vingt-dix minutes avant — de quoi couvrir les rangs ou lancer la pompe.',
        meta: ['LED 16 · 17 · 18', 'Buzzer 21'],
      },
      {
        n: '04',
        title: 'Protéger',
        body:
          'Le relais du ventilateur ne s’enclenche qu’en inversion de température, et l’aspersion est verrouillée pendant l’épisode : couper l’eau au milieu du gel refroidit plus qu’elle ne protège.',
        meta: ['Relais 22 · 23', 'Actifs à l’état bas'],
      },
    ],
    note:
      'Les deux relais sont actifs à l’état bas (LOW = marche), et la pompe ne démarre jamais si la lecture du capteur échoue.',
  },
  node: {
    eyebrow: 'Matériel',
    title: 'Un nœud, des composants disponibles localement.',
    lede: 'Sept pièces sur une carte : le cerveau, deux relais, une sonde de température, un ventilateur et les câbles.',
    tableHead: { part: 'Composant', pin: 'Broche', role: 'Rôle' },
    modelCaption: 'La carte vue de dessus.',
    diagram: {
      fanOn: 'Arrêter le ventilateur',
      fanOff: 'Démarrer le ventilateur',
      tempLabel: 'Température de la nuit',
      frost: 'Gel',
    },
    modelParts: ['Socle en contreplaqué', 'ESP32', 'Platine de test', 'Relais', 'Sonde de température', 'Ventilateur', 'Câbles'],
    parts: [
      { part: 'ESP32', pin: '—', role: 'Commande et liaison' },
      { part: 'DS18B20', pin: 'GPIO 4', role: 'Température de la feuille' },
      { part: 'SHT31', pin: 'I²C', role: 'Humidité pour la prévision' },
      { part: 'LED', pin: '16 / 17 / 18', role: 'État visible' },
      { part: 'Buzzer', pin: 'GPIO 21', role: 'Alarme sonore' },
      { part: 'Relais — pompe', pin: 'GPIO 22', role: 'Commande l’aspersion' },
      { part: 'Relais — ventilateur', pin: 'GPIO 23', role: 'Brassage de l’air' },
    ],
    note: 'Les relais sont actifs à l’état bas (LOW = marche) ; l’aspersion ne s’arrête pas pendant le gel.',
  },
  forecast: {
    eyebrow: 'Le modèle',
    title: 'Connaître votre chiffre avant la nuit.',
    lede:
      'Saisissez les conditions à vingt-deux heures. Le modèle donne le minimum attendu jusqu’à l’aube et la marge qui vous reste avant zéro.',
    t0: 'Température de l’air T₀ (deux heures après le coucher)',
    td: 'Point de rosée Td',
    hours: 'Heures jusqu’à l’aube',
    resultLabel: 'Minimum attendu',
    marginLabel: 'Marge avant zéro',
    riskLabel: 'Risque',
    levels: { low: 'Faible', moderate: 'Modéré', high: 'Élevé', critical: 'Critique' },
    caveat:
      'Calibré pour les nuits de gel radiatif : ciel clair et vent inférieur à 2 m/s. Hors de ces conditions, le chiffre est indicatif, pas une décision.',
    modelTag: 'Modèle',
  },
  gdd: {
    eyebrow: 'Croissance',
    title: 'L’accumulation de chaleur, pas le calendrier.',
    lede:
      'La croissance se mesure en somme de degrés au-dessus d’un seuil, pas en nombre de jours. C’est votre position réelle dans la saison.',
    cropLabel: 'Culture',
    crops: { potato: 'Pomme de terre', tomato: 'Tomate' },
    tmax: 'Maximum journalier',
    tmin: 'Minimum journalier',
    days: 'Nombre de jours',
    resultLabel: 'Total',
    avgLabel: 'Moyenne journalière',
    unit: 'degré·jour',
    note:
      'Le seuil de chaque culture est modifiable dans le code. Les totaux s’accumulent et repartent en début de saison.',
  },
  impact: {
    eyebrow: 'Impact',
    title: 'Ce qui change au champ.',
    lede: 'Protéger du gel n’est pas un luxe technologique ; c’est la différence entre une saison et une saison perdue.',
    items: [
      { title: 'Moins de pertes', body: 'Agir trois degrés avant zéro évite le gel des tissus sensibles.' },
      { title: 'Revenu plus élevé', body: 'Une saison sauvée, c’est une récolte vendue et non des plants brûlés en une nuit.' },
      { title: 'Une alternative locale', body: 'Des composants disponibles et payés en dinars, face à des systèmes importés en devises.' },
      { title: 'Agriculture raisonnée', body: 'Des données de terrain réelles pour l’irrigation et la couverture de la saison suivante.' },
    ],
  },
  roadmap: {
    eyebrow: 'La trajectoire',
    title: 'D’un nœud à un réseau de parcelle.',
    steps: [
      { title: 'Prototype actuel', body: 'Un nœud, alerte locale, modèle radiatif à calibrage manuel.' },
      { title: 'Réseau de parcelle', body: 'Plusieurs nœuds sur des rangs et des serres, comparaison des écarts thermiques.' },
      { title: 'La plateforme', body: 'Historique des saisons, calibrage automatique à partir des nuits enregistrées, rapports par culture.' },
    ],
  },
  team: {
    eyebrow: 'L’équipe',
    title: 'Conçu à El Oued, pour les champs d’El Oued.',
    names: ['Kennaz Abdeljalil', 'Karrrache Mohamed Ikbal', 'Ameur Brahim'],
    school: 'École supérieure d’agriculture saharienne — El Oued',
    project: 'Projet de fin d’études · système d’alerte et de protection contre le gel',
  },
  cta: {
    title: 'Le nœud est prêt à se connecter.',
    body: 'Branchez la carte à un ordinateur et ouvrez la page du nœud. Les valeurs y viennent de l’appareil lui-même, jamais d’exemples.',
    button: 'Nous contacter',
  },
  footer: {
    tagline: 'Alerte précoce au gel, fondée sur la mesure de l’endroit qui gèle vraiment.',
    note: 'Chaque valeur de ce site vient d’un appareil connecté ou du modèle, et elle est étiquetée comme telle.',
    linksTitle: 'Site',
    contactTitle: 'Projet',
    rights: 'Tous droits réservés',
    devBy: 'Développé par',
  },
  contact: {
    eyebrow: 'Contact',
    title: 'Nous contacter',
    sideTitle: 'Comment nous répondons',
    sideBody: 'Décrivez votre demande ou votre question en détail, nous vous répondrons à l’adresse e-mail que vous indiquez.',
    tagline: 'La chaleur de la technologie au cœur de votre ferme',
    limitNote: 'Vous pouvez envoyer deux messages au maximum.',
    lede: 'Écrivez votre demande ou votre question, nous vous répondrons directement.',
    name: 'Nom',
    email: 'E-mail',
    phone: 'Numéro de téléphone (facultatif)',
    phoneHint: 'Format international, ex. +212…',
    message: 'Message',
    submit: 'Envoyer',
    sending: 'Envoi en cours…',
    success: 'Envoyé. Nous vous répondrons bientôt.',
    stored: 'Votre demande a été enregistrée, mais l’envoi d’e-mails n’est pas encore configuré sur le serveur. Nous la traiterons depuis la file des demandes.',
    error: 'Échec de l’envoi. Veuillez réessayer.',
    invalid: 'Vérifiez les champs obligatoires.',
    limit: 'Vous avez atteint le nombre maximum d’envois (2).',
  },
  device: {
    title: 'Page du nœud',
    lede:
      'Un canal à la fois. Aucun chiffre n’apparaît ici s’il ne provient pas d’un appareil réellement connecté.',
    channels: {
      usb: { name: 'USB — Web Serial', desc: 'Directement depuis le navigateur, sans serveur ni réseau.' },
      lan: { name: 'Réseau local — HTTP', desc: 'Sur le réseau de la parcelle via frostx.local, sans internet.' },
      ws: { name: 'WebSocket', desc: 'Via une passerelle ou un courtier distant, pour la surveillance à distance.' },
    },
    usbSteps: [
      'Branchez l’ESP32 avec un câble de données, pas un câble de charge seule.',
      'Choisissez le port dans la fenêtre du navigateur.',
      'Les mesures arrivent ensuite une fois par seconde.',
    ],
    connect: 'Connecter',
    disconnect: 'Déconnecter',
    connecting: 'Connexion…',
    connected: 'Connecté',
    disconnected: 'Non connecté',
    errorLabel: 'Erreur de connexion',
    unsupported: 'Ce navigateur ne prend pas en charge Web Serial',
    unsupportedBody:
      'Ouvrez cette page dans Chrome ou Edge sur ordinateur, ou utilisez le canal réseau local depuis un téléphone.',
    readouts: { temp: 'Température du nœud', state: 'État', pump: 'Aspersion', fan: 'Ventilateur' },
    states: { ok: 'Sûr', warn: 'Alerte', frost: 'Gel', unknown: 'Inconnu' },
    controls: { pump: 'Pompe', fan: 'Ventilateur', on: 'Marche', off: 'Arrêt' },
    modeTitle: 'Mode de commande',
    mode: { auto: 'Automatique', manual: 'Manuel' },
    modeAutoNote:
      'Automatique : la carte met la pompe et le ventilateur en marche au seuil critique ({t} °C) et les arrête après le retour à la normale, donc les boutons manuels sont désactivés. Choisissez Manuel pour piloter les relais vous-même.',
    modeManualNote:
      'Manuel : vous commandez la pompe et le ventilateur depuis ici. Le verrouillage de gel reste actif, l’aspersion ne peut donc pas être arrêtée pendant un épisode de gel.',
    modeUnknown: 'La carte connectée ne signale pas de mode de commande. Mettez à jour son firmware pour activer ce sélecteur.',
    readOnlyLan: 'Le réseau local est en lecture seule : la carte peut être surveillée ; le contrôle passe par USB ou HTTP avec clé.',
    controlOffline: 'Connectez d’abord la carte pour commander la pompe et le ventilateur.',
    enclosureNote:
      'Le modèle ci-dessus est le boîtier futur du nœud. Son écran et son anneau affichent la mesure de votre appareil connecté, pas des données de démonstration.',
    lockTitle: 'Verrouillage de sécurité',
    lockBody: 'L’aspersion ne peut pas être arrêtée pendant un épisode de gel. Couper l’eau au milieu de la nuit refroidit les tissus plus vite qu’elle ne les protège.',
    logTitle: 'Journal',
    logEmpty: 'Aucun événement. Chaque changement d’état ou de relais sera consigné ici.',
    diagTitle: 'Diagnostic',
    diag: { last: 'Dernière mesure', signal: 'Signal', sensor: 'Capteur', ok: 'OK', fail: 'Défaillant' },
    wsUrlLabel: 'Adresse WebSocket',
    lanUrlLabel: 'Adresse du nœud sur le réseau',
    urlHint: 'L’adresse fournie par le nœud ou la passerelle. Rien n’est inventé ici.',
    urlInvalid: 'Adresse invalide : ws:// ou wss:// pour le canal WebSocket, http:// ou https:// pour le réseau local.',
    urlRejected: 'Ce lien contient une adresse hors de votre réseau local, elle a donc été ignorée. Saisissez l’adresse du nœud à la main si vous lui faites confiance.',
    urlExternal: 'Cette adresse est hors de votre réseau local : les mesures viennent d’un tiers et ne sont pas vérifiées comme celles de votre nœud.',
    noData: '—',
    hint: 'Sans appareil connecté, toutes les valeurs restent vides. C’est voulu.',
  },
};
