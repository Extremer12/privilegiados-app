import { useEffect, useId, useRef } from "react";

/**
 * Intercepts the Android / browser Back button while a modal, drawer, or
 * fullscreen overlay is open so pressing Back closes the overlay instead of
 * navigating away or exiting the PWA/TWA.
 */
export function useModalBackHandler(isOpen: boolean, onClose: () => void) {
  const modalId = useId();
  const onCloseRef = useRef(onClose);
  const pushedRef = useRef(false);

  onCloseRef.current = onClose;

  useEffect(() => {
    if (!isOpen) return;

    const currentState =
      window.history.state && typeof window.history.state === "object"
        ? window.history.state
        : {};

    window.history.pushState({ ...currentState, __modalId: modalId }, "");
    pushedRef.current = true;

    const handlePopState = () => {
      if (!pushedRef.current) return;
      if (window.history.state?.__modalId !== modalId) {
        pushedRef.current = false;
        onCloseRef.current();
      }
    };

    window.addEventListener("popstate", handlePopState);

    return () => {
      window.removeEventListener("popstate", handlePopState);
      if (pushedRef.current) {
        pushedRef.current = false;
        // Defer check by a microtask so if the modal closed because of a
        // synchronous navigate(), we don't undo the new route.
        queueMicrotask(() => {
          if (window.history.state?.__modalId === modalId) {
            window.history.back();
          }
        });
      }
    };
  }, [isOpen, modalId]);
}
