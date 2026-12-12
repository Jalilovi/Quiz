export const time: Readonly<Record<'enter' | 'leave' | 'press' | 'reveal', number>>;
export const ease: string;
export function reduced(): boolean;
export function continuity(search: string): boolean;
export function transition(
  node: HTMLElement,
  kind?: 'enter' | 'leave' | 'dialog' | 'error' | 'success',
  duration?: number,
): () => void;
export function disclosure(button: HTMLButtonElement, panel: HTMLElement): () => void;
export function loader(container: HTMLElement): {
  update: (count: number, total: number) => void;
  fail: (message: string) => void;
  destroy: () => void;
};
