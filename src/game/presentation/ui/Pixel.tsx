"use client";
import { useEffect, useRef, type ReactNode, type ButtonHTMLAttributes } from "react";

const icons = {
  race: "M2 2h3v2h4V2h4v2h3v9h-3v-2H9v2H5v3H2zM5 5v3h4V5zm4 3v3h4V8zm4-3v3h2V5z",
  garage: "M0 6h2V4h3V2h6v2h3v2h2v9h-3V8H3v7H0zM4 9h8v2H4zm0 3h8v3H4z",
  car: "M1 7h2V5h1V3h8v2h1v2h2v1h1v5h-2v2h-3v-2H5v2H2v-2H0V8h1zm3 0h8V6h-1V5H5v1H4zm-2 2v2h3V9zm9 0v2h3V9z",
  shop: "M2 2h12v2h1v2h1v3h-3V7h-2v2H9V7H7v2H5V7H3v2H0V6h1V4h1zM2 10h2v3h3v-3h7v5H2z",
  tune: "M1 3h3V1h3v2h8v2H7v2H4V5H1zm0 8h8V9h3v2h3v2h-3v2H9v-2H1z",
  cup: "M4 1h8v2h4v5h-2v2h-3v1H9v2h4v2H3v-2h4v-2H5v-1H2V8H0V3h4zM2 5v2h1v1h1V5zm10 0v3h1V7h1V5z",
  gear: "M6 0h4v2h2V1h2v2h1v2h-1v1h2v4h-2v2h1v2h-2v1h-2v-1h-1v2H6v-2H4v1H2v-2H1v-2h1v-1H0V6h2V4H1V2h2V1h2v1h1zm0 5v1H5v4h1v1h4v-1h1V6h-1V5z",
  audio: "M1 6h3V5h1V4h1V3h2v10H6v-1H5v-1H4v-1H1zm9-1h2v6h-2zm2-3h2v2h1v8h-1v2h-2v-2h1V4h-1z",
  mute: "M1 6h3V5h1V4h1V3h2v10H6v-1H5v-1H4v-1H1zm9-1h2v2h2V5h2v2h-2v2h2v2h-2V9h-2v2h-2V9h2V7h-2z",
  back: "M7 2h3v2H8v2H6v1h10v3H6v1h2v2h2v2H7v-2H5v-2H3V9H1V7h2V5h2V4h2z",
  next: "M4 1h3v2h2v2h2v2h2v2h-2v2H9v2H7v2H4v-3h2v-2h2V6H6V4H4z",
  full: "M1 1h6v2H3v4H1zm8 0h6v6h-2V3H9zM1 9h2v4h4v2H1zm12 0h2v6H9v-2h4z",
  menu: "M1 2h14v3H1zm0 5h14v3H1zm0 5h14v3H1z",
  user: "M6 1h4v1h1v5h-1v1H6V7H5V2h1zm-2 9h8v1h2v1h1v3H1v-3h1v-1h2z",
  tool: "M10 1h2v2h-2v3h3V4h2v4h-2v1h-3v1H9v1H8v1H7v1H6v1H5v1H1v-4h1v-1h1V9h1V8h1V7h1V4h1V2h3z",
  pause: "M3 2h4v12H3zm7 0h4v12h-4z",
};
export type IconName = keyof typeof icons;
export function Icon({ name }: { name: IconName }) {
  return (
    <svg className="icon" aria-hidden="true" viewBox="0 0 16 16" shapeRendering="crispEdges">
      <path fill="currentColor" fillRule="evenodd" d={icons[name]} />
    </svg>
  );
}
export function PixelButton({
  icon,
  children,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { icon?: IconName }) {
  return (
    <button type="button" {...props}>
      {icon && <Icon name={icon} />}
      {children}
    </button>
  );
}
export function PixelIconButton({
  icon,
  label,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { icon: IconName; label: string }) {
  return <PixelButton aria-label={label} title={label} icon={icon} {...props} />;
}
export function Tabs<T extends string>({
  items,
  active,
  select,
  label,
}: {
  items: readonly T[];
  active: T;
  select: (value: T) => void;
  label: string;
}) {
  return (
    <div className="tabs" role="group" aria-label={label}>
      {items.map((item) => (
        <button key={item} aria-pressed={active === item} onClick={() => select(item)}>
          {item}
        </button>
      ))}
    </div>
  );
}
export function Pager({
  index,
  count,
  change,
  children,
  label,
}: {
  index: number;
  count: number;
  change: (i: number) => void;
  children?: ReactNode;
  label: string;
}) {
  return (
    <div className="pager">
      <PixelIconButton
        className="prev"
        disabled={count < 2}
        label={"Previous " + label}
        icon="next"
        onClick={() => change((index + count - 1) % count)}
      />
      {children ?? (
        <output>
          {index + 1} / {count}
        </output>
      )}
      <PixelIconButton
        label={"Next " + label}
        disabled={count < 2}
        icon="next"
        onClick={() => change((index + 1) % count)}
      />
    </div>
  );
}
export function PixelDialog({
  title,
  close,
  children,
}: {
  title: string;
  close: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = ref.current!;
    el.showModal();
    return () => el.close();
  }, []);
  return (
    <dialog
      className="panel"
      aria-label={title}
      ref={ref}
      onCancel={close}
      onClick={(e) => {
        if (e.target === ref.current) close();
      }}
    >
      <div className="stack">
        <div className="row">
          <h2>{title}</h2>
          <button aria-label="Close" onClick={close}>
            ×
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}
export function Money({ credits }: { credits: number }) {
  return (
    <span className="money">
      <i aria-hidden="true">$</i>
      {credits.toLocaleString("en-US")}
    </span>
  );
}
