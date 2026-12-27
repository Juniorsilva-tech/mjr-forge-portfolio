# Junior Silva

**Uma experiência imersiva em WebGL: um cubo de quatro dimensões, um buraco de minhoca e o horizonte de eventos de um buraco negro.**

Site pessoal de Junior Silva, desenvolvedor Front-end React. A rolagem conduz uma viagem em quatro cenas, renderizadas por um único shader em WebGL puro, sem biblioteca 3D.

- **Deploy:** https://mjr-forge-portfolio.vercel.app
- **GitHub:** https://github.com/Juniorsilva-tech

## As cenas

| Progresso | Cena | Técnica |
| --- | --- | --- |
| 0 a 22% | Tesserato | Projeção 4D para 3D para 2D de um hipercubo, arestas com brilho por distância ao segmento |
| 22 a 45% | Dentro do cubo | Ray marching de molduras de cubo repetidas no espaço, com brilho volumétrico |
| 45 a 68% | Buraco de minhoca | Túnel em coordenadas polares com ruído em espiral |
| 68 a 100% | Horizonte de eventos | Ray marching com curvatura da luz (lente gravitacional) e disco de acreção com rotação diferencial |

As travessias misturam as duas cenas e acendem um clarão perto da fronteira.

## Desempenho

- O conteúdo aparece primeiro, com um pôster leve da cena de abertura. O WebGL só carrega quando o navegador fica livre.
- Resolução interna, passos do ray marching e FPS mudam por aparelho (`src/lib/performance.js`).
- Se o aparelho não aguenta, a resolução cai sozinha; no limite, a viagem vira quadros parados que mudam com a rolagem.
- `prefers-reduced-motion` e economia de dados usam os quadros parados.

Parâmetros de teste na URL:

- `?perf=1` mostra FCP, LCP, tempo bloqueado, FPS e peso transferido.
- `?fx=low|medium|high` força um nível de efeitos.

## Stack

React, Vite, Tailwind CSS, Framer Motion e WebGL (GLSL ES 1.0).

## Estrutura

```txt
src/
  App.jsx                    textos, HUD, contato
  components/JourneyCanvas   canvas fixo e carregamento do WebGL
  lib/journey.js             shader das quatro cenas
  lib/scenes.js              fronteiras das cenas
  lib/performance.js         níveis por aparelho
public/
  poster-*.webp              quadro inicial para aparecer na hora
  og-image.jpg               imagem de compartilhamento
```

## Como rodar

```bash
npm install
npm run dev
```

Build de produção:

```bash
npm run build
npm run preview
```
