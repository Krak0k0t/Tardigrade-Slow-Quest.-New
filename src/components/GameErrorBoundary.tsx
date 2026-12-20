import React from 'react';

interface GameErrorBoundaryState {
  hasError: boolean;
}

export class GameErrorBoundary extends React.Component<
  { children: React.ReactNode },
  GameErrorBoundaryState
> {
  public state: GameErrorBoundaryState = { hasError: false };

  public static getDerivedStateFromError(): GameErrorBoundaryState {
    return { hasError: true };
  }

  private handleResume = () => {
    this.setState({ hasError: false });
  };

  private handleReload = () => {
    if (typeof window !== 'undefined') {
      window.location.reload();
    }
  };

  public render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    const isRu =
      typeof document !== 'undefined' &&
      (document.documentElement.lang === 'ru' || document.documentElement.lang === 'uk');

    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#08120e] p-6 text-emerald-50">
        <div className="max-w-md w-full rounded-2xl border border-[#c2a35a]/45 bg-[#0c1d16] p-6 text-center space-y-4 shadow-2xl">
          <h1 className="font-display text-xl font-bold text-[#f3ead8]">
            {isRu ? 'Небольшая пауза в пути' : 'A Brief Pause on the Moss'}
          </h1>
          <p className="text-sm text-emerald-100/80 leading-relaxed">
            {isRu
              ? 'Интерфейс поймал сбой и был безопасно остановлен. Прогресс сохранён — можно продолжить с того же места.'
              : 'The interface caught an unexpected hiccup. Your progress is safely stored—you can resume right where you left off.'}
          </p>
          <div className="flex items-center justify-center gap-3 pt-1">
            <button
              type="button"
              onClick={this.handleResume}
              className="px-4 py-2 rounded-lg bg-[#c2a35a] hover:bg-[#d8b96f] text-[#120e05] font-semibold text-xs cursor-pointer"
            >
              {isRu ? 'Восстановить' : 'Resume'}
            </button>
            <button
              type="button"
              onClick={this.handleReload}
              className="px-4 py-2 rounded-lg bg-black/50 hover:bg-white/10 border border-[#c2a35a]/35 text-emerald-100 font-medium text-xs cursor-pointer"
            >
              {isRu ? 'Перезагрузить' : 'Reload'}
            </button>
          </div>
        </div>
      </div>
    );
  }
}
