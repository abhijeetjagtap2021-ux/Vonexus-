import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { Check, GripVertical, RefreshCw, Search, Trash2, X } from "lucide-react";

const useIsomorphicLayoutEffect = typeof window !== "undefined" ? useLayoutEffect : useEffect;

/**
 * 1. TOGGLE SQUASH
 * Tactile pill switch whose thumb squashes horizontally mid-flight and springs into place.
 */
export function SquashToggle({ checked, onChange, label, ariaLabel, id, className = "", onIcon, offIcon, smooth = false }) {
  const [squashing, setSquashing] = useState(false);
  const timerRef = useRef(null);

  useEffect(() => () => clearTimeout(timerRef.current), []);

  function handleToggle() {
    if (smooth) {
      onChange?.(!checked);
      return;
    }
    setSquashing(true);
    clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => setSquashing(false), 320);
    onChange?.(!checked);
  }

  return (
    <label className={`squash-toggle-wrap ${className}`} htmlFor={id}>
      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={Boolean(checked)}
        aria-label={ariaLabel || label}
        className={`squash-toggle ${checked ? "is-on" : ""} ${squashing ? "is-squashing" : ""}`}
        onClick={handleToggle}
      >
        <span className="squash-toggle-track">
          <span className="squash-toggle-thumb">
            {smooth ? <>
              <span className="toggle-icon toggle-icon-on" aria-hidden="true">{onIcon}</span>
              <span className="toggle-icon toggle-icon-off" aria-hidden="true">{offIcon}</span>
            </> : checked ? onIcon : offIcon}
          </span>
        </span>
      </button>
      {label && <span className="squash-toggle-label">{label}</span>}
    </label>
  );
}

/**
 * 2. HOLD TO DELETE
 * Destructive action requiring a deliberate ~850ms press-and-hold with a circular/fill progress indicator.
 */
export function HoldToDeleteButton({
  onDelete,
  duration = 850,
  label = "Delete",
  holdingLabel = "Hold...",
  iconOnly = false,
  className = "",
  ariaLabel,
}) {
  const [progress, setProgress] = useState(0);
  const [holding, setHolding] = useState(false);
  const [completed, setCompleted] = useState(false);
  const rafRef = useRef(null);
  const startRef = useRef(0);
  const triggeredRef = useRef(false);

  useEffect(() => () => cancelAnimationFrame(rafRef.current), []);

  function startHold(event) {
    if (event.button !== undefined && event.button !== 0) return;
    if (triggeredRef.current) return;
    setHolding(true);
    startRef.current = performance.now();

    function step(now) {
      const elapsed = now - startRef.current;
      const pct = Math.min(100, (elapsed / duration) * 100);
      setProgress(pct);
      if (pct >= 100) {
        triggeredRef.current = true;
        setHolding(false);
        setCompleted(true);
        setTimeout(() => {
          onDelete?.();
          setProgress(0);
          setCompleted(false);
          triggeredRef.current = false;
        }, 140);
        return;
      }
      rafRef.current = requestAnimationFrame(step);
    }
    rafRef.current = requestAnimationFrame(step);
  }

  function cancelHold() {
    cancelAnimationFrame(rafRef.current);
    setHolding(false);
    if (!triggeredRef.current) {
      setProgress(0);
    }
  }

  function handleKeyDown(event) {
    if ((event.key === " " || event.key === "Enter") && !event.repeat) {
      event.preventDefault();
      startHold(event);
    }
  }

  function handleKeyUp(event) {
    if (event.key === " " || event.key === "Enter") {
      cancelHold();
    }
  }

  const radius = 8;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (progress / 100) * circumference;

  return (
    <button
      type="button"
      className={`hold-delete-btn ${holding ? "is-holding" : ""} ${completed ? "is-done" : ""} ${iconOnly ? "is-icon-only" : ""} ${className}`}
      aria-label={ariaLabel || `${label} (hold to confirm)`}
      title="Press and hold to delete"
      onPointerDown={startHold}
      onPointerUp={cancelHold}
      onPointerLeave={cancelHold}
      onPointerCancel={cancelHold}
      onKeyDown={handleKeyDown}
      onKeyUp={handleKeyUp}
    >
      <span className="hold-delete-fill" style={{ transform: `scaleX(${progress / 100})` }} aria-hidden="true" />
      <span className="hold-delete-content">
        <span className="hold-delete-ring-wrap" aria-hidden="true">
          <svg className="hold-delete-ring" viewBox="0 0 20 20">
            <circle cx="10" cy="10" r={radius} className="hold-ring-bg" />
            <circle
              cx="10"
              cy="10"
              r={radius}
              className="hold-ring-fg"
              style={{ strokeDasharray: circumference, strokeDashoffset: offset }}
            />
          </svg>
          <Trash2 size={13} className="hold-trash-icon" />
        </span>
        {!iconOnly && <span className="hold-delete-label">{holding ? holdingLabel : label}</span>}
      </span>
    </button>
  );
}

