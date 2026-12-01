import type { ReactNode } from 'react';

interface TopBarProps {
  subtitle: string;
  right?: ReactNode;
  demo?: boolean;
}

export default function TopBar({ subtitle, right, demo }: TopBarProps) {
  return (
    <header className="topbar">
      <div className="mark">M</div>
      <div className="brandtxt">
        <strong>My Canadian Stock</strong>
        <span>{subtitle}</span>
      </div>
      <div className="spacer" />
      {demo ? <span className="demo-pill">DEMO</span> : null}
      {right}
    </header>
  );
}
