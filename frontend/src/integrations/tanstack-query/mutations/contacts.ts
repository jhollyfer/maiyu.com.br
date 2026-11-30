import { useMutation } from '@tanstack/react-query'

import type { MutationProps } from '#/integrations/tanstack-query/http'
import { request } from '#/integrations/tanstack-query/http'
import {
  StorefrontContactCreateResponse,
  type StorefrontContactCreatePayload,
} from '@maiyu/shared'

/**
 * Sends the storefront contact form (`POST /storefront/contacts`, anonymous, 5 per hour per IP).
 * The answer is only the receipt; nothing is cached, because the site never reads a contact back.
 */
export function useStorefrontContactCreateMutation(
  options?: MutationProps<
    StorefrontContactCreateResponse,
    StorefrontContactCreatePayload
  >,
) {
  return useMutation({
    ...options,
    mutationFn: (body: StorefrontContactCreatePayload) =>
      request(StorefrontContactCreateResponse, (api) =>
        api.post('/storefront/contacts', { body }),
      ),
  })
}
