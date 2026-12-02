import { $ } from '../core/math';

export const domCache = new Map<string, string>();

export function setText(id: string, v: string): void {
  if (domCache.get(id) !== v) {
    domCache.set(id, v);
    $(id).textContent = v;
  }
}

export function setStyle(id: string, prop: 'width' | 'color', v: string): void {
  const k = id + prop;
  if (domCache.get(k) !== v) {
    domCache.set(k, v);
    $(id).style[prop] = v;
  }
}

export function fmt(template: string, tokens: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (_, k: string) =>
    Object.prototype.hasOwnProperty.call(tokens, k) ? String(tokens[k]) : `{${k}}`
  );
}
