export const $ = (id: string): HTMLElement => document.getElementById(id)!;

export const byId = (id: string): HTMLElement | null => document.getElementById(id);
