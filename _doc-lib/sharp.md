# sharp

Processamento de imagem em Node sobre o libvips: decodifica JPEG, PNG, WebP, GIF, AVIF e TIFF, reduz,
gira e reencoda, em binário nativo pré-compilado por plataforma.

Última verificação: 2026-11-28 (fonte: as páginas de API em `lovell/sharp`, branch `main`, `docs/src/content/docs/`)

> Conferido contra `sharp@0.35.5` (latest).

**O que é:** o pacote `sharp` no npm. Uma *pipeline* encadeada (`sharp(input).autoOrient().resize(...).webp()`)
que só roda no `toBuffer()`/`toFile()`. Os tipos vêm no próprio pacote.

**Para que serve:** a versão web da imagem enviada no bloco `image-processing` do kit
(`ImageProcessingService`, `DECISIONS.md` #968): teto de pixels contra a bomba de descompressão,
orientação aplicada, redução, WebP e nenhum metadado (EXIF/GPS) na saída.

**Como usar:**

```ts
import sharp from 'sharp'

const { data, info } = await sharp(bytes, { limitInputPixels: 50_000_000 })
  .autoOrient()
  .resize(2048, 2048, { fit: 'inside', withoutEnlargement: true })
  .webp({ quality: 80 })
  .toBuffer({ resolveWithObject: true })
```

**Links:** 6.

**Skills:** `maiyu-backend`, `maiyu-node`. Dispare junto com a leitura da entrada; a entrada é o contrato, a skill executa (`SKILLS-MAP.md`).

## Decisões que a doc impõe

O que as páginas oficiais mandam fazer, lido página a página (`DECISIONS.md` #313).

```doclib
{
  "packages": ["sharp"],
  "rules": [
    {"id":"sharp#1","kind":"pattern-banned","when":"from ['\"]sharp['\"]","regex":"\\bfailOn\\s*:\\s*['\"](?:none|error)['\"]","fix":"tire a opção: o padrão é 'warning'","bad":"import sharp from 'sharp'\nconst image = sharp(bytes, { failOn: 'none', limitInputPixels: MAX_INPUT_PIXELS })","good":"import sharp from 'sharp'\nconst image = sharp(bytes, { limitInputPixels: MAX_INPUT_PIXELS })","severity":"warn"},
    {"id":"sharp#2","kind":"pattern-required","files":"**/*.ts","ignore":["**/*.{spec,test}.{ts,tsx}","{tests,e2e}/**"],"when":"from ['\"]sharp['\"]","regex":"\\blimitInputPixels\\b","fix":"sharp(bytes, { limitInputPixels: <teto> })","bad":"import sharp from 'sharp'\nconst image = sharp(bytes)","good":"import sharp from 'sharp'\nconst image = sharp(bytes, { limitInputPixels: MAX_INPUT_PIXELS })","severity":"warn"}
  ]
}
```

- **Entrada não confiável fica com `failOn` no padrão `'warning'`.** A página diz "Use the default 'warning' level with untrusted input"; não se baixa para `'error'` nem `'none'` (`DECISIONS.md` #969). [`#api-constructor`](https://raw.githubusercontent.com/lovell/sharp/main/docs/src/content/docs/api-constructor.md) `sharp#1`
- **O teto de pixels é explícito.** `limitInputPixels` padrão é 268402689 (0x3FFF x 0x3FFF) e confia nas dimensões que o cabeçalho declara: o kit fixa 50 MP, que cobre a foto de 48 MP e recusa a bomba. [`#api-constructor`](https://raw.githubusercontent.com/lovell/sharp/main/docs/src/content/docs/api-constructor.md) `sharp#2`
- **A saída sai sem metadado por padrão; não chame `keepMetadata` nem `withMetadata` onde o EXIF não pode ficar.** "The default behaviour [...] is to convert to the device-independent sRGB colour space and strip all metadata". [`#api-output`](https://raw.githubusercontent.com/lovell/sharp/main/docs/src/content/docs/api-output.md) `sharp#3`
- **`autoOrient()` antes de perder o EXIF.** Aplica o `Orientation` e remove a tag; sem ele a foto em retrato sai deitada. [`#api-operation`](https://raw.githubusercontent.com/lovell/sharp/main/docs/src/content/docs/api-operation.md) `sharp#4`
- **Animação não se reencoda sem querer: `metadata().pages > 1` é WebP (ou GIF) animado**, e o `pages` conta "animated GIF and animated WebP", não APNG; o kit procura o chunk `acTL` antes do `IDAT` nos bytes. [`#api-input`](https://raw.githubusercontent.com/lovell/sharp/main/docs/src/content/docs/api-input.md) `sharp#5`
- **Reduzir sem ampliar: `fit: 'inside'` + `withoutEnlargement`.** [`#api-resize`](https://raw.githubusercontent.com/lovell/sharp/main/docs/src/content/docs/api-resize.md) `sharp#6`
- **`sharp.concurrency(n)` limita as threads do libvips por imagem.** O padrão é o número de núcleos; o kit o baixa junto com a catraca de decodes simultâneos para não tomar o processo da API. [`#api-utility`](https://raw.githubusercontent.com/lovell/sharp/main/docs/src/content/docs/api-utility.md) `sharp#7`

---

## Documentação

#### api-constructor
[doc](https://sharp.pixelplumbing.com/api-constructor) | [markdown](https://raw.githubusercontent.com/lovell/sharp/main/docs/src/content/docs/api-constructor.md)

**O que é:** o construtor `sharp(input, options)` e as opções de entrada: `failOn`, `limitInputPixels`,
`autoOrient`, `animated`, `create` (imagem gerada, útil em teste).
**Para que serve:** decidir o que a pipeline aceita decodificar.
**Quando usar:** antes de processar imagem enviada por usuário, e ao montar imagem de teste.

#### api-input
[doc](https://sharp.pixelplumbing.com/api-input) | [markdown](https://raw.githubusercontent.com/lovell/sharp/main/docs/src/content/docs/api-input.md)

**O que é:** `metadata()` (formato, dimensões, `pages`, `orientation`, `exif`) e `stats()`, lidos do
cabeçalho sem decodificar os pixels.
**Para que serve:** decidir antes de processar: quadros de uma animação, orientação, se há EXIF.
**Quando usar:** ao recusar ou desviar imagem antes da pipeline, e para conferir a saída num teste.

#### api-resize
[doc](https://sharp.pixelplumbing.com/api-resize) | [markdown](https://raw.githubusercontent.com/lovell/sharp/main/docs/src/content/docs/api-resize.md)

**O que é:** `resize`, `extend`, `extract` e `trim`, com `fit` (`cover`, `contain`, `inside`...) e
`withoutEnlargement`.
**Para que serve:** reduzir a imagem a um tamanho de exibição sem distorcer nem ampliar.
**Quando usar:** ao definir a dimensão máxima da versão servida.

#### api-output
[doc](https://sharp.pixelplumbing.com/api-output) | [markdown](https://raw.githubusercontent.com/lovell/sharp/main/docs/src/content/docs/api-output.md)

**O que é:** `toBuffer`, `toFile`, os formatos de saída (`webp`, `jpeg`, `png`, `avif`) e o metadado
(`keepMetadata`, `withMetadata`, `withExif`).
**Para que serve:** escolher formato e qualidade, e saber o que sai de metadado.
**Quando usar:** ao reencodar, e ao montar imagem com EXIF num teste.

#### api-operation
[doc](https://sharp.pixelplumbing.com/api-operation) | [markdown](https://raw.githubusercontent.com/lovell/sharp/main/docs/src/content/docs/api-operation.md)

**O que é:** `rotate`, `autoOrient`, `flip`, `flop` e as operações de imagem.
**Para que serve:** pôr a foto na orientação visual antes de descartar a tag.
**Quando usar:** em toda foto de celular que perde o EXIF.

#### api-utility
[doc](https://sharp.pixelplumbing.com/api-utility) | [markdown](https://raw.githubusercontent.com/lovell/sharp/main/docs/src/content/docs/api-utility.md)

**O que é:** `concurrency`, `cache`, `queue`, `counters`, `simd` e `versions`.
**Para que serve:** limitar threads e memória do libvips no processo.
**Quando usar:** quando o processamento divide o processo com a API ou com outros jobs.
