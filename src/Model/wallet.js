// Les règles du portefeuille. Chaque opération est asynchrone, comme avec un vrai serveur,
// et rien n'est modifié tant que toutes les vérifications ne sont pas passées.
import { enregistrer, findbeneficiarieByid, finduserbyaccount } from "./database.js";

export const RECHARGE_MIN = 10;
export const RECHARGE_MAX = 5000;
export const FRAIS_INSTANTANE = 13.4;
export const SOLDE = "solde";

const attendre = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const arrondir = (n) => Math.round(n * 100) / 100;
const refuser = (message) => { throw new Error(message); };

function aujourdhui() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export const montant = (n) => `${n.toLocaleString("fr-FR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} MAD`;
export const dateLisible = (iso) => new Date(`${iso}T00:00:00`).toLocaleDateString("fr-FR");
export const estExpiree = (card) => new Date(`${card.expiry}T23:59:59`) < new Date();
export const estUtilisable = (card) => !card.frozen && !estExpiree(card);
export const nomCarte = (card) => `${card.type === "visa" ? "Visa" : "Mastercard"} •••• ${card.numcards.slice(-4)}`;
export const etatCarte = (card) => (estExpiree(card) ? "Expirée" : card.frozen ? "Gelée" : "Active");

export function resume(user) {
  const reussies = user.wallet.transactions.filter((t) => t.status === "success");
  const total = (type) => arrondir(reussies.filter((t) => t.type === type).reduce((s, t) => s + t.amount, 0));
  return { solde: user.wallet.balance, revenus: total("credit"), depenses: total("debit"), cartes: user.wallet.cards.filter(estUtilisable).length };
}

const libelles = { TRANSFERT: "Virement", RECHARGE: "Recharge", ACHAT: "Achat", FRAIS: "Frais de virement instantané" };
export function titreTransaction(t) {
  if (t.category === "TRANSFERT") return t.type === "credit" ? `Virement de ${t.from}` : `Virement à ${t.to}`;
  if (t.category === "RECHARGE") return `Recharge depuis ${t.from}`;
  if (t.category === "ACHAT") return `Achat, ${t.to}`;
  return libelles[t.category] ?? "Opération";
}

export const trierParDate = (transactions) => transactions.map((t, i) => [t, i]).sort(([a, i], [b, j]) => b.date.localeCompare(a.date) || (b.stamp ?? 0) - (a.stamp ?? 0) || i - j).map(([t]) => t);

function noter(user, transaction) {
  user.wallet.transactions.push({ id: crypto.randomUUID(), stamp: performance.timeOrigin + performance.now(), date: aujourdhui(), status: "success", ...transaction });
}

function verifierMontant(valeur) {
  if (!Number.isFinite(valeur) || valeur <= 0) refuser("Saisissez un montant supérieur à zéro.");
  return arrondir(valeur);
}

const trouverCarte = (user, numero) => user.wallet.cards.find((c) => c.numcards === numero) ?? refuser("Carte introuvable.");
function verifierCarte(card) {
  if (estExpiree(card)) refuser("Cette carte est expirée.");
  if (card.frozen) refuser("Cette carte est gelée. Dégelez-la pour l'utiliser.");
}

async function verifierDestinataire(user, account) {
  await attendre(250);
  const destinataire = finduserbyaccount(account) ?? refuser("Aucun compte ne porte ce numéro.");
  if (destinataire.id === user.id) refuser("Vous ne pouvez pas vous faire un virement à vous-même.");
  return destinataire;
}

export async function transferer(user, { beneficiaryId, account, name, source = SOLDE, amount, instant = false, save = false }) {
  const valeur = verifierMontant(amount);
  const compte = beneficiaryId ? (findbeneficiarieByid(user.id, beneficiaryId) ?? refuser("Bénéficiaire introuvable.")).account : (account ?? "").trim();
  const destinataire = await verifierDestinataire(user, compte);

  const frais = instant ? FRAIS_INSTANTANE : 0;
  const total = arrondir(valeur + frais);
  const reserve = source === SOLDE ? user.wallet : trouverCarte(user, source);
  if (source !== SOLDE) verifierCarte(reserve);
  await attendre(250);
  if (reserve.balance < total) refuser(`Solde insuffisant : il faut ${montant(total)}, il reste ${montant(reserve.balance)}.`);

  reserve.balance = arrondir(reserve.balance - total);
  destinataire.wallet.balance = arrondir(destinataire.wallet.balance + valeur);
  noter(user, { type: "debit", category: "TRANSFERT", amount: valeur, from: user.name, to: destinataire.name });
  if (frais) noter(user, { type: "debit", category: "FRAIS", amount: frais, from: user.name, to: "E-Wallet" });
  noter(destinataire, { type: "credit", category: "TRANSFERT", amount: valeur, from: user.name, to: destinataire.name });
  if (!beneficiaryId && save) ajouterBeneficiaire(user, name, destinataire);
  enregistrer();
  return `${montant(valeur)} envoyés à ${destinataire.name}.`;
}

