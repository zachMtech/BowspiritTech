import * as path from 'node:path';
import { fileURLToPath } from 'node:url';
import { CfnOutput, Duration, RemovalPolicy, Stack, type StackProps } from 'aws-cdk-lib';
import * as acm from 'aws-cdk-lib/aws-certificatemanager';
import * as cloudfront from 'aws-cdk-lib/aws-cloudfront';
import * as origins from 'aws-cdk-lib/aws-cloudfront-origins';
import * as s3 from 'aws-cdk-lib/aws-s3';
import * as s3deploy from 'aws-cdk-lib/aws-s3-deployment';
import type { Construct } from 'constructs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export interface BowspiritWebStackProps extends StackProps {
  /** Optional validated ACM cert ARN in us-east-1 to attach custom domain aliases */
  certificateArn?: string;
  domainNames?: string[];
}

export class BowspiritWebStack extends Stack {
  public readonly bucket: s3.Bucket;
  public readonly distribution: cloudfront.Distribution;

  constructor(scope: Construct, id: string, props?: BowspiritWebStackProps) {
    super(scope, id, props);

    // Private S3 bucket — never publicly readable; only CloudFront OAC can read objects
    this.bucket = new s3.Bucket(this, 'SiteBucket', {
      blockPublicAccess: s3.BlockPublicAccess.BLOCK_ALL,
      encryption: s3.BucketEncryption.S3_MANAGED,
      enforceSSL: true,
      versioned: false,
      removalPolicy: RemovalPolicy.DESTROY,
      autoDeleteObjects: true,
    });

    const certificate = props?.certificateArn
      ? acm.Certificate.fromCertificateArn(this, 'ImportedCert', props.certificateArn)
      : undefined;

    const domainNames = certificate && props?.domainNames?.length ? props.domainNames : undefined;

    this.distribution = new cloudfront.Distribution(this, 'SiteDistribution', {
      comment: 'BowspiritTech portfolio and AWS systems lab',
      defaultRootObject: 'index.html',
      priceClass: cloudfront.PriceClass.PRICE_CLASS_100, // North America & Europe (lowest cost)
      certificate,
      domainNames,
      defaultBehavior: {
        origin: origins.S3BucketOrigin.withOriginAccessControl(this.bucket),
        viewerProtocolPolicy: cloudfront.ViewerProtocolPolicy.REDIRECT_TO_HTTPS,
        compress: true,
        cachePolicy: cloudfront.CachePolicy.CACHING_OPTIMIZED,
        responseHeadersPolicy: cloudfront.ResponseHeadersPolicy.SECURITY_HEADERS,
      },
      errorResponses: [
        {
          httpStatus: 403,
          responseHttpStatus: 200,
          responsePagePath: '/index.html',
          ttl: Duration.minutes(5),
        },
        {
          httpStatus: 404,
          responseHttpStatus: 200,
          responsePagePath: '/index.html',
          ttl: Duration.minutes(5),
        },
      ],
    });

    const webDistPath = path.resolve(__dirname, '../../apps/web/dist');

    new s3deploy.BucketDeployment(this, 'DeployWebAssets', {
      sources: [s3deploy.Source.asset(webDistPath)],
      destinationBucket: this.bucket,
      distribution: this.distribution,
      distributionPaths: ['/*'],
    });

    new CfnOutput(this, 'SiteBucketName', {
      value: this.bucket.bucketName,
    });

    new CfnOutput(this, 'CloudFrontDistributionId', {
      value: this.distribution.distributionId,
    });

    new CfnOutput(this, 'CloudFrontDomainName', {
      value: this.distribution.distributionDomainName,
      description: 'Point Cloudflare CNAME records (@ and www, DNS-Only grey cloud) to this domain',
    });

    new CfnOutput(this, 'LiveUrl', {
      value: domainNames ? `https://${domainNames[0]}` : `https://${this.distribution.distributionDomainName}`,
    });
  }
}
