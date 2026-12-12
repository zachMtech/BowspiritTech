import {
  AdminGetUserCommand,
  CognitoIdentityProviderClient,
} from '@aws-sdk/client-cognito-identity-provider';
import type { APIGatewayProxyEventV2, APIGatewayProxyResultV2 } from 'aws-lambda';

const cognito = new CognitoIdentityProviderClient({});

interface CheckEmailRequest {
  email?: string;
}

function jsonResponse(statusCode: number, body: Record<string, unknown>): APIGatewayProxyResultV2 {
  return {
    statusCode,
    headers: {
      'content-type': 'application/json',
      'cache-control': 'no-store',
    },
    body: JSON.stringify(body),
  };
}

/**
 * Lightweight Lambda Function URL handler that checks whether an email is already
 * registered in the BowspiritTech Cognito User Pool so the UI can route seamlessly
 * to Create Account, Verify Email, or Sign In.
 */
export const handler = async (event: APIGatewayProxyEventV2): Promise<APIGatewayProxyResultV2> => {
  const userPoolId = process.env.USER_POOL_ID;
  if (!userPoolId) {
    return jsonResponse(500, { error: 'USER_POOL_ID is not configured' });
  }

  let parsed: CheckEmailRequest = {};
  try {
    parsed = event.body ? (JSON.parse(event.body) as CheckEmailRequest) : {};
  } catch {
    return jsonResponse(400, { error: 'Invalid JSON body' });
  }

  const email = parsed.email?.trim().toLowerCase() ?? '';
  if (!email || !email.includes('@') || email.length > 254) {
    return jsonResponse(400, { error: 'Valid email address is required' });
  }

  try {
    const res = await cognito.send(
      new AdminGetUserCommand({
        UserPoolId: userPoolId,
        Username: email,
      }),
    );

    const confirmed = res.UserStatus === 'CONFIRMED';
    return jsonResponse(200, { exists: true, confirmed });
  } catch (err) {
    if (err && typeof err === 'object' && 'name' in err && err.name === 'UserNotFoundException') {
      return jsonResponse(200, { exists: false, confirmed: false });
    }
    console.error('Failed to look up Cognito user:', err);
    return jsonResponse(500, { error: 'Unable to check account status' });
  }
};
