// Workshop content and payment details. Current values are samples.
export const CONFIG = {
  workshopId: "night-garden-1", // must match workshops.id in Supabase
  hostName: "Jessica",
  accountHolder: "Jessica", // name as shown in Nu
  clabe: "638180000000000000", // Nu CLABE (18 digits)
  whatsapp: "523312345678", // country code included, no + or spaces

  // With Supabase, these come from the `workshops` table.
  // They're only used when env vars are missing (static mode).
  regularPrice: 650, // per seat, MXN
  earlyBirdPrice: 555,
  earlyBirdUntil: "2027-01-05T23:59:59-06:00",
  capacity: 12,
  reserved: 5,
  maxPerPerson: 3,

  date: "Sábado 17 de enero",
  time: "16:00 – 19:00",
  location: "Guadalajara, Jal.",
  title: { before: "El Arte de Comenzar: ", emphasis: "cortar", after: ", pegar y soñar" },
  intro:
    "Una tarde para hacer collage a mano con láminas de pintura antigua, flores, aves y polillas. Vas a componer tu propia escena entre lo bello y lo inquietante, sin necesidad de experiencia previa.",
  steps: [
    {
      title: "Recortar",
      body: "Exploramos láminas de pintura antigua, botánica y aves, y aprendemos a recortar con bisturí y tijera para que el corte no se note.",
    },
    {
      title: "Componer",
      body: "Armamos una escena por capas: fondo, figura, detalle. Jugamos con escala, luz y lo que aparece donde no debería.",
    },
    {
      title: "Pegar y cerrar",
      body: "Fijamos todo con técnicas que no arrugan el papel y le damos el acabado final para llevártelo a casa.",
    },
  ],
  includes: ["Todo el material", "Láminas impresas", "Base de cartulina gruesa", "Café y algo dulce"],
  faqs: [
    { q: "¿Necesito experiencia?", a: "No. El taller está pensado para quien nunca ha hecho collage y también para quien ya recorta por su cuenta." },
    { q: "¿Qué pasa si ya no puedo ir?", a: "Si avisas con al menos 72 horas puedes pasar tu lugar a otra persona o usarlo en la siguiente fecha." },
    { q: "¿Cuándo queda confirmado mi lugar?", a: "Cuando se recibe tu comprobante y se verifica la transferencia. Te llega la confirmación por WhatsApp." },
    { q: "¿Puedo pagar en efectivo o con tarjeta?", a: "Por ahora solo por transferencia SPEI, que no tiene comisión para nadie." },
  ],
} as const;

export const formatMxn = (v: number) => `$${v.toLocaleString("es-MX")} MXN`;
export const formatShortDate = (iso: string) =>
  new Intl.DateTimeFormat("es-MX", { day: "numeric", month: "long", timeZone: "America/Mexico_City" }).format(new Date(iso));
export const formatClabe = (c: string) => c.replace(/(\d{3})(\d{3})(\d{11})(\d)/, "$1 $2 $3 $4");