function ajouterBeneficiaire(user, name, destinataire) {
  const liste = user.wallet.beneficiaries;
  if (liste.some((b) => b.account === destinataire.account)) return;
  liste.push({ id: crypto.randomUUID(), name: name?.trim() || destinataire.name, account: destinataire.account });
}

export function supprimerBeneficiaire(user, id) {
  user.wallet.beneficiaries = user.wallet.beneficiaries.filter((b) => b.id !== id);
  enregistrer();
}

export async function recharger(user, { card: numero, amount }) {
  const card = trouverCarte(user, numero);
  const valeur = verifierMontant(amount);
  if (valeur < RECHARGE_MIN) refuser(`Le minimum est de ${montant(RECHARGE_MIN)}.`);
  if (valeur > RECHARGE_MAX) refuser(`Le maximum est de ${montant(RECHARGE_MAX)}.`);
  await attendre(300);
  try {
    verifierCarte(card);
    if (card.balance < valeur) refuser("Solde insuffisant sur cette carte.");
  } catch (erreur) {
    // Un refus de la carte reste visible dans l'historique.
    noter(user, { type: "credit", category: "RECHARGE", amount: valeur, from: nomCarte(card), to: user.name, status: "failed" });
    enregistrer();
    throw erreur;
  }
  await attendre(250);
  card.balance = arrondir(card.balance - valeur);
  user.wallet.balance = arrondir(user.wallet.balance + valeur);
  noter(user, { type: "credit", category: "RECHARGE", amount: valeur, from: nomCarte(card), to: user.name });
  enregistrer();
  return `${montant(valeur)} ajoutés à votre solde.`;
}

export async function demander(user, { beneficiaryId, amount, reason }) {
  const valeur = verifierMontant(amount);
  const beneficiaire = findbeneficiarieByid(user.id, beneficiaryId) ?? refuser("Choisissez une personne.");
  const destinataire = await verifierDestinataire(user, beneficiaire.account);
  destinataire.wallet.requests.push({ id: crypto.randomUUID(), from: user.name, account: user.account, amount: valeur, reason: (reason ?? "").trim(), date: aujourdhui(), status: "pending" });
  enregistrer();
  return `Demande de ${montant(valeur)} envoyée à ${destinataire.name}.`;
}

export async function repondreDemande(user, id, accepter) {
  const demande = user.wallet.requests.find((d) => d.id === id && d.status === "pending") ?? refuser("Cette demande est déjà traitée.");
  let message = `Demande de ${demande.from} refusée.`;
  if (accepter) message = await transferer(user, { account: demande.account, amount: demande.amount });
  demande.status = accepter ? "paid" : "refused";
  enregistrer();
  return message;
}

// Les cartes ajoutées sont fictives : le numéro est inventé, on ne demande jamais une vraie carte.
export function ajouterCarte(user, { type }) {
  if (type !== "visa" && type !== "mastercard") refuser("Choisissez un type de carte.");
  const fin = String(Math.floor(Math.random() * 10000)).padStart(4, "0");
  const card = { numcards: `${type === "visa" ? 4 : 5}${String(Date.now()).slice(-11)}${fin}`, type, balance: 3000, expiry: `${new Date().getFullYear() + 3}-12-31`, frozen: false };
  user.wallet.cards.push(card);
  user.wallet.defaultCard ??= card.numcards;
  enregistrer();
  return `${nomCarte(card)} ajoutée, avec ${montant(card.balance)} fictifs.`;
}

export function definirParDefaut(user, numero) {
  const card = trouverCarte(user, numero);
  user.wallet.defaultCard = card.numcards;
  enregistrer();
  return `${nomCarte(card)} est votre carte par défaut.`;
}

export function gelerCarte(user, numero) {
  const card = trouverCarte(user, numero);
  card.frozen = !card.frozen;
  enregistrer();
  return `${nomCarte(card)} ${card.frozen ? "gelée" : "dégelée"}.`;
}

export function supprimerCarte(user, numero) {
  const card = trouverCarte(user, numero);
  user.wallet.cards = user.wallet.cards.filter((c) => c !== card);
  if (user.wallet.defaultCard === numero) user.wallet.defaultCard = user.wallet.cards[0]?.numcards ?? null;
  enregistrer();
  return `${nomCarte(card)} supprimée.`;
}
