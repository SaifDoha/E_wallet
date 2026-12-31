import { utilisateurConnecte } from "../Model/database.js";

// Un client déjà connecté retrouve directement son tableau de bord.
const loginBtn = document.getElementById("Loginbtn");
if (utilisateurConnecte()) {
  loginBtn.textContent = "Mon tableau de bord";
  loginBtn.href = "dashboard.html";
}
