import { Info } from 'lucide-react';

export function DemoDataBanner({
  title,
  description,
}: {
  title: string;
  description: string;
}) {
  return (
    <div className="flex items-start gap-2.5 rounded-md border border-blue-200 bg-blue-50/70 px-3.5 py-2.5 text-xs text-blue-950">
      <Info className="mt-0.5 h-4 w-4 shrink-0 text-blue-700" />
      <div>
        <span className="font-semibold">{title}: </span>
        <span className="text-blue-900">{description}</span>
      </div>
    </div>
  );
}
