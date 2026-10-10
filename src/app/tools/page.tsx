'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  Layers,
  FileEdit,
  ArrowRight,
  Search,
  Sparkles,
  ShieldCheck,
  Split,
  RotateCw,
  Trash2,
  FileOutput,
  Minimize2,
  Stamp,
  Hash,
  Image as ImageIcon,
  FileImage,
  FileText,
  Code2,
  PenTool,
  Lock,
  EyeOff,
  CheckSquare,
  ScanText,
  SearchCode,
  FolderArchive,
} from 'lucide-react';
import { TOOLS } from '@/lib/toolsData';
import { ToolCategory } from '@/types/pdf';

export default function ToolsDirectoryPage() {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');

  const categories = [
    { id: 'all', label: 'All Tools' },
    { id: 'organize', label: 'Organize & Pages' },
    { id: 'edit', label: 'Edit & Annotate' },
    { id: 'convert', label: 'Convert' },
    { id: 'sign', label: 'Sign & Certify' },
    { id: 'security', label: 'Security & Redact' },
    { id: 'forms', label: 'Forms' },
    { id: 'ocr', label: 'OCR & AI' },
    { id: 'advanced', label: 'Advanced & Batch' },
  ];

  const getToolIcon = (iconName: string) => {
    switch (iconName) {
      case 'Layers': return Layers;
      case 'Split': return Split;
      case 'RotateCw': return RotateCw;
      case 'Trash2': return Trash2;
      case 'FileOutput': return FileOutput;
      case 'Minimize2': return Minimize2;
      case 'Stamp': return Stamp;
      case 'Hash': return Hash;
      case 'Image': return ImageIcon;
      case 'FileImage': return FileImage;
      case 'FileText': return FileText;
      case 'Code2': return Code2;
      case 'PenTool': return PenTool;
      case 'Lock': return Lock;
      case 'EyeOff': return EyeOff;
      case 'CheckSquare': return CheckSquare;
      case 'ScanText': return ScanText;
      case 'SearchCode': return SearchCode;
      case 'FolderArchive': return FolderArchive;
      default: return FileEdit;
    }
  };

  const filteredTools = TOOLS.filter((tool) => {
    const matchesCategory = selectedCategory === 'all' || tool.category === selectedCategory;
    const q = searchQuery.toLowerCase().trim();
    const matchesQuery =
      !q ||
      tool.title.toLowerCase().includes(q) ||
      tool.description.toLowerCase().includes(q) ||
      tool.category.toLowerCase().includes(q);
    return matchesCategory && matchesQuery;
  });

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      {/* Header */}
      <div className="space-y-2">
        <h1 className="text-3xl font-bold tracking-tight text-foreground">
          PDF Productivity Tool Directory
        </h1>
        <p className="text-sm text-muted-foreground">
          Comprehensive suite of professional document workflows. Free, open-source, and 100% privacy-first.
        </p>
      </div>

      {/* Search and Category Filters */}
      <div className="space-y-4">
        <div className="relative max-w-md">
          <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search tools (e.g. merge, compress, watermark, redact)..."
            className="w-full pl-10 pr-4 py-2.5 rounded-2xl border border-border bg-card text-xs sm:text-sm text-foreground outline-none focus:ring-2 focus:ring-blue-500 shadow-sm"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2 border-b border-border pb-3">
          {categories.map((c) => (
            <button
              key={c.id}
              onClick={() => setSelectedCategory(c.id)}
              className={`px-3 py-1.5 rounded-xl text-xs font-medium transition-all ${
                selectedCategory === c.id
                  ? 'bg-blue-600 text-white shadow-sm font-semibold'
                  : 'bg-secondary/70 hover:bg-secondary text-muted-foreground hover:text-foreground'
              }`}
            >
              {c.label}
            </button>
          ))}
        </div>
      </div>

      {/* Tools Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
        {filteredTools.map((tool) => {
          const IconComponent = getToolIcon(tool.icon);

          return (
            <Link
              key={tool.id}
              href={tool.path}
              className="group p-5 rounded-2xl border border-border bg-card hover:border-blue-500/50 hover:bg-secondary/30 transition-all duration-200 flex flex-col justify-between shadow-sm hover:shadow-md"
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <div className="w-10 h-10 rounded-xl bg-blue-500/10 text-blue-600 dark:text-blue-400 flex items-center justify-center group-hover:scale-105 group-hover:bg-blue-600 group-hover:text-white transition-all shadow-sm">
                    <IconComponent className="w-5 h-5" />
                  </div>
                  {tool.badge && (
                    <span className="text-[10px] px-2 py-0.5 rounded-full bg-blue-500/10 text-blue-600 dark:text-blue-400 border border-blue-500/20 font-medium">
                      {tool.badge}
                    </span>
                  )}
                </div>

                <div className="space-y-1">
                  <h3 className="font-semibold text-sm text-foreground group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors">
                    {tool.title}
                  </h3>
                  <p className="text-xs text-muted-foreground leading-relaxed line-clamp-2">
                    {tool.description}
                  </p>
                </div>
              </div>

              <div className="mt-4 pt-3 border-t border-border flex items-center justify-between text-xs text-muted-foreground group-hover:text-foreground">
                <span className="flex items-center gap-1 text-[11px] text-emerald-500 font-medium">
                  <ShieldCheck className="w-3.5 h-3.5" /> 100% Local
                </span>
                <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
              </div>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
