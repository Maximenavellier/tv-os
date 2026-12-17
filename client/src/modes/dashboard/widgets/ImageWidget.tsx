import { Image as ImageIcon } from 'lucide-react';
import { useTvOsState } from '../../../hooks/useTvOsState';
import type { WidgetProps } from './widgetUtils';

export function ImageWidget({ isEditing, onExpand }: WidgetProps) {
  const { data } = useTvOsState();
  const url = data.customImageWidgetUrl;

  return (
    <div
      onClick={(e) => {
        if (!isEditing) onExpand?.(e.currentTarget.getBoundingClientRect());
      }}
      className={`relative flex h-full w-full items-center justify-center overflow-hidden bg-[#0B0C10] ${
        !isEditing ? 'cursor-pointer' : ''
      }`}
    >
      {url ? (
        <img src={url} alt="Ambiance libre" className="h-full w-full object-cover" />
      ) : (
        <div className="flex flex-col items-center gap-2 p-4 text-center text-white/40">
          <ImageIcon className="h-5 w-5" />
          <span className="text-xs">Choisir une image</span>
        </div>
      )}
    </div>
  );
}

export function ImageWidgetModal() {
  const { data, setCustomImageWidgetUrl } = useTvOsState();

  const onFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setCustomImageWidgetUrl(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  return (
    <div className="mx-auto max-w-xl space-y-4">
      <input
        type="url"
        value={data.customImageWidgetUrl.startsWith('data:') ? '' : data.customImageWidgetUrl}
        onChange={(e) => setCustomImageWidgetUrl(e.target.value)}
        placeholder="URL de l’image (photo auto, ambiance Noël...)"
        className="w-full rounded-xl border border-white/15 bg-black/45 px-4 py-2.5 text-sm text-white"
      />
      <label className="flex cursor-pointer items-center justify-center rounded-xl border border-dashed border-white/25 bg-white/[0.04] px-4 py-4 text-sm text-white hover:border-white/50">
        <span>Ou importer une image depuis ce PC</span>
        <input type="file" accept="image/*" onChange={onFile} className="hidden" />
      </label>
      {data.customImageWidgetUrl && (
        <img
          src={data.customImageWidgetUrl}
          alt="Aperçu"
          className="max-h-72 w-full rounded-2xl object-cover"
        />
      )}
    </div>
  );
}
