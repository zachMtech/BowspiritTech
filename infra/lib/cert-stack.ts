import { CfnOutput, Stack, type StackProps } from 'aws-cdk-lib';
import * as acm from 'aws-cdk-lib/aws-certificatemanager';
import type { Construct } from 'constructs';

export interface BowspiritCertStackProps extends StackProps {
  primaryDomain: string;
  wwwDomain: string;
}

/**
 * Creates a free AWS ACM TLS certificate in us-east-1 for CloudFront.
 * Uses manual DNS validation (CNAME records added in Cloudflare DNS).
 */
export class BowspiritCertStack extends Stack {
  public readonly certificate: acm.Certificate;

  constructor(scope: Construct, id: string, props: BowspiritCertStackProps) {
    super(scope, id, props);

    this.certificate = new acm.Certificate(this, 'SiteCertificate', {
      domainName: props.primaryDomain,
      subjectAlternativeNames: [props.wwwDomain],
      validation: acm.CertificateValidation.fromDns(),
    });

    new CfnOutput(this, 'CertificateArn', {
      value: this.certificate.certificateArn,
      description: 'ACM Certificate ARN to attach to CloudFront once DNS-validated in Cloudflare',
    });
  }
}
