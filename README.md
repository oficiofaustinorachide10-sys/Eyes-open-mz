# Sala de Jogos — Damas 3D & Ludo 3D

Aplicação web interativa de **Damas 3D** e **Ludo 3D** com partidas online via Firebase, classificação global, IA com 6 níveis e movimentos de mãos 4D articuladas.

## Publicar no GitHub Pages (sem tela branca)

Este projeto usa **Vite + TypeScript + React**. No GitHub Pages não deves servir a pasta raiz diretamente sem compilar — usa o workflow incluído:

1. No repositório do GitHub, vai a **Settings → Pages**.
2. Em **Build and deployment → Source**, escolhe **GitHub Actions**.
3. Faz push para `main` (ou corre o workflow **Deploy Sala de Jogos to GitHub Pages** em **Actions**).
4. **Firebase Auth**: Em *Firebase Console → Authentication → Settings → Authorized domains*, adiciona o teu domínio `*.github.io` para permitir login Google online.

## Correr localmente

```bash
npm install
npm run dev
```

Para gerar os ficheiros estáticos prontos para produção em `dist/`:

```bash
npm run build
```
