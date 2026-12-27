import { TOOLS } from '@/lib/toolsData';

export async function generateMetadata({ params }: { params: Promise<{ tool: string }> }) {
  const { tool } = await params;
  const definition = TOOLS.find(item => item.id === tool);
  return definition ? { title: definition.title, description: definition.description } : {};
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