/**
 * 3. GLIDING TAB
 * Segmented control or vertical nav whose active pill glides smoothly between items.
 */
export function GlidingTabs({
  items,
  activeId,
  onChange,
  orientation = "horizontal",
  className = "",
  ariaLabel = "Tabs",
  renderItem,
}) {
  const containerRef = useRef(null);
  const itemRefs = useRef({});
  const [indicator, setIndicator] = useState({ left: 0, top: 0, width: 0, height: 0, ready: false });

  function updateIndicator() {
    const container = containerRef.current;
    const activeEl = itemRefs.current[activeId];
    if (!container || !activeEl) return;
    setIndicator({
      left: activeEl.offsetLeft,
      top: activeEl.offsetTop,
      width: activeEl.offsetWidth,
      height: activeEl.offsetHeight,
      ready: true,
    });
  }

  useIsomorphicLayoutEffect(() => {
    updateIndicator();
  }, [activeId, items.length, orientation]);

  useEffect(() => {
    if (typeof ResizeObserver === "undefined" || !containerRef.current) return;
    const observer = new ResizeObserver(updateIndicator);
    observer.observe(containerRef.current);
    return () => observer.disconnect();
  }, [activeId]);

  return (
    <div
      ref={containerRef}
      role="tablist"
      aria-label={ariaLabel}
      aria-orientation={orientation}
      className={`gliding-tabs is-${orientation} ${className}`}
    >
      <div
        className={`gliding-pill ${indicator.ready ? "is-ready" : ""}`}
        aria-hidden="true"
        style={{
          transform: `translate3d(${indicator.left}px, ${indicator.top}px, 0)`,
          width: indicator.width ? `${indicator.width}px` : undefined,
          height: indicator.height ? `${indicator.height}px` : undefined,
        }}
      />
      {items.map((item) => {
        const active = item.id === activeId;
        const Icon = item.icon;
        return (
          <button
            key={item.id}
            ref={(el) => {
              itemRefs.current[item.id] = el;
            }}
            type="button"
            role="tab"
            aria-selected={active}
            className={`gliding-tab-item ${active ? "is-active" : ""}`}
            onClick={() => onChange?.(item.id)}
          >
            {renderItem ? (
              renderItem(item, active)
            ) : (
              <>
                {Icon && <Icon size={16} aria-hidden="true" />}
                <span>{item.label}</span>
              </>
            )}
          </button>
        );
      })}
    </div>
  );
}

/**
 * 4. MENU FROM THE BUTTON
 * Morphs a trigger button smoothly into an anchored popover menu with staggered items.
 */
