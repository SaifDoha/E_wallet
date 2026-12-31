// Comptes fictifs. Les changements sont gardés dans le navigateur : il n'y a pas de serveur.
const CLE_COMPTES = "ewallet-comptes";
const CLE_SESSION = "ewallet-session";

const comptesDeDepart = [
  {
    id: "1",
    name: "Ali",
    email: "ali@example.com",
    password: "1232",
    account: "124847",
    wallet: {
      balance: 10000,
      currency: "MAD",
      cards: [
        { numcards: "4000000000124847", type: "visa", balance: 14712, expiry: "2024-08-14", frozen: false },
        { numcards: "5000000000124478", type: "mastercard", balance: 1470, expiry: "2028-08-14", frozen: false },
      ],
      defaultCard: "5000000000124478",
      transactions: [
        { id: "1", type: "credit", category: "TRANSFERT", amount: 140, date: "2026-12-14", from: "Ahmed", to: "Ali", status: "success" },
        { id: "2", type: "debit", category: "ACHAT", amount: 200, date: "2026-12-13", from: "Ali", to: "Librairie", status: "success" },
        { id: "3", type: "credit", category: "TRANSFERT", amount: 250, date: "2026-12-12", from: "Ahmed", to: "Ali", status: "success" },
      ],
      beneficiaries: [
        { id: "1", name: "Ahmed", account: "12347" },
        { id: "2", name: "Meriem", account: "124478" },
      ],
      requests: [
        { id: "d1", from: "Meriem", account: "124478", amount: 120, reason: "Cadeau commun", date: "2026-12-15", status: "pending" },
      ],
    },
  },
  {
    id: "2",
    name: "Ahmed",
    email: "ahmed@example.com",
    password: "12345",
    account: "12347",
    wallet: {
      balance: 2000,
      currency: "MAD",
      cards: [
        { numcards: "4000000000224847", type: "visa", balance: 14712, expiry: "2027-08-14", frozen: false },
        { numcards: "5000000000224478", type: "mastercard", balance: 1470, expiry: "2028-08-14", frozen: false },
      ],
      defaultCard: "4000000000224847",
      transactions: [
        { id: "1", type: "debit", category: "TRANSFERT", amount: 140, date: "2026-12-14", from: "Ahmed", to: "Ali", status: "success" },
        { id: "2", type: "debit", category: "TRANSFERT", amount: 250, date: "2026-12-12", from: "Ahmed", to: "Ali", status: "success" },
      ],
      beneficiaries: [
        { id: "1", name: "Ali", account: "124847" },
        { id: "2", name: "Sara", account: "213456" },
      ],
      requests: [],
    },
  },
  {
    id: "3",
    name: "Meriem",
    email: "meriem@example.com",
    password: "12345",
    account: "124478",
    wallet: { balance: 850, currency: "MAD", cards: [], defaultCard: null, transactions: [], beneficiaries: [{ id: "1", name: "Ali", account: "124847" }], requests: [] },
  },
  {
    id: "4",
    name: "Sara",
    email: "sara@example.com",
    password: "12345",
    account: "213456",
    wallet: { balance: 3200, currency: "MAD", cards: [], defaultCard: null, transactions: [], beneficiaries: [], requests: [] },
  },
];

function lire() {
  try {
    const texte = localStorage.getItem(CLE_COMPTES);
    if (texte) return JSON.parse(texte);
  } catch (erreur) {
    console.warn("Comptes illisibles, retour aux données de départ", erreur);
  }
  return structuredClone(comptesDeDepart);
}

let users = lire();

export function enregistrer() {
  try {
    localStorage.setItem(CLE_COMPTES, JSON.stringify(users));
  } catch (erreur) {
    console.warn("Les changements ne seront pas gardés", erreur);
  }
}

export function reinitialiser() {
  users = structuredClone(comptesDeDepart);
  enregistrer();
}

const normaliser = (mail) => mail.trim().toLowerCase();

export const emailExiste = (mail) => users.some((u) => u.email === normaliser(mail));
export const finduserbymail = (mail, password) => users.find((u) => u.email === normaliser(mail) && u.password === password);
export const finduserbyid = (id) => users.find((u) => u.id === id);
export const finduserbyaccount = (numcompte) => users.find((u) => u.account === numcompte);
export const getbeneficiaries = (id) => finduserbyid(id).wallet.beneficiaries;
export const findbeneficiarieByid = (id, beneficiaryId) => getbeneficiaries(id).find((b) => b.id === beneficiaryId);

export function adduser({ name, email, password }) {
  let account;
  do account = String(Math.floor(100000 + Math.random() * 900000));
  while (finduserbyaccount(account));
  const user = {
    id: crypto.randomUUID(),
    name: name.trim(),
    email: normaliser(email),
    password,
    account,
    wallet: { balance: 0, currency: "MAD", cards: [], defaultCard: null, transactions: [], beneficiaries: [{ id: "1", name: "Ali", account: "124847" }], requests: [] },
  };
  users.push(user);
  enregistrer();
  return user;
}

// La session ne garde que l'identifiant, jamais le compte entier.
export const ouvrirSession = (user) => sessionStorage.setItem(CLE_SESSION, user.id);
export const fermerSession = () => sessionStorage.removeItem(CLE_SESSION);
export const utilisateurConnecte = () => finduserbyid(sessionStorage.getItem(CLE_SESSION)) ?? null;
