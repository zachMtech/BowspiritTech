import { CfnOutput, Duration, Stack, type StackProps } from 'aws-cdk-lib';
import * as iam from 'aws-cdk-lib/aws-iam';
import type { Construct } from 'constructs';

export interface BowspiritCicdStackProps extends StackProps {
  githubOrg: string;
  githubOrgId?: string;
  githubRepo: string;
  githubRepoId?: string;
  branch?: string;
  siteBucketName: string;
  cloudFrontDistributionId: string;
}

/**
 * Sets up keyless GitHub Actions deployment via AWS IAM OIDC.
 * Zero static AWS access keys are stored in GitHub.
 */
export class BowspiritCicdStack extends Stack {
  public readonly deployRole: iam.Role;

  constructor(scope: Construct, id: string, props: BowspiritCicdStackProps) {
    super(scope, id, props);

    const branch = props.branch ?? 'main';

    const githubOidcProvider = new iam.OpenIdConnectProvider(this, 'GitHubOidcProvider', {
      url: 'https://token.actions.githubusercontent.com',
      clientIds: ['sts.amazonaws.com'],
    });

    const allowedSubjects = [
      `repo:${props.githubOrg}/${props.githubRepo}:ref:refs/heads/${branch}`,
    ];
    if (props.githubOrgId && props.githubRepoId) {
      allowedSubjects.push(
        `repo:${props.githubOrg}@${props.githubOrgId}/${props.githubRepo}@${props.githubRepoId}:ref:refs/heads/${branch}`,
      );
    }

    const principal = new iam.WebIdentityPrincipal(
      githubOidcProvider.openIdConnectProviderArn,
      {
        StringEquals: {
          'token.actions.githubusercontent.com:aud': 'sts.amazonaws.com',
          'token.actions.githubusercontent.com:sub': allowedSubjects,
        },
      },
    );

    this.deployRole = new iam.Role(this, 'GitHubWebDeployRole', {
      roleName: 'BowspiritGitHubWebDeployRole',
      description: `Least-privilege OIDC role for ${props.githubOrg}/${props.githubRepo} (${branch}) to deploy web assets to S3 & CloudFront`,
      assumedBy: principal,
      maxSessionDuration: Duration.hours(1),
    });

    const bucketArn = `arn:aws:s3:::${props.siteBucketName}`;
    const distributionArn = `arn:aws:cloudfront::${this.account}:distribution/${props.cloudFrontDistributionId}`;

    this.deployRole.addToPolicy(
      new iam.PolicyStatement({
        sid: 'AllowSiteBucketSync',
        actions: ['s3:ListBucket'],
        resources: [bucketArn],
      }),
    );

    this.deployRole.addToPolicy(
      new iam.PolicyStatement({
        sid: 'AllowSiteBucketObjectWrites',
        actions: ['s3:GetObject', 's3:PutObject', 's3:DeleteObject'],
        resources: [`${bucketArn}/*`],
      }),
    );

    this.deployRole.addToPolicy(
      new iam.PolicyStatement({
        sid: 'AllowCloudFrontInvalidation',
        actions: ['cloudfront:CreateInvalidation'],
        resources: [distributionArn],
      }),
    );

    new CfnOutput(this, 'GitHubDeployRoleArn', {
      value: this.deployRole.roleArn,
      description: 'IAM Role ARN for GitHub Actions AWS_DEPLOY_ROLE_ARN variable',
    });
  }
}
