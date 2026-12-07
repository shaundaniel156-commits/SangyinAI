import cors from '@fastify/cors'
import multipart from '@fastify/multipart'
import rateLimit from '@fastify/rate-limit'
import Fastify, { type FastifyRequest } from 'fastify'
import { generateAssessment } from './ai/generateAssessment.ts'
import { GuidanceRequestSchema, generateGuidance } from './ai/guidance.ts'
import { contentLanguageOf } from './ai/language.ts'
import { GenerateAssessmentRequestSchema } from './ai/schemas.ts'
import { authConfigured, requireRole } from './auth/session.ts'
import { authRoutes } from './auth/routes.ts'
import { aiAssessmentRoutes } from './routes/aiAssessments.ts'
import { aiChatRoutes } from './routes/aiChat.ts'
import { assessmentRoutes } from './routes/assessments.ts'
import { classRoutes } from './routes/classes.ts'
import { curriculumRoutes } from './routes/curriculum.ts'
import { feedRoutes } from './routes/feed.ts'
import { guidanceRoutes } from './routes/guidance.ts'
import { backfillMastery } from './routes/mastery.ts'
import { notificationRoutes } from './routes/notifications.ts'
import { practiceRoutes } from './routes/practice.ts'
import { studentRoutes } from './routes/students.ts'
import { signupRoutes } from './signup/routes.ts'

// trustProxy: only the proxy connected to this server (Render's, hop 0) is trusted, so request.ip is the address
// it saw, not whatever a client wrote in X-Forwarded-For. The sign-in limits read the headers themselves (auth/attempts.ts).
const app = Fastify({ logger: true, trustProxy: (_address, hop) => hop === 0 })

// Allow the frontend to call this server. Several addresses can be listed, separated by commas.
// Every method the frontend uses is allowed (the default is GET, HEAD and POST only, which blocks saving edits and deleting when the site calls this server directly).
const origins = (process.env.FRONTEND_ORIGIN ?? 'http://localhost:5173').split(',').map((o) => o.trim())
await app.register(cors, { origin: origins, methods: ['GET', 'HEAD', 'POST', 'PUT', 'PATCH', 'DELETE'] })

// Limits are set per route (below), so nothing is limited unless a route asks for it.
await app.register(rateLimit, {
  global: false,
  errorResponseBuilder: (_request, context) => ({
    statusCode: 429,
    error: 'Too many requests',
    message: `You have reached the limit. Try again in ${context.after}.`,
  }),
})

// File uploads (Import Results, Manual feed): one file of up to 10 MB at a time.
await app.register(multipart, { limits: { fileSize: 10 * 1024 * 1024, files: 1 } })

if (!authConfigured()) {
  app.log.warn('Sign-in is not set up: add JWT_SECRET to backend/.env. Every signed-in route will refuse requests until then.')
}

// Only signed-in teachers and admins may use the AI, each up to 20 drafts per hour.
const aiRoute = {
  onRequest: requireRole('teacher', 'admin'),
  config: {
    // Counted per teacher, after the sign-in check has identified them.
    rateLimit: { max: 20, timeWindow: '1 hour', hook: 'preHandler' as const, keyGenerator: (request: FastifyRequest) => request.user?.sub ?? request.ip },
  },
}

// Health check, open to anyone: says only that the server is up. (Nothing about the version, the AI or the database:
// any detail here can be read by the whole internet.)
app.get('/health', async () => ({ ok: true }))

// Sign-in, then the data routes. Each checks who is signed in and only returns their school's data.
await app.register(authRoutes)
// Temporary, for the testing period: people can create their own account (signup/routes.ts says how to remove it).
await app.register(signupRoutes)
await app.register(classRoutes)
await app.register(studentRoutes)
await app.register(assessmentRoutes)
await app.register(aiAssessmentRoutes)
await app.register(aiChatRoutes)
await app.register(guidanceRoutes)
await app.register(practiceRoutes)
await app.register(notificationRoutes)
await app.register(curriculumRoutes)
await app.register(feedRoutes)

// The AI Assessment Builder calls this when a teacher presses "Generate draft".
app.post('/ai/assessments/generate', aiRoute, async (request, reply) => {
  const parsed = GenerateAssessmentRequestSchema.safeParse(request.body)
  if (!parsed.success) {
    return reply.code(400).send({ error: 'Invalid request', issues: parsed.error.issues })
  }
  return generateAssessment(parsed.data, request.user?.schoolId, await contentLanguageOf(request, parsed.data.language))
})

// AI Guidance: a teaching plan (teacher sheet, parent note, student sequence) for one gap.
app.post('/ai/guidance/generate', aiRoute, async (request, reply) => {
  const parsed = GuidanceRequestSchema.safeParse(request.body)
  if (!parsed.success) {
    return reply.code(400).send({ error: 'Invalid request', issues: parsed.error.issues })
  }
  return generateGuidance(parsed.data, request.user?.schoolId, await contentLanguageOf(request, parsed.data.language))
})

// Students whose work was entered before mastery was worked out from it are caught up once, in the background.
void backfillMastery()
  .then((count) => count && app.log.info(`mastery worked out for ${count} student(s) with earlier results`))
  .catch((error) => app.log.error(error, 'mastery catch-up failed'))

// 0.0.0.0 = accept connections from outside this machine (needed on Railway, which sets PORT).
await app.listen({ port: Number(process.env.PORT ?? 4000), host: '0.0.0.0' })
