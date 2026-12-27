import { Deferred, Effect, Fiber, References, ScopedCache, Scope, Context, Tracer } from "effect"
import * as EffectLogger from "./logger"
import { Instance, type InstanceContext } from "@/project/instance"
import { LocalContext } from "@/util"
import { InstanceRef, WorkspaceRef } from "./instance-ref"
import { registerDisposer } from "./instance-registry"
import { WorkspaceContext } from "@/control-plane/workspace-context"

const TypeId = "~opencode/InstanceState"

/**
 * Strip per-request tracing/stack-frame entries from an Effect Context before
 * initializing long-lived Instance scopes or forking background lane fibers.
 * Effect v4's `Effect.fn` stores an unformatted `new Error()` in `CurrentStackFrame`
 * whose V8 `CallSite[]` strongly retains live caller closures (e.g. Hono `Context`/body
 * or hydrated LLM `ModelMessage[]`) for the entire lifetime of `Scope.finalizers`.
 */
export const detachRequestContext = <S>(ctx: Context.Context<S>): Context.Context<S> => {
  const map = new Map(ctx.mapUnsafe)
  map.delete(Tracer.ParentSpan.key)
  map.delete(References.CurrentStackFrame.key)
  map.delete(References.CurrentLogSpans.key)
  map.delete(References.CurrentLogAnnotations.key)
  return Context.makeUnsafe<S>(map)
}

export const withoutRequestContext = <A, E, R>(effect: Effect.Effect<A, E, R>): Effect.Effect<A, E, R> =>
  Effect.updateContext(effect, (ctx: Context.Context<R>) => detachRequestContext(ctx))

export interface InstanceState<A, E = never, R = never> {
  readonly [TypeId]: typeof TypeId
  readonly cache: ScopedCache.ScopedCache<number, Deferred.Deferred<A, E>, never, R>
  readonly contexts: Map<string, Set<InstanceContext>>
  readonly generations: Map<number, InstanceContext>
  readonly disposed: WeakSet<InstanceContext>
}

export const bind = <F extends (...args: any[]) => any>(fn: F): F => {
  const fiber = Fiber.getCurrent()
  const ctx = fiber ? Context.getReferenceUnsafe(fiber.context, InstanceRef) : undefined
  // Match context's precedence: resumed fibers can run under another instance's ALS.
  if (ctx) return ((...args: any[]) => Instance.restore(ctx, () => fn(...args))) as F
  try {
    return Instance.bind(fn)
  } catch (err) {
    if (!(err instanceof LocalContext.NotFound)) throw err
  }
  return fn
}

export const context = Effect.gen(function* () {
  return (yield* InstanceRef) ?? Instance.current
})

export const workspaceID = Effect.gen(function* () {
  return (yield* WorkspaceRef) ?? WorkspaceContext.workspaceID
})

export const directory = Effect.map(context, (ctx) => ctx.directory)

export const make = <A, E = never, R = never>(
  init: (ctx: InstanceContext) => Effect.Effect<A, E, R | Scope.Scope>,
  opts?: { phase?: "normal" | "late" },
): Effect.Effect<InstanceState<A, E, Exclude<R, Scope.Scope>>, never, R | Scope.Scope> =>
  Effect.gen(function* () {
    const generations = new Map<number, InstanceContext>()
    const cache = yield* ScopedCache.make<number, Deferred.Deferred<A, E>, never, R>({
      capacity: Number.POSITIVE_INFINITY,
      lookup: (generation) =>
        Effect.gen(function* () {
          const ctx = generations.get(generation)!
          const workspace = yield* workspaceID
          const entry = yield* Effect.scope
          return yield* Effect.gen(function* () {
            // Register resources first so entry closure stops their users before releasing them.
            const resources = yield* Scope.fork(entry)
            const result = yield* Deferred.make<A, E>()
            yield* Effect.suspend(() => init(ctx)).pipe(
              Scope.provide(resources),
              Effect.provideService(InstanceRef, ctx),
              Effect.provideService(WorkspaceRef, workspace),
              Effect.interruptible,
              Deferred.into(result),
              // Enter Deferred.into even if invalidation precedes the fiber's first scheduled step.
              Effect.forkIn(entry, { uninterruptible: true }),
            )
            return result
          }).pipe(withoutRequestContext)
        }).pipe(Effect.uninterruptible),
    })
    const contexts = new Map<string, Set<InstanceContext>>()
    const disposed = new WeakSet<InstanceContext>()

    const off = registerDisposer(
      async (directory, instance) => {
        const targets = instance ? [instance] : [...(contexts.get(directory) ?? [])]
        targets.forEach((target) => disposed.add(target))
        await Promise.all(
          targets.map((target) =>
            Effect.runPromise(
              ScopedCache.invalidate(cache, target.generation).pipe(Effect.provide(EffectLogger.layer)),
            ),
          ),
        )
        targets.forEach((target) => generations.delete(target.generation))
        if (!instance) {
          contexts.delete(directory)
          return
        }
        const directoryContexts = contexts.get(directory)
        directoryContexts?.delete(instance)
        if (directoryContexts?.size === 0) contexts.delete(directory)
      },
      { phase: opts?.phase },
    )
    yield* Effect.addFinalizer(() => Effect.sync(off))

    return {
      [TypeId]: TypeId,
      cache,
      contexts,
      generations,
      disposed,
    }
  })

export const get = <A, E, R>(self: InstanceState<A, E, R>) =>
  Effect.gen(function* () {
    const instance = yield* context
    if (instance.disposing || self.disposed.has(instance)) return yield* Effect.interrupt
    const existing = self.contexts.get(instance.directory)
    if (existing) existing.add(instance)
    else self.contexts.set(instance.directory, new Set([instance]))
    self.generations.set(instance.generation, instance)
    const result = yield* ScopedCache.get(self.cache, instance.generation).pipe(Effect.uninterruptible)
    const value = yield* Deferred.await(result)
    if (!instance.disposing && !self.disposed.has(instance)) return value
    yield* ScopedCache.invalidate(self.cache, instance.generation)
    return yield* Effect.interrupt
  })

export const use = <A, E, R, B>(self: InstanceState<A, E, R>, select: (value: A) => B) => Effect.map(get(self), select)

export const useEffect = <A, E, R, B, E2, R2>(
  self: InstanceState<A, E, R>,
  select: (value: A) => Effect.Effect<B, E2, R2>,
) => Effect.flatMap(get(self), select)

export const has = <A, E, R>(self: InstanceState<A, E, R>) =>
  Effect.gen(function* () {
    return yield* ScopedCache.has(self.cache, (yield* context).generation)
  })

export const invalidate = <A, E, R>(self: InstanceState<A, E, R>) =>
  Effect.gen(function* () {
    const instance = yield* context
    const result = yield* ScopedCache.invalidate(self.cache, instance.generation)
    const directoryContexts = self.contexts.get(instance.directory)
    directoryContexts?.delete(instance)
    if (directoryContexts?.size === 0) self.contexts.delete(instance.directory)
    self.generations.delete(instance.generation)
    return result
  })
