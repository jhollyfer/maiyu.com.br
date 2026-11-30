import app from '@adonisjs/core/services/app'
import { test } from '@japa/runner'
import sharp from 'sharp'

import { ImageProcessingContract } from '#services/image-processing/image-processing.contract'
import ImageProcessingService from '#services/image-processing/image-processing.service'

/**
 * The real library on purpose: a double proves only that the use case calls the contract, and the
 * point of this service is what leaves the bytes (the GPS) and what never gets decoded (the bomb).
 * `sharp` is imported here, in a spec, to build and inspect the images.
 */
async function processor(): Promise<ImageProcessingContract> {
  return app.container.make(ImageProcessingContract)
}

function flat(width: number, height: number) {
  return sharp({
    create: {
      width,
      height,
      channels: 3,
      background: { r: 10, g: 120, b: 60 },
    },
  })
}

/** A 64x32 image carrying a GPS position and a camera make in its EXIF. */
async function photoWithGps(
  format: 'jpeg' | 'png' | 'webp',
): Promise<Uint8Array> {
  const image = flat(64, 32).withExif({
    IFD0: { Make: 'Acme Phone' },
    IFD3: {
      GPSLatitudeRef: 'S',
      GPSLatitude: '4/1 22/1 36/1',
      GPSLongitudeRef: 'W',
      GPSLongitude: '70/1 1/1 53/1',
    },
  })

  return new Uint8Array(await image.toFormat(format).toBuffer())
}

