import { finduserbymail, ouvrirSession } from "../Model/database.js";
import { afficherMotDePasse } from "./motdepasse.js";

const form = document.getElementById("loginForm");
const result = document.getElementById("result");
const submitBtn = document.getElementById("submitbtn");

afficherMotDePasse(document.getElementById("display"), [form.password]);
form.addEventListener("submit", handleSubmit);
document.getElementById("demo").addEventListener("click", () => {
  form.mail.value = "ali@example.com";
  form.password.value = "1232";
  form.requestSubmit();
});

function handleSubmit(e) {
  e.preventDefault();
  result.textContent = "";
  submitBtn.disabled = true;
  submitBtn.textContent = "Vérification…";
  setTimeout(() => {
    const user = finduserbymail(form.mail.value, form.password.value);
    if (user) {
      ouvrirSession(user);
      document.location = "dashboard.html";
      return;
    }
    result.textContent = "E-mail ou mot de passe incorrect.";
    submitBtn.disabled = false;
    submitBtn.textContent = "Se connecter";
  }, 400);
}
