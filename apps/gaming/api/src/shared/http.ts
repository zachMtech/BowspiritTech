import type { APIGatewayProxyEventV2WithJWTAuthorizer, APIGatewayProxyResultV2 } from 'aws-lambda';

export interface JwtIdentity {
  userId: string;
  email: string;
  name: string;
}

export function jsonResponse(statusCode: number, body: unknown): APIGatewayProxyResultV2 {
  return {
    statusCode,
    headers: {
      'content-type': 'application/json',
      'cache-control': 'no-store',
    },
    body: JSON.stringify(body),
  };
}

export function getJwtIdentity(event: APIGatewayProxyEventV2WithJWTAuthorizer): JwtIdentity {
  const claims = event.requestContext.authorizer?.jwt?.claims ?? {};
  const userId = String(claims.sub || '');
  const email = String(claims.email || '');
  const name = String(claims.name || email.split('@')[0] || 'Player');
  return { userId, email, name };
}

export function getRouteKey(event: APIGatewayProxyEventV2WithJWTAuthorizer): string {
  return event.routeKey || `${event.requestContext.http.method} ${event.rawPath}`;
}
