import React, { Component, ReactNode } from 'react';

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
        <div className="min-h-screen flex items-center justify-center p-6 bg-[#03120c] text-[#f3ebd7]">
          <div className="panel max-w-md w-full space-y-4 text-center">
            <div className="brand">SALA DE JOGOS</div>
            <h2 className="text-xl font-bold text-[#f7df94]">Ocorreu um erro inesperado</h2>
            <p className="text-sm text-[#a9c4b6] break-words">
              {this.state.message || 'Verifica a tua ligação e tenta recarregar a página.'}
            </p>
            <button
              className="gold w-full"
              onClick={() => window.location.reload()}
            >
              Recarregar Sala de Jogos
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
