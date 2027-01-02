import { logger, serializeError } from "@/lib/logger"

type RouteContext = {
  params?: Promise<Record<string, string | string[]>> | Record<string, string | string[]>
}

type RouteHandler<TContext extends RouteContext = RouteContext> = (
  request: Request,
  context?: TContext
) => Promise<Response> | Response

function requestPath(request: Request) {
  try {
    return new URL(request.url).pathname
  } catch {
    return request.url
  }
}

export function withApiActivityLog<TContext extends RouteContext>(
  handler: RouteHandler<TContext>
) {
  return async (request: Request, context?: TContext) => {
    const startedAt = Date.now()
    const method = request.method
    const path = requestPath(request)

    try {
      const response = await handler(request, context)
      const durationMs = Date.now() - startedAt
      const statusCode = response.status
      const activity = { method, path, statusCode, durationMs }

      if (statusCode >= 500) {
        logger.error(activity, "API request completed")
      } else if (statusCode >= 400) {
        logger.warn(activity, "API request completed")
      } else {
        logger.info(activity, "API request completed")
      }

      return response
    } catch (error) {
      const durationMs = Date.now() - startedAt
      const serialized = serializeError(error)
      logger.error(
        {
          err: serialized,
          stack: serialized.stack,
          method,
          path,
          statusCode: 500,
          durationMs,
        },
        "API request failed"
      )
      throw error
    }
  }
}
