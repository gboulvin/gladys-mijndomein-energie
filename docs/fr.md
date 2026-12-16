# Mijndomein Energie

Prix dynamiques d'électricité et de gaz de votre contrat Mijndomein Energie, dans Gladys. Pour les clients aux Pays-Bas.

## Installation

1. Dans Gladys, ouvrez **Intégrations**, puis la boutique des intégrations externes.
2. Cherchez **Mijndomein Energie** et cliquez sur **Installer**.
3. Attendez le démarrage du conteneur : l'intégration apparaît dans la liste.

## Configuration

Aucun compte n'est nécessaire : les prix horaires sont lus sur le service de prix public EnergyZero (cloud), sur lequel reposent les contrats dynamiques Mijndomein Energie. Ce sont des prix de marché indicatifs : votre facture reste la référence.

- **Prix TVA comprise** : avec la TVA (BTW), comme sur votre facture, ou prix bruts du marché.
- **Seuil de prix bas (€/kWh)** : l'électricité est bon marché sous ce prix (0,10 par défaut).
- **Intervalle de rafraîchissement (s)** : fréquence de lecture des prix (900 par défaut, 300 minimum).
- Bouton **Tester le service de prix** : vérifie la connexion et affiche le prix actuel.

## Utilisation

Dans l'onglet Découverte, ajoutez l'appareil **Mijndomein Energie**. Il a six capteurs (euro, avec historique) : électricité maintenant, heure suivante, moyenne / minimum / maximum du jour (€/kWh) et gaz maintenant (€/m³). Les prix de demain sortent dans l'après-midi.

## Scènes et tableaux de bord

**Déclencheurs**

- _Le prix de l'électricité franchit le seuil_ : part quand le prix passe sous (devient bon marché) ou au-dessus de votre seuil. Filtre sur le sens. Variables : `direction`, `price`, `threshold`.
- _Les prix de demain sont disponibles_ : part une fois par jour à la publication des prix de demain. Variables : `average`, `lowest`, `highest`.

**Actions**

- _Actualiser les prix de l'énergie_ : lit les prix maintenant. Sorties : `electricity_price`, `average_price`, `gas_price`.
- _Trouver les heures les moins chères_ : trouve la plage d'heures consécutives la moins chère (durée, début dans les N heures). Sorties : `found`, `start`, `starts_in_minutes`, `average_price`, `saving_vs_now`.

**Widget** : _Prix de l'énergie_ affiche la courbe horaire d'aujourd'hui et de demain, les prix en direct (maintenant, heure suivante, gaz), l'heure la moins et la plus chère, et un bouton d'actualisation.

## Aide

Une question ou un problème ? Demandez sur le [forum de la communauté Gladys](https://community.gladysassistant.com) ou ouvrez un ticket sur le [dépôt GitHub](https://github.com/gboulvin/gladys-mijndomein-energie/issues).
