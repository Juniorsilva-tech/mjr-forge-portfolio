# Junior Silva

**Uma experiência imersiva em WebGL: um cubo de quatro dimensões, um buraco de minhoca, o horizonte de eventos de um buraco negro e dois mundos colidindo.**

Site pessoal de Junior Silva, desenvolvedor Front-end React. A rolagem conduz uma viagem em cinco cenas, renderizadas por um único shader em WebGL puro, sem biblioteca 3D.

- **Deploy:** https://mjr-forge-portfolio.vercel.app
- **GitHub:** https://github.com/Juniorsilva-tech

## As cenas

| Progresso | Cena | Técnica |
| --- | --- | --- |
| 0 a 15% | Tesserato | Projeção 4D para 3D para 2D de um hipercubo, com pulsos de energia correndo pelas arestas |
| 15 a 30% | Dentro do cubo | Ray marching de molduras de cubo repetidas no espaço, com brilho volumétrico |
| 30 a 45% | Buraco de minhoca | Túnel em coordenadas polares com ruído em espiral |
| 45 a 62% | Horizonte de eventos | Geodésicas que dobram a luz, disco de acreção volumétrico com rotação diferencial, Doppler relativístico, anel de fótons e partículas caindo |
| 62 a 95% | Colisão | Vista do chão de uma Terra com a outra crescendo no céu; a câmera sai para o espaço, a segunda Terra avança de uma vez, a crosta se parte em placas (Voronoi) com magma, tremor, onda de choque que entorta a imagem, clarão curto e escuro; as duas viram um anel incandescente com braço de detritos (como nas simulações de impacto gigante) e dele se condensa o mundo bélico: campo de altura em ray marching, placas com espessura, fendas fundas com ouro em fragmentos, oclusão de ambiente e luz de estúdio com contraluz |
| 95 a 100% | Fechamento | "Nada sobrevive." e "Apenas o que eu construo." em letras de pedra com ouro (textura gerada pelo mesmo shader e relevo com filtro SVG de luz) |

Quando há texto na tela, a cena se afasta, sai de trás das letras e a área do texto escurece.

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
  lib/journey.js             shader das cinco cenas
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
