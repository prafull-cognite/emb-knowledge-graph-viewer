/** Wait until an element has non-zero layout dimensions (Fusion iframe layout can lag mount). */
export function waitForElementSize(
  element: HTMLElement,
  timeoutMs = 8000,
): Promise<{ width: number; height: number }> {
  const initialWidth = element.clientWidth;
  const initialHeight = element.clientHeight;
  if (initialWidth > 0 && initialHeight > 0) {
    return Promise.resolve({ width: initialWidth, height: initialHeight });
  }

  return new Promise((resolve) => {
    let timer: ReturnType<typeof setTimeout> | undefined;

    const observer = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      const { width, height } = entry.contentRect;
      if (width > 0 && height > 0) {
        observer.disconnect();
        if (timer !== undefined) clearTimeout(timer);
        resolve({ width, height });
      }
    });

    observer.observe(element);
    timer = setTimeout(() => {
      observer.disconnect();
      resolve({
        width: element.clientWidth,
        height: element.clientHeight,
      });
    }, timeoutMs);
  });
}