export function ButtonMenu({
  triggerLabel,
  triggerIcon: TriggerIcon,
  items,
  align = "right",
  variant = "primary",
  className = "",
  customContent,
}) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef(null);

  useEffect(() => {
    if (!open) return;
    function onPointerDown(event) {
      if (rootRef.current && !rootRef.current.contains(event.target)) {
        setOpen(false);
      }
    }
    function onKeyDown(event) {
      if (event.key === "Escape") setOpen(false);
    }
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  return (
    <div ref={rootRef} className={`button-menu-root align-${align} ${open ? "is-open" : ""} ${className}`}>
      <button
        type="button"
        aria-expanded={open}
        aria-haspopup="menu"
        className={`button ${variant === "primary" ? "button-primary" : "button-secondary"} button-menu-trigger`}
        onClick={() => setOpen((v) => !v)}
      >
        {TriggerIcon && <TriggerIcon size={16} className="button-menu-icon" aria-hidden="true" />}
        <span>{triggerLabel}</span>
      </button>

      <div className={`button-menu-surface ${open ? "is-open" : ""}`} role="menu" aria-hidden={!open}>
        <div className="button-menu-header">
          <span>{triggerLabel}</span>
          <button
            type="button"
            className="button-menu-close"
            aria-label="Close menu"
            onClick={() => setOpen(false)}
          >
            <X size={14} />
          </button>
        </div>

        {customContent ? (
          <div className="button-menu-custom">{customContent(() => setOpen(false))}</div>
        ) : (
          <div className="button-menu-list">
            {items?.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  role="menuitem"
                  className="button-menu-item"
                  onClick={() => {
                    setOpen(false);
                    item.onSelect?.();
                  }}
                >
                  {Icon && (
                    <span className="button-menu-item-icon" aria-hidden="true">
                      <Icon size={15} />
                    </span>
                  )}
                  <span className="button-menu-item-text">
                    <strong>{item.label}</strong>
                    {item.detail && <small>{item.detail}</small>}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

/**
 * 5. SKELETON HANDOFF
 * Shimmering placeholder skeleton that smoothly crossfades into live content.
 */
export function SkeletonHandoff({ loading, variant = "lines", children, className = "" }) {
  const [stageVisible, setStageVisible] = useState(loading);

  useEffect(() => {
    if (loading) {
      setStageVisible(true);
      return;
    }
    if (!stageVisible) return;
    const timer = setTimeout(() => setStageVisible(false), 240);
    return () => clearTimeout(timer);
  }, [loading, stageVisible]);

  return (
    <div className={`skeleton-handoff ${loading ? "is-loading" : "is-ready"} ${stageVisible && !loading ? "is-handoff" : ""} ${className}`}>
      {(loading || stageVisible) && (
        <div className={`skeleton-stage skeleton-${variant}`} aria-busy={loading} aria-hidden={!loading} aria-label="Loading content">
          {variant === "transcript" ? (
            <>
              <div className="skeleton-line w-40" />
              <div className="skeleton-block h-72" />
              <div className="skeleton-row">
                <div className="skeleton-pill" />
                <div className="skeleton-pill" />
              </div>
            </>
          ) : variant === "results" ? (
            <>
              <div className="skeleton-block h-64" />
              <div className="skeleton-block h-52" />
              <div className="skeleton-block h-52" />
            </>
          ) : (
            <>
              <div className="skeleton-line w-70" />
              <div className="skeleton-line w-90" />
              <div className="skeleton-line w-55" />
            </>
          )}
        </div>
      )}
      {!loading && (
        <div className="skeleton-content-reveal">{children}</div>
      )}
    </div>
  );
}

/**
 * 6. BUTTON TO PROGRESS
 * Morphs an action button into a live progress pill, flashes a completion check, then resolves.
 */
export function ProgressButton({
  onClick,
  label,
  progressLabel = "Working...",
  doneLabel = "Done",
  icon: Icon,
  disabled = false,
  variant = "primary",
  duration = 550,
  type = "button",
  className = "",
}) {
  const [phase, setPhase] = useState("idle"); // idle | running | done
  const [pct, setPct] = useState(0);
  const timersRef = useRef([]);

  useEffect(() => () => timersRef.current.forEach(clearTimeout), []);

  async function handleClick(event) {
    if (disabled || phase !== "idle") return;
    if (type === "submit" && event.currentTarget.form && !event.currentTarget.form.checkValidity()) {
      return;
    }
    setPhase("running");
    setPct(18);

    const t1 = setTimeout(() => setPct(68), Math.round(duration * 0.35));
    const t2 = setTimeout(() => setPct(96), Math.round(duration * 0.72));
    timersRef.current.push(t1, t2);

    try {
      await Promise.all([
        Promise.resolve(onClick?.(event)),
        new Promise((resolve) => {
          const t = setTimeout(resolve, duration);
          timersRef.current.push(t);
        }),
      ]);
      setPct(100);
      setPhase("done");
      const tDone = setTimeout(() => {
        setPhase("idle");
        setPct(0);
      }, 900);
      timersRef.current.push(tDone);
    } catch {
      setPhase("idle");
      setPct(0);
    }
  }

  return (
    <button
      type={type}
      disabled={disabled}
      onClick={handleClick}
      className={`button ${variant === "primary" ? "button-primary" : "button-secondary"} progress-morph-btn phase-${phase} ${className}`}
    >
      <span className="progress-morph-track" style={{ transform: `scaleX(${pct / 100})` }} aria-hidden="true" />
      <span className="progress-morph-inner">
        {phase === "idle" && (
          <>
            {Icon && <Icon size={16} aria-hidden="true" />}
            <span>{label}</span>
          </>
        )}
        {phase === "running" && (
          <>
            <span className="progress-spinner" aria-hidden="true" />
            <span>{progressLabel}</span>
          </>
        )}
        {phase === "done" && (
          <>
            <Check size={16} className="progress-check-pop" aria-hidden="true" />
            <span>{doneLabel}</span>
          </>
        )}
      </span>
    </button>
  );
}

/**
 * 7. SEARCH UNROLL
 * Compact search pill that smoothly unrolls into an inline search bar with instant dropdown results.
 */
export function SearchUnroll({
  open,
  onOpenChange,
  value,
  onChange,
  results = [],
  onSelectResult,
  placeholder = "Search notes, tasks, people...",
}) {
  const wrapRef = useRef(null);
  const inputRef = useRef(null);

  useEffect(() => {
    if (open) {
      const id = requestAnimationFrame(() => inputRef.current?.focus());
      return () => cancelAnimationFrame(id);
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    function onPointerDown(event) {
      if (wrapRef.current && !wrapRef.current.contains(event.target)) {
        onOpenChange?.(false);
      }
    }
    function onKeyDown(event) {
      if (event.key === "Escape") {
        onOpenChange?.(false);
      }
    }
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open, onOpenChange]);

  return (
    <div ref={wrapRef} className={`search-unroll ${open ? "is-open" : ""}`}>
      {!open ? (
        <button
          type="button"
          className="button button-secondary workspace-top-button search-unroll-trigger"
          aria-label="Search workspace"
          onClick={() => onOpenChange?.(true)}
        >
          <Search size={16} aria-hidden="true" />
          <span>Search</span>
          <kbd className="search-kbd">Ctrl K</kbd>
        </button>
      ) : (
        <div className="search-unroll-bar">
          <Search size={16} className="search-unroll-icon" aria-hidden="true" />
          <input
            ref={inputRef}
            type="text"
            aria-label="Search workspace"
            value={value}
            onChange={(e) => onChange?.(e.target.value)}
            placeholder={placeholder}
          />
          <button
            type="button"
            className="search-unroll-close"
            aria-label="Close search"
            onClick={() => {
              onChange?.("");
              onOpenChange?.(false);
            }}
          >
            <X size={15} />
          </button>

          {value.trim() && (
            <div className="search-unroll-dropdown" role="listbox" aria-label="Search results">
              {results.length ? (
                results.map((result) => (
                  <button
                    key={result.type + result.id}
                    type="button"
                    role="option"
                    className="search-unroll-result"
                    onClick={() => {
                      onSelectResult?.(result);
                      onOpenChange?.(false);
                    }}
                  >
                    <span className="search-result-badge">{result.type}</span>
                    <span className="search-result-title">{result.title}</span>
                  </button>
                ))
              ) : (
                <div className="search-unroll-empty">No matching records found for “{value.trim()}”.</div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

/**
 * 8. DRAG TILT
 * Reorderable grid/list of cards that tilt dynamically based on horizontal drag velocity.
 */
export function DragTiltGrid({ items, onReorder, renderItem, className = "" }) {
  const [dragState, setDragState] = useState(null); // { id, tilt, dx, dy, overId }
  const startRef = useRef({ x: 0, y: 0, lastX: 0 });
  const itemNodesRef = useRef({});

  function handlePointerDown(event, id) {
    if (event.button !== undefined && event.button !== 0) return;
    event.currentTarget.setPointerCapture?.(event.pointerId);
    startRef.current = { x: event.clientX, y: event.clientY, lastX: event.clientX };
    setDragState({ id, tilt: 0, dx: 0, dy: 0, overId: id });
  }

  function handlePointerMove(event) {
    if (!dragState) return;
    const dx = event.clientX - startRef.current.x;
    const dy = event.clientY - startRef.current.y;
    const vx = event.clientX - startRef.current.lastX;
    startRef.current.lastX = event.clientX;
    const rawTilt = vx * 0.85 + dx * 0.04;
    const tilt = Math.max(-7, Math.min(7, rawTilt));

    let overId = dragState.overId;
    for (const item of items) {
      const node = itemNodesRef.current[item.id];
      if (!node) continue;
      const rect = node.getBoundingClientRect();
      if (
        event.clientX >= rect.left &&
        event.clientX <= rect.right &&
        event.clientY >= rect.top &&
        event.clientY <= rect.bottom
      ) {
        overId = item.id;
        break;
      }
    }

    setDragState({ id: dragState.id, tilt, dx, dy, overId });
  }

  function handlePointerEnd() {
    if (!dragState) return;
    if (dragState.overId && dragState.overId !== dragState.id) {
      const next = [...items];
      const fromIndex = next.findIndex((x) => x.id === dragState.id);
      const toIndex = next.findIndex((x) => x.id === dragState.overId);
      if (fromIndex !== -1 && toIndex !== -1) {
        const [moved] = next.splice(fromIndex, 1);
        next.splice(toIndex, 0, moved);
        onReorder?.(next.map((x) => x.id));
      }
    }
    setDragState(null);
  }

  return (
    <div
      className={`drag-tilt-grid ${dragState ? "is-sorting" : ""} ${className}`}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerEnd}
      onPointerCancel={handlePointerEnd}
    >
      {items.map((item) => {
        const isDragging = dragState?.id === item.id;
        const isDropTarget = dragState && !isDragging && dragState.overId === item.id;
        const style = isDragging
          ? {
              transform: `translate3d(${dragState.dx}px, ${dragState.dy}px, 0) rotate(${dragState.tilt.toFixed(2)}deg) scale(1.03)`,
              zIndex: 30,
            }
          : undefined;

        const dragHandle = (
          <button
            type="button"
            className="drag-tilt-handle"
            aria-label={`Drag to reorder ${item.label || item.id}`}
            title="Drag to reorder"
            onPointerDown={(e) => handlePointerDown(e, item.id)}
          >
            <GripVertical size={15} aria-hidden="true" />
          </button>
        );

        return (
          <div
            key={item.id}
            ref={(el) => {
              itemNodesRef.current[item.id] = el;
            }}
            style={style}
            className={`drag-tilt-slot ${isDragging ? "is-dragging" : ""} ${isDropTarget ? "is-drop-target" : ""}`}
          >
            {renderItem(item, { dragHandle, isDragging })}
          </div>
        );
      })}
    </div>
  );
}

/**
 * 9. ELASTIC PULL
 * Rubber-band pull-down refresh header with stretching SVG curve and spring snap-back.
 */
export function ElasticPull({ onRefresh, children, className = "" }) {
  const [pullY, setPullY] = useState(0);
  const [refreshing, setRefreshing] = useState(false);
  const [syncedAt, setSyncedAt] = useState("");
  const startYRef = useRef(null);
  const pullingRef = useRef(false);

  const threshold = 64;

  function beginPull(clientY) {
    if (refreshing) return;
    startYRef.current = clientY;
    pullingRef.current = true;
  }

  function movePull(clientY) {
    if (!pullingRef.current || startYRef.current === null) return;
    const rawDelta = Math.max(0, clientY - startYRef.current);
    const damped = 110 * (1 - Math.exp(-rawDelta / 150));
    setPullY(damped);
  }

  function endPull() {
    if (!pullingRef.current) return;
    pullingRef.current = false;
    startYRef.current = null;
    if (pullY >= threshold) {
      setRefreshing(true);
      setPullY(52);
      Promise.resolve(onRefresh?.()).finally(() => {
        setTimeout(() => {
          setRefreshing(false);
          setPullY(0);
          setSyncedAt(new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }));
        }, 480);
      });
    } else {
      setPullY(0);
    }
  }

  function handleManualTrigger() {
    if (refreshing) return;
    setPullY(66);
    setRefreshing(true);
    Promise.resolve(onRefresh?.()).finally(() => {
      setTimeout(() => {
        setRefreshing(false);
        setPullY(0);
        setSyncedAt(new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }));
      }, 520);
    });
  }

  const curveDepth = Math.min(48, pullY * 0.65);

  return (
    <div
      className={`elastic-pull-root ${pullY > 0 ? "is-pulling" : ""} ${refreshing ? "is-refreshing" : ""} ${className}`}
      onPointerMove={(e) => movePull(e.clientY)}
      onPointerUp={endPull}
      onPointerCancel={endPull}
    >
      <div
        className="elastic-pull-indicator"
        style={{ height: `${Math.round(pullY)}px`, opacity: pullY > 4 ? 1 : 0 }}
        aria-live="polite"
      >
        <svg className="elastic-curve-svg" viewBox="0 0 400 50" preserveAspectRatio="none" aria-hidden="true">
          <path d={`M0,0 Q200,${curveDepth * 1.6} 400,0 L400,0 L0,0 Z`} />
        </svg>
        <div className="elastic-pull-badge">
          <RefreshCw size={14} className={refreshing ? "spin" : ""} aria-hidden="true" />
          <span>
            {refreshing
              ? "Syncing workspace..."
              : pullY >= threshold
              ? "Release to sync"
              : "Pull down to sync"}
          </span>
        </div>
      </div>

      <div
        className="elastic-pull-handle-bar"
        onPointerDown={(e) => {
          if (e.button !== undefined && e.button !== 0) return;
          beginPull(e.clientY);
        }}
      >
        <button
          type="button"
          className="elastic-pull-pill"
          onClick={handleManualTrigger}
          title="Drag down or click to refresh workspace"
        >
          <span className="elastic-pill-grip" aria-hidden="true" />
          <span>{syncedAt ? `Synced ${syncedAt}` : "Pull or click to sync"}</span>
        </button>
      </div>

      <div
        className="elastic-pull-content"
        style={{ transform: `translate3d(0, ${Math.round(pullY * 0.45)}px, 0)` }}
      >
        {children}
      </div>
    </div>
  );
}

/**
 * 10. LIQUID HEART
 * Favorite toggle with an organic rising liquid wave inside the heart clip-path + droplet splash.
 */
export function LiquidHeart({ active, onToggle, label = "Favorite", className = "" }) {
  const [bursting, setBursting] = useState(false);
  const clipId = useId();

  function handleClick(event) {
    event.stopPropagation();
    if (!active) {
      setBursting(true);
      setTimeout(() => setBursting(false), 620);
    }
    onToggle?.(!active);
  }

  return (
    <button
      type="button"
      aria-pressed={Boolean(active)}
      aria-label={active ? `Remove ${label} from favorites` : `Add ${label} to favorites`}
      className={`liquid-heart-btn ${active ? "is-active" : ""} ${bursting ? "is-bursting" : ""} ${className}`}
      onClick={handleClick}
    >
      <span className="liquid-heart-particles" aria-hidden="true">
        <span /><span /><span /><span /><span /><span />
      </span>
      <svg className="liquid-heart-svg" viewBox="0 0 24 24" aria-hidden="true">
        <defs>
          <clipPath id={clipId}>
            <path d="M12 20.6c-.3 0-.6-.1-.8-.3C6.1 16 2.5 12.6 2.5 8.5 2.5 5.4 4.9 3 8 3c1.8 0 3.4.8 4 2.1C12.6 3.8 14.2 3 16 3c3.1 0 5.5 2.4 5.5 5.5 0 4.1-3.6 7.5-8.7 11.8-.2.2-.5.3-.8.3Z" />
          </clipPath>
        </defs>

        <g clipPath={`url(#${clipId})`}>
          <rect x="0" y="0" width="24" height="24" className="liquid-heart-bg" />
          <g className="liquid-wave-group">
            <path
              className="liquid-wave-back"
              d="M-12 12 Q-6 9 0 12 T12 12 T24 12 T36 12 V26 H-12 Z"
            />
            <path
              className="liquid-wave-front"
              d="M-12 12 Q-6 15 0 12 T12 12 T24 12 T36 12 V26 H-12 Z"
            />
          </g>
        </g>

        <path
          className="liquid-heart-outline"
          d="M12 20.6c-.3 0-.6-.1-.8-.3C6.1 16 2.5 12.6 2.5 8.5 2.5 5.4 4.9 3 8 3c1.8 0 3.4.8 4 2.1C12.6 3.8 14.2 3 16 3c3.1 0 5.5 2.4 5.5 5.5 0 4.1-3.6 7.5-8.7 11.8-.2.2-.5.3-.8.3Z"
        />
      </svg>
    </button>
  );
}
