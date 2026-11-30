/**
 * Um UUID v4 que funciona também fora de contexto seguro (DECISIONS.md #897).
 *
 * `crypto.randomUUID` só existe em https e em localhost: aberto por http puro (rede interna, IP, o
 * tablet do PDV na rede da loja) ele é `undefined`, e criar a chave local de um item lançava
 * `TypeError`. `crypto.getRandomValues` não tem essa restrição, e com ele se monta o mesmo formato
 * (RFC 9562, §5.4). Desenho do lowcodejs (`lib/uuid.ts`).
 */
export function uuid(): string {
  // `randomUUID` existe só em contexto seguro; o Node (SSR, teste) não tem `isSecureContext` e cai no
  // caminho abaixo, que vale lá também.
  if (globalThis.isSecureContext) return globalThis.crypto.randomUUID()

  const bytes = globalThis.crypto.getRandomValues(new Uint8Array(16))
  // Versão 4 e variante RFC: o array tem 16 bytes, o `?? 0` nunca entra.
  bytes[6] = ((bytes[6] ?? 0) & 0x0f) | 0x40
  bytes[8] = ((bytes[8] ?? 0) & 0x3f) | 0x80
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0'))

  return [
    hex.slice(0, 4).join(''),
    hex.slice(4, 6).join(''),
    hex.slice(6, 8).join(''),
    hex.slice(8, 10).join(''),
    hex.slice(10, 16).join(''),
  ].join('-')
}
