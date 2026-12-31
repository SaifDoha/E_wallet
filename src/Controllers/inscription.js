import { adduser, emailExiste, ouvrirSession } from "../Model/database.js";
import { afficherMotDePasse } from "./motdepasse.js";

const form = document.getElementById("signupForm");
const result = document.getElementById("result");

afficherMotDePasse(document.getElementById("display"), [form.password, form.confirmation]);

form.addEventListener("submit", (e) => {
  e.preventDefault();
  const nom = form.nom.value.trim();
  let erreur = "";
  if (nom.length < 2) erreur = "Saisissez votre prénom.";
  else if (emailExiste(form.mail.value)) erreur = "Un compte existe déjà avec cet e-mail.";
  else if (form.password.value.length < 4) erreur = "Le mot de passe doit contenir au moins 4 caractères.";
  else if (form.password.value !== form.confirmation.value) erreur = "Les deux mots de passe sont différents.";
  result.textContent = erreur;
  if (erreur) return;
  ouvrirSession(adduser({ name: nom, email: form.mail.value, password: form.password.value }));
  document.location = "dashboard.html";
});
