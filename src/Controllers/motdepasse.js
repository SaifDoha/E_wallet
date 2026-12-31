// Le bouton œil affiche ou masque les champs de mot de passe.
export function afficherMotDePasse(bouton, champs) {
  bouton.addEventListener("click", () => {
    const visible = champs[0].type === "text";
    champs.forEach((c) => { c.type = visible ? "password" : "text"; });
    bouton.setAttribute("aria-label", visible ? "Afficher le mot de passe" : "Masquer le mot de passe");
    bouton.setAttribute("aria-pressed", String(!visible));
  });
}
