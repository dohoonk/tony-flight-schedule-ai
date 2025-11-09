import { SNSClient, CreateTopicCommand, PublishCommand, GetTopicAttributesCommand } from '@aws-sdk/client-sns';
import { config } from '../../config/env';

/**
 * AWS SNS Service
 * 
 * Handles AWS SNS operations for PubSub messaging.
 * Supports topic creation and message publishing.
 */
export class SNSService {
  private client: SNSClient;
  private topicArn: string | null = null;

  constructor() {
    this.client = new SNSClient({
      region: config.awsRegion,
      credentials: config.awsAccessKeyId && config.awsSecretAccessKey
        ? {
            accessKeyId: config.awsAccessKeyId,
            secretAccessKey: config.awsSecretAccessKey,
          }
        : undefined,
    });

    // Use existing topic ARN if provided
    if (config.awsSnsTopicArn) {
      this.topicArn = config.awsSnsTopicArn;
    }
  }

  /**
   * Get or create the flight events topic
   * 
   * @param topicName - Topic name (default: 'flight-events')
   * @returns Topic ARN
   */
  async getOrCreateTopic(topicName: string = 'flight-events'): Promise<string> {
    // If we already have a topic ARN, verify it exists
    if (this.topicArn) {
      try {
        await this.client.send(
          new GetTopicAttributesCommand({ TopicArn: this.topicArn })
        );
        return this.topicArn;
      } catch (error) {
        console.warn('Existing topic ARN not found, creating new topic');
        this.topicArn = null;
      }
    }

    try {
      // Try to create the topic
      const createCommand = new CreateTopicCommand({ Name: topicName });
      const response = await this.client.send(createCommand);

      if (response.TopicArn) {
        this.topicArn = response.TopicArn;
        console.log(`✅ Created SNS topic: ${this.topicArn}`);
        return this.topicArn;
      }

      throw new Error('Failed to create topic: No ARN returned');
    } catch (error: any) {
      // If topic already exists, AWS returns an error with the ARN
      if (error.name === 'ResourceAlreadyExistsException' || error.code === 'ResourceAlreadyExistsException') {
        // Extract ARN from error message or construct it
        const arn = this.constructTopicArn(topicName);
        this.topicArn = arn;
        console.log(`✅ Using existing SNS topic: ${this.topicArn}`);
        return arn;
      }

      console.error('Error creating SNS topic:', error);
      throw error;
    }
  }

  /**
   * Construct topic ARN from topic name
   */
  private constructTopicArn(topicName: string): string {
    const accountId = process.env.AWS_ACCOUNT_ID || '000000000000';
    return `arn:aws:sns:${config.awsRegion}:${accountId}:${topicName}`;
  }

  /**
   * Publish a message to the topic
   * 
   * @param subject - Message subject
   * @param message - Message body (JSON string or object)
   * @param attributes - Optional message attributes
   * @returns Message ID
   */
  async publish(
    subject: string,
    message: string | object,
    attributes?: Record<string, { DataType: string; StringValue: string }>
  ): Promise<string> {
    if (!this.topicArn) {
      // Auto-create topic if not set
      await this.getOrCreateTopic();
    }

    if (!this.topicArn) {
      throw new Error('Topic ARN not available');
    }

    const messageBody = typeof message === 'string' ? message : JSON.stringify(message);

    try {
      const command = new PublishCommand({
        TopicArn: this.topicArn,
        Subject: subject,
        Message: messageBody,
        MessageAttributes: attributes,
      });

      const response = await this.client.send(command);

      if (response.MessageId) {
        console.log(`✅ Published message to SNS: ${response.MessageId}`);
        return response.MessageId;
      }

      throw new Error('Failed to publish message: No MessageId returned');
    } catch (error) {
      console.error('Error publishing to SNS:', error);
      throw error;
    }
  }

  /**
   * Get the current topic ARN
   */
  getTopicArn(): string | null {
    return this.topicArn;
  }

  /**
   * Set the topic ARN (useful when using existing topics)
   */
  setTopicArn(arn: string): void {
    this.topicArn = arn;
  }
}

// Export singleton instance
export const snsService = new SNSService();

