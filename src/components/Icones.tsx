type P = { taille?: number };
const base = (t = 22) => ({ width: t, height: t, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 1.8, strokeLinecap: "round" as const, strokeLinejoin: "round" as const, "aria-hidden": true });
export const Croix = ({ taille = 26 }: P) => (<svg {...base(taille)}><path d="M12 3v18M7 8h10" /></svg>);
export const Maison = ({ taille }: P) => (<svg {...base(taille)}><path d="M4 11l8-7 8 7v9h-5v-6H9v6H4z" /></svg>);
export const Calendrier = ({ taille }: P) => (<svg {...base(taille)}><rect x="4" y="5" width="16" height="15" rx="2" /><path d="M4 10h16M9 3v4M15 3v4" /></svg>);
export const Personne = ({ taille }: P) => (<svg {...base(taille)}><circle cx="12" cy="8" r="4" /><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6" /></svg>);
export const Coche = ({ taille = 36 }: P) => (<svg {...base(taille)} strokeWidth={2.2}><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>);
export const Coeur = ({ taille }: P) => (<svg {...base(taille)}><path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z" /></svg>);
