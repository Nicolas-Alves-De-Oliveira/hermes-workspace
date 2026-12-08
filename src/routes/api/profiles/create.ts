import { createFileRoute } from '@tanstack/react-router'
import { json } from '@tanstack/react-start'
import { isAuthenticated } from '../../../server/auth-middleware'
import { createProfile } from '../../../server/profiles-browser'
import { createProfileFetcher, createRemoteProfile } from '../../../server/remote-profiles'
import { requireJsonContentType } from '../../../server/rate-limit'

export const Route = createFileRoute('/api/profiles/create')({
  server: {
    handlers: {
      POST: async ({ request }) => {
        if (!isAuthenticated(request)) {
          return json({ error: 'Unauthorized' }, { status: 401 })
        }
        const csrfCheck = requireJsonContentType(request)
        if (csrfCheck) return csrfCheck
        try {
          const body = (await request.json()) as {
            name?: string
            cloneFrom?: string
            model?: string
            provider?: string
          }
          if (process.env.HERMES_REMOTE_PROFILES === '1') {
            const remoteFetch = createProfileFetcher(
              process.env.HERMES_PROFILES_API_URL || '',
              process.env.HERMES_API_TOKEN || '',
            )
            const profile = await createRemoteProfile(remoteFetch, body.name || '', {
              cloneFrom: body.cloneFrom,
              model: body.model,
              provider: body.provider,
            })
            return json({ ok: true, profile })
          }
          return json({
            ok: true,
            profile: createProfile(body.name || '', {
              cloneFrom: body.cloneFrom,
              model: body.model,
              provider: body.provider,
            }),
          })
        } catch (error) {
          return json(
            {
              error:
                error instanceof Error
                  ? error.message
                  : 'Failed to create profile',
            },
            { status: 500 },
          )
        }
      },
    },
  },
})

