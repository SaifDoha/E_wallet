import { fermerSession, reinitialiser, utilisateurConnecte } from "../Model/database.js";
import * as wallet from "../Model/wallet.js";

const user = utilisateurConnecte();
if (user) demarrer();
else window.location.replace("login.html");

function demarrer() {
  const $ = (id) => document.getElementById(id);

  // Crée un élément sans passer par innerHTML : un nom saisi reste toujours du texte.
  function el(tag, props = {}, ...enfants) {
    const n = Object.assign(document.createElement(tag), props);
    n.append(...enfants.filter((x) => x != null));
    return n;
  }
  const icone = (nom) => el("i", { className: `fas fa-${nom}`, ariaHidden: "true" });
  const vide = (texte) => el("p", { className: "vide", textContent: texte });

  // ===================== MESSAGES =====================
  let minuteur;
  function annoncer(texte, erreur = false) {
    const zone = $("message");
    zone.textContent = texte;
    zone.className = `message visible${erreur ? " erreur" : ""}`;
    clearTimeout(minuteur);
    minuteur = setTimeout(() => zone.classList.remove("visible"), 5000);
  }
  async function executer(operation) {
    try {
      annoncer(await operation());
      return true;
    } catch (erreur) {
      annoncer(erreur.message, true);
      return false;
    } finally {
      afficher();
    }
  }

  // ===================== SECTIONS =====================
  const sections = [...document.querySelectorAll(".dashboard-section")];
  function ouvrirSection() {
    const id = sections.some((s) => `#${s.id}` === location.hash) ? location.hash.slice(1) : "overview";
    sections.forEach((s) => s.classList.toggle("active", s.id === id));
    document.querySelectorAll(".sidebar-nav a").forEach((a) => {
      const actif = a.hash === `#${id}`;
      a.parentElement.classList.toggle("active", actif);
      if (actif) a.setAttribute("aria-current", "page");
      else a.removeAttribute("aria-current");
    });
    window.scrollTo(0, 0);
  }
  window.addEventListener("hashchange", ouvrirSection);

  // ===================== AFFICHAGE =====================
  function ligneTransaction(t) {
    const echec = t.status === "failed";
    const credit = t.type === "credit";
    return el("div", { className: "transaction-item" },
      el("div", { className: `transaction-icon ${echec ? "refusee" : t.type}` }, icone(echec ? "times" : credit ? "arrow-down" : "arrow-up")),
      el("div", { className: "transaction-details" },
        el("div", { className: "transaction-name", textContent: wallet.titreTransaction(t) }),
        el("div", { className: "transaction-date", textContent: wallet.dateLisible(t.date) + (echec ? ", refusée" : "") })),
      el("div", { className: `transaction-amount ${echec ? "refusee" : t.type}`, textContent: `${credit ? "+" : "−"} ${wallet.montant(t.amount)}` }));
  }

  function afficherApercu() {
    const r = wallet.resume(user);
    $("greetingName").textContent = user.name;
    $("currentDate").textContent = new Date().toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
    $("availableBalance").textContent = wallet.montant(r.solde);
    $("monthlyIncome").textContent = wallet.montant(r.revenus);
    $("monthlyExpenses").textContent = wallet.montant(r.depenses);
    $("activeCards").textContent = r.cartes;
    $("accountNumber").textContent = user.account;
    $("accountOverview").textContent = user.account;
    const recentes = wallet.trierParDate(user.wallet.transactions).slice(0, 4).map(ligneTransaction);
    $("recentTransactionsList").replaceChildren(...(recentes.length ? recentes : [vide("Aucune opération. Ajoutez une carte, puis rechargez votre compte.")]));
  }

  function afficherTransactions() {
    const type = $("filterType").value;
    const mot = $("filterText").value.trim().toLowerCase();
    const liste = wallet.trierParDate(user.wallet.transactions).filter((t) => (!type || t.type === type) && (!mot || wallet.titreTransaction(t).toLowerCase().includes(mot)));
    $("allTransactionsList").replaceChildren(...(liste.length ? liste.map(ligneTransaction) : [vide("Aucune opération ne correspond.")]));
  }

  function afficherCartes() {
    const cartes = user.wallet.cards.map((c) => {
      const parDefaut = user.wallet.defaultCard === c.numcards;
      const action = (nom, texte, actif, fn) => {
        const b = el("button", { className: `card-action${actif ? " actif" : ""}`, type: "button", title: texte, ariaLabel: `${texte}, ${wallet.nomCarte(c)}` }, icone(nom));
        b.addEventListener("click", () => executer(fn));
        return b;
      };
      return el("div", { className: "card-item" },
        el("div", { className: `card-preview ${c.type}${wallet.estUtilisable(c) ? "" : " inactive"}` },
          el("div", { className: "card-haut" },
            el("span", { textContent: "E-Wallet" }),
            el("span", { className: "card-type", textContent: c.type === "visa" ? "Visa" : "Mastercard" })),
          el("div", { className: "card-number", textContent: `•••• •••• •••• ${c.numcards.slice(-4)}` }),
          el("div", { className: "card-bas" },
            el("span", { className: "card-holder", textContent: user.name }),
            el("span", { className: "card-expiry", textContent: `${c.expiry.slice(5, 7)}/${c.expiry.slice(2, 4)}` }))),
        el("p", { className: "card-state" },
          el("strong", { textContent: wallet.montant(c.balance) }),
          el("span", { textContent: wallet.etatCarte(c) + (parDefaut ? ", par défaut" : "") })),
        el("div", { className: "card-actions" },
          action("star", parDefaut ? "Carte par défaut" : "Définir par défaut", parDefaut, () => wallet.definirParDefaut(user, c.numcards)),
          action("snowflake", c.frozen ? "Dégeler la carte" : "Geler la carte", c.frozen, () => wallet.gelerCarte(user, c.numcards)),
          action("trash", "Supprimer", false, () => wallet.supprimerCarte(user, c.numcards))));
    });
    $("cardsGrid").replaceChildren(...(cartes.length ? cartes : [vide("Vous n'avez pas encore de carte.")]));
  }

  const etats = { pending: "En attente", paid: "Payée", refused: "Refusée" };
  function afficherTransferts() {
    const demandes = [...user.wallet.requests].reverse().map((d) => {
      const attente = d.status === "pending";
      const bouton = (texte, classe, accepter) => {
        const b = el("button", { type: "button", className: `btn ${classe}`, textContent: texte });
        b.addEventListener("click", () => { b.disabled = true; executer(() => wallet.repondreDemande(user, d.id, accepter)); });
        return b;
      };
      return el("div", { className: "transaction-item" },
        el("div", { className: "transaction-details" },
          el("div", { className: "transaction-name", textContent: `${d.from} demande ${wallet.montant(d.amount)}` }),
          el("div", { className: "transaction-date", textContent: [d.reason, wallet.dateLisible(d.date)].filter(Boolean).join(", ") })),
        attente ? el("div", { className: "request-actions" }, bouton("Refuser", "btn-secondary", false), bouton("Payer", "btn-primary", true)) : el("div", { className: "transaction-date", textContent: etats[d.status] }));
    });
    $("requestsList").replaceChildren(...(demandes.length ? demandes : [vide("Personne ne vous a demandé d'argent.")]));

    const beneficiaires = user.wallet.beneficiaries.map((b) => {
      const retirer = el("button", { type: "button", className: "card-action", title: "Retirer", ariaLabel: `Retirer ${b.name}` }, icone("trash"));
      retirer.addEventListener("click", () => executer(() => { wallet.supprimerBeneficiaire(user, b.id); return `${b.name} retiré de vos bénéficiaires.`; }));
      const envoyer = el("button", { type: "button", className: "btn btn-secondary", textContent: "Envoyer" });
      envoyer.addEventListener("click", () => { ouvrirPopup("transferPopup"); $("beneficiary").value = b.id; basculerNouveau(); });
      return el("div", { className: "transaction-item" },
        el("div", { className: "transaction-details" },
          el("div", { className: "transaction-name", textContent: b.name }),
          el("div", { className: "transaction-date", textContent: `Compte ${b.account}` })),
        el("div", { className: "request-actions" }, envoyer, retirer));
    });
    $("beneficiariesList").replaceChildren(...(beneficiaires.length ? beneficiaires : [vide("Aucun bénéficiaire. Faites un virement vers un nouveau compte pour en ajouter un.")]));
  }

  function afficher() {
    afficherApercu();
    afficherTransactions();
    afficherCartes();
    afficherTransferts();
  }

  // ===================== FENÊTRES =====================
  let retour = null;
  const options = (select, liste) => select.replaceChildren(...liste.map(([value, textContent, disabled = false]) => el("option", { value, textContent, disabled })));

  function remplirListes() {
    const beneficiaires = user.wallet.beneficiaries.map((b) => [b.id, `${b.name}, compte ${b.account}`]);
    options($("beneficiary"), [["", "Choisir un bénéficiaire", true], ...beneficiaires, ["nouveau", "Un autre compte…"]]);
    options($("requestFrom"), [["", "Choisir une personne", true], ...beneficiaires]);
    const cartes = user.wallet.cards.map((c) => [c.numcards, `${wallet.nomCarte(c)}${wallet.estUtilisable(c) ? "" : `, ${wallet.etatCarte(c).toLowerCase()}`}`]);
    options($("sourceCard"), [[wallet.SOLDE, `Solde E-Wallet, ${wallet.montant(user.wallet.balance)}`], ...cartes]);
    options($("topupCard"), cartes.length ? cartes : [["", "Ajoutez d'abord une carte", true]]);
    if (user.wallet.defaultCard) $("topupCard").value = user.wallet.defaultCard;
    $("beneficiary").value = "";
    $("requestFrom").value = "";
    basculerNouveau();
  }

  function basculerNouveau() {
    const nouveau = $("beneficiary").value === "nouveau";
    $("newAccountGroup").hidden = !nouveau;
    $("saveGroup").hidden = !nouveau;
    $("newAccount").required = nouveau;
  }

  function ouvrirPopup(id) {
    retour = document.activeElement;
    const popup = $(id);
    popup.querySelector("form").reset();
    remplirListes();
    popup.classList.add("active");
    document.body.classList.add("popup-open");
    popup.querySelector("select, input").focus();
  }
  function fermerPopup() {
    document.querySelector(".popup-overlay.active")?.classList.remove("active");
    document.body.classList.remove("popup-open");
    retour?.focus();
  }

  document.querySelectorAll("[data-popup]").forEach((b) => b.addEventListener("click", () => ouvrirPopup(b.dataset.popup)));
  document.querySelectorAll("[data-close]").forEach((b) => b.addEventListener("click", fermerPopup));
  document.querySelectorAll(".popup-overlay").forEach((p) => p.addEventListener("mousedown", (e) => { if (e.target === p) fermerPopup(); }));
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") fermerPopup(); });
  $("beneficiary").addEventListener("change", basculerNouveau);

  function brancher(id, operation) {
    $(id).addEventListener("submit", async (e) => {
      e.preventDefault();
      const form = e.target;
      const bouton = form.querySelector("[type=submit]");
      bouton.disabled = true;
      const reussi = await executer(() => operation(form));
      bouton.disabled = false;
      if (reussi) fermerPopup();
    });
  }

  // ===================== OPÉRATIONS =====================
  brancher("transferForm", (f) => {
    const nouveau = f.beneficiary.value === "nouveau";
    return wallet.transferer(user, {
      beneficiaryId: nouveau ? null : f.beneficiary.value,
      account: f.newAccount.value,
      source: f.sourceCard.value,
      amount: Number(f.amount.value),
      instant: f.instantTransfer.checked,
      save: f.saveBeneficiary.checked,
    });
  });
  brancher("topupForm", (f) => wallet.recharger(user, { card: f.topupCard.value, amount: Number(f.topupAmount.value) }));
  brancher("requestForm", (f) => wallet.demander(user, { beneficiaryId: f.requestFrom.value, amount: Number(f.requestAmount.value), reason: f.requestReason.value }));
  brancher("cardForm", (f) => wallet.ajouterCarte(user, { type: f.cardType.value }));

  $("filterType").addEventListener("change", afficherTransactions);
  $("filterText").addEventListener("input", afficherTransactions);
  $("logoutBtn").addEventListener("click", () => { fermerSession(); window.location.href = "index.html"; });
  $("resetBtn").addEventListener("click", () => { reinitialiser(); fermerSession(); window.location.href = "login.html"; });

  afficher();
  ouvrirSection();
}
