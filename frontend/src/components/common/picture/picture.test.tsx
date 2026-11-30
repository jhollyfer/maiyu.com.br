// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import axe from 'axe-core'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { Picture } from '#/components/common/picture/picture'

afterEach(cleanup)

describe('Picture', () => {
  it('loads an LCP image eagerly and with high priority', () => {
    render(
      <Picture
        src="/a.png"
        alt="Logo"
        width={10}
        height={10}
        placement="lcp"
      />,
    )

    const image = screen.getByRole('img', { name: 'Logo' })

    expect(image.getAttribute('loading')).toBe('eager')
    expect(image.getAttribute('fetchpriority')).toBe('high')
  })

  it('loads an image above the fold that is not the LCP eagerly, at normal priority', () => {
    render(
      <Picture
        src="/a.png"
        alt="Marca"
        width={10}
        height={10}
        placement="top"
      />,
    )

    const image = screen.getByRole('img', { name: 'Marca' })

    expect(image.getAttribute('loading')).toBe('eager')
    expect(image.getAttribute('fetchpriority')).toBe('auto')
  })

  it.each(['lcp', 'top', 'fold'] as const)(
    'decodes off the main thread in the %s position',
    (placement) => {
      render(
        <Picture
          src="/a.png"
          alt="Foto"
          width={10}
          height={10}
          placement={placement}
        />,
      )

      expect(
        screen.getByRole('img', { name: 'Foto' }).getAttribute('decoding'),
      ).toBe('async')
    },
  )

  it('loads an image below the fold on demand', () => {
    render(
      <Picture
        src="/a.png"
        alt="Foto"
        width={10}
        height={10}
        placement="fold"
      />,
    )

    expect(
      screen.getByRole('img', { name: 'Foto' }).getAttribute('loading'),
    ).toBe('lazy')
  })

  it('carries the dimension and async decoding', () => {
    render(
      <Picture
        src="/a.png"
        alt="Foto"
        width={800}
        height={600}
        placement="fold"
      />,
    )

    const image = screen.getByRole('img', { name: 'Foto' })

    expect(image.getAttribute('width')).toBe('800')
    expect(image.getAttribute('height')).toBe('600')
    expect(image.getAttribute('decoding')).toBe('async')
  })

  it('when there is no src, it draws the neutral block with the alt as its name', () => {
    const { container } = render(
      <Picture
        src={undefined}
        alt="Capa"
        width={800}
        height={600}
        placement="fold"
      />,
    )

    expect(container.querySelector('img')).toBeNull()
    const block = screen.getByRole('img', { name: 'Capa' })
    expect(block.getAttribute('data-slot')).toBe('picture-fallback')
    expect(block.style.aspectRatio).toBe('800 / 600')
  })

  it('when the file fails to load, the fallback takes its place and onError still runs', () => {
    const onError = vi.fn()
    const { container } = render(
      <Picture
        src="/broken.png"
        alt="Capa"
        width={10}
        height={10}
        placement="fold"
        onError={onError}
      />,
    )

    const image = container.querySelector('img')
    expect(image).not.toBeNull()
    if (image) fireEvent.error(image)

    expect(onError).toHaveBeenCalledOnce()
    expect(container.querySelector('img')).toBeNull()
    expect(
      screen.getByRole('img', { name: 'Capa' }).getAttribute('data-slot'),
    ).toBe('picture-fallback')
  })

  it('when the image is decorative, the block stays out of the accessibility tree', () => {
    const { container } = render(
      <Picture
        src={undefined}
        alt=""
        width={10}
        height={10}
        placement="fold"
      />,
    )

    const block = container.querySelector('[data-slot="picture-fallback"]')
    expect(block?.getAttribute('aria-hidden')).toBe('true')
    expect(screen.queryByRole('img')).toBeNull()
  })

  it('when a fallback is given, it replaces the block; null draws nothing', () => {
    const { container, rerender } = render(
      <Picture
        src={undefined}
        alt="Capa"
        width={10}
        height={10}
        placement="fold"
        fallback={<span>sem foto</span>}
      />,
    )

    expect(screen.getByText('sem foto')).toBeDefined()

    rerender(
      <Picture
        src={undefined}
        alt="Capa"
        width={10}
        height={10}
        placement="fold"
        fallback={null}
      />,
    )

    expect(container.firstChild).toBeNull()
  })

  it('when the src changes after a failure, it tries the new file', () => {
    const { container, rerender } = render(
      <Picture
        src="/a.png"
        alt="Capa"
        width={10}
        height={10}
        placement="fold"
      />,
    )

    const image = container.querySelector('img')
    if (image) fireEvent.error(image)
    expect(container.querySelector('img')).toBeNull()

    rerender(
      <Picture
        src="/b.png"
        alt="Capa"
        width={10}
        height={10}
        placement="fold"
      />,
    )

    expect(container.querySelector('img')?.getAttribute('src')).toBe('/b.png')
  })

  it('passes axe with the image, the named block and the decorative block', async () => {
    const { container } = render(
      <>
        <Picture
          src="/a.png"
          alt="Logo"
          width={10}
          height={10}
          placement="fold"
        />
        <Picture
          src={undefined}
          alt="Capa"
          width={10}
          height={10}
          placement="fold"
        />
        <Picture
          src={undefined}
          alt=""
          width={10}
          height={10}
          placement="fold"
        />
      </>,
    )

    expect((await axe.run(container)).violations).toEqual([])
  })

  describe('a file that failed before hydration', () => {
    const proto = HTMLImageElement.prototype
    const saved = ['loading', 'complete', 'naturalWidth'].map(
      (key) => [key, Object.getOwnPropertyDescriptor(proto, key)] as const,
    )

    afterEach(() => {
      for (const [key, descriptor] of saved) {
        if (descriptor) Object.defineProperty(proto, key, descriptor)
        else Reflect.deleteProperty(proto, key)
      }
    })

    function brokenBeforeHydration(): void {
      Object.defineProperty(proto, 'loading', {
        configurable: true,
        get: () => 'eager',
      })
      Object.defineProperty(proto, 'complete', {
        configurable: true,
        get: () => true,
      })
      Object.defineProperty(proto, 'naturalWidth', {
        configurable: true,
        get: () => 0,
      })
    }

    it('when an eager raster image is complete with no width, it shows the fallback', () => {
      brokenBeforeHydration()
      const { container } = render(
        <Picture
          src="/a.png"
          alt="Capa"
          width={10}
          height={10}
          placement="lcp"
        />,
      )

      expect(container.querySelector('img')).toBeNull()
    })

    it('when it is an SVG without intrinsic size, the image stays', () => {
      brokenBeforeHydration()
      const { container } = render(
        <Picture
          src="/logo.svg?v=2"
          alt="Logo"
          width={10}
          height={10}
          placement="lcp"
        />,
      )

      expect(container.querySelector('img')?.getAttribute('src')).toBe(
        '/logo.svg?v=2',
      )
    })
  })
})
