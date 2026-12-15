import React from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { LanguageCode } from '../game/types';

interface ModalPagerProps {
  page: number;
  totalPages: number;
  lang: LanguageCode;
  onPageChange: (nextPage: number) => void;
  testIdPrefix?: string;
}

export const ModalPager: React.FC<ModalPagerProps> = ({
  page,
  totalPages,
  lang,
  onPageChange,
  testIdPrefix = 'modal',
}) => {
  if (totalPages <= 1) return null;
  const isRu = lang === 'ru' || lang === 'uk';

  return (
    <div className="flex items-center gap-1.5">
      <button
        type="button"
        data-testid={`${testIdPrefix}-prev-btn`}
        disabled={page <= 0}
        onClick={() => onPageChange(Math.max(0, page - 1))}
        className="inline-flex items-center justify-center gap-0.5 min-h-[36px] px-2.5 rounded-lg bg-black/55 hover:bg-[#c2a35a]/15 disabled:opacity-35 disabled:pointer-events-none border border-[#c2a35a]/35 text-[#f3ead8] text-xs font-medium cursor-pointer"
      >
        <ChevronLeft className="w-3.5 h-3.5" />
        <span>{isRu ? 'Назад' : 'Back'}</span>
      </button>

      <span
        data-testid={`${testIdPrefix}-page-badge`}
        className="font-mono-num text-[11px] px-2 py-1 rounded bg-black/50 border border-[#c2a35a]/30 text-[#e8d5a3]"
      >
        {page + 1}/{totalPages}
      </span>

      <button
        type="button"
        data-testid={`${testIdPrefix}-next-btn`}
        disabled={page >= totalPages - 1}
        onClick={() => onPageChange(Math.min(totalPages - 1, page + 1))}
        className="inline-flex items-center justify-center gap-0.5 min-h-[36px] px-3 rounded-lg bg-[#c2a35a] hover:bg-[#d8b96f] disabled:opacity-35 disabled:pointer-events-none text-[#120e05] text-xs font-bold cursor-pointer"
      >
        <span>{isRu ? 'Далее' : 'Next'}</span>
        <ChevronRight className="w-3.5 h-3.5" />
      </button>
    </div>
  );
};
