import { randomBytes } from 'node:crypto'
import { createServer } from 'node:http'
import type { AgentActivity } from '@shared/index'

const MAX_HOOK_BYTES = 1024 * 1024
const subscribers = new Map<string, (input: unknown) => void>()
let endpoint: Promise<string> | undefined
let sequence = 0

export function claudeStatusEndpoint(): Promise<string> {
  endpoint ??= new Promise<string>((resolve, reject) => {
    const server = createServer({ headersTimeout: 2000, requestTimeout: 2000 }, (req, res) => {
      const receive = req.method === 'POST' && req.url === '/claude' && subscribers.get(req.headers.authorization ?? '')
      if (!receive) {
        req.resume()
        res.writeHead(404).end()
        return
      }
      const chunks: Buffer[] = []
      let bytes = 0
      req.on('error', () => res.destroy())
      req.on('data', (chunk: Buffer) => {
        bytes += chunk.length
        if (bytes > MAX_HOOK_BYTES) req.destroy()
        else chunks.push(chunk)
      })
      req.on('end', () => {
        // Check the lease again in case the pane closed while the body was being sent.
        if (subscribers.get(req.headers.authorization ?? '') === receive) {
          let input: unknown
          try { input = JSON.parse(Buffer.concat(chunks).toString('utf8')) } catch {
            res.writeHead(400).end()
            return
          }
          receive(input)
        }
        res.writeHead(204).end()
      })
    })
    server.setTimeout(3000, (socket) => socket.destroy())
    server.once('error', reject)
    server.listen(0, '127.0.0.1', () => {
      server.unref()
      const address = server.address()
      if (address && typeof address !== 'string') resolve(`http://127.0.0.1:${address.port}/claude`)
    })
  }).catch((err) => {
    endpoint = undefined
    throw err
  })
  return endpoint
}

function statusFrom(input: unknown, current: AgentActivity['status']): AgentActivity['status'] | undefined {
  if (!input || typeof input !== 'object' || !('hook_event_name' in input)) return
  // A subagent's approval still waits on the user in this pane, so it raises attention.
  if (input.hook_event_name === 'Notification') {
    return 'notification_type' in input && input.notification_type === 'permission_prompt' ? 'attention' : undefined
  }
  // Other subagent events describe work inside the main turn, not the turn itself.
  if ('agent_id' in input) return
  switch (input.hook_event_name) {
    case 'UserPromptSubmit': return 'working'
    // The full batch has resolved. A single tool finishing could leave another approval pending.
    case 'PostToolBatch': return current === 'attention' ? 'working' : undefined
    case 'Stop': return 'finished'
    case 'StopFailure': return 'failed'
  }
}

export function claudeHooks(url: string, onActivity: (activity: AgentActivity) => void) {
  const authorization = `Bearer ${randomBytes(32).toString('hex')}`
  let activity: AgentActivity = { status: 'pending', sequence: ++sequence }
  let sessionId: string | undefined
  subscribers.set(authorization, (input) => {
    // Every hook carries the conversation id; keep the main session's, not a subagent's.
    if (input && typeof input === 'object' && !('agent_id' in input) && 'session_id' in input && typeof input.session_id === 'string') {
      sessionId = input.session_id
    }
    const status = statusFrom(input, activity.status)
    if (!status || status === activity.status) return
    activity = { status, sequence: ++sequence, sessionId }
    onActivity(activity)
  })

  const hook = { type: 'http', url, headers: { Authorization: authorization }, timeout: 1 }
  // An empty response observes the event without changing Claude's approval decision.
  const handlers = [{ hooks: [hook] }]
  const settings = { hooks: {
    UserPromptSubmit: handlers,
    Notification: [{ matcher: 'permission_prompt', hooks: [hook] }],
    PostToolBatch: handlers,
    Stop: handlers,
    StopFailure: handlers
  } }

  return {
    args: ['--settings', JSON.stringify(settings)],
    getActivity: () => activity,
    close: () => { subscribers.delete(authorization) }
  }
}
