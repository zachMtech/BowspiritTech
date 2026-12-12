import { GetObjectCommand, S3Client } from '@aws-sdk/client-s3';
import type { APIGatewayProxyEventV2WithJWTAuthorizer, APIGatewayProxyResultV2 } from 'aws-lambda';

const s3 = new S3Client({});
const BUCKET = process.env.PRIVATE_CONTENT_BUCKET || '';
const OBJECT_KEY = process.env.PRIVATE_CONTENT_KEY || 'insider-content.json';

let cachedPayload: { body: string; fetchedAt: number } | null = null;
const CACHE_TTL_MS = 60_000;

/**
 * Cognito JWT-protected Lambda handler serving genuinely private content
 * (About Me personal bio, ADRs, Interviewer Kit) from a private S3 bucket.
 * Never exposed in public GitHub or compiled frontend JS bundles.
 */
export const handler = async (
  event: APIGatewayProxyEventV2WithJWTAuthorizer,
): Promise<APIGatewayProxyResultV2> => {
  const claims = event.requestContext.authorizer?.jwt?.claims ?? {};
  const userId = String(claims.sub || '');
  const email = String(claims.email || '');
  const name = String(claims.name || '');

  if (!userId) {
    return {
      statusCode: 401,
      headers: { 'content-type': 'application/json', 'cache-control': 'no-store' },
      body: JSON.stringify({ error: 'Unauthorized' }),
    };
  }

  if (!BUCKET) {
    return {
      statusCode: 500,
      headers: { 'content-type': 'application/json', 'cache-control': 'no-store' },
      body: JSON.stringify({ error: 'PRIVATE_CONTENT_BUCKET not configured' }),
    };
  }

  try {
    const now = Date.now();
    if (!cachedPayload || now - cachedPayload.fetchedAt > CACHE_TTL_MS) {
      const res = await s3.send(
        new GetObjectCommand({
          Bucket: BUCKET,
          Key: OBJECT_KEY,
        }),
      );
      const text = await res.Body?.transformToString('utf-8');
      if (!text) {
        throw new Error('Empty private content object in S3');
      }
      cachedPayload = { body: text, fetchedAt: now };
    }

    console.log(
      JSON.stringify({
        event: 'INSIDER_CONTENT_ACCESSED',
        userId,
        email,
        name,
        timestamp: new Date().toISOString(),
      }),
    );

    return {
      statusCode: 200,
      headers: {
        'content-type': 'application/json',
        'cache-control': 'private, no-store',
      },
      body: cachedPayload.body,
    };
  } catch (err) {
    console.error('Failed to read private insider content from S3:', err);
    return {
      statusCode: 500,
      headers: { 'content-type': 'application/json', 'cache-control': 'no-store' },
      body: JSON.stringify({ error: 'Private content is currently unavailable.' }),
    };
  }
};
