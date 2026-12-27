'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import {
  House, LayoutGrid, Star, FilePenLine, Repeat, Layers, Files, ScanText,
  PenLine, Settings, FileText, Presentation, Table, Image, PanelLeft, X,
  CircleHelp, ShieldCheck, type LucideIcon,
} from 'lucide-react';

const sections: [string, [string, string, LucideIcon][]][] = [
  ['Workspace', [
    ['Home', '/', House], ['All tools', '/tools', LayoutGrid], ['Starred', '/#starred', Star],
  ]],
  ['PDF tools', [
    ['Edit PDF', '/editor', FilePenLine], ['Convert', '/convert', Repeat],
    ['Organize pages', '/organize', Layers], ['Merge files', '/tools/merge-pdf', Files],
    ['Scan & OCR', '/ocr', ScanText], ['Sign PDF', '/sign', PenLine],
  ]],
  ['Editors', [
    ['Documents', '/word', FileText], ['Spreadsheets', '/excel', Table],
    ['Presentations', '/powerpoint', Presentation], ['Images', '/image', Image],
  ]],
];

export function AppSidebar({ isMobile, onCloseMobile }: { isMobile?: boolean; onCloseMobile?: () => void }) {
  const path = usePathname();
  const [compact, setCompact] = useState(false);
  useEffect(() => {
    if (!isMobile) {
      try { setCompact(localStorage.getItem('folix_sidebar_collapsed') === 'true'); } catch {}
    }
  }, [isMobile]);
  function toggle() {
    if (isMobile) return onCloseMobile?.();
    setCompact(!compact);
    try { localStorage.setItem('folix_sidebar_collapsed', String(!compact)); } catch {}
  }
  function entry([name, href, Icon]: [string, string, LucideIcon]) {
    return <Link key={href} href={href} title={name} aria-label={name}
      aria-current={path === href ? 'page' : undefined}
      onClick={onCloseMobile} className="rail-link">
      <Icon size={17} strokeWidth={1.7} />{!compact && name}
    </Link>;
  }
  return <aside className={'folix-rail ' + (isMobile ? 'mobile' : compact ? 'compact' : '')}>
    <div className="flex items-center justify-between px-2 h-16 shrink-0">
      {!compact && <Link href="/" onClick={onCloseMobile} className="flex items-center gap-2 text-[23px] tracking-tight font-semibold text-white">
        <svg viewBox="0 0 32 32" width="31" height="31" aria-hidden>
          <path fill="#79ebc1" d="M4 6a3 3 0 0 1 3-3h22l-6 7H11v14l-7 6Z" />
          <path fill="#40cfa2" d="M14 13h11l-6 7h-5z" />
        </svg>Folix
      </Link>}
      <button onClick={toggle} className="p-2 hover:bg-white/10 rounded-lg" aria-label={isMobile ? 'Close navigation' : compact ? 'Expand sidebar' : 'Collapse sidebar'}>
        {isMobile ? <X size={18}/> : <PanelLeft size={17}/>}
      </button>
    </div>
    <nav aria-label="Main navigation" className="min-h-0 overflow-y-auto flex-1">
      {sections.map(([label, links]) => <div className="rail-section" key={label}>
        {!compact && <h2>{label}</h2>}
        {links.map(entry)}
      </div>)}
    </nav>
    <div className="border-t border-white/10 pt-3 mt-2">
      {entry(['Settings', '/settings', Settings])}
      {entry(['Help & about', '/about', CircleHelp])}
      {!compact && <div className="flex items-center gap-2 px-3 py-4 text-xs text-[#a2dacf]"><ShieldCheck size={16}/>Files stay on this device</div>}
    </div>
  </aside>;
}
