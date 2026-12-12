import { CfnOutput, Stack, type StackProps } from 'aws-cdk-lib';
import * as acm from 'aws-cdk-lib/aws-certificatemanager';
import type { Construct } from 'constructs';

export interface BowspiritCertStackProps extends StackProps {
  primaryDomain: string;
  wwwDomain: string;
}

/**
 * Creates a free wildcard AWS ACM TLS certificate in us-east-1 for CloudFront
 * covering bowspirittech.com and *.bowspirittech.com (www, gaming, and future subdomains).
 */
export class BowspiritCertStack extends Stack {
  public readonly wildcardCertificate: acm.Certificate;

  constructor(scope: Construct, id: string, props: BowspiritCertStackProps) {
    super(scope, id, props);

    this.wildcardCertificate = new acm.Certificate(this, 'WildcardCertificate', {
      domainName: props.primaryDomain,
      subjectAlternativeNames: [`*.${props.primaryDomain}`],
      validation: acm.CertificateValidation.fromDns(),
    });

    new CfnOutput(this, 'WildcardCertificateArn', {
      value: this.wildcardCertificate.certificateArn,
      description: 'Wildcard ACM Certificate ARN covering bowspirittech.com and *.bowspirittech.com',
    });
  }
}
