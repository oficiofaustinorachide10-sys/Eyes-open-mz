import { Component, ReactNode } from 'react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, message: error.message };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center p-6 bg-slate-950 text-slate-100">
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-8 max-w-md w-full space-y-4 text-center">
            <div className="text-xs font-semibold tracking-wider uppercase text-cyan-400">
              Laboratório Linguístico · Por: Ofício Rachide
            </div>
            <h2 className="text-xl font-bold text-white">Ocorreu uma falha inesperada</h2>
            <p className="text-sm text-slate-300 break-words leading-relaxed">
              {this.state.message || 'Verifica a tua ligação e tenta recarregar o ambiente do laboratório.'}
            </p>
            <button
              type="button"
              className="w-full py-2.5 px-4 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-sm transition-colors cursor-pointer"
              onClick={() => window.location.reload()}
            >
              Recarregar Laboratório
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
