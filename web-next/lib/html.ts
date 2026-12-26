const ENTITES: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };

/** Pour les infobulles ECharts, écrites en HTML : les noms viennent d'une source externe. */
export const echapper = (texte: unknown): string => String(texte ?? "").replace(/[&<>"']/g, (c) => ENTITES[c]);
