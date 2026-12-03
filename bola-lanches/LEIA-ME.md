# Bola Lanches · cardápio digital

O site inteiro é o `index.html` (1,3 MB). Ele abre direto no navegador, no celular e no computador, sem servidor e sem instalar nada.

## Antes de publicar

Abra o `index.html` num editor de texto, procure `const CASA` e preencha:

| Campo | O que é |
|---|---|
| `whatsapp` | Número que recebe os pedidos, só dígitos, com 55 e DDD. Ex.: `'5511912345678'`. Com ele, a comanda ganha o botão **Enviar pedido pelo WhatsApp** e a opção **Entrega**. Vazio, a comanda serve para mostrar ao garçom. |
| `instagram` | Link do perfil. O botão aparece sozinho na seção "Passa aqui". |
| `taxaEntrega` | Valor em reais (ex.: `8`) ou `null` para "a confirmar". |
| `destaques` | Os 4 pratos da seção de destaques: `[id do item, foto, selo, cor do fundo]`. |

## Preços e pratos

Fica tudo no mesmo arquivo, em texto:

- `CATEGORIAS`: o cardápio (8 seções, 190 itens). Cada item tem `id`, `nome`, `desc` e `precos`, por exemplo `[["2 pessoas · 400 g", 150], ["4 pessoas · 800 g", 240]]`. Se o rótulo estiver vazio, o preço é único.
- `PRATOS_DO_DIA`: os pratos de cada dia. O site destaca sozinho o prato de hoje, pelo horário de São Paulo.
- `OPCOES`: sabores e acompanhamentos (açaí, sucos, pastel, caipisaquê).
- `abre` e `fecha`, dentro de `CASA`: definem o "Aberto agora" do topo.

## QR Code nas mesas

Gere um QR Code por mesa com o link do site e `?mesa=` no fim, por exemplo `https://seusite.com.br/?mesa=12`. A comanda já abre com a mesa preenchida.

## Fotos

As 8 fotos são as da versão anterior, feitas por IA. Agora estão recortadas, mais claras e sobre as cores da casa. O ideal é trocá-las por fotos reais dos pratos: de cima, num ângulo de uns 45°, com o prato inteiro no quadro e luz do dia. O fundo não importa, porque o recorte tira.

```
pip install "rembg[cpu]" pymatting scipy pillow
cd ferramentas
python3 recortar.py picanha.jpg churrasco.webp --so-maior
python3 embutir.py ../index.html foto churrasco churrasco.webp
```

- Nomes das fotos: `churrasco`, `parmegiana`, `porcoes`, `lanches`, `acai`, `drinks`, `cervejas` e `adega`.
- A cor de fundo de cada uma está em `FUNDOS` (`'mostarda'`, `'verde'` ou `'papel'`).
- Para uma foto pequena ao lado de um item da lista, use `FOTOS_ITENS`. Ex.: `'chur-picanha': 'fotos/picanha.webp'`, com o arquivo ao lado do `index.html`.

## O X-Tudo em 3D

- Ele é montado com as camadas do X-Tudo do próprio cardápio: pão com gergelim, maionese, hambúrguer, queijo, presunto, bacon, ovo, tomate e alface. O preço e o botão **Pedir** vêm do cardápio.
- Arraste para girar. **Ver camadas** separa os ingredientes, com o nome de cada um, e **Pedir** põe o lanche na comanda.
- O 3D só carrega quando aparece na tela e para de desenhar quando sai dela.
- Em aparelho sem 3D aparece uma foto parada do mesmo lanche. Se o aparelho estiver com "reduzir movimento" ligado, o lanche não gira sozinho.
- O código está em `ferramentas/3d/src/palco.js` (three.js). Para mudar, rode `cd ferramentas/3d && npm install && npm run build` e depois `python3 ../embutir.py ../../index.html 3d dist/palco3d.js`.
- Se o formato do lanche mudar, gere de novo a foto parada com o `poster.html`; as instruções estão dentro do arquivo.

## O que mudou em relação à versão anterior

- **Código novo:** o site foi refeito do zero em HTML, CSS e JavaScript puros, sem React, Tailwind ou framer-motion. Caiu de 4,0 MB para 1,3 MB, já com o 3D e as fotos.
- **Identidade própria:** creme, verde-garrafa e mostarda, com títulos em Big Shoulders Display e texto em Libre Franklin.
- **Cardápio:** completo, com busca (que acha também os pratos do dia), atalhos por seção e preço por tamanho.
- **Comanda:**
  - fica salva no celular;
  - tem uma tela para o garçom, com a mesa e o código do pedido;
  - envia o pedido pelo WhatsApp, na mesa ou para entrega, assim que o número for preenchido.
- **Automático:** o "Aberto agora" e o prato do dia mudam sozinhos.
- **Bebidas:** o aviso de venda proibida para menores de 18 anos está em Drinks, Cervejas e Vinhos, e também no rodapé.
- **Acessibilidade:** funciona com teclado e leitor de tela, tem contraste AA e respeita "reduzir movimento".
- **Nada inventado:** não há avaliações, notas, depoimentos nem história que a casa não tenha.

## Publicar

Suba o `index.html` em qualquer hospedagem estática, como Netlify, Vercel, GitHub Pages ou Hostinger.
