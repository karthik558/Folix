'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  Search,
  ChevronRight,
  PenLine,
  Highlighter,
  Stamp,
  Hash,
  Files,
  Scissors,
  Layers,
  RotateCw,
  Trash2,
  FileOutput,
  Repeat,
  Image as ImageIcon,
  FileImage,
  FileText,
  Minimize2,
  ScanText,
  FolderArchive,
  PenTool,
  ShieldCheck,
  EyeOff,
  Lock,
  CheckSquare,
  SearchCode,
} from 'lucide-react';
import { TOOLS } from '@/lib/toolsData';

export default function AllToolsPage() {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');

  const categories = [
    { id: 'all', label: 'All' },
    { id: 'edit', label: 'Edit' },
    { id: 'convert', label: 'Convert' },
    { id: 'organize', label: 'Organize' },
    { id: 'security', label: 'Security' },
    { id: 'process', label: 'Process' },
    { id: 'advanced', label: 'More' },
  ];

  const getToolIcon = (iconName: string) => {
    switch (iconName) {
      case 'PenLine': return PenLine;
      case 'Highlighter': return Highlighter;
      case 'Stamp': return Stamp;
      case 'Hash': return Hash;
      case 'Files': return Files;
      case 'Scissors': return Scissors;
      case 'Layers':
      case 'LayoutGrid': return Layers;
      case 'RotateCw': return RotateCw;
      case 'Trash2': return Trash2;
      case 'FileOutput': return FileOutput;
      case 'Repeat': return Repeat;
      case 'Image': return ImageIcon;
      case 'FileImage': return FileImage;
      case 'FileText': return FileText;
      case 'Minimize2': return Minimize2;
      case 'ScanText': return ScanText;
      case 'FolderArchive': return FolderArchive;
      case 'PenTool': return PenTool;
      case 'ShieldCheck': return ShieldCheck;
      case 'EyeOff': return EyeOff;
      case 'Lock': return Lock;
      case 'CheckSquare': return CheckSquare;
      case 'SearchCode': return SearchCode;
      default: return FileText;
    }
  };

  const filteredTools = TOOLS.filter((tool) => {
    let matchesCategory = selectedCategory === 'all';
    if (!matchesCategory) {
      if (selectedCategory === 'security' && (tool.category === 'security' || tool.category === 'sign' || tool.category === 'forms')) {
        matchesCategory = true;
      } else if (selectedCategory === 'process' && (tool.category === 'process' || tool.category === 'ocr')) {
        matchesCategory = true;
      } else {
        matchesCategory = tool.category === selectedCategory;
      }
    }

    const q = searchQuery.toLowerCase().trim();
    const matchesQuery =
      !q ||
      tool.title.toLowerCase().includes(q) ||
      tool.description.toLowerCase().includes(q);

    return matchesCategory && matchesQuery;
  });

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-7">
      {/* Header matching screenshot */}
      <div className="space-y-1">
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
          All PDF Tools
        </h1>
        <p className="text-sm text-muted-foreground">
          Everything you need to work with PDFs. In one place.
        </p>
      </div>

      {/* Search Input matching screenshot */}
      <div className="relative max-w-md">
        <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-muted-foreground" />
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Search tools..."
          className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-border bg-card text-xs sm:text-sm text-foreground outline-none focus:ring-2 focus:ring-[#7C6CFF] shadow-sm"
        />
      </div>

      {/* Segmented Category Filter Tabs matching screenshot */}
      <div className="flex flex-wrap items-center gap-2 border-b border-border pb-3">
        {categories.map((c) => (
          <button
            key={c.id}
            onClick={() => setSelectedCategory(c.id)}
            className={`px-4 py-1.5 rounded-lg text-xs font-semibold transition-all ${
              selectedCategory === c.id
                ? 'bg-[#7C6CFF] text-white shadow-sm'
                : 'bg-card hover:bg-muted/70 text-muted-foreground hover:text-foreground border border-border'
            }`}
          >
            {c.label}
          </button>
        ))}
      </div>

      {/* 4-Column Tool Cards Grid matching screenshot */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
        {filteredTools.map((tool) => {
          const IconComponent = getToolIcon(tool.icon);

          return (
            <Link
              key={tool.id}
              href={tool.path}
              className="p-4 rounded-xl border border-border bg-card hover:border-[#7C6CFF]/60 hover:bg-muted/30 transition-all duration-150 flex items-center justify-between group shadow-sm"
            >
              <div className="flex items-start gap-3 min-w-0 pr-2">
                <div
                  className={`w-10 h-10 rounded-lg flex items-center justify-center flex-shrink-0 ${
                    tool.iconColor || 'text-violet-500 bg-violet-500/10'
                  } transition-transform group-hover:scale-105`}
                >
                  <IconComponent className="w-5 h-5 stroke-[2.2]" />
                </div>
                <div className="min-w-0 space-y-0.5">
                  <h3 className="font-semibold text-xs sm:text-sm text-foreground group-hover:text-[#7C6CFF] dark:group-hover:text-[#8D7EFF] transition-colors truncate">
                    {tool.title}
                  </h3>
                  <p className="text-[11px] text-muted-foreground leading-tight line-clamp-1">
                    {tool.description}
                  </p>
                </div>
              </div>

              <ChevronRight className="w-4 h-4 text-muted-foreground opacity-60 group-hover:opacity-100 group-hover:translate-x-0.5 transition-all flex-shrink-0" />
            </Link>
          );
        })}
      </div>
    </div>
  );
}
