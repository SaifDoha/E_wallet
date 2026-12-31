# E-Wallet

Un portefeuille électronique en JavaScript, sans framework : virements, recharges, demandes d'argent, cartes et historique.

**[Essayer en ligne](https://saifdoha.github.io/E_wallet/)**, avec le bouton « Essayer avec le compte d'Ali », ou en créant un compte.

![Tableau de bord](docs/tableau-de-bord.jpg)

## Fonctionnalités

- Création de compte, connexion et déconnexion
- Virement vers un bénéficiaire ou un nouveau compte, depuis le solde ou une carte, avec option instantanée
- Recharge depuis une carte, de 10 à 5 000 MAD
- Demande d'argent, que l'autre personne peut payer ou refuser
- Cartes : ajouter, geler, choisir par défaut, supprimer
- Historique avec recherche et filtre, refus de carte compris

## Ce que le projet montre

- Une séparation modèle, vue et contrôleur en JavaScript pur
- Des opérations asynchrones avec `async/await` : tout est vérifié avant de modifier un solde
- Un affichage sans `innerHTML`, pour qu'un nom saisi reste toujours du texte

```
src/Model/        comptes (database.js) et règles du portefeuille (wallet.js)
src/View/         pages HTML
src/Controllers/  liens entre les pages et le modèle
```

Les comptes, les cartes et l'argent sont fictifs. Il n'y a pas de serveur : les données restent dans le navigateur, donc n'utilisez pas un vrai mot de passe.

## Lancer

```bash
npx serve .
```

La même application existe en [version React](https://github.com/SaifDoha/e-wallet-react).

Doha Saif, étudiante ingénieure ILISI, FST Mohammedia
