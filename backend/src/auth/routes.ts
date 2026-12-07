import { createHash, randomBytes } from 'node:crypto'
import { hash, verify } from '@node-rs/argon2'
import type { FastifyInstance } from 'fastify'
import { z } from 'zod'
import { prisma } from '../db/client.ts'
import { emailConfigured, maskEmail } from '../messaging/channels.ts'
import { sendPasswordReset } from '../messaging/messages.ts'
import { attemptKeys, clearFailures, lockedMessage, recordFailure } from './attempts.ts'
import { authConfigured, requireUser, signToken } from './session.ts'

const LoginSchema = z.object({
  email: z.string().trim().min(1).max(200),
  password: z.string().min(1).max(200),
  // The school level and curriculum picked before signing in. Saved only for a school's very first administrator sign-in (see below).
  school: z.object({ type: z.enum(['primary', 'secondary']), framework: z.enum(['uganda', 'cambridge']) }).optional(),
})

// The three languages of the app: English, Kiswahili and Luganda.
const LanguageSchema = z.enum(['en', 'sw', 'lg'])

export async function authRoutes(app: FastifyInstance) {
  // Sign-in: checks the email and password against the User table and returns a token.
  // Wrong passwords are limited per account and address, and per account overall (auth/attempts.ts), to slow password guessing.
  app.post('/auth/login', async (request, reply) => {
    if (!authConfigured()) return reply.code(503).send({ error: 'Sign-in is not set up on the server. Add JWT_SECRET to backend/.env.' })
    const parsed = LoginSchema.safeParse(request.body)
    if (!parsed.success) return reply.code(400).send({ error: 'Enter your email and password.' })
    const keys = attemptKeys(request, parsed.data.email)
    const locked = lockedMessage(keys, 'sign-in attempts')
    if (locked) return reply.code(429).send({ error: locked })

    let user
    try {
      user = await prisma.user.findUnique({ where: { email: parsed.data.email.toLowerCase() } })
    } catch (error) {
      request.log.error(error, 'sign-in: database unreachable')
      return reply.code(503).send({ error: 'Sign-in is unavailable right now. Please try again shortly.' })
    }
    const ok = user?.passwordHash && user.status === 'active' && (await verify(user.passwordHash, parsed.data.password))
    if (!user || !ok) {
      const locked = recordFailure(keys)
      // A lockout is worth a line in the log (someone guessing, or a teacher who needs help): the masked address and
      // which limit was reached, never the password.
      if (locked.length) request.log.warn({ account: maskEmail(parsed.data.email.trim().toLowerCase()), limit: locked.map((k) => k.key.split(':')[0]) }, 'sign-in locked after too many wrong passwords')
      return reply.code(401).send({ error: 'Wrong email or password.' })
    }
    clearFailures(keys)

    // The choice fills in a school that has never been set up, and only then: no administrator has signed in
    // before, it has no classes, and its type and curriculum are still the starting ones. After that, signing in
    // never changes them; the Manual feed's institution details do. (Checked before this sign-in is recorded.)
    if (user.role === 'admin' && parsed.data.school) {
      await prisma.school.updateMany({
        where: { id: user.schoolId, type: 'primary', framework: 'uganda', classes: { none: {} }, users: { none: { role: 'admin', lastActiveAt: { not: null } } } },
        data: parsed.data.school,
      })
    }
    await prisma.user.update({ where: { id: user.id }, data: { lastActiveAt: new Date() } })
    return {
      token: signToken(user),
      user: { id: user.id, name: user.name, email: user.email, role: user.role, uiLanguage: user.uiLanguage, contentLanguage: user.contentLanguage },
    }
  })

  // Change your own password (e.g. after signing in with a one-time password).
  app.post('/auth/change-password', { onRequest: requireUser, config: { rateLimit: { max: 10, timeWindow: '15 minutes', keyGenerator: (request) => request.user?.sub ?? request.ip } } }, async (request, reply) => {
    const parsed = z.object({ currentPassword: z.string().min(1).max(200), newPassword: z.string().min(8).max(200) }).safeParse(request.body)
    if (!parsed.success) return reply.code(400).send({ error: 'The new password must be at least 8 characters.' })
    const user = await prisma.user.findUnique({ where: { id: request.user!.sub } })
    if (!user?.passwordHash || !(await verify(user.passwordHash, parsed.data.currentPassword))) return reply.code(401).send({ error: 'Your current password is not right.' })
    await prisma.user.update({ where: { id: user.id }, data: { passwordHash: await hash(parsed.data.newPassword) } })
    return { changed: true }
  })

  // Forgot password: emails a single-use reset link that expires in 30 minutes. Always gives the same reply,
  // so nobody can use this to find out which emails have accounts. Every request counts towards the limits
  // (auth/attempts.ts), per account and visitor address, so one inbox cannot be flooded with reset emails.
  app.post('/auth/forgot-password', async (request, reply) => {
    const parsed = z.object({ email: z.string().trim().min(3).max(200) }).safeParse(request.body)
    if (!parsed.success) return reply.code(400).send({ error: 'Enter your email address.' })
    // Without the email key no link can go out, so say so instead of promising one. (Said to everyone, whoever they name.)
    if (!emailConfigured()) return reply.code(503).send({ error: 'Password reset by email is not set up yet. Ask your school administrator to set a new password for you.' })
    const keys = attemptKeys(request, parsed.data.email)
    const locked = lockedMessage(keys, 'password reset requests')
    if (locked) return reply.code(429).send({ error: locked })
    recordFailure(keys)
    const done = { sent: true, message: 'If that email has an account, a reset link is on its way. It expires in 30 minutes.' }
    try {
      const user = await prisma.user.findUnique({ where: { email: parsed.data.email.toLowerCase() } })
      if (!user || user.status !== 'active') return done
      const token = randomBytes(32).toString('base64url')
      await prisma.passwordReset.deleteMany({ where: { userId: user.id, usedAt: null } })
      await prisma.passwordReset.create({ data: { userId: user.id, tokenHash: sha256(token), expiresAt: new Date(Date.now() + RESET_MINUTES * 60_000) } })
      // The reply below stays the same either way; a reset email that did not go out is logged (address masked).
      const account = maskEmail(user.email)
      void sendPasswordReset(user, token).then((d) => {
        if (!d.email?.sent) request.log.error({ account, reason: d.email?.error }, 'forgot-password: the reset email was NOT sent')
      })
    } catch (error) {
      request.log.error(error, 'forgot-password failed')
      return reply.code(503).send({ error: 'Password reset is unavailable right now. Please try again shortly.' })
    }
    return done
  })

  // Sets a new password with a reset link's token. Each link works once. A bad token counts as a failed attempt
  // per address (the request names no account; the token itself cannot be guessed).
  app.post('/auth/reset-password', async (request, reply) => {
    const parsed = z.object({ token: z.string().min(20).max(200), newPassword: z.string().min(8).max(200) }).safeParse(request.body)
    if (!parsed.success) return reply.code(400).send({ error: 'The new password must be at least 8 characters.' })
    const keys = attemptKeys(request)
    const locked = lockedMessage(keys, 'attempts')
    if (locked) return reply.code(429).send({ error: locked })
    const reset = await prisma.passwordReset.findUnique({ where: { tokenHash: sha256(parsed.data.token) } })
    if (!reset || reset.usedAt || reset.expiresAt < new Date()) {
      recordFailure(keys)
      return reply.code(400).send({ error: 'This reset link has expired or was already used. Ask for a new one.' })
    }
    await prisma.$transaction([
      prisma.user.update({ where: { id: reset.userId }, data: { passwordHash: await hash(parsed.data.newPassword) } }),
      prisma.passwordReset.update({ where: { id: reset.id }, data: { usedAt: new Date() } }),
    ])
    return { changed: true }
  })

  // Your email/SMS preferences for updates and notification copies, and your two languages (screens, and AI learning content).
  app.get('/auth/preferences', { onRequest: requireUser }, async (request) => {
    const user = await prisma.user.findUniqueOrThrow({ where: { id: request.user!.sub } })
    return { emailNotifications: user.emailNotifications, smsNotifications: user.smsNotifications, phone: user.phone, uiLanguage: user.uiLanguage, contentLanguage: user.contentLanguage }
  })
  app.patch('/auth/preferences', { onRequest: requireUser }, async (request, reply) => {
    const parsed = z.object({ emailNotifications: z.boolean().optional(), smsNotifications: z.boolean().optional(), uiLanguage: LanguageSchema.optional(), contentLanguage: LanguageSchema.optional() }).safeParse(request.body)
    if (!parsed.success) return reply.code(400).send({ error: 'Invalid preferences.' })
    const user = await prisma.user.update({ where: { id: request.user!.sub }, data: parsed.data })
    return { emailNotifications: user.emailNotifications, smsNotifications: user.smsNotifications, phone: user.phone, uiLanguage: user.uiLanguage, contentLanguage: user.contentLanguage }
  })

  // The signed-in person's school (name shown in the sidebar, reports and settings).
  app.get('/school', { onRequest: requireUser }, async (request) => {
    const s = await prisma.school.findUniqueOrThrow({ where: { id: request.user!.schoolId } })
    return { id: s.id, name: s.name, district: s.district, type: s.type, framework: s.framework }
  })

  // Who am I? Lets the frontend check that a saved token is still valid.
  app.get('/auth/me', { onRequest: requireUser }, async (request) => request.user)
}

const RESET_MINUTES = 30
const sha256 = (s: string) => createHash('sha256').update(s).digest('hex')
