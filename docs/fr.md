# Flashforge

Suivez votre imprimante 3D Flashforge depuis Gladys : état, progression de l'impression, températures de la buse et du plateau, temps restant estimé. Tout reste sur votre réseau local : ni cloud, ni compte.

## Configuration

1. Donnez une adresse IP fixe à l'imprimante (réglages de la box) et notez-la.
2. Ouvrez la configuration de l'intégration dans Gladys et saisissez l'**adresse IP de l'imprimante** (port 8899 par défaut).
3. Appuyez sur **Tester la connexion**, puis ajoutez l'imprimante depuis l'écran de découverte.

L'imprimante est lue à l'intervalle choisi (une minute minimum). Compatible avec les imprimantes parlant le protocole réseau FlashPrint (Adventurer, Finder, Guider...).

## Appareils

Un appareil par imprimante : état (prête, impression, pause, chauffe, terminée, hors ligne), progression (%), température de la buse, température du plateau et temps restant (minutes, estimé d'après le rythme de l'impression).

## Scènes et tableaux de bord

- Déclencheurs : **Impression démarrée**, **Impression terminée** (variable : nom du fichier) et **Imprimante injoignable**.
- Action : **Lire l'imprimante maintenant**, avec état, progression et températures en sorties.
- Widget : **Imprimante 3D**, avec des tuiles en direct et un bouton de rafraîchissement.
