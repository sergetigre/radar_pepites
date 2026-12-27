/** Un PDF d'une image JPEG par page, à la taille de l'image. LinkedIn affiche
 *  un tel document comme un carrousel. */
export function pdfDImages(pages: { jpeg: Buffer; largeur: number; hauteur: number }[]): Buffer {
  const objets: Buffer[] = [];
  const texte = (s: string) => Buffer.from(s, "latin1");
  const flux = (entete: string, corps: Buffer) => Buffer.concat([texte(`<< ${entete} /Length ${corps.length} >>\nstream\n`), corps, texte("\nendstream")]);
  // Objets 1 et 2 : catalogue et liste des pages. Puis trois objets par page.
  const numero = (i: number) => 3 + i * 3;
  objets.push(texte("<< /Type /Catalog /Pages 2 0 R >>"));
  objets.push(texte(`<< /Type /Pages /Count ${pages.length} /Kids [${pages.map((_, i) => `${numero(i)} 0 R`).join(" ")}] >>`));
  pages.forEach(({ jpeg, largeur, hauteur }, i) => {
    const n = numero(i);
    objets.push(texte(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${largeur} ${hauteur}] /Resources << /XObject << /I ${n + 2} 0 R >> >> /Contents ${n + 1} 0 R >>`));
    objets.push(flux("", texte(`${largeur} 0 0 ${hauteur} 0 0 cm /I Do`)));
    objets.push(flux(`/Type /XObject /Subtype /Image /Width ${largeur} /Height ${hauteur} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode`, jpeg));
  });

  const morceaux = [texte("%PDF-1.4\n%\xe2\xe3\xcf\xd3\n")];
  let position = morceaux[0].length;
  const positions = objets.map((o, i) => {
    const debut = position;
    const bloc = Buffer.concat([texte(`${i + 1} 0 obj\n`), o, texte("\nendobj\n")]);
    morceaux.push(bloc);
    position += bloc.length;
    return debut;
  });
  const table = positions.map((p) => `${String(p).padStart(10, "0")} 00000 n \n`).join("");
  morceaux.push(texte(`xref\n0 ${objets.length + 1}\n0000000000 65535 f \n${table}trailer\n<< /Size ${objets.length + 1} /Root 1 0 R >>\nstartxref\n${position}\n%%EOF\n`));
  return Buffer.concat(morceaux);
}
