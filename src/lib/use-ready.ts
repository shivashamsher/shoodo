"use client";
import { useSyncExternalStore } from "react";
const never = () => () => {};
/**
 * False until the page can respond. A form handled in the browser keeps its submit button disabled until
 * then: that also stops Enter, which would otherwise reload the page and lose what was typed.
 */
export const useReady = () => useSyncExternalStore(never, () => true, () => false);
