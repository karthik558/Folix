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
    { id: 'all', label: 'All Tools' },
    { id: 'edit', label: 'Edit' },
    { id: 'organize', label: 'Organize' },
    { id: 'convert', label: 'Convert' },
    { id: 'process', label: 'Scan & Optimize' },
    { id: 'security', label: 'Sign & Protect' },
    { id: 'advanced', label: 'Advanced' },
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
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      {/* Header */}
      <div className="space-y-1 pb-2 border-b border-border">
        <h1 className="text-2xl font-semibold tracking-tight text-foreground">
          All PDF Tools
        </h1>
        <p className="text-xs text-muted-foreground">
          Complete suite of document productivity and manipulation tools running locally in your browser.
        </p>
      </div>

      {/* Search Input & Category Filters */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="relative w-full sm:max-w-xs">
          <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search tools..."
            className="w-full pl-8 pr-3 py-1.5 rounded-md border border-border bg-card text-xs text-foreground placeholder:text-muted-foreground outline-none focus:border-[#C56848]"
          />
        </div>

        {/* Category Pills/Buttons */}
        <div className="flex flex-wrap items-center gap-1.5">
          {categories.map((c) => (
            <button
              key={c.id}
              onClick={() => setSelectedCategory(c.id)}
              className={`px-3 py-1 rounded-md text-xs font-medium transition-colors ${
                selectedCategory === c.id
                  ? 'bg-[#C56848] text-white shadow-2xs'
                  : 'bg-card hover:bg-secondary text-muted-foreground hover:text-foreground border border-border'
              }`}
            >
              {c.label}
            </button>
          ))}
        </div>
      </div>

      {/* Grid of Tools: Clean Acrobat Style */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
        {filteredTools.map((tool) => {
          const IconComponent = getToolIcon(tool.icon);

          return (
            <Link
              key={tool.id}
              href={tool.path}
              className="p-3.5 rounded-md border border-border bg-card hover:border-[#DDD8CE] dark:hover:border-[#59554E] hover:shadow-2xs transition-all flex items-center justify-between group"
            >
              <div className="flex items-start gap-3 min-w-0 pr-2">
                <div className="w-8 h-8 rounded-md bg-secondary flex items-center justify-center text-foreground group-hover:bg-[#F5E6DE] group-hover:text-[#C56848] dark:group-hover:bg-[#3E2B25] dark:group-hover:text-[#E88C6E] flex-shrink-0 transition-colors">
                  <IconComponent className="w-4 h-4 stroke-[1.8]" />
                </div>
                <div className="min-w-0">
                  <h3 className="font-medium text-xs text-foreground group-hover:text-[#C56848] dark:group-hover:text-[#E88C6E] transition-colors truncate">
                    {tool.title}
                  </h3>
                  <p className="text-[11px] text-muted-foreground leading-snug line-clamp-1 mt-0.5">
                    {tool.description}
                  </p>
                </div>
              </div>

              <ChevronRight className="w-3.5 h-3.5 text-muted-foreground/60 group-hover:text-[#C56848] group-hover:translate-x-0.5 transition-all flex-shrink-0" />
            </Link>
          );
        })}
      </div>
    </div>
  );
}
