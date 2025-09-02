import { Router } from 'express';
import { TwilioService } from '../services/TwilioService';
import { WhatsAppMessage } from '../types';

const router = Router();
const twilioService = new TwilioService();

/**
 * @route POST /api/whatsapp/webhook
 * @desc Twilio WhatsApp webhook endpoint
 * @access Public (Twilio only)
 */
router.post('/webhook', async (req, res) => {
  try {
    // Validate Twilio signature
    const signature = req.headers['x-twilio-signature'] as string;
    const url = `${req.protocol}://${req.get('host')}${req.originalUrl}`;
    
    if (!signature || !twilioService.validateWebhookSignature(url, req.body, signature)) {
      console.error('Invalid Twilio signature');
      return res.status(403).json({
        success: false,
        error: 'Invalid signature'
      });
    }

    // Extract message data
    const message: WhatsAppMessage = {
      MessageSid: req.body.MessageSid,
      From: req.body.From,
      To: req.body.To,
      Body: req.body.Body,
      AccountSid: req.body.AccountSid,
      NumMedia: req.body.NumMedia,
      MediaUrl0: req.body.MediaUrl0
    };

    // Process the message
    const result = await twilioService.processIncomingMessage(message);

    if (result.success) {
      res.json({
        success: true,
        message: 'Message processed successfully'
      });
    } else {
      console.error('Error processing message:', result.error);
      res.status(500).json({
        success: false,
        error: 'Failed to process message'
      });
    }
  } catch (error) {
    console.error('Webhook error:', error);
    res.status(500).json({
      success: false,
      error: 'Internal server error'
    });
  }
});

/**
 * @route GET /api/whatsapp/webhook
 * @desc Twilio webhook verification (for initial setup)
 * @access Public
 */
router.get('/webhook', (req, res) => {
  res.json({
    success: true,
    message: 'WhatsApp webhook endpoint is active',
    timestamp: new Date().toISOString()
  });
});

/**
 * @route POST /api/whatsapp/send
 * @desc Send WhatsApp message manually (for testing/admin use)
 * @access Private (Admin/Staff)
 */
router.post('/send', async (req, res) => {
  try {
    const { to, message } = req.body;

    if (!to || !message) {
      return res.status(400).json({
        success: false,
        error: 'Missing required fields: to, message'
      });
    }

    // Validate phone number format
    const phoneRegex = /^\+?[1-9]\d{1,14}$/;
    if (!phoneRegex.test(to.replace(/\D/g, ''))) {
      return res.status(400).json({
        success: false,
        error: 'Invalid phone number format'
      });
    }

    // Send message
    await twilioService.sendWhatsAppMessage(to, message);

    res.json({
      success: true,
      message: 'Message sent successfully'
    });
  } catch (error) {
    console.error('Send message error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to send message'
    });
  }
});

/**
 * @route GET /api/whatsapp/status
 * @desc Get WhatsApp service status
 * @access Public
 */
router.get('/status', (req, res) => {
  res.json({
    success: true,
    data: {
      status: 'active',
      service: 'WhatsApp via Twilio',
      timestamp: new Date().toISOString(),
      webhook_url: `${req.protocol}://${req.get('host')}/api/whatsapp/webhook`
    }
  });
});

/**
 * @route POST /api/whatsapp/test
 * @desc Test WhatsApp integration
 * @access Public (for testing)
 */
router.post('/test', async (req, res) => {
  try {
    const { phone, message } = req.body;

    if (!phone || !message) {
      return res.status(400).json({
        success: false,
        error: 'Missing required fields: phone, message'
      });
    }

    // Send test message
    await twilioService.sendWhatsAppMessage(phone, message);

    res.json({
      success: true,
      message: 'Test message sent successfully',
      data: {
        to: phone,
        message: message,
        timestamp: new Date().toISOString()
      }
    });
  } catch (error) {
    console.error('Test message error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to send test message'
    });
  }
});

export default router;
