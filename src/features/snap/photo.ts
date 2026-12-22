import { useSyncExternalStore } from "react";

/*
 * The photo the shopper is searching with. In memory only: it is never stored or sent, so a page refresh forgets it.
 */
export type SnapPhoto = { id: number; file: File; url: string };

let photo: SnapPhoto | null = null;
let lastId = 0;
const listeners = new Set<() => void>();

export function setSnapPhoto(file: File | null) {
  if (photo) URL.revokeObjectURL(photo.url);
  photo = file ? { id: ++lastId, file, url: URL.createObjectURL(file) } : null;
  listeners.forEach((listener) => listener());
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};

export const useSnapPhoto = () => useSyncExternalStore(subscribe, () => photo);
