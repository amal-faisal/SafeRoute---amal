import { useState, useRef } from "react";

const DRAG_CLOSE_THRESHOLD = 80; // px
const DRAG_OPEN_THRESHOLD = 80;  // px
const PEEK_HEIGHT = 36;          // visible when closed

export default function MobileBottomSheet({
  isOpen,
  onClose,
  onOpen,
  children,
}) {
  const [dragOffset, setDragOffset] = useState(0);
  const startYRef = useRef(null);

  const startDrag = (clientY) => {
    startYRef.current = clientY;
  };

  const moveDrag = (clientY) => {
    if (startYRef.current === null) return;
    const diff = clientY - startYRef.current;

    if (isOpen) {
      // dragging DOWN to close
      setDragOffset(diff > 0 ? diff : 0);
    } else {
      // dragging UP to open (diff will be negative)
      setDragOffset(diff < 0 ? diff : 0);
    }
  };

  const endDrag = () => {
    if (isOpen) {
      if (dragOffset > DRAG_CLOSE_THRESHOLD) {
        onClose && onClose();
      }
    } else {
      if (dragOffset < -DRAG_OPEN_THRESHOLD) {
        onOpen && onOpen();
      }
    }
    setDragOffset(0);
    startYRef.current = null;
  };

  // where it sits normally
  const baseTransform = isOpen
    ? "translateY(0)"
    : `translateY(calc(100% - ${PEEK_HEIGHT}px))`;

  // where it sits while dragging
  let dragTransform = baseTransform;
  if (startYRef.current !== null) {
    if (isOpen) {
      dragTransform = `translateY(${dragOffset}px)`;
    } else {
      dragTransform = `translateY(calc(100% - ${PEEK_HEIGHT}px + ${dragOffset}px))`;
    }
  }

  const contentScrollable = isOpen;

  return (
    <div
      className="lg:hidden fixed left-0 right-0 bottom-0 z-50 transition-transform duration-200"
      style={{
        transform: startYRef.current !== null ? dragTransform : baseTransform,
        // this tells mobile browsers not to pan/scroll this element
        touchAction: "none",
      }}
      onMouseDown={(e) => startDrag(e.clientY)}
      onMouseMove={(e) => {
        if (startYRef.current !== null) moveDrag(e.clientY);
      }}
      onMouseUp={endDrag}
      onMouseLeave={() => {
        if (startYRef.current !== null) endDrag();
      }}
      onTouchStart={(e) => startDrag(e.touches[0].clientY)}
      onTouchMove={(e) => {
        if (startYRef.current !== null) moveDrag(e.touches[0].clientY);
      }}
      onTouchEnd={endDrag}
    >
      <div
        className={`bg-white rounded-t-3xl shadow-lg px-4 pt-3 pb-10 ${
          contentScrollable ? "max-h-[70vh] overflow-y-auto" : "overflow-hidden"
        }`}
      >
        {/* little bar that shows while closed */}
        <div className="w-12 h-1.5 bg-gray-300 rounded-full mx-auto mb-4" />

        {/* when closed, don't let inner content eat the touch events */}
        <div className={contentScrollable ? "" : "pointer-events-none"}>
          {children}
        </div>
      </div>
    </div>
  );
}

