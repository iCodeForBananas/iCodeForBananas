import { CfnOutput, Duration, RemovalPolicy, Stack, type StackProps } from 'aws-cdk-lib';
import * as s3 from 'aws-cdk-lib/aws-s3';
import type { Construct } from 'constructs';

export interface StorageStackProps extends StackProps {
  /** Origins whose pages upload and play audio straight from the bucket (presigned URLs). */
  allowedOrigins: string[];
}

/**
 * The bucket for Songwriter arrangement audio, which used to live in
 * Supabase Storage's `arrangements` bucket. Objects are keyed
 * `<user id>/<sheet id>/<track id>.<ext>`; the app's /api/arrangement-audio
 * route signs URLs only under the signed-in user's own prefix, and the
 * browser uploads and downloads with them directly.
 *
 * Amplify reaches it through an `s3` integration (`aws amplifygen3
 * integration connect s3 --id <bucket>`), which adds the bucket to each
 * connected environment's role; nothing else is granted here.
 */
export class StorageStack extends Stack {
  constructor(scope: Construct, id: string, props: StorageStackProps) {
    super(scope, id, props);

    const bucket = new s3.Bucket(this, 'ArrangementAudio', {
      blockPublicAccess: s3.BlockPublicAccess.BLOCK_ALL,
      encryption: s3.BucketEncryption.S3_MANAGED,
      enforceSSL: true,
      objectOwnership: s3.ObjectOwnership.BUCKET_OWNER_ENFORCED,
      // Recordings are the user's own work: keep them if the stack goes.
      removalPolicy: RemovalPolicy.RETAIN,
      cors: [
        {
          allowedOrigins: props.allowedOrigins,
          allowedMethods: [s3.HttpMethods.GET, s3.HttpMethods.PUT, s3.HttpMethods.HEAD],
          allowedHeaders: ['content-type'],
          maxAge: 3000,
        },
      ],
      lifecycleRules: [{ abortIncompleteMultipartUploadAfter: Duration.days(1) }],
    });

    new CfnOutput(this, 'ArrangementAudioBucketName', {
      value: bucket.bucketName,
      description: 'Pass to: aws amplifygen3 integration connect s3 --name arrangement_audio --id <this>',
    });
  }
}
