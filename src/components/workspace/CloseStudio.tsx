'use client';

import { confirmAction } from '@/components/common/AppDialog';
import { usePathname, useRouter } from 'next/navigation';
import { X } from 'lucide-react';
import { useOfficeStore } from '@/store/officeStore';

// A studio owns its title. Only provide a close action for the current route.
// PDF has its own control beside the filename in EditorToolbar.
export function CloseStudio() {
  const pathname = usePathname();
  const router = useRouter();
  const reset = useOfficeStore(s => {
    switch (pathname) {
      case '/word': return s.resetWord;
      case '/excel': return s.resetExcel;
      case '/powerpoint': return s.resetPowerPoint;
      case '/forms': return s.forms.pdfBytes ? s.resetForms : undefined;
    }
  });
  if (!reset) return null;
  return <button className="studio-close" aria-label="Close document" title="Close document"
    onClick={async () => {
      if (!(await confirmAction('Close this document? Changes you have not exported will be lost.', 'Close document'))) return;
      reset();
      router.replace('/');
    }}>
    <X size={16}/><span className="hidden sm:inline">Close</span>
  </button>;
}
