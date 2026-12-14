// Se aplica después de convertir números a cifras. Ninguna regla cambia cifras.
// Cada variante necesita un contexto: "apoyo" también puede ser un material.
const reglas = [
  [/\b(\d+(?:\.\d+)?) (?:quilos?|quilo gramos?|kilo gramos?)\b/, "$1 kilos"],
  [/\b(\d+) sacos?(?: de)? a limentos?\b/, "$1 sacos de alimento"],
  [/\b(\d+) (?:kilos?|kg) de a limentos?\b/, "$1 kilos de alimento"],
  [
    /\b(\d+) (?:a pollos?|a poyos?|apoyos?|poyos?)(?=$| (?:por|a|y|de engorde|vivos?|muertos?|pague|gaste|recibi|cobre|de \d+ kilos?)\b)/,
    "$1 pollos",
  ],
  [
    /\b(\d+) (?:poyitos?|apoyitos?|a pollitos?|a poyitos?|bollitos?)(?=$| (?:por|a|y|de engorde|vivos?|muertos?|pague|gaste|recibi|cobre)\b)/,
    "$1 pollitos",
  ],
  [/^(cuantos) (?:apoyos|poyos|a pollos|poyitos)\b/, "$1 pollos"],
  [
    /^((?:hoy )?(?:yo )?)(?:compare|con pre|com pre|conpre) (?=(?:(?:\d+(?:\.\d+)?|unos|unas|los|las|la|el) )?(?:pollitos?|pollos?|aves?|alimentos?|comida|concentrado|maiz|sacos?|bultos?|kg|kilos?|kilogramos?|jaulas?|mallas?|carton(?:es)?|tornillos?)\b)/,
    "$1compre ",
  ],
  [
    /^((?:hoy )?(?:yo )?)(?:ven di|bendi|vendy) (?=\d+ (?:pollitos?|pollos?|aves?)\b)/,
    "$1vendi ",
  ],
  [/\b(?:gas te|gaste en total) (?=\d+(?:\.\d+)? (?:en|por) )/, "gaste "],
  [/\b(?:pa gue|pague en total) (?=\d+(?:\.\d+)?\b)/, "pague "],
];

export function corregirDictado(texto) {
  for (const [patron, cambio] of reglas) texto = texto.replace(patron, cambio);
  return texto;
}
