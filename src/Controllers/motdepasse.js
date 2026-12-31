// Le bouton affiche ou masque les champs de mot de passe.
export function afficherMotDePasse(bouton, champs) {
  bouton.addEventListener("click", () => {
    const visible = champs[0].type === "text";
    champs.forEach((c) => { c.type = visible ? "password" : "text"; });
    bouton.textContent = visible ? "Afficher" : "Masquer";
    bouton.setAttribute("aria-pressed", String(!visible));
  });
}