test.group('services > image processing (unit)', () => {
  for (const format of ['jpeg', 'png', 'webp'] as const) {
    test(`${format}: comes out WebP, without the position nor the device`, async ({
      assert,
    }) => {
      const original = await photoWithGps(format)
      assert.isDefined(
        (await sharp(original).metadata()).exif,
        'arrangement: EXIF must exist',
      )

      const optimized = await (await processor()).optimize(original)

      assert.isNotNull(optimized)
      const bytes = optimized?.bytes ?? new Uint8Array()
      const metadata = await sharp(bytes).metadata()
      assert.equal(metadata.format, 'webp')
      assert.isUndefined(metadata.exif)
      assert.isUndefined(metadata.xmp)
      assert.equal(metadata.width, 64)
      assert.notInclude(Buffer.from(bytes).toString('latin1'), 'Acme Phone')
    })
  }

  test('a large photo is reduced to the longest side, keeping the ratio', async ({
    assert,
  }) => {
    const original = new Uint8Array(
      await flat(4000, 3000).jpeg({ quality: 40 }).toBuffer(),
    )

    const optimized = await (await processor()).optimize(original)

    assert.deepInclude(optimized, { width: 2048, height: 1536 })
  }).timeout(20_000)

  test('a small image is not enlarged', async ({ assert }) => {
    const original = new Uint8Array(await flat(300, 200).png().toBuffer())

    const optimized = await (await processor()).optimize(original)

    assert.deepInclude(optimized, { width: 300, height: 200 })
  })

  test('the EXIF orientation is applied before the tag goes', async ({
    assert,
  }) => {
    // Orientation 6: the camera held sideways; the visual image is 32x64.
    const original = new Uint8Array(
      await flat(64, 32).withMetadata({ orientation: 6 }).jpeg().toBuffer(),
    )

    const optimized = await (await processor()).optimize(original)

    assert.deepInclude(optimized, { width: 32, height: 64 })
    const metadata = await sharp(
      optimized?.bytes ?? new Uint8Array(),
    ).metadata()
    assert.isUndefined(metadata.orientation)
  })

  test('a 48 MP phone photo (8000x6000) still passes', async ({ assert }) => {
    const original = new Uint8Array(
      await flat(8000, 6000).jpeg({ quality: 40 }).toBuffer(),
    )

    assert.isNotNull(await (await processor()).optimize(original))
  }).timeout(30_000)

  test('a canvas above 50 MP is refused with null (pixel bomb)', async ({
    assert,
  }) => {
    // 9000x6000 = 54 MP in a few hundred KB: the decoder never allocates the canvas.
    const bomb = new Uint8Array(
      await flat(9000, 6000).png({ compressionLevel: 9 }).toBuffer(),
    )
    assert.isBelow(bomb.byteLength, 2_000_000, 'arrangement: small file')

    assert.isNull(await (await processor()).optimize(bomb))
  }).timeout(30_000)

  test('an animated WebP is refused with null: the web version would freeze it', async ({
    assert,
  }) => {
    const frames = await Promise.all(
      [10, 200].map((red) =>
        sharp({
          create: {
            width: 16,
            height: 16,
            channels: 3,
            background: { r: red, g: 0, b: 0 },
          },
        })
          .png()
          .toBuffer(),
      ),
    )
    const animated = new Uint8Array(
      await sharp(frames, { join: { animated: true } })
        .webp()
        .toBuffer(),
    )
    assert.equal((await sharp(animated).metadata()).pages, 2, 'arrangement')

    assert.isNull(await (await processor()).optimize(animated))
  })

  test('an APNG (acTL before IDAT) is refused with null; a plain PNG is not an APNG', async ({
    assert,
  }) => {
    const png = new Uint8Array(await flat(16, 16).png().toBuffer())
    // Signature (8) + IHDR (4 length + 4 type + 13 data + 4 CRC) = 33: acTL goes right after it.
    const actl = new Uint8Array([
      0,
      0,
      0,
      8,
      ...new TextEncoder().encode('acTL'),
      0,
      0,
      0,
      2,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
    ])
    const apng = new Uint8Array([
      ...png.subarray(0, 33),
      ...actl,
      ...png.subarray(33),
    ])

    assert.isTrue(ImageProcessingService.isAnimatedPng(apng))
    assert.isFalse(ImageProcessingService.isAnimatedPng(png))
    assert.isNull(await (await processor()).optimize(apng))
  })

  test('"acTL" inside a tEXt is data, not a chunk: the PNG is still optimized', async ({
    assert,
  }) => {
    const png = new Uint8Array(await flat(16, 16).png().toBuffer())
    const text = new TextEncoder().encode('Comment\0acTL')
    const chunk = new Uint8Array([
      0,
      0,
      0,
      text.byteLength,
      ...new TextEncoder().encode('tEXt'),
      ...text,
      0,
      0,
      0,
      0,
    ])
    const commented = new Uint8Array([
      ...png.subarray(0, 33),
      ...chunk,
      ...png.subarray(33),
    ])

    assert.isFalse(ImageProcessingService.isAnimatedPng(commented))
  })

  test('"IDAT" inside a tEXt before the acTL does not hide the animation', ({
    assert,
  }) => {
    const encoder = new TextEncoder()
    const text = encoder.encode('Comment\0IDAT')
    const signature = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]
    const ihdr = [
      0,
      0,
      0,
      13,
      ...encoder.encode('IHDR'),
      ...new Array<number>(13).fill(0),
      0,
      0,
      0,
      0,
    ]
    const textChunk = [
      0,
      0,
      0,
      text.byteLength,
      ...encoder.encode('tEXt'),
      ...text,
      0,
      0,
      0,
      0,
    ]
    const actl = [
      0,
      0,
      0,
      8,
      ...encoder.encode('acTL'),
      ...new Array<number>(8).fill(0),
      0,
      0,
      0,
      0,
    ]
    const idat = [0, 0, 0, 0, ...encoder.encode('IDAT'), 0, 0, 0, 0]
    const apng = new Uint8Array([
      ...signature,
      ...ihdr,
      ...textChunk,
      ...actl,
      ...idat,
    ])

    assert.isTrue(ImageProcessingService.isAnimatedPng(apng))
  })

  test('bytes that only start like an image are refused with null', async ({
    assert,
  }) => {
    const liar = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3, 4, 5, 6])

    assert.isNull(await (await processor()).optimize(liar))
  })

  test('several images at once all come out (the gate queues, it does not drop)', async ({
    assert,
  }) => {
    const service = await processor()
    const original = await photoWithGps('jpeg')

    const results = await Promise.all(
      Array.from({ length: 6 }, () => service.optimize(original)),
    )

    assert.isTrue(results.every((result) => result !== null))
  })
})